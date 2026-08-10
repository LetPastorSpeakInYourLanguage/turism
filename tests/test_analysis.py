import pytest
from django.urls import reverse


@pytest.fixture
def staff_client(client, django_user_model):
    user = django_user_model.objects.create_user(username="staffuser", password="pw", is_staff=True)
    client.force_login(user)
    return client


@pytest.mark.django_db
def test_proximity_data_finds_nearby_facility_within_radius(staff_client, published_site, nearby_facility):
    url = reverse("analysis:proximity_data", args=[published_site.slug])
    resp = staff_client.get(url, {"radius": 1})  # 1km, facility is ~150m away
    data = resp.json()
    assert data["count"] == 1
    assert data["summary"]["fuel"] == 1


@pytest.mark.django_db
def test_proximity_data_excludes_facility_outside_radius(staff_client, published_site, nearby_facility):
    url = reverse("analysis:proximity_data", args=[published_site.slug])
    resp = staff_client.get(url, {"radius": 0.05})  # 50m, facility is ~150m away
    data = resp.json()
    assert data["count"] == 0


@pytest.mark.django_db
def test_proximity_radius_is_clamped_to_sane_bounds(staff_client, published_site):
    url = reverse("analysis:proximity_data", args=[published_site.slug])
    resp = staff_client.get(url, {"radius": 9999})
    data = resp.json()
    assert data["radius_km"] <= 50


@pytest.mark.django_db
def test_coverage_gaps_flags_woreda_with_sites_but_no_facilities(staff_client, published_site):
    """published_site has no facilities near it in this test's data -- its woreda should show as a gap."""
    resp = staff_client.get(reverse("analysis:coverage_gaps"))
    assert resp.status_code == 200
    assert b"Test Woreda" in resp.content


@pytest.mark.django_db
def test_analysis_views_require_staff_login(client, published_site):
    resp = client.get(reverse("analysis:coverage_gaps"))
    assert resp.status_code in (302, 403)
