"""Populate the folded name key for boundaries that already exist."""

from django.db import migrations

from core.search import fold_all


def backfill(apps, schema_editor):
    AdminBoundary = apps.get_model("geodata", "AdminBoundary")
    rows = []
    for boundary in AdminBoundary.objects.only("pk", "name_en", "name_om", "name_am"):
        boundary.search_key = fold_all(
            boundary.name_en, boundary.name_om, boundary.name_am
        )
        rows.append(boundary)
    if rows:
        AdminBoundary.objects.bulk_update(rows, ["search_key"], batch_size=500)


class Migration(migrations.Migration):
    dependencies = [("geodata", "0004_adminboundary_search_key")]

    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]
