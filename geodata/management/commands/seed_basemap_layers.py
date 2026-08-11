"""
Seed the drawn linework the paper basemap needs: lakes, rivers, roads, towns.

These land in `geodata.Layer` / `geodata.Feature` -- the generic container
that exists precisely so "let me add any shapefile through the web app"
needs no schema change. The geometry here is a simplified hand-traced
outline good enough to read as a survey plate at zone scale; when a proper
OSM or EthioGIS extract is loaded through `/manage/upload/` into layers of
the same slugs, this seed is superseded and can be deleted.

Idempotent: re-running replaces each layer's features in place.

    python manage.py seed_basemap_layers
"""

from django.contrib.gis.geos import LineString, Point, Polygon
from django.core.management.base import BaseCommand
from django.db import transaction

from geodata.models import Feature, Layer

# Rings are [lat, lon] the way the survey documents record them; converted
# to GeoJSON's [lon, lat] on the way in.
LAKES = [
    ("Haroo Dambal", "Lake Ziway", [
        (8.05, 38.75), (8.02, 38.80), (7.98, 38.83), (7.93, 38.84), (7.88, 38.82),
        (7.84, 38.78), (7.83, 38.73), (7.85, 38.69), (7.89, 38.67), (7.94, 38.66),
        (7.99, 38.68), (8.03, 38.71)]),
    ("Haroo Koka", "Lake Koka", [
        (8.48, 39.03), (8.45, 39.07), (8.41, 39.09), (8.38, 39.06), (8.36, 39.02),
        (8.33, 38.99), (8.34, 38.96), (8.38, 38.95), (8.42, 38.97), (8.45, 38.99)]),
    ("Hara Laggaannoo", "Lake Langano", [
        (7.70, 38.75), (7.68, 38.81), (7.63, 38.84), (7.58, 38.83), (7.53, 38.79),
        (7.51, 38.74), (7.55, 38.71), (7.61, 38.71), (7.66, 38.72)]),
    ("Hara Abijaataa", "Lake Abijatta", [
        (7.70, 38.60), (7.68, 38.64), (7.63, 38.66), (7.58, 38.64), (7.55, 38.60),
        (7.56, 38.56), (7.61, 38.54), (7.66, 38.56)]),
    ("Hara Basaqaa", "Lake Beseka", [
        (8.92, 39.85), (8.91, 39.89), (8.87, 39.91), (8.84, 39.88), (8.85, 39.84),
        (8.89, 39.83)]),
]

RIVERS = [
    ("Awash", [
        (8.90, 38.55), (8.75, 38.70), (8.60, 38.86), (8.48, 38.96), (8.40, 39.02),
        (8.44, 39.14), (8.58, 39.32), (8.72, 39.52), (8.85, 39.75), (8.96, 40.05)]),
]

ROADS = [
    ("A1", [(9.05, 38.72), (8.90, 38.82), (8.77, 38.90), (8.75, 38.98), (8.62, 39.06),
            (8.58, 39.14), (8.54, 39.27)]),
    ("A1", [(8.54, 39.27), (8.62, 39.44), (8.72, 39.58), (8.84, 39.74), (8.94, 39.94)]),
    ("A7", [(8.58, 39.14), (8.42, 39.00), (8.30, 38.94), (8.15, 38.83), (8.02, 38.76),
            (7.93, 38.72), (7.78, 38.70), (7.62, 38.68), (7.50, 38.62)]),
    ("R", [(8.75, 38.98), (8.82, 39.06), (8.90, 39.09), (8.95, 39.10), (9.02, 39.16)]),
    ("R", [(8.54, 38.89), (8.62, 38.94), (8.70, 38.92), (8.77, 38.90)]),
]

TOWNS = [
    ("Bishoftu", 8.75, 38.98, 1), ("Adama", 8.54, 39.27, 1),
    ("Batu (Ziway)", 7.93, 38.72, 1), ("Mojo", 8.58, 39.14, 2),
    ("Meki", 8.15, 38.83, 2), ("Chafe Donsa", 8.95, 39.10, 2),
    ("Metehara", 8.90, 39.92, 2), ("Dukem", 8.77, 38.90, 3),
    ("Alem Tena", 8.30, 38.94, 3), ("Bulbula", 7.68, 38.70, 3),
]


class Command(BaseCommand):
    help = "Seed the lakes/rivers/roads/towns layers the paper basemap draws."

    @transaction.atomic
    def handle(self, *args, **options):
        self._layer("lakes", "Lakes", Layer.GeomType.POLYGON, self._lakes)
        self._layer("rivers", "Rivers", Layer.GeomType.LINE, self._rivers)
        self._layer("roads", "Roads", Layer.GeomType.LINE, self._roads)
        self._layer("towns", "Towns", Layer.GeomType.POINT, self._towns)

    def _layer(self, slug, name, geom_type, build):
        layer, _ = Layer.objects.update_or_create(
            slug=slug,
            defaults={"name": name, "geom_type": geom_type, "is_public": True,
                      "description": "Seeded basemap linework — replace via the ingest pipeline."},
        )
        layer.features.all().delete()
        count = build(layer)
        layer.refresh_feature_count()
        self.stdout.write(self.style.SUCCESS(f"  {slug}: {count} features"))

    def _lakes(self, layer):
        for name_om, name_en, ring in LAKES:
            Feature.objects.create(
                layer=layer,
                geom=Polygon([(lon, lat) for lat, lon in ring] + [(ring[0][1], ring[0][0])]),
                label=name_en,
                properties={"name_om": name_om, "name_en": name_en, "kind": "lake"},
            )
        return len(LAKES)

    def _rivers(self, layer):
        for name, line in RIVERS:
            Feature.objects.create(
                layer=layer,
                geom=LineString([(lon, lat) for lat, lon in line]),
                label=name,
                properties={"name": name, "kind": "river"},
            )
        return len(RIVERS)

    def _roads(self, layer):
        for ref, line in ROADS:
            Feature.objects.create(
                layer=layer,
                geom=LineString([(lon, lat) for lat, lon in line]),
                label=ref,
                properties={"ref": ref, "kind": "road"},
            )
        return len(ROADS)

    def _towns(self, layer):
        for name, lat, lon, rank in TOWNS:
            Feature.objects.create(
                layer=layer,
                geom=Point(lon, lat, srid=4326),
                label=name,
                properties={"name": name, "rank": rank, "kind": "town"},
            )
        return len(TOWNS)
