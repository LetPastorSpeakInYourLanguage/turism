"""
Backfill the two fields 0004 added that must not start empty.

`SiteImage.moderation_status` defaults to `pending` because that's the right
default for the only path that will create images from now on -- visitor
uploads. Every image that already exists, though, came from the field survey
or from staff, and pending would make all of them vanish from the portal at
once. So: everything already in the table is approved, official, and stays
visible.

`Site.search_key` is derived, and derived columns are only correct if they're
computed for existing rows too.
"""

from django.db import migrations

from core.search import fold_all


def backfill(apps, schema_editor):
    SiteImage = apps.get_model("tourism", "SiteImage")
    SiteImage.objects.update(moderation_status="approved", source="official")

    Site = apps.get_model("tourism", "Site")
    updates = []
    for site in Site.objects.only("pk", "name_om", "name_am", "name_en", "alt_names"):
        site.search_key = fold_all(
            site.name_om, site.name_am, site.name_en, site.alt_names or []
        )
        updates.append(site)
    if updates:
        Site.objects.bulk_update(updates, ["search_key"], batch_size=500)


def unbackfill(apps, schema_editor):
    # Nothing to undo: 0004 reversing drops both columns outright.
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("tourism", "0004_siteattribute_site_search_key_siteimage_contributor_and_more"),
    ]

    operations = [
        migrations.RunPython(backfill, unbackfill),
    ]
