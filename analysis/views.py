import json

from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.gis.db.models.functions import Distance
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render

from geodata.models import AdminBoundary
from tourism.models import Facility, FacilityType, Site


@staff_member_required
def coverage_gaps(request):
    """
    Per-woreda facility coverage vs. attraction count -- the decision-support
    view the proposal actually asks for (S3.10): which woredas have tourism
    potential (published sites) but are missing a given kind of supporting
    infrastructure (health, security, fuel, finance, accommodation).
    """
    woredas = AdminBoundary.objects.filter(level="woreda").order_by("name_en")
    groups = [g for g, _ in FacilityType.Group.choices]

    rows = []
    for w in woredas:
        site_count = Site.objects.filter(status="published", woreda=w).count()
        group_counts = {}
        for g in groups:
            group_counts[g] = Facility.objects.filter(status="published", woreda=w, type__group=g).count()
        rows.append(
            {
                "woreda": w,
                "site_count": site_count,
                "group_counts": group_counts,
                "gaps": [g for g in groups if site_count > 0 and group_counts[g] == 0],
            }
        )

    return render(
        request,
        "analysis/coverage_gaps.html",
        {
            "rows": rows,
            "groups": groups,
            "group_labels": dict(FacilityType.Group.choices),
        },
    )


@staff_member_required
def proximity_tool(request):
    sites = Site.objects.filter(status="published", geom__isnull=False).order_by("name_en", "name_om")
    return render(request, "analysis/proximity_tool.html", {"sites": sites})


@staff_member_required
def proximity_data(request, slug):
    site = get_object_or_404(Site, slug=slug, geom__isnull=False)
    try:
        radius_km = float(request.GET.get("radius", 5))
    except ValueError:
        radius_km = 5
    radius_km = max(0.1, min(radius_km, 50))

    facilities = (
        Facility.objects.filter(geom__distance_lte=(site.geom, radius_km * 1000))
        .select_related("type")
        .annotate(dist=Distance("geom", site.geom))
        .order_by("dist")
    )

    by_group = {}
    features = []
    for f in facilities:
        by_group.setdefault(f.type.group, []).append(f)
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(f.geom.geojson),
                "properties": {
                    "name": f.display_name,
                    "type": f.type.name_en,
                    "color": f.type.color,
                    "dist_m": round(f.dist.m),
                },
            }
        )

    summary = {group: len(items) for group, items in by_group.items()}

    return JsonResponse(
        {
            "site": {"name": site.display_name, "lat": site.geom.y, "lon": site.geom.x},
            "radius_km": radius_km,
            "count": len(features),
            "summary": summary,
            "facilities": {"type": "FeatureCollection", "features": features},
        }
    )
