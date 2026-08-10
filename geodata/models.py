"""
Generic spatial layers.

`AdminBoundary` holds the administrative hierarchy (region/zone/woreda),
seeded from HDX COD-AB. `Layer` + `Feature` is the answer to "let me add any
shapefile through the web app": a user-uploaded layer (roads, land use,
whatever OTC wants next) lands here with zero schema changes, and renders on
the map immediately because every `Feature` normalises to one generic
geometry column.
"""

from django.contrib.gis.db import models as gis_models
from django.db import models

from core.models import TimeStampedModel


class AdminLevel(models.TextChoices):
    COUNTRY = "country", "Country"
    REGION = "region", "Region"
    ZONE = "zone", "Zone"
    WOREDA = "woreda", "Woreda"


class AdminBoundary(TimeStampedModel):
    level = models.CharField(max_length=20, choices=AdminLevel.choices)
    name_en = models.CharField(max_length=200)
    name_am = models.CharField(max_length=200, blank=True)
    name_om = models.CharField(max_length=200, blank=True)
    pcode = models.CharField(
        "P-code", max_length=32, unique=True, help_text="Official COD-AB pcode."
    )
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="children"
    )
    geom = gis_models.MultiPolygonField(srid=4326)
    area_km2 = models.FloatField(null=True, blank=True)
    population = models.PositiveIntegerField(null=True, blank=True)
    source = models.CharField(max_length=200, blank=True, default="HDX COD-AB")

    class Meta:
        ordering = ["level", "name_en"]
        verbose_name_plural = "admin boundaries"
        indexes = [models.Index(fields=["level", "pcode"])]

    def __str__(self) -> str:
        return f"{self.name_en} ({self.get_level_display()})"


class Layer(TimeStampedModel):
    """A user-defined spatial layer, e.g. one shapefile upload."""

    class GeomType(models.TextChoices):
        POINT = "point", "Point"
        LINE = "line", "Line"
        POLYGON = "polygon", "Polygon"
        MIXED = "mixed", "Mixed"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    description = models.TextField(blank=True)
    geom_type = models.CharField(max_length=10, choices=GeomType.choices)
    srid_original = models.PositiveIntegerField(
        null=True, blank=True, help_text="CRS the source file was in before reprojection."
    )
    style = models.JSONField(
        default=dict,
        blank=True,
        help_text="Leaflet style: colour, weight, fillOpacity, icon, etc.",
    )
    is_public = models.BooleanField(default=False)
    feature_count = models.PositiveIntegerField(default=0)
    batch = models.ForeignKey(
        "ingest.UploadBatch", null=True, blank=True, on_delete=models.SET_NULL, related_name="layers"
    )

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name

    def refresh_feature_count(self):
        self.feature_count = self.features.count()
        self.save(update_fields=["feature_count"])


class Feature(TimeStampedModel):
    """One record inside a generic `Layer`. Geometry type is layer-defined."""

    layer = models.ForeignKey(Layer, on_delete=models.CASCADE, related_name="features")
    geom = gis_models.GeometryField(srid=4326)
    label = models.CharField(max_length=255, blank=True)
    properties = models.JSONField(default=dict, blank=True)

    class Meta:
        indexes = [models.Index(fields=["layer"])]

    def __str__(self) -> str:
        return self.label or f"Feature #{self.pk}"
