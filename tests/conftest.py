import pytest
from django.contrib.gis.geos import MultiPolygon, Point, Polygon

from geodata.models import AdminBoundary, AdminLevel
from tourism.models import Category, DataSource, Facility, FacilityType, Site


@pytest.fixture
def woreda(db):
    """A small rectangular woreda polygon around a known real coordinate cluster (Liben Chukala area)."""
    poly = Polygon.from_bbox((38.80, 8.45, 39.00, 8.65))
    return AdminBoundary.objects.create(
        level=AdminLevel.WOREDA, name_en="Test Woreda", pcode="TEST01", geom=MultiPolygon(poly)
    )


@pytest.fixture
def category(db):
    return Category.objects.first() or Category.objects.create(name_en="Lake", name_om="Haroo")


@pytest.fixture
def facility_type(db):
    # Migration 0002_seed_taxonomy already seeds a "Fuel station" facility
    # type -- reuse it if present rather than risk two same-named rows
    # tripping the unique slug constraint.
    return FacilityType.objects.filter(group="fuel").first() or FacilityType.objects.create(
        name_en="Fuel station", name_om="Buufata Boba'aa", group="fuel"
    )


@pytest.fixture
def data_source(db):
    return DataSource.objects.create(title="Test Source")


@pytest.fixture
def published_site(db, category, woreda):
    return Site.objects.create(
        name_om="Tulluu Cuqqaalaa",
        name_en="",
        alt_names=["Mount Chukala", "Chukala"],
        category=category,
        woreda=woreda,
        geom=Point(38.893, 8.540, srid=4326),
        description_om="Tullu Cuqqaalaa magaalaa irraa km 3 fagaatee argama.",
        status="published",
        verification_status="field_verified",
        coordinate_confidence="gps",
    )


@pytest.fixture
def nearby_facility(db, facility_type, woreda):
    return Facility.objects.create(
        name_en="Test Fuel Station",
        type=facility_type,
        woreda=woreda,
        geom=Point(38.894, 8.541, srid=4326),  # ~150m from published_site
        status="published",
    )
