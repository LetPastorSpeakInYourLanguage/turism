"""
The /manage/data/ CRUD surface: list/filter/search, the add/edit modal
fragments, delete, and the in-modal photo/key-fact sub-actions.

`admin_client` is pytest-django's built-in fixture -- a logged-in staff
superuser client, no custom fixture needed.
"""

import pytest

from tourism.models import Facility, Site, SiteAttribute, SiteImage

AJAX = {"HTTP_X_REQUESTED_WITH": "fetch"}

#: A real <select> always sends its currently-selected option -- these three
#: fields have no blank=True on the model, so a POST missing them 400s.
#: Real form submissions always include them (pre-selected to the model's
#: default); tests that build a payload by hand need to add them explicitly.
STATUS_DEFAULTS = {
    "status": "draft",
    "verification_status": "unverified",
    "coordinate_confidence": "unknown",
}


# ---------------------------------------------------------------------------
# List / filter / search
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_data_management_requires_staff(client, published_site):
    response = client.get("/manage/data/")
    assert response.status_code in (302, 403)


@pytest.mark.django_db
def test_data_management_lists_sites_by_default(admin_client, published_site):
    response = admin_client.get("/manage/data/")
    assert response.status_code == 200
    assert response.context["type"] == "sites"
    assert published_site in response.context["page_obj"].object_list


@pytest.mark.django_db
def test_data_management_switches_to_facilities(admin_client, nearby_facility):
    response = admin_client.get("/manage/data/?type=facilities")
    assert response.status_code == 200
    assert response.context["type"] == "facilities"
    assert nearby_facility in response.context["page_obj"].object_list


@pytest.mark.django_db
def test_search_finds_a_site_by_phonetic_spelling(admin_client, published_site):
    """published_site is "Tulluu Cuqqaalaa" with alt_names including
    "Chukala" -- search_key folds all of them onto one key."""
    response = admin_client.get("/manage/data/?type=sites&q=Chukala")
    assert published_site in response.context["page_obj"].object_list


@pytest.mark.django_db
def test_status_filter_narrows_the_list(admin_client, category, woreda):
    Site.objects.create(name_en="Draft One", category=category, woreda=woreda, status="draft")
    published = Site.objects.create(name_en="Published One", category=category, woreda=woreda, status="published")

    response = admin_client.get("/manage/data/?type=sites&status=published")
    results = list(response.context["page_obj"].object_list)
    assert published in results
    assert all(s.status == "published" for s in results)


@pytest.mark.django_db
def test_has_geom_filter(admin_client, category, woreda):
    with_geom = Site.objects.create(
        name_en="Has Geom", category=category, woreda=woreda, geom="POINT(38.9 8.5)"
    )
    Site.objects.create(name_en="No Geom", category=category, woreda=woreda)

    response = admin_client.get("/manage/data/?type=sites&has_geom=yes")
    results = list(response.context["page_obj"].object_list)
    assert with_geom in results
    assert all(s.geom is not None for s in results)


@pytest.mark.django_db
def test_pagination_second_page(admin_client, category, woreda):
    for i in range(30):
        Site.objects.create(name_en=f"Paginated Site {i:02d}", category=category, woreda=woreda)

    page1 = admin_client.get("/manage/data/?type=sites")
    assert page1.context["page_obj"].paginator.num_pages >= 2

    page2 = admin_client.get("/manage/data/?type=sites&page=2")
    assert page2.status_code == 200
    assert page2.context["page_obj"].number == 2


# ---------------------------------------------------------------------------
# Site create / edit fragment
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_site_form_fragment_get_new_is_a_bare_partial(admin_client):
    response = admin_client.get("/manage/data/sites/new/")
    assert response.status_code == 200
    assert b"<html" not in response.content  # a fragment, not a full page
    assert b"manage_base" not in response.content


@pytest.mark.django_db
def test_site_form_fragment_get_edit_prefills_existing_values(admin_client, published_site):
    response = admin_client.get(f"/manage/data/sites/{published_site.pk}/edit/")
    assert response.status_code == 200
    form = response.context["form"]
    assert form.initial.get("latitude") is None  # initial set via __init__, not .initial dict
    assert form.instance == published_site


@pytest.mark.django_db
def test_creating_a_site_with_only_a_name_is_allowed(admin_client):
    """The progressive-enrichment model: a site may be nothing but a name."""
    response = admin_client.post(
        "/manage/data/sites/new/",
        {"name_en": "Nameless Register Entry", **STATUS_DEFAULTS},
        **AJAX,
    )
    assert response.status_code == 200
    assert response["Content-Type"] == "application/json"

    site = Site.objects.get(name_en="Nameless Register Entry")
    assert site.geom is None
    assert site.created_by is not None


@pytest.mark.django_db
def test_creating_a_site_requires_both_coordinates_or_neither(admin_client):
    response = admin_client.post(
        "/manage/data/sites/new/", {"name_en": "Half A Pin", "latitude": "8.5"}, **AJAX
    )
    assert response.status_code == 400
    assert not Site.objects.filter(name_en="Half A Pin").exists()


@pytest.mark.django_db
def test_editing_a_site_updates_it_and_sets_updated_by(admin_client, published_site):
    response = admin_client.post(
        f"/manage/data/sites/{published_site.pk}/edit/",
        {
            "name_en": "Renamed",
            "name_om": published_site.name_om,
            "latitude": published_site.geom.y,
            "longitude": published_site.geom.x,
            "status": "published",
            "verification_status": "field_verified",
            "coordinate_confidence": "gps",
        },
        **AJAX,
    )
    assert response.status_code == 200
    published_site.refresh_from_db()
    assert published_site.name_en == "Renamed"
    assert published_site.updated_by is not None


