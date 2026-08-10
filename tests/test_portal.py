import pytest
from django.urls import reverse

from core.i18n_content import localized


@pytest.mark.django_db
def test_search_finds_site_by_exact_oromo_name(client, published_site):
    resp = client.get(reverse("portal:sites_geojson"), {"q": "Cuqqaalaa"})
    data = resp.json()
    assert len(data["features"]) == 1
    assert data["features"][0]["properties"]["slug"] == published_site.slug


@pytest.mark.django_db
def test_search_finds_site_by_alt_name_transliteration(client, published_site):
    """Regression test: this is the exact case the plan called out -- 'Cuqqaalaa' and
    'Chukala' are the same mountain, spelled differently, and both must resolve."""
    resp = client.get(reverse("portal:sites_geojson"), {"q": "Chukala"})
    data = resp.json()
    assert len(data["features"]) == 1
    assert data["features"][0]["properties"]["slug"] == published_site.slug


@pytest.mark.django_db
def test_search_regression_only_on_selects_related_fields(client, published_site):
    """Regression test for the FieldError caught during manual testing: combining
    .only() with an already select_related() queryset raised
    'Field Site.category cannot be both deferred and traversed using select_related'."""
    resp = client.get(reverse("portal:sites_geojson"), {"q": "Chukala"})
    assert resp.status_code == 200


@pytest.mark.django_db
def test_unpublished_site_not_returned_by_search(client, category, woreda):
    from django.contrib.gis.geos import Point

    from tourism.models import Site

    Site.objects.create(name_om="Draft Site", category=category, woreda=woreda, geom=Point(38.9, 8.5, srid=4326), status="draft")
    resp = client.get(reverse("portal:sites_geojson"), {"q": "Draft"})
    assert resp.json()["features"] == []


@pytest.mark.django_db
def test_site_detail_page_renders_and_includes_description(client, published_site):
    resp = client.get(reverse("portal:site_detail", args=[published_site.slug]))
    assert resp.status_code == 200
    assert published_site.description_om.encode() in resp.content


@pytest.mark.django_db
def test_site_detail_shows_nearby_facility_with_distance(client, published_site, nearby_facility):
    resp = client.get(reverse("portal:site_detail", args=[published_site.slug]))
    assert resp.status_code == 200
    assert b"Test Fuel Station" in resp.content


@pytest.mark.django_db
def test_unpublished_site_returns_404(client, category, woreda):
    from django.contrib.gis.geos import Point

    from tourism.models import Site

    site = Site.objects.create(
        name_om="Hidden", category=category, woreda=woreda, geom=Point(38.9, 8.5, srid=4326), status="draft"
    )
    resp = client.get(reverse("portal:site_detail", args=[site.slug]))
    assert resp.status_code == 404


def test_localized_core_language_fallback_order(published_site):
    # published_site has only name_om set -- every language should fall back to it
    assert localized(published_site, "name", "en") == "Tulluu Cuqqaalaa"
    assert localized(published_site, "name", "om") == "Tulluu Cuqqaalaa"
    assert localized(published_site, "name", "am") == "Tulluu Cuqqaalaa"


@pytest.mark.django_db
def test_localized_extra_language_falls_back_when_no_translation_exists(published_site):
    # No ContentTranslation row for 'fr' -- must fall back to English/Oromo source, not crash.
    assert localized(published_site, "name", "fr") == "Tulluu Cuqqaalaa"


@pytest.mark.django_db
def test_localized_extra_language_uses_translation_when_present(published_site):
    from django.contrib.contenttypes.models import ContentType

    from core.models import ContentTranslation

    ContentTranslation.objects.create(
        content_type=ContentType.objects.get_for_model(published_site),
        object_id=published_site.pk,
        field="description",
        lang_code="fr",
        text="Une belle montagne.",
        source_lang="om",
    )
    assert localized(published_site, "description", "fr") == "Une belle montagne."


@pytest.mark.django_db
def test_set_language_strips_stale_lang_query_param(client, published_site):
    """Regression test: switching language while on a ?lang=xx URL must not have that
    stale param win over the session value the switch just set."""
    referer = f"/sites/{published_site.slug}/?lang=en"
    resp = client.get(reverse("portal:set_language", args=["fr"]), HTTP_REFERER=f"http://testserver{referer}")
    assert resp.status_code == 302
    assert "lang=" not in resp.url
    session = client.session
    assert session["content_lang"] == "fr"
