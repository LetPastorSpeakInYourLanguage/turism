"""
Public v1 API.

Read endpoints are open. Write endpoints require a signed-in user and go
through the community models' own review rules -- comments publish
immediately, everything factual waits for a moderator.

Authentication is the Django session, shared with `/admin/` and `/manage/`
behind one domain. There is one user table and one login; the Next.js app
just happens to be the surface tourists use.
"""

from django.contrib.gis.db.models.functions import Distance
from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from community.models import (
    Comment,
    CommentImage,
    CommentLike,
    CommentReport,
    CommentStatus,
    EDITABLE_SITE_FIELDS,
)
from core.i18n_content import (
    LANGUAGES,
    _all_ui_strings,
    bulk_translations,
    get_content_lang,
)
from core.models import ModerationStatus
from geodata.models import AdminBoundary
from tourism.models import (
    Category,
    Facility,
    FacilityType,
    ImageSource,
    Site,
    SiteImage,
)

from . import filters, serializers

# ---------------------------------------------------------------------------
# Shared querysets
# ---------------------------------------------------------------------------
APPROVED_IMAGES = Prefetch(
    "images",
    queryset=SiteImage.objects.filter(moderation_status=ModerationStatus.APPROVED),
)


def published_sites():
    """Everything a visitor may see. Includes sites with no coordinates --
    they belong in search and in lists, just not on the map."""
    return (
        Site.objects.filter(status="published")
        .select_related("category", "woreda")
        .prefetch_related(APPROVED_IMAGES)
    )


def mapped_sites():
    return published_sites().filter(geom__isnull=False)


class LangMixin:
    """Puts the request language, and a bulk translation cache for it, into
    serializer context so no serializer issues a per-object query."""

    translated_fields = ("name",)

    def get_lang(self):
        return get_content_lang(self.request)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["lang"] = self.get_lang()
        return context


# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------
class SiteFeatureList(LangMixin, ListAPIView):
    """
    `GET /api/v1/sites/` -- the map payload, as a GeoJSON FeatureCollection.

    Unpaginated on purpose: the map draws every marker in view, and this
    dataset is tens to low-hundreds of features. Paginating it would mean
    the client stitching pages together before it could render anything.
    """

    serializer_class = serializers.SiteFeatureSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        # Cached: DRF asks for the queryset once to paginate and the context
        # needs the same rows to prefetch translations. Evaluating twice would
        # double every map request.
        if getattr(self, "_queryset_cache", None) is not None:
            return self._queryset_cache

        qs = mapped_sites().annotate(
            photo_count=Count(
                "images",
                filter=Q(images__moderation_status=ModerationStatus.APPROVED),
                distinct=True,
            )
        )
        qs = filters.apply_common_filters(qs, self.request.query_params)
        q = self.request.query_params.get("q")
        if q:
            qs = filters.search(qs, q)
        qs, _ = filters.apply_proximity(qs, self.request.query_params)

        self._queryset_cache = list(qs)
        return self._queryset_cache

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["translations"] = bulk_translations(
            self.get_queryset(), ["name"], context["lang"]
        )
        return context


class SiteSearchList(LangMixin, ListAPIView):
    """
    `GET /api/v1/sites/search/` -- the flat list behind the search dropdown
    and the crawlable list under the map.

    Unlike the map endpoint this **includes sites with no coordinates**, so a
    register entry that is only a name is still findable and can carry its
    "help us find it — drop a pin" invitation.
    """

    serializer_class = serializers.SiteListSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = published_sites().annotate(
            photo_count=Count(
                "images",
                filter=Q(images__moderation_status=ModerationStatus.APPROVED),
                distinct=True,
            )
        )
        qs = filters.apply_common_filters(qs, self.request.query_params)
        q = self.request.query_params.get("q")
        if q:
            qs = filters.search(qs, q)
        return qs


