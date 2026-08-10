"""
The upload -> CRS -> field-map -> validate -> preview -> commit pipeline's
persistence layer. Nothing here writes to Site/Facility/Feature directly;
`ingest.services` does that once a batch is committed, so a bad import can
always be inspected (and rolled back) before it touches published data.
"""

from django.conf import settings
from django.contrib.gis.db import models as gis_models
from django.db import models


class SourceFormat(models.TextChoices):
    SHAPEFILE_ZIP = "shp_zip", "Zipped Shapefile"
    GEOJSON = "geojson", "GeoJSON"
    KML = "kml", "KML"
    GPX = "gpx", "GPX"
    CSV = "csv", "CSV"
    XLSX = "xlsx", "Excel (.xlsx)"


class ImportTarget(models.TextChoices):
    SITE = "site", "Tourist attraction sites"
    FACILITY = "facility", "Facilities"
    LAYER = "layer", "Generic layer (roads, land use, ...)"
    ADMIN_BOUNDARY = "admin_boundary", "Admin boundaries"


class BatchStatus(models.TextChoices):
    UPLOADED = "uploaded", "Uploaded"
    CRS_PENDING = "crs_pending", "Awaiting CRS confirmation"
    MAPPING = "mapping", "Awaiting field mapping"
    VALIDATED = "validated", "Validated / ready to commit"
    COMMITTED = "committed", "Committed"
    FAILED = "failed", "Failed"


def upload_to(instance, filename):
    return f"uploads/{instance.created_at:%Y/%m}/{filename}" if instance.created_at else f"uploads/{filename}"


class UploadBatch(models.Model):
    file = models.FileField(upload_to="uploads/%Y/%m/")
    original_name = models.CharField(max_length=500)
    format = models.CharField(max_length=20, choices=SourceFormat.choices)
    target = models.CharField(max_length=20, choices=ImportTarget.choices)

    detected_srid = models.PositiveIntegerField(null=True, blank=True)
    chosen_srid = models.PositiveIntegerField(null=True, blank=True)
    detected_extent = models.JSONField(null=True, blank=True, help_text="[xmin, ymin, xmax, ymax]")

    status = models.CharField(max_length=20, choices=BatchStatus.choices, default=BatchStatus.UPLOADED)
    field_map = models.JSONField(
        default=dict, blank=True, help_text="{'source_column': 'target_field', ...}"
    )
    report = models.JSONField(default=dict, blank=True, help_text="Row counts, warnings, errors.")
    error_message = models.TextField(blank=True)

    layer_name = models.CharField(
        max_length=200,
        blank=True,
        help_text="Used when target=layer: the name of the Layer to create/append to.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    source = models.ForeignKey(
        "tourism.DataSource", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.original_name} ({self.get_status_display()})"


class FeatureAction(models.TextChoices):
    CREATE = "create", "Create new"
    UPDATE = "update", "Update existing"
    SKIP = "skip", "Skip"


class StagedFeature(models.Model):
    """One parsed row/feature awaiting review before it becomes real data."""

    batch = models.ForeignKey(UploadBatch, on_delete=models.CASCADE, related_name="staged_features")
    row_index = models.PositiveIntegerField()
    raw_properties = models.JSONField(default=dict)
    mapped_properties = models.JSONField(default=dict, blank=True)
    geom = gis_models.GeometryField(srid=4326, null=True, blank=True)
    geom_original = models.JSONField(
        null=True, blank=True, help_text="Raw coordinates before reprojection, for auditing."
    )

    validation_errors = models.JSONField(default=list, blank=True)
    is_duplicate_of = models.PositiveIntegerField(
        null=True, blank=True, help_text="PK of the existing Site/Facility this looks like a duplicate of."
    )
    action = models.CharField(max_length=10, choices=FeatureAction.choices, default=FeatureAction.CREATE)
    included = models.BooleanField(default=True)

    committed_object_id = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["row_index"]
        indexes = [models.Index(fields=["batch", "row_index"])]

    def __str__(self) -> str:
        return f"Batch {self.batch_id} row {self.row_index}"

    @property
    def is_valid(self) -> bool:
        return not self.validation_errors

    @property
    def preview_name(self) -> str:
        p = self.mapped_properties or {}
        return p.get("name_om") or p.get("name_en") or p.get("label") or "—"
