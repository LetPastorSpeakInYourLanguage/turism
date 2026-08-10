"""
Pytest versions of the manual verification run against the real sample
data during Phase 2 development. These are the cases that actually matter:
the shapefile delivered with no .dbf/.prj, a wrong CRS choice, and the two
known malformed rows in the Batu facilities CSV.
"""

import zipfile
from pathlib import Path

import pytest
from django.conf import settings
from django.core.files import File

from geodata.models import Feature, Layer
from ingest import services
from ingest.models import ImportTarget, SourceFormat, UploadBatch
from tourism.models import Facility, Site

DATA_DIR = Path(settings.BASE_DIR) / "data" / "reference"
GIS_DIR = DATA_DIR / "GIS_OTC_sample_data_July_2026"
SAMPLE_DIR = DATA_DIR / "2026_OTC_Proposal_and_sample_Data"


@pytest.fixture
def zipped_woreda_shapefile(tmp_path):
    """The real East_ShewaExport shapefile as delivered: no .dbf, no .prj."""
    zip_path = tmp_path / "east_shewa_no_prj.zip"
    with zipfile.ZipFile(zip_path, "w") as z:
        for ext in ("shp", "shx"):
            src = GIS_DIR / f"East_ShewaExport_WGS_Output_Proj.{ext}"
            z.write(src, src.name)
    return zip_path


def _make_batch(fmt, target, layer_name=""):
    return UploadBatch(original_name=f"test.{fmt}", format=fmt, target=target, layer_name=layer_name)


@pytest.mark.django_db
def test_shapefile_with_no_prj_imports_correctly_at_4326(zipped_woreda_shapefile):
    batch = _make_batch(SourceFormat.SHAPEFILE_ZIP, ImportTarget.LAYER, layer_name="Test Woredas")
    with open(zipped_woreda_shapefile, "rb") as f:
        batch.file.save("east_shewa.zip", File(f), save=True)

    services.parse_batch(batch)
    assert batch.detected_srid is None  # no .prj in the source file
    assert batch.report["row_count"] == 15

    services.apply_field_mapping(batch, field_map={})
    guessed = services.guess_srid(batch)
    assert guessed == 4326

    result = services.apply_crs(batch, chosen_srid=4326)
    xmin, ymin, xmax, ymax = result["extent"]
    assert 38 < xmin < 41 and 7 < ymin < 10  # lands inside East Shewa

    commit = services.commit_batch(batch)
    assert commit["created"] == 15  # includes the auto-repaired self-intersecting ring
    layer = Layer.objects.get(batch=batch)
    assert Feature.objects.filter(layer=layer).count() == 15


@pytest.mark.django_db
def test_shapefile_with_wrong_srid_lands_visibly_outside_ethiopia(zipped_woreda_shapefile):
    batch = _make_batch(SourceFormat.SHAPEFILE_ZIP, ImportTarget.LAYER, layer_name="Test Woredas Wrong SRID")
    with open(zipped_woreda_shapefile, "rb") as f:
        batch.file.save("east_shewa2.zip", File(f), save=True)

    services.parse_batch(batch)
    services.apply_field_mapping(batch, field_map={})
    result = services.apply_crs(batch, chosen_srid=20137)  # Adindan/UTM37N -- wrong for this file

    if result["extent"]:
        xmin, ymin, xmax, ymax = result["extent"]
        inside_ethiopia = 33 < xmin < 48 and 3 < ymin < 15
        assert not inside_ethiopia


@pytest.mark.django_db
def test_batu_csv_flags_blank_coordinate_and_fully_blank_rows(data_source):
    batch = _make_batch(SourceFormat.CSV, ImportTarget.FACILITY)
    with open(SAMPLE_DIR / "Batu Service types.csv", "rb") as f:
        batch.file.save("batu.csv", File(f), save=True)
    batch.source = data_source
    batch.save()

    services.parse_batch(batch)
    assert batch.report["row_count"] == 19

    services.apply_field_mapping(
        batch, field_map={"Service Type": "name_en"}, lat_col="Latitude", lon_col="Longitude"
    )
    services.apply_crs(batch, chosen_srid=4326)

    staged = list(batch.staged_features.all().order_by("row_index"))
    blank_coord_row = staged[9]  # "African Oil Ethiopia("
    fully_blank_row = staged[14]
    assert blank_coord_row.validation_errors and not blank_coord_row.included
    assert fully_blank_row.validation_errors and not fully_blank_row.included

    valid_rows = [s for s in staged if not s.validation_errors]
    assert len(valid_rows) == 17

    commit = services.commit_batch(batch)
    assert commit["created"] == 17
    assert Facility.objects.count() == 17


@pytest.mark.django_db
def test_reversed_lat_lon_columns_not_swapped(data_source):
    """Bishoftu CSV has Latitude BEFORE Longitude -- field mapping must go by name, not position."""
    batch = _make_batch(SourceFormat.CSV, ImportTarget.SITE)
    with open(SAMPLE_DIR / "Bishoftu and the surrounding.csv", "rb") as f:
        batch.file.save("bishoftu.csv", File(f), save=True)
    batch.source = data_source
    batch.save()

    services.parse_batch(batch)
    assert batch.report["columns"][0] == "Latitude"
    assert batch.report["columns"][1] == "Longitude"

    services.apply_field_mapping(
        batch,
        field_map={"Tourist destination": "name_en"},
        lat_col="Latitude",
        lon_col="Longitude",
    )
    services.apply_crs(batch, chosen_srid=4326)

    first = batch.staged_features.order_by("row_index").first()
    assert first.geom is not None
    # Lake Kilole: lon=39.08164068, lat=8.79803078 -- swapped coords would be wildly wrong
    assert 38 < first.geom.x < 40
    assert 8 < first.geom.y < 9.2


@pytest.mark.django_db
def test_duplicate_facility_detected_on_commit(nearby_facility):
    """A second facility at (almost) the same spot should be offered as an update, not a new row."""
    from django.contrib.gis.geos import Point

    from ingest.models import StagedFeature

    batch = _make_batch(SourceFormat.CSV, ImportTarget.FACILITY)
    batch.save()

    staged = StagedFeature.objects.create(
        batch=batch,
        row_index=0,
        raw_properties={},
        mapped_properties={"name_en": "Duplicate Fuel Station"},
        geom=Point(38.8941, 8.5411, srid=4326),  # ~10m from nearby_facility
    )
    services.validate_batch(batch)
    staged.refresh_from_db()
    assert staged.is_duplicate_of == nearby_facility.pk
    assert staged.action == "update"
