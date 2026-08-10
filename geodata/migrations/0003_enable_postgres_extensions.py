# pg_trgm (fuzzy/trigram search -- portal.views.search_sites) and unaccent
# are "trusted" extensions in PostgreSQL 13+, so the app's own DB role can
# create them without needing superuser (unlike PostGIS itself, which this
# project enables via a pre-built template for tests, and via the postgis/
# postgis Docker image's own init scripts for docker-compose). Making this
# a real migration -- rather than the manual `CREATE EXTENSION` run during
# local setup -- means a fresh `migrate` on any deployment target is enough.

from django.contrib.postgres.operations import TrigramExtension, UnaccentExtension
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("geodata", "0002_initial"),
    ]

    operations = [
        TrigramExtension(),
        UnaccentExtension(),
    ]
