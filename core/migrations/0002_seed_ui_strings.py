# UI chrome strings in English -- the `translate_content` management command
# fills in `translations` for the other languages. English is authoritative
# here (edit text_en, re-run translate_content) since round-tripping through
# machine translation and back would drift.

from django.db import migrations

UI_STRINGS = {
    "nav.explore": "Explore",
    "nav.woredas": "Woredas",
    "nav.language": "Language",
    "home.search_placeholder": "Search sites by name...",
    "home.filter_category": "Category",
    "home.filter_woreda": "Woreda",
    "home.filter_facility_type": "Facility type",
    "home.all_categories": "All categories",
    "home.all_woredas": "All woredas",
    "home.show_facilities": "Show facilities",
    "home.tagline": "Discover tourist attraction sites across East Shewa Zone, Oromia",
    "site.nearby_facilities": "Nearby facilities",
    "site.nearby_sites": "Nearby attractions",
    "site.about": "About",
    "site.location": "Location",
    "site.get_directions": "Get directions",
    "site.download_geojson": "Download GeoJSON",
    "site.download_gpx": "Download GPX",
    "site.woreda": "Woreda",
    "site.category": "Category",
    "site.entrance_fee": "Entrance fee",
    "site.opening_hours": "Opening hours",
    "site.best_season": "Best season",
    "site.contact": "Contact",
    "site.no_description": "No description available yet.",
    "site.photos": "Photos",
    "site.back_to_map": "Back to map",
    "woreda.list_title": "Woredas of East Shewa Zone",
    "woreda.sites_count": "attraction sites",
    "woreda.facilities_count": "facilities",
    "woreda.view": "View",
    "footer.built_for": "Built for the Oromia Tourism Commission by Adama Science and Technology University",
}


def seed(apps, schema_editor):
    UIString = apps.get_model("core", "UIString")
    for key, text_en in UI_STRINGS.items():
        UIString.objects.get_or_create(key=key, defaults={"text_en": text_en})


def unseed(apps, schema_editor):
    UIString = apps.get_model("core", "UIString")
    UIString.objects.filter(key__in=UI_STRINGS.keys()).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed, unseed),
    ]