class SiteDetail(LangMixin, APIView):
    """`GET /api/v1/sites/<slug>/` -- everything the detail page renders."""

    permission_classes = [AllowAny]

    def get(self, request, slug):
        site = get_object_or_404(
            published_sites().prefetch_related("attributes"), slug=slug
        )
        lang = get_content_lang(request)
        context = {
            "request": request,
            "lang": lang,
            "translations": bulk_translations(
                [site], ["name", "description", "history"], lang
            ),
        }

        site.completeness_value = site.completeness()
        data = serializers.SiteDetailSerializer(site, context=context).data

        nearby_facilities = []
        nearby_sites = []
        if site.geom:
            facilities = (
                Facility.objects.filter(
                    status="published", geom__distance_lte=(site.geom, 10000)
                )
                .select_related("type")
                .annotate(dist=Distance("geom", site.geom))
                .order_by("dist")[:12]
            )
            nearby_facilities = serializers.NearbyFacilitySerializer(
                facilities, many=True, context=context
            ).data

            others = (
                mapped_sites()
                .exclude(pk=site.pk)
                .filter(geom__distance_lte=(site.geom, 20000))
                .annotate(dist=Distance("geom", site.geom), photo_count=Count("images"))
                .order_by("dist")[:6]
            )
            nearby_sites = serializers.SiteListSerializer(
                others, many=True, context=context
            ).data

        data["nearby_facilities"] = nearby_facilities
        data["nearby_sites"] = nearby_sites
        data["editable_fields"] = [
            {"field": key, "label": label} for key, label in EDITABLE_SITE_FIELDS.items()
        ]
        return Response(data)


# ---------------------------------------------------------------------------
# Facilities
# ---------------------------------------------------------------------------
class FacilityFeatureList(LangMixin, ListAPIView):
    serializer_class = serializers.FacilityFeatureSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        qs = Facility.objects.filter(status="published").select_related("type")

        ftype = self.request.query_params.get("type")
        if ftype:
            qs = qs.filter(type__slug=ftype)
        group = self.request.query_params.get("group")
        if group:
            qs = qs.filter(type__group=group)
        woreda = self.request.query_params.get("woreda")
        if woreda:
            qs = qs.filter(woreda__pcode=woreda)

        near_slug = self.request.query_params.get("near_site")
        if near_slug:
            site = Site.objects.filter(slug=near_slug, geom__isnull=False).first()
            if site:
                qs = (
                    qs.filter(geom__distance_lte=(site.geom, 10000))
                    .annotate(dist=Distance("geom", site.geom))
                    .order_by("dist")
                )
        qs, _ = filters.apply_proximity(qs, self.request.query_params)
        return qs


