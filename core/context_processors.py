from django.conf import settings

from core.i18n_content import LANGUAGES, get_content_lang


def site_meta(request):
    """Global template context: site branding + default map extent."""
    return {
        "SITE_NAME": "East Shewa Tourism Geoportal",
        "SITE_TAGLINE": "Discover tourist attraction sites across East Shewa Zone, Oromia",
        "EAST_SHEWA_BBOX": getattr(settings, "EAST_SHEWA_BBOX", None),
        "CONTENT_LANG": get_content_lang(request),
        "CONTENT_LANGUAGES": LANGUAGES,
    }
