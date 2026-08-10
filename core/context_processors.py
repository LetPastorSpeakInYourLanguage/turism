from django.conf import settings


def site_meta(request):
    """Global template context: site branding + default map extent."""
    return {
        "SITE_NAME": "East Shewa Tourism Geoportal",
        "SITE_TAGLINE": "Discover tourist attraction sites across East Shewa Zone, Oromia",
        "EAST_SHEWA_BBOX": getattr(settings, "EAST_SHEWA_BBOX", None),
    }
