"""
The retired portal is now a redirect layer.

What these tests protect is the thing the project cares most about: URLs
that search engines already know must keep resolving. The view tests that
used to live here moved to `test_api.py`, because the Next.js app is the
only consumer of that data now.
"""

import pytest


@pytest.mark.django_db
def test_old_explorer_redirects_permanently(client):
    response = client.get("/")
    assert response.status_code == 301
    assert response["Location"] == "/en/"


@pytest.mark.django_db
def test_old_site_url_redirects_to_the_language_path(client, published_site):
    response = client.get(f"/sites/{published_site.slug}/")
    assert response.status_code == 301
    assert response["Location"] == f"/en/sites/{published_site.slug}/"


@pytest.mark.django_db
def test_redirect_keeps_the_visitors_language(client, published_site):
    session = client.session
    session["content_lang"] = "om"
    session.save()

    response = client.get(f"/sites/{published_site.slug}/")
    assert response["Location"] == f"/om/sites/{published_site.slug}/"


@pytest.mark.django_db
def test_unknown_slug_still_404s(client):
    """A crawler should not be bounced to a page that will also 404."""
    assert client.get("/sites/not-a-real-place/").status_code == 404


@pytest.mark.django_db
def test_geojson_endpoints_redirect_to_the_api_keeping_filters(client):
    response = client.get("/sites.geojson?category=cave&lang=om")
    assert response.status_code == 301
    assert response["Location"] == "/api/v1/sites/?category=cave&lang=om"


@pytest.mark.django_db
def test_download_urls_survive(client, published_site):
    response = client.get(f"/sites/{published_site.slug}/download.gpx")
    assert response.status_code == 301
    assert response["Location"] == f"/api/v1/sites/{published_site.slug}/download.gpx"
