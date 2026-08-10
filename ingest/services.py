"""
The upload -> CRS -> field-map -> validate -> preview -> commit pipeline.

Deliberately kept as plain functions operating on an UploadBatch rather than
a class hierarchy: each step is a small, testable transformation of
`batch.staged_features`, and the views just call them in sequence.
"""

from __future__ import annotations

import json
import math

import pandas as pd
from django.conf import settings
from django.contrib.gis.gdal import DataSource as GDALDataSource
from django.contrib.gis.geos import GEOSGeometry, MultiPolygon, Point, Polygon
from django.db import transaction

from geodata.models import AdminBoundary, Feature, Layer
from tourism.models import Facility, Site

from .models import BatchStatus, FeatureAction, ImportTarget, SourceFormat, StagedFeature

TABULAR_FORMATS = {SourceFormat.CSV, SourceFormat.XLSX}
VECTOR_FORMATS = {SourceFormat.SHAPEFILE_ZIP, SourceFormat.GEOJSON, SourceFormat.KML, SourceFormat.GPX}

DUPLICATE_DISTANCE_M = 50


class IngestError(Exception):
    pass


# ---------------------------------------------------------------------------
# Step 1: parse the uploaded file into StagedFeature rows
# ---------------------------------------------------------------------------

def parse_batch(batch) -> None:
    batch.staged_features.all().delete()
    fmt = batch.format

    if fmt in VECTOR_FORMATS:
        _parse_vector(batch)
    elif fmt in TABULAR_FORMATS:
        _parse_tabular(batch)
    else:
        raise IngestError(f"Unsupported format: {fmt}")

    batch.status = BatchStatus.MAPPING
    batch.save(update_fields=["status", "detected_srid", "report"])


def _gdal_uri(batch) -> str:
    path = batch.file.path
    if batch.format == SourceFormat.SHAPEFILE_ZIP:
        return "/vsizip/" + path.replace("\\", "/")
    return path


def _parse_vector(batch) -> None:
    uri = _gdal_uri(batch)
    try:
        ds = GDALDataSource(uri)
    except Exception as exc:  # GDAL raises its own exception types
        raise IngestError(f"Could not open {batch.original_name}: {exc}") from exc

    layer = ds[0]
    field_names = list(layer.fields)

    srid = None
    if layer.srs is not None:
        try:
            srid = int(layer.srs.srid) if layer.srs.srid else None
        except Exception:
            srid = None

    staged = []
    for i, feat in enumerate(layer):
        try:
            geom = GEOSGeometry(feat.geom.wkt)
        except Exception:
            geom = None
        props = {}
        for fname in field_names:
            try:
                props[fname] = feat.get(fname)
            except Exception:
                props[fname] = None
        staged.append(
            StagedFeature(
                batch=batch,
                row_index=i,
                raw_properties=props,
                geom_original={"wkt": geom.wkt} if geom else None,
            )
        )
    StagedFeature.objects.bulk_create(staged)

    batch.detected_srid = srid
    batch.report = {
        "tabular": False,
        "columns": field_names,
        "row_count": len(staged),
        "geom_type": layer.geom_type.name if layer.geom_type else None,
        "srid_source": "layer .prj/srs" if srid else None,
    }


def _parse_tabular(batch) -> None:
    path = batch.file.path
    if batch.format == SourceFormat.CSV:
        df = pd.read_csv(path, dtype=str, keep_default_na=False)
    else:
        df = pd.read_excel(path, dtype=str)
        df = df.fillna("")

    columns = list(df.columns)
    staged = []
    for i, row in df.iterrows():
        props = {c: (row[c] if str(row[c]).strip() != "" else None) for c in columns}
        staged.append(StagedFeature(batch=batch, row_index=i, raw_properties=props, geom_original=None))
    StagedFeature.objects.bulk_create(staged)

    batch.detected_srid = None
    batch.report = {"tabular": True, "columns": columns, "row_count": len(staged)}


# ---------------------------------------------------------------------------
# Step 2: field mapping -- turn raw_properties (+ lat/lon columns for
# tabular sources) into mapped_properties and a geometry in *source* units.
# ---------------------------------------------------------------------------