# ---------------------------------------------------------------------------
# Taxonomy, strings, basemap
# ---------------------------------------------------------------------------
@api_view(["GET"])
@permission_classes([AllowAny])
def taxonomy(request):
    """
    One request for everything the app's chrome needs: categories with live
    site counts, facility types, woredas, and the language list. Saves the
    client four round-trips before it can draw its first filter chip.
    """
    lang = get_content_lang(request)
    context = {"request": request, "lang": lang}

    counts = dict(
        Site.objects.filter(status="published")
        .values_list("category__slug")
        .annotate(n=Count("id"))
        .values_list("category__slug", "n")
    )

    categories = serializers.CategorySerializer(
        Category.objects.all(), many=True, context=context
    ).data
    for row in categories:
        row["site_count"] = counts.get(row["slug"], 0)

    return Response(
        {
            "categories": categories,
            "facility_types": serializers.FacilityTypeSerializer(
                FacilityType.objects.all(), many=True, context=context
            ).data,
            "woredas": serializers.WoredaSerializer(
                AdminBoundary.objects.filter(level="woreda").order_by("name_en"),
                many=True,
                context=context,
            ).data,
            "languages": [
                {"code": code, "native": native, "dir": "rtl" if code == "ar" else "ltr"}
                for code, native in LANGUAGES
            ],
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def ui_strings(request):
    """`GET /api/v1/strings/?lang=` -- the `UIString` table, resolved.

    Keeps the nine-language chrome in the database where the rest of the
    translation pipeline already lives, rather than duplicating it into the
    Next.js bundle where `translate_content` couldn't reach it."""
    lang = get_content_lang(request)
    rows = _all_ui_strings()
    return Response(
        {
            "lang": lang,
            "strings": {k: (v.get(lang) or v.get("en") or k) for k, v in rows.items()},
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def basemap(request):
    """
    The paper survey plate, drawn from our own PostGIS -- no tile provider.

    Returns the zone outline, woreda polygons, and any public `Layer`
    (lakes, rivers, roads) as GeoJSON. At this data volume that is cheaper
    than a tile request, needs no API key, and means the map's linework is
    the same data the analysis tools run on.
    """
    import json

    from geodata.models import Feature, Layer

    def ring(boundary):
        return json.loads(boundary.geom.simplify(0.002, preserve_topology=True).geojson)

    zone = AdminBoundary.objects.filter(level="zone").first()
    woredas = AdminBoundary.objects.filter(level="woreda")

    layers = {}
    for layer in Layer.objects.filter(is_public=True):
        layers[layer.slug] = {
            "name": layer.name,
            "geom_type": layer.geom_type,
            "style": layer.style,
            "features": [
                {
                    "type": "Feature",
                    "geometry": json.loads(f.geom.geojson),
                    "properties": {"label": f.label, **(f.properties or {})},
                }
                for f in Feature.objects.filter(layer=layer)
            ],
        }

    return Response(
        {
            "bounds": {"minLat": 7.45, "maxLat": 9.10, "minLon": 38.45, "maxLon": 40.10},
            "zone": ring(zone) if zone else None,
            "woredas": [
                {
                    "pcode": w.pcode,
                    "name": w.name_en,
                    "name_om": w.name_om,
                    "geometry": ring(w),
                }
                for w in woredas
            ],
            "layers": layers,
        }
    )


# ---------------------------------------------------------------------------
# Downloads -- ported from the retired portal app, unchanged in behaviour
# ---------------------------------------------------------------------------
@api_view(["GET"])
@permission_classes([AllowAny])
def site_geojson_download(request, slug):
    import json

    from django.http import JsonResponse

    site = get_object_or_404(Site, slug=slug, status="published", geom__isnull=False)
    response = JsonResponse(
        {
            "type": "Feature",
            "geometry": json.loads(site.geom.geojson),
            "properties": {
                "name": site.display_name,
                "category": site.category.name_en if site.category else "",
            },
        }
    )
    response["Content-Disposition"] = f'attachment; filename="{site.slug}.geojson"'
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
def site_gpx_download(request, slug):
    from xml.sax.saxutils import escape

    from django.http import HttpResponse

    site = get_object_or_404(Site, slug=slug, status="published", geom__isnull=False)
    gpx = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<gpx version="1.1" creator="East Shewa Tourism" '
        'xmlns="http://www.topografix.com/GPX/1/1">\n'
        f'  <wpt lat="{site.geom.y}" lon="{site.geom.x}">\n'
        f"    <name>{escape(site.display_name)}</name>\n"
        "  </wpt>\n"
        "</gpx>"
    )
    response = HttpResponse(gpx, content_type="application/gpx+xml")
    response["Content-Disposition"] = f'attachment; filename="{site.slug}.gpx"'
    return response


# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------
class SiteComments(APIView):
    """`GET` is open; `POST` needs a signed-in user."""

    permission_classes = [AllowAny]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return super().get_permissions()

    def get(self, request, slug):
        site = get_object_or_404(Site, slug=slug, status="published")
        comments = (
            site.comments.select_related("author", "author__profile")
            .prefetch_related("images", "likes")
            .annotate(n_likes=Count("likes"))
        )
        data = serializers.CommentSerializer(
            comments, many=True, context={"request": request}
        ).data
        return Response({"count": len(data), "results": data})

    def post(self, request, slug):
        site = get_object_or_404(Site, slug=slug, status="published")
        serializer = serializers.CommentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        comment = Comment.objects.create(
            site=site, author=request.user, body=serializer.validated_data["body"]
        )
        for index, image in enumerate(request.FILES.getlist("images")[:4]):
            CommentImage.objects.create(comment=comment, image=image, order=index)

        return Response(
            serializers.CommentSerializer(comment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


@api_view(["POST", "DELETE"])
@permission_classes([IsAuthenticated])
def comment_like(request, pk):
    comment = get_object_or_404(Comment, pk=pk, status=CommentStatus.VISIBLE)
    if request.method == "POST":
        CommentLike.objects.get_or_create(comment=comment, user=request.user)
    else:
        CommentLike.objects.filter(comment=comment, user=request.user).delete()
    return Response({"like_count": comment.likes.count()})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def comment_report(request, pk):
    comment = get_object_or_404(Comment, pk=pk)
    CommentReport.objects.get_or_create(
        comment=comment,
        reporter=request.user,
        defaults={
            "reason": request.data.get("reason", CommentReport.Reason.OTHER),
            "detail": request.data.get("detail", ""),
        },
    )
    return Response({"reported": True}, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Contribution
# ---------------------------------------------------------------------------
class SitePhotoUpload(APIView):
    """
    `POST /api/v1/sites/<slug>/photos/` -- multipart, up to 8 at a time.

    Lands as `pending`: a visitor photo is not part of the record until a
    moderator says so. The contributor sees their own pending photo in
    `/me/contributions` and nowhere else.
    """

    permission_classes = [IsAuthenticated]
    MAX_PER_UPLOAD = 8

    def post(self, request, slug):
        site = get_object_or_404(Site, slug=slug, status="published")
        files = request.FILES.getlist("photos")[: self.MAX_PER_UPLOAD]
        if not files:
            return Response(
                {"detail": "No photos were attached."}, status=status.HTTP_400_BAD_REQUEST
            )

        captions = request.data.getlist("captions") if hasattr(request.data, "getlist") else []
        created = [
            SiteImage.objects.create(
                site=site,
                image=f,
                caption_en=captions[i] if i < len(captions) else "",
                source=ImageSource.VISITOR,
                contributor=request.user,
                moderation_status=ModerationStatus.PENDING,
                created_by=request.user,
            )
            for i, f in enumerate(files)
        ]
        return Response(
            {
                "submitted": len(created),
                "detail": "Thank you — your photos will appear once a moderator approves them.",
            },
            status=status.HTTP_201_CREATED,
        )


class SuggestionCreate(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = serializers.SuggestionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        suggestion = serializer.save(submitted_by=request.user)
        return Response(
            serializers.MySuggestionSerializer(suggestion).data,
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# The signed-in user
# ---------------------------------------------------------------------------
def _me_payload(request, profile):
    return {
        "authenticated": True,
        "username": request.user.username,
        "email": request.user.email,
        "name": profile.name,
        "initials": profile.initials,
        "home_town": profile.home_town,
        "preferred_lang": profile.preferred_lang,
        "is_staff": request.user.is_staff,
        "email_verified": profile.email_verified,
        "avatar": request.build_absolute_uri(profile.avatar.url) if profile.avatar else None,
        "counts": profile.contribution_counts(),
    }


@api_view(["GET", "PATCH"])
@permission_classes([AllowAny])
def me(request):
    if not request.user.is_authenticated:
        if request.method == "PATCH":
            return Response(status=status.HTTP_401_UNAUTHORIZED)
        return Response({"authenticated": False})

    profile = request.user.profile

    if request.method == "PATCH":
        if "display_name" in request.data:
            profile.display_name = str(request.data.get("display_name") or "").strip()[:80]
        if "home_town" in request.data:
            profile.home_town = str(request.data.get("home_town") or "").strip()[:120]
        profile.save(update_fields=["display_name", "home_town"])

    return Response(_me_payload(request, profile))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_contributions(request):
    """Everything this user has submitted, with where it got to."""
    photos = (
        SiteImage.objects.filter(contributor=request.user)
        .select_related("site")
        .order_by("-created_at")
    )
    suggestions = request.user.suggestions.select_related(
        "target_site", "target_facility", "created_site"
    )
    comments = (
        Comment.objects.filter(author=request.user)
        .select_related("site")
        .order_by("-created_at")
    )

    return Response(
        {
            "photos": [
                {
                    "id": p.id,
                    "site": p.site.display_name,
                    "site_slug": p.site.slug,
                    "url": request.build_absolute_uri(p.image.url),
                    "status": p.moderation_status,
                    "review_note": p.review_note,
                    "created_at": p.created_at,
                }
                for p in photos
            ],
            "suggestions": serializers.MySuggestionSerializer(suggestions, many=True).data,
            "comments": [
                {
                    "id": c.id,
                    "site": c.site.display_name,
                    "site_slug": c.site.slug,
                    "body": c.body if c.is_visible else "",
                    "removed": not c.is_visible,
                    "removed_reason": c.removed_reason,
                    "created_at": c.created_at,
                }
                for c in comments
            ],
        }
    )
