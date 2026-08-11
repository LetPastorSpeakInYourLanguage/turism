"""
What is left of the old server-rendered portal: permanent redirects.

The public site is the Next.js app now. These views exist so that URLs
already indexed by search engines -- which is the whole point of a project
whose stated problem is "limited online visibility" -- keep resolving
instead of 404ing, and so `Site.get_absolute_url()` stays honest.

The GeoJSON/GPX downloads moved under `/api/v1/` rather than disappearing.
"""

from django.shortcuts import get_object_or_404, redirect
from django.views.decorators.http import require_GET

from core.i18n_content import DEFAULT_LANG, LANGUAGE_CODES
from tourism.models import Site


def _lang(request) -> str:
    """Whatever language the visitor last chose, so a redirect doesn't
    silently drop them back into English."""
    lang = request.GET.get("lang") or request.session.get("content_lang") or DEFAULT_LANG
    return lang if lang in LANGUAGE_CODES else DEFAULT_LANG


@require_GET
def explorer(request):
    return redirect(f"/{_lang(request)}/", permanent=True)


@require_GET
def site_detail(request, slug):
    # 404 for a slug that never existed, rather than bouncing a crawler to a
    # page the Next app will also 404 on.
    get_object_or_404(Site, slug=slug)
    return redirect(f"/{_lang(request)}/sites/{slug}/", permanent=True)


@require_GET
def woreda_list(request):
    return redirect(f"/{_lang(request)}/woredas/", permanent=True)


@require_GET
def woreda_detail(request, pcode):
    return redirect(f"/{_lang(request)}/woredas/{pcode}/", permanent=True)


@require_GET
def sites_geojson(request):
    query = request.META.get("QUERY_STRING", "")
    return redirect(f"/api/v1/sites/{'?' + query if query else ''}", permanent=True)


@require_GET
def facilities_geojson(request):
    query = request.META.get("QUERY_STRING", "")
    return redirect(f"/api/v1/facilities/{'?' + query if query else ''}", permanent=True)


@require_GET
def site_geojson_download(request, slug):
    return redirect(f"/api/v1/sites/{slug}/download.geojson", permanent=True)


@require_GET
def site_gpx_download(request, slug):
    return redirect(f"/api/v1/sites/{slug}/download.gpx", permanent=True)


def set_language(request, code):
    """
    Kept because the old language switcher linked here. The Next app puts
    the language in the path, so this now just remembers the choice for
    these redirects and sends the visitor to that language's home.
    """
    if code in LANGUAGE_CODES:
        request.session["content_lang"] = code
    return redirect(f"/{code if code in LANGUAGE_CODES else DEFAULT_LANG}/", permanent=False)