def apply_field_mapping(batch, field_map: dict, lat_col: str | None = None, lon_col: str | None = None) -> None:
    is_tabular = batch.format in TABULAR_FORMATS

    for staged in batch.staged_features.all():
        mapped = {}
        for source_col, target_field in field_map.items():
            if not target_field:
                continue
            value = staged.raw_properties.get(source_col)
            if value is not None and value != "":
                mapped[target_field] = value
        staged.mapped_properties = mapped

        if is_tabular:
            raw_x = staged.raw_properties.get(lon_col)
            raw_y = staged.raw_properties.get(lat_col)
            x, y = _to_float(raw_x), _to_float(raw_y)
            if x is not None and y is not None:
                staged.geom_original = {"x": x, "y": y}
            else:
                staged.geom_original = None
                staged.validation_errors = ["Missing or non-numeric latitude/longitude."]
        staged.save(update_fields=["mapped_properties", "geom_original", "validation_errors"])

    batch.field_map = {**field_map, "lat_column": lat_col, "lon_column": lon_col} if is_tabular else field_map
    batch.status = BatchStatus.CRS_PENDING
    batch.save(update_fields=["field_map", "status"])


def _to_float(value):
    if value in (None, ""):
        return None
    try:
        return float(str(value).strip())
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------------------
# Step 3: CRS -- interpret geom_original's raw numbers under a chosen SRID,
# reproject to 4326, and compute an extent for the preview map.
# ---------------------------------------------------------------------------

def guess_srid(batch) -> int:
    """Best-effort default for the CRS picker, from coordinate magnitude."""
    xs, ys = [], []
    for staged in batch.staged_features.all()[:200]:
        go = staged.geom_original
        if not go:
            continue
        if "x" in go:
            xs.append(go["x"])
            ys.append(go["y"])
        elif "wkt" in go:
            try:
                g = GEOSGeometry(go["wkt"])
                c = g.centroid
                xs.append(c.x)
                ys.append(c.y)
            except Exception:
                continue
    if not xs:
        return batch.detected_srid or 4326
    ax, ay = abs(sum(xs) / len(xs)), abs(sum(ys) / len(ys))
    if ax <= 180 and ay <= 90:
        return 4326
    if 100_000 <= ax <= 900_000 and 700_000 <= ay <= 1_200_000:
        # UTM-zone-37N-shaped numbers. Can't distinguish WGS84 vs Adindan
        # datum from magnitude alone -- WGS84/UTM37N is by far the more
        # common modern choice, so default to it and let the CRS step's
        # extent preview make a wrong pick visible before commit.
        return 32637
    return batch.detected_srid or 4326


def apply_crs(batch, chosen_srid: int) -> dict:
    """Reproject every staged feature to 4326. Returns the resulting extent."""
    xmin = ymin = math.inf
    xmax = ymax = -math.inf
    ok = 0

    for staged in batch.staged_features.all():
        go = staged.geom_original
        if not go:
            continue
        try:
            if "wkt" in go:
                geom = GEOSGeometry(go["wkt"], srid=chosen_srid)
            else:
                geom = Point(go["x"], go["y"], srid=chosen_srid)
            if chosen_srid != 4326:
                geom.transform(4326)
        except Exception as exc:
            staged.validation_errors = list(staged.validation_errors or []) + [f"Reprojection failed: {exc}"]
            staged.save(update_fields=["validation_errors"])
            continue

        staged.geom = geom
        staged.save(update_fields=["geom"])
        ok += 1
        env = geom.extent  # (xmin, ymin, xmax, ymax)
        xmin, ymin = min(xmin, env[0]), min(ymin, env[1])
        xmax, ymax = max(xmax, env[2]), max(ymax, env[3])

    extent = [xmin, ymin, xmax, ymax] if ok else None
    batch.chosen_srid = chosen_srid
    batch.detected_extent = extent
    batch.status = BatchStatus.VALIDATED
    batch.save(update_fields=["chosen_srid", "detected_extent", "status"])
    validate_batch(batch)
    return {"extent": extent, "reprojected": ok}


# ---------------------------------------------------------------------------
# Step 4: validation -- geometry sanity, East Shewa plausibility check,
# required fields, duplicate detection against existing published data.
# ---------------------------------------------------------------------------

def _east_shewa_bbox_poly() -> Polygon:
    xmin, ymin, xmax, ymax = settings.EAST_SHEWA_BBOX
    poly = Polygon.from_bbox((xmin, ymin, xmax, ymax))
    poly.srid = 4326
    return poly


