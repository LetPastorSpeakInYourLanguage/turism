"""
Load the administrative hierarchy (Ethiopia -> Oromia -> East Shewa Zone ->
its 16 admin3 units) from the trimmed HDX COD-AB GeoJSON extracts committed
under data/reference/boundaries/.

Source: HDX "Ethiopia - Subnational Administrative Boundaries" (cod-ab-eth),
admin level 0-3, geojson format, downloaded 2026-08-10. The full country
files are ~1148 admin3 features / tens of MB; what's committed here is
already filtered to Ethiopia (1), Oromia (1), East Shewa Zone (1), and East
Shewa's 16 woredas/towns, via `scripts/fetch_admin_boundaries.py`.

This is a *default* boundary set -- it exists so the app isn't blocked
waiting on the field team's original (attribute-less) shapefiles. If/when
those arrive with usable .dbf/.prj, they can be uploaded through the normal
ingest pipeline (target=admin_boundary) to enrich or replace these records.
"""

import json
from pathlib import Path

from django.conf import settings
from django.contrib.gis.geos import GEOSGeometry, MultiPolygon, Polygon
from django.core.management.base import BaseCommand
from django.db import transaction

from geodata.models import AdminBoundary, AdminLevel

BOUNDARIES_DIR = Path(settings.BASE_DIR) / "data" / "reference" / "boundaries"


def _to_multipolygon(geom: GEOSGeometry) -> MultiPolygon:
    if isinstance(geom, Polygon):
        return MultiPolygon(geom)
    if isinstance(geom, MultiPolygon):
        return geom
    raise ValueError(f"Unexpected geometry type: {geom.geom_type}")


class Command(BaseCommand):
    help = "Load Ethiopia/Oromia/East Shewa Zone/woreda boundaries from the committed HDX COD-AB extract."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing AdminBoundary rows loaded from HDX COD-AB before loading.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            deleted, _ = AdminBoundary.objects.filter(source="HDX COD-AB").delete()
            self.stdout.write(f"Deleted {deleted} existing HDX COD-AB boundaries.")

        with transaction.atomic():
            country = self._load_one(
                "admin0_ethiopia.geojson",
                level=AdminLevel.COUNTRY,
                pcode_field="adm0_pcode",
                name_field="adm0_name",
                parent=None,
            )
            region = self._load_one(
                "admin1_oromia.geojson",
                level=AdminLevel.REGION,
                pcode_field="adm1_pcode",
                name_field="adm1_name",
                parent=country,
            )
            zone = self._load_one(
                "admin2_east_shewa.geojson",
                level=AdminLevel.ZONE,
                pcode_field="adm2_pcode",
                name_field="adm2_name",
                parent=region,
            )
            woredas = self._load_many(
                "admin3_east_shewa_woredas.geojson",
                level=AdminLevel.WOREDA,
                pcode_field="adm3_pcode",
                name_field="adm3_name",
                parent=zone,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Loaded 1 country, 1 region, 1 zone, {len(woredas)} woredas/towns."
            )
        )

    def _read(self, filename):
        path = BOUNDARIES_DIR / filename
        if not path.exists():
            self.stderr.write(self.style.ERROR(f"Missing {path}"))
            return {"features": []}
        with open(path, encoding="utf-8") as f:
            return json.load(f)

    def _upsert(self, props, geom, level, pcode_field, name_field, parent):
        pcode = props[pcode_field]
        name = props[name_field]
        area = props.get("area_sqkm")
        obj, created = AdminBoundary.objects.update_or_create(
            pcode=pcode,
            defaults=dict(
                level=level,
                name_en=name,
                parent=parent,
                geom=_to_multipolygon(geom),
                area_km2=area,
                source="HDX COD-AB",
            ),
        )
        verb = "created" if created else "updated"
        self.stdout.write(f"  {verb}: {name} ({pcode})")
        return obj

    def _load_one(self, filename, level, pcode_field, name_field, parent):
        data = self._read(filename)
        feats = data.get("features", [])
        if not feats:
            self.stderr.write(self.style.WARNING(f"No features in {filename}"))
            return parent
        f = feats[0]
        geom = GEOSGeometry(json.dumps(f["geometry"]), srid=4326)
        return self._upsert(f["properties"], geom, level, pcode_field, name_field, parent)

    def _load_many(self, filename, level, pcode_field, name_field, parent):
        data = self._read(filename)
        out = []
        for f in data.get("features", []):
            geom = GEOSGeometry(json.dumps(f["geometry"]), srid=4326)
            out.append(
                self._upsert(f["properties"], geom, level, pcode_field, name_field, parent)
            )
        return out