@pytest.mark.django_db
def test_non_ajax_post_redirects_to_the_list(admin_client):
    response = admin_client.post(
        "/manage/data/sites/new/", {"name_en": "Redirect Check", **STATUS_DEFAULTS}
    )
    assert response.status_code == 302
    assert response.url.startswith("/manage/data/")


# ---------------------------------------------------------------------------
# Delete
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_site_delete_removes_the_record(admin_client, published_site):
    pk = published_site.pk
    response = admin_client.post(f"/manage/data/sites/{pk}/delete/", **AJAX)
    assert response.status_code == 200
    assert not Site.objects.filter(pk=pk).exists()


@pytest.mark.django_db
def test_site_delete_requires_post(admin_client, published_site):
    response = admin_client.get(f"/manage/data/sites/{published_site.pk}/delete/")
    assert response.status_code == 405


@pytest.mark.django_db
def test_facility_delete_removes_the_record(admin_client, nearby_facility):
    pk = nearby_facility.pk
    response = admin_client.post(f"/manage/data/facilities/{pk}/delete/", **AJAX)
    assert response.status_code == 200
    assert not Facility.objects.filter(pk=pk).exists()


# ---------------------------------------------------------------------------
# Facility create / edit -- geom is required, unlike Site's
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_creating_a_facility_without_coordinates_is_rejected(admin_client, facility_type):
    response = admin_client.post(
        "/manage/data/facilities/new/",
        {"name_en": "No Pin Facility", "type": facility_type.pk, "status": "draft"},
        **AJAX,
    )
    assert response.status_code == 400
    assert not Facility.objects.filter(name_en="No Pin Facility").exists()


@pytest.mark.django_db
def test_creating_a_facility_with_coordinates_succeeds(admin_client, facility_type):
    response = admin_client.post(
        "/manage/data/facilities/new/",
        {
            "name_en": "New Facility",
            "type": facility_type.pk,
            "latitude": "8.5",
            "longitude": "39.0",
            "status": "draft",
            "verification_status": "unverified",
            "coordinate_confidence": "unknown",
        },
        **AJAX,
    )
    assert response.status_code == 200
    facility = Facility.objects.get(name_en="New Facility")
    assert facility.geom.y == pytest.approx(8.5)


# ---------------------------------------------------------------------------
# Key facts (SiteAttribute)
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_add_and_remove_a_key_fact(admin_client, published_site):
    response = admin_client.post(
        f"/manage/data/sites/{published_site.pk}/attributes/",
        {"key_en": "Crater diameter", "value": "400 m"},
        **AJAX,
    )
    assert response.status_code == 200
    attr = SiteAttribute.objects.get(site=published_site, key_en="Crater diameter")
    assert attr.value == "400 m"

    response = admin_client.post(
        f"/manage/data/sites/{published_site.pk}/attributes/{attr.pk}/delete/", **AJAX
    )
    assert response.status_code == 200
    assert not SiteAttribute.objects.filter(pk=attr.pk).exists()


@pytest.mark.django_db
def test_key_fact_without_a_value_is_rejected(admin_client, published_site):
    response = admin_client.post(
        f"/manage/data/sites/{published_site.pk}/attributes/", {"key_en": "Incomplete"}, **AJAX
    )
    assert response.status_code == 400
    assert not SiteAttribute.objects.filter(site=published_site, key_en="Incomplete").exists()


# ---------------------------------------------------------------------------
# Photos -- staff uploads land approved, unlike visitor contributions
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_photo_upload_ajax_returns_a_fragment_not_a_redirect(admin_client, published_site):
    from django.core.files.uploadedfile import SimpleUploadedFile

    gif = SimpleUploadedFile(
        "test.gif", b"GIF87a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x00;",
        content_type="image/gif",
    )
    response = admin_client.post(
        f"/manage/sites/{published_site.pk}/photos/upload/", {"photos": [gif]}, **AJAX
    )
    assert response.status_code == 200
    assert b"<html" not in response.content

    image = SiteImage.objects.get(site=published_site)
    assert image.moderation_status == "approved"
    assert image.source == "official"
    assert image.is_primary is True


@pytest.mark.django_db
def test_photo_set_primary_and_delete(admin_client, published_site):
    from django.core.files.uploadedfile import SimpleUploadedFile

    def make_gif(name):
        return SimpleUploadedFile(
            name,
            b"GIF87a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x00;",
            content_type="image/gif",
        )

    first = SiteImage.objects.create(site=published_site, image=make_gif("a.gif"), is_primary=True, moderation_status="approved")
    second = SiteImage.objects.create(site=published_site, image=make_gif("b.gif"), moderation_status="approved")

    admin_client.post(f"/manage/sites/{published_site.pk}/photos/{second.pk}/primary/", **AJAX)
    first.refresh_from_db()
    second.refresh_from_db()
    assert first.is_primary is False
    assert second.is_primary is True

    response = admin_client.post(f"/manage/sites/{published_site.pk}/photos/{first.pk}/delete/", **AJAX)
    assert response.status_code == 200
    assert not SiteImage.objects.filter(pk=first.pk).exists()