def validate_batch(batch) -> None:
    bbox = _east_shewa_bbox_poly()
    target = batch.target

    for staged in batch.staged_features.all():
        errors = list(staged.validation_errors or [])
        dup_id = None
        action = FeatureAction.CREATE

        if staged.geom is None:
            errors.append("No usable geometry.")
        elif not staged.geom.valid:
            repaired = _try_repair(staged.geom)
            if repaired is not None:
                staged.geom = repaired
                staged.save(update_fields=["geom"])
            else:
                errors.append("Invalid geometry (self-intersection or similar) that couldn't be auto-repaired.")

        if not errors and staged.geom is not None and target in (ImportTarget.SITE, ImportTarget.FACILITY) and not bbox.intersects(staged.geom):
            errors.append("Coordinates fall outside the East Shewa Zone area (check the CRS choice).")

        name = staged.mapped_properties.get("name_om") or staged.mapped_properties.get("name_en")
        if target in (ImportTarget.SITE, ImportTarget.FACILITY) and not name:
            errors.append("No name mapped for this row.")

        if staged.geom is not None and staged.geom.valid and target in (ImportTarget.SITE, ImportTarget.FACILITY):
            dup_id = _find_duplicate(target, staged.geom, name)
            if dup_id:
                action = FeatureAction.UPDATE

        staged.validation_errors = errors
        staged.is_duplicate_of = dup_id
        staged.action = FeatureAction.SKIP if errors else action
        staged.included = not errors
        staged.save(update_fields=["validation_errors", "is_duplicate_of", "action", "included"])

    valid = batch.staged_features.filter(validation_errors=[]).count()
    total = batch.staged_features.count()
    batch.report = {
        **batch.report,
        "validated_at": True,
        "valid_count": valid,
        "invalid_count": total - valid,
        "duplicate_count": batch.staged_features.exclude(is_duplicate_of=None).count(),
    }
    batch.save(update_fields=["report"])


def find_nearby_pairs(model, distance_m: int = DUPLICATE_DISTANCE_M):
    """
    Self-join proximity scan for the QA queue: pairs of existing records of
    the same model within `distance_m` of each other, most likely the same
    real-world place entered twice (e.g. the Batu Fuel/Police station rows
    that share identical coordinates in the source data).
    """
    from django.contrib.gis.db.models.functions import Distance

    seen = set()
    pairs = []
    qs = model.objects.filter(geom__isnull=False).order_by("pk")
    for obj in qs:
        nearby = (
            model.objects.filter(geom__distance_lte=(obj.geom, distance_m))
            .exclude(pk=obj.pk)
            .annotate(dist=Distance("geom", obj.geom))
        )
        for other in nearby:
            key = tuple(sorted((obj.pk, other.pk)))
            if key in seen:
                continue
            seen.add(key)
            pairs.append((obj, other, other.dist.m))
    return pairs


def _try_repair(geom):
    """
    buffer(0) is the standard GEOS trick for fixing minor topology defects
    (self-intersecting rings, etc.) in polygon data -- exactly what shows up
    in the real East Shewa woreda shapefile. Only used for polygons; returns
    None (i.e. "couldn't repair, keep it flagged") for anything else invalid.
    """
    if geom.geom_type not in ("Polygon", "MultiPolygon"):
        return None
    try:
        repaired = geom.buffer(0)
    except Exception:
        return None
    if repaired.empty or not repaired.valid:
        return None
    repaired.srid = geom.srid
    return repaired


def _find_duplicate(target: str, geom, name: str | None):
    model = Site if target == ImportTarget.SITE else Facility
    qs = model.objects.filter(geom__distance_lte=(geom, DUPLICATE_DISTANCE_M))
    match = qs.first()
    return match.pk if match else None


# ---------------------------------------------------------------------------
# Step 5: commit -- write staged, validated rows into real tables.
# ---------------------------------------------------------------------------

def commit_batch(batch, user=None) -> dict:
    created = updated = skipped = 0

    with transaction.atomic():
        if batch.target == ImportTarget.LAYER:
            layer, _ = Layer.objects.get_or_create(
                slug=_slugify(batch.layer_name or batch.original_name),
                defaults=dict(
                    name=batch.layer_name or batch.original_name,
                    geom_type=_layer_geom_type(batch),
                    srid_original=batch.chosen_srid,
                    batch=batch,
                ),
            )

        for staged in batch.staged_features.filter(included=True).exclude(action=FeatureAction.SKIP):
            if batch.target == ImportTarget.SITE:
                obj, is_new = _commit_site(batch, staged)
            elif batch.target == ImportTarget.FACILITY:
                obj, is_new = _commit_facility(batch, staged)
            elif batch.target == ImportTarget.LAYER:
                obj, is_new = _commit_feature(layer, staged), True
            elif batch.target == ImportTarget.ADMIN_BOUNDARY:
                obj, is_new = _commit_boundary(batch, staged)
            else:
                continue

            staged.committed_object_id = obj.pk
            staged.save(update_fields=["committed_object_id"])
            created += is_new
            updated += not is_new

        skipped = batch.staged_features.filter(action=FeatureAction.SKIP).count()
        if batch.target == ImportTarget.LAYER:
            layer.refresh_feature_count()

        batch.status = BatchStatus.COMMITTED
        batch.report = {**batch.report, "committed_created": created, "committed_updated": updated, "committed_skipped": skipped}
        batch.save(update_fields=["status", "report"])

    return {"created": created, "updated": updated, "skipped": skipped}


