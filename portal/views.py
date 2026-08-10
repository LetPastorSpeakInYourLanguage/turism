import json

from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point
from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import Q
from django.db.models.functions import Greatest
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse

from core.i18n_content import get_content_lang, localized
from geodata.models import AdminBoundary
from tourism.models import Category, Facility, FacilityType, Site

SEARCH_SIMILARITY_THRESHOLD = 0.15


def explorer(request):
    categories = Category.objects.all()
    facility_types = FacilityType.objects.all()
    woredas = AdminBoundary.objects.filter(level="woreda").order_by("name_en")
    return render(
        request,
        "portal/explorer.html",
        {
            "categories": categories,
            "facility_types": facility_types,
            "woredas": woredas,
            "q": request.GET.get("q", ""),
        },
    )


def _published_sites():
    return Site.objects.filter(status="published", geom__isnull=False).select_related("category", "woreda")


def search_sites(q):
    if not q or not q.strip():
        return Site.objects.none()
    q = q.strip()
    qs = _published_sites().annotate(
        sim=Greatest(
            TrigramSimilarity("name_om", q),
            TrigramSimilarity("name_en", q),
            TrigramSimilarity("name_am", q),
            TrigramSimilarity("description_om", q),
            TrigramSimilarity("description_en", q),
        )
    ).filter(Q(sim__gt=SEARCH_SIMILARITY_THRESHOLD) | Q(name_om__icontains=q) | Q(name_en__icontains=q) | Q(name_am__icontains=q))

    # alt_names is a small JSON list; a per-row Python check is fine at this scale
    # and correctly handles fuzzy transliteration variants an exact JSON lookup can't.
    # (No select_related here -- Django can't combine .only() with a traversed
    # relation, and this query only needs pk + alt_names.)
    alt_ids = [
        s.pk
        for s in Site.objects.filter(status="published", geom__isnull=False).only("pk", "alt_names")
        if any(q.lower() in (a or "").lower() for a in (s.alt_names or []))
    ]
    if alt_ids:
        qs = (qs | _published_sites().filter(pk__in=alt_ids)).distinct()
    return qs.order_by("-sim")


def sites_geojson(request):
    lang = get_content_lang(request)
    qs = _published_sites()

    q = request.GET.get("q")
    if q:
        qs = search_sites(q)

    category = request.GET.get("category")
    if category:
        qs = qs.filter(category__slug=category)
    woreda = request.GET.get("woreda")
    if woreda:
        qs = qs.filter(woreda__pcode=woreda)

    features = []
    for s in qs:
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(s.geom.geojson),
                "properties": {
                    "slug": s.slug,
                    "name": localized(s, "name", lang),
                    "category": s.category.name_en if s.category else "",
                    "category_slug": s.category.slug if s.category else "",
                    "color": s.category.color if s.category else "#2563eb",
                    "icon": s.category.icon if s.category else "",
                    "url": reverse("portal:site_detail", args=[s.slug]),
                    "primary_image": s.images.filter(is_primary=True).first().image.url
                    if s.images.filter(is_primary=True).exists()
                    else "",
                },
            }
        )
    return JsonResponse({"type": "FeatureCollection", "features": features})


def facilities_geojson(request):
    lang = get_content_lang(request)
    qs = Facility.objects.filter(status="published").select_related("type")

    ftype = request.GET.get("type")
    if ftype:
        qs = qs.filter(type__slug=ftype)
    woreda = request.GET.get("woreda")
    if woreda:
        qs = qs.filter(woreda__pcode=woreda)
    near_slug = request.GET.get("near")
    if near_slug:
        site = Site.objects.filter(slug=near_slug, geom__isnull=False).first()
        if site:
            qs = qs.filter(geom__distance_lte=(site.geom, 10000)).annotate(dist=Distance("geom", site.geom)).order_by("dist")

    features = []
    for f in qs:
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(f.geom.geojson),
                "properties": {
                    "name": localized(f, "name", lang),
                    "type": f.type.name_en if f.type else "",
                    "type_slug": f.type.slug if f.type else "",
                    "color": f.type.color if f.type else "#059669",
                    "phone": f.phone,
                },
            }
        )
    return JsonResponse({"type": "FeatureCollection", "features": features})


def site_detail(request, slug):
    site = get_object_or_404(Site.objects.select_related("category", "woreda"), slug=slug, status="published")
    lang = get_content_lang(request)

    nearby_facilities = []
    if site.geom:
        nearby_facilities = list(
            Facility.objects.filter(status="published", geom__distance_lte=(site.geom, 10000))
            .select_related("type")
            .annotate(dist=Distance("geom", site.geom))
            .order_by("dist")[:12]
        )

    nearby_sites = (
        _published_sites()
        .exclude(pk=site.pk)
        .filter(geom__distance_lte=(site.geom, 20000))
        .annotate(dist=Distance("geom", site.geom))
        .order_by("dist")[:6]
        if site.geom
        else []
    )

    return render(
        request,
        "portal/site_detail.html",
        {
            "site": site,
            "lang": lang,
            "name": localized(site, "name", lang),
            "description": localized(site, "description", lang),
            "images": site.images.all(),
            "nearby_facilities": nearby_facilities,
            "nearby_sites": nearby_sites,
        },
    )


def site_geojson_download(request, slug):
    site = get_object_or_404(Site, slug=slug, status="published")
    feature = {
        "type": "Feature",
        "geometry": json.loads(site.geom.geojson),
        "properties": {"name": site.display_name, "category": site.category.name_en if site.category else ""},
    }
    resp = JsonResponse(feature)
    resp["Content-Disposition"] = f'attachment; filename="{site.slug}.geojson"'
    return resp


def site_gpx_download(request, slug):
    site = get_object_or_404(Site, slug=slug, status="published")
    gpx = f"""<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="East Shewa Tourism Geoportal" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="{site.geom.y}" lon="{site.geom.x}">
    <name>{site.display_name}</name>
  </wpt>
</gpx>"""
    from django.http import HttpResponse

    resp = HttpResponse(gpx, content_type="application/gpx+xml")
    resp["Content-Disposition"] = f'attachment; filename="{site.slug}.gpx"'
    return resp


def woreda_list(request):
    woredas = AdminBoundary.objects.filter(level="woreda").order_by("name_en")
    counts = {
        w.pk: _published_sites().filter(woreda=w).count() for w in woredas
    }
    return render(request, "portal/woreda_list.html", {"woredas": woredas, "counts": counts})


def woreda_detail(request, pcode):
    woreda = get_object_or_404(AdminBoundary, pcode=pcode, level="woreda")
    sites = _published_sites().filter(woreda=woreda)
    facilities = Facility.objects.filter(status="published", woreda=woreda).select_related("type")
    return render(
        request,
        "portal/woreda_detail.html",
        {"woreda": woreda, "sites": sites, "facilities": facilities},
    )


def set_language(request, code):
    from urllib.parse import urlsplit, urlunsplit

    from core.i18n_content import LANGUAGE_CODES

    if code in LANGUAGE_CODES:
        request.session["content_lang"] = code

    nxt = request.META.get("HTTP_REFERER") or reverse("portal:explorer")
    # Strip any `lang` query param from the redirect target -- otherwise a
    # page reached via an explicit ?lang=xx link would override the session
    # value we just set, making the switcher look like it does nothing.
    parts = urlsplit(nxt)
    qs = "&".join(p for p in parts.query.split("&") if p and not p.startswith("lang="))
    return redirect(urlunsplit((parts.scheme, parts.netloc, parts.path, qs, "")))
