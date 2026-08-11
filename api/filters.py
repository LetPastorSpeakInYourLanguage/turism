"""
Query filtering for the public API.

Search is the part worth reading. A tourist types whatever spelling they saw
-- on a sign, in a blog, in a guidebook -- and the survey data holds a
different one. Three mechanisms run together:

* **Phonetic key** (`Site.search_key`, see `core.search.fold`) folds the
  Oromo/English spelling variants of the same sound onto one token, so
  "Chukala" finds "Tulluu Cuqqaalaa".
* **Trigram similarity** catches ordinary typos and partial words, and gives
  the ordering.
* **Literal `icontains`** on the names and on the category and woreda labels,
  so "cave" returns the caves and "Lume" returns what's in Lume.

All three are OR'd. The tokenised phonetic match is AND'd across the query's
own tokens, so "mount chukala" narrows rather than widens.
"""

from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import Q
from django.db.models.functions import Greatest

from core.search import fold

#: Below this, a trigram hit is noise. Matches the portal's original value.
SIMILARITY_THRESHOLD = 0.15


def search(queryset, q: str):
    """Filter and rank `queryset` by the free-text query `q`."""
    q = (q or "").strip()
    if not q:
        return queryset

    queryset = queryset.annotate(
        similarity=Greatest(
            TrigramSimilarity("name_om", q),
            TrigramSimilarity("name_en", q),
            TrigramSimilarity("name_am", q),
        )
    )

    condition = (
        Q(similarity__gt=SIMILARITY_THRESHOLD)
        | Q(name_om__icontains=q)
        | Q(name_en__icontains=q)
        | Q(name_am__icontains=q)
        | Q(alt_names__icontains=q)
        | Q(category__name_en__icontains=q)
        | Q(category__name_om__icontains=q)
        | Q(category__name_am__icontains=q)
    )

    # Every token of the folded query must appear in the folded key, so
    # adding a word narrows the result set the way a reader expects.
    #
    # The woreda is matched on its own folded key rather than on `name_en`.
    # The COD-AB boundaries only carry English names, so a literal match
    # would let "Chukala" find everything in Liban Chukala woreda while
    # "Cuqqaalaa" found nothing there -- the two spellings of one name
    # behaving differently, which is exactly what folding exists to prevent.
    tokens = [t for t in fold(q).split() if t]
    if tokens:
        phonetic = Q()
        woreda_phonetic = Q()
        for token in tokens:
            phonetic &= Q(search_key__contains=token)
            woreda_phonetic &= Q(woreda__search_key__contains=token)
        condition |= phonetic | woreda_phonetic

    return queryset.filter(condition).distinct().order_by("-similarity", "name_en")


def apply_common_filters(queryset, params):
    """Category / woreda / has-photos / bbox, shared by the map and list views."""
    from core.models import ModerationStatus

    category = params.get("category")
    if category:
        queryset = queryset.filter(category__slug=category)

    woreda = params.get("woreda")
    if woreda:
        queryset = queryset.filter(woreda__pcode=woreda)

    if params.get("has_photos") in ("1", "true", "yes"):
        queryset = queryset.filter(
            images__moderation_status=ModerationStatus.APPROVED
        ).distinct()

    bbox = params.get("bbox")
    if bbox:
        try:
            min_lon, min_lat, max_lon, max_lat = (float(v) for v in bbox.split(","))
        except (ValueError, TypeError):
            pass
        else:
            from django.contrib.gis.geos import Polygon

            extent = Polygon.from_bbox((min_lon, min_lat, max_lon, max_lat))
            extent.srid = 4326
            queryset = queryset.filter(geom__within=extent)

    return queryset


def apply_proximity(queryset, params, geom_field="geom"):
    """
    `?near=<lat>,<lon>&radius=<km>` -- sort by distance from the visitor.

    Uses PostGIS `ST_DWithin` through GeoDjango on the geography column, so
    the radius is real metres on the ellipsoid, not degrees.
    """
    near = params.get("near")
    if not near:
        return queryset, False
    try:
        lat, lon = (float(v) for v in near.split(","))
    except (ValueError, TypeError):
        return queryset, False

    from django.contrib.gis.db.models.functions import Distance
    from django.contrib.gis.geos import Point

    origin = Point(lon, lat, srid=4326)
    try:
        radius_km = float(params.get("radius", 50))
    except (TypeError, ValueError):
        radius_km = 50

    queryset = (
        queryset.filter(**{f"{geom_field}__distance_lte": (origin, radius_km * 1000)})
        .annotate(dist=Distance(geom_field, origin))
        .order_by("dist")
    )
    return queryset, True