def _commit_site(batch, staged):
    p = staged.mapped_properties
    defaults = dict(
        name_om=p.get("name_om", ""),
        name_en=p.get("name_en", ""),
        name_am=p.get("name_am", ""),
        geom=staged.geom,
        kebele_ganda=p.get("kebele_ganda", ""),
        nearest_town=p.get("nearest_town", ""),
        elevation_m=_to_float(p.get("elevation_m")),
        description_om=p.get("description_om", ""),
        description_en=p.get("description_en", ""),
        contact_name=p.get("contact_name", ""),
        contact_phone=p.get("contact_phone", ""),
        collected_by=p.get("collected_by", ""),
        source=batch.source,
        coordinate_confidence="gps",
    )
    if staged.is_duplicate_of:
        obj = Site.objects.get(pk=staged.is_duplicate_of)
        for k, v in defaults.items():
            if v:
                setattr(obj, k, v)
        obj.save()
        return obj, False
    obj = Site.objects.create(**{k: v for k, v in defaults.items() if v not in (None, "")})
    return obj, True


def _commit_facility(batch, staged):
    p = staged.mapped_properties
    from tourism.models import FacilityType

    default_type, _ = FacilityType.objects.get_or_create(
        name_en="Uncategorised", defaults=dict(name_om="Uncategorised", group="other")
    )
    defaults = dict(
        name_om=p.get("name_om", ""),
        name_en=p.get("name_en", ""),
        name_am=p.get("name_am", ""),
        geom=staged.geom,
        town=p.get("town", ""),
        phone=p.get("phone", ""),
        notes=p.get("notes", ""),
        collected_by=p.get("collected_by", ""),
        source=batch.source,
        coordinate_confidence="gps",
        type=default_type,
    )
    if staged.is_duplicate_of:
        obj = Facility.objects.get(pk=staged.is_duplicate_of)
        for k, v in defaults.items():
            if v:
                setattr(obj, k, v)
        obj.save()
        return obj, False
    obj = Facility.objects.create(**{k: v for k, v in defaults.items() if v not in (None, "")})
    return obj, True


def _commit_feature(layer, staged):
    p = staged.mapped_properties
    label = p.get("label") or next(iter(staged.raw_properties.values()), "")
    return Feature.objects.create(
        layer=layer, geom=staged.geom, label=str(label)[:255] if label else "",
        properties=staged.raw_properties,
    )


def _commit_boundary(batch, staged):
    p = staged.mapped_properties
    geom = staged.geom
    if isinstance(geom, Polygon):
        geom = MultiPolygon(geom)
    pcode = p.get("pcode") or f"local-{batch.pk}-{staged.row_index}"
    obj, created = AdminBoundary.objects.update_or_create(
        pcode=pcode,
        defaults=dict(
            level=batch.report.get("admin_level", "woreda"),
            name_en=p.get("name_en", ""),
            geom=geom,
            area_km2=_to_float(p.get("area_km2")),
            source=f"Ingest batch #{batch.pk}: {batch.original_name}",
        ),
    )
    return obj, created


def _layer_geom_type(batch) -> str:
    gt = (batch.report or {}).get("geom_type") or ""
    gt = gt.lower()
    if "point" in gt:
        return Layer.GeomType.POINT
    if "line" in gt:
        return Layer.GeomType.LINE
    if "polygon" in gt:
        return Layer.GeomType.POLYGON
    return Layer.GeomType.MIXED


def _slugify(value: str) -> str:
    from django.utils.text import slugify

    base = slugify(value) or "layer"
    slug = base
    n = 1
    while Layer.objects.filter(slug=slug).exists():
        n += 1
        slug = f"{base}-{n}"
    return slug


def batch_features_geojson(batch) -> dict:
    features = []
    for staged in batch.staged_features.all():
        if staged.geom is None:
            continue
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(staged.geom.geojson),
                "properties": {
                    "id": staged.id,
                    "row_index": staged.row_index,
                    "name": staged.mapped_properties.get("name_om")
                    or staged.mapped_properties.get("name_en")
                    or staged.mapped_properties.get("label")
                    or "",
                    "errors": staged.validation_errors,
                    "is_duplicate_of": staged.is_duplicate_of,
                    "action": staged.action,
                    "included": staged.included,
                },
            }
        )
    return {"type": "FeatureCollection", "features": features}
