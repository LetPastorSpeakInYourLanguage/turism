"""
Contract tests for the public v1 API.

These replace the old `test_portal.py` view tests: the Next.js app is the
only consumer now, and what matters is the shape of what it receives.
"""

import pytest
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import Point

from community.models import Comment, Suggestion, SuggestionKind
from core.models import ModerationStatus
from tourism.models import ImageSource, Site, SiteAttribute

User = get_user_model()


@pytest.fixture
def nameless_site(db, category):
    """A register entry with a name and nothing else -- the hardest case the
    UI has to render well, and the one the map must exclude."""
    return Site.objects.create(name_om="Hora Hulluuqa", category=category, status="published")


@pytest.fixture
def visitor(db):
    user = User.objects.create_user(username="marta", email="marta@example.com", password="x9-tourist-pw")
    user.profile.display_name = "Marta Alemu"
    user.profile.save()
    return user


# ---------------------------------------------------------------------------
# Map and search
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_sites_endpoint_returns_geojson(client, published_site):
    response = client.get("/api/v1/sites/")
    assert response.status_code == 200

    data = response.json()
    assert data["type"] == "FeatureCollection"
    feature = next(f for f in data["features"] if f["id"] == published_site.slug)
    assert feature["geometry"]["type"] == "Point"
    assert feature["properties"]["name"] == "Tulluu Cuqqaalaa"


@pytest.mark.django_db
def test_map_excludes_sites_without_coordinates(client, published_site, nameless_site):
    """A site with no pin can't be a marker -- but must not be dropped from
    search, which is the only way anyone will find it to contribute one."""
    features = client.get("/api/v1/sites/").json()["features"]
    assert nameless_site.slug not in {f["id"] for f in features}

    results = client.get("/api/v1/sites/search/?q=Hulluuqa").json()["results"]
    assert [r["slug"] for r in results] == [nameless_site.slug]
    assert results[0]["has_location"] is False
    assert results[0]["geom"] is None


@pytest.mark.django_db
def test_search_folds_spelling_variants(client, published_site):
    """The acceptance case: one mountain, two spellings, one answer."""
    chukala = client.get("/api/v1/sites/search/?q=Chukala").json()["results"]
    cuqqaalaa = client.get("/api/v1/sites/search/?q=Cuqqaalaa").json()["results"]

    assert [r["slug"] for r in chukala] == [published_site.slug]
    assert [r["slug"] for r in cuqqaalaa] == [published_site.slug]


@pytest.mark.django_db
def test_search_narrows_as_words_are_added(client, published_site, category):
    Site.objects.create(name_en="Chukala Lodge", category=category, status="published",
                        geom=Point(38.9, 8.55, srid=4326))

    assert len(client.get("/api/v1/sites/search/?q=Chukala").json()["results"]) == 2
    narrowed = client.get("/api/v1/sites/search/?q=Chukala+Lodge").json()["results"]
    assert [r["name"] for r in narrowed] == ["Chukala Lodge"]


# ---------------------------------------------------------------------------
# Detail
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_site_detail_assembles_facts_from_columns_and_attributes(client, published_site):
    published_site.elevation_m = 2989
    published_site.best_season = "October – March"
    published_site.save()
    SiteAttribute.objects.create(
        site=published_site, key_en="Camel trekking available", value="Yes, ETB 300/hr"
    )

    data = client.get(f"/api/v1/sites/{published_site.slug}/").json()
    facts = {f["key"]: f["value"] for f in data["facts"]}

    assert facts["Elevation"] == "2,989 m"
    assert facts["Best season"] == "October – March"
    # The open-ended attribute sits in the same grid as the fixed columns:
    # the client can't tell them apart, which is what makes the field set
    # genuinely extensible.
    assert facts["Camel trekking available"] == "Yes, ETB 300/hr"


@pytest.mark.django_db
def test_empty_site_reports_low_completeness_and_omits_nothing(client, nameless_site):
    data = client.get(f"/api/v1/sites/{nameless_site.slug}/").json()

    assert data["name"] == "Hora Hulluuqa"
    assert data["description"] is None
    assert data["facts"] == []
    assert data["images"] == []
    assert data["geom"] is None
    # Two of ten checks pass (it has a category, nothing else).
    assert 0 < data["completeness"] < 30


@pytest.mark.django_db
def test_detail_includes_nearby_facilities_with_distance(client, published_site, nearby_facility):
    data = client.get(f"/api/v1/sites/{published_site.slug}/").json()
    names = {f["name"]: f["distance_km"] for f in data["nearby_facilities"]}
    assert "Test Fuel Station" in names
    assert names["Test Fuel Station"] < 1


@pytest.mark.django_db
def test_draft_sites_are_not_reachable(client, category):
    draft = Site.objects.create(name_en="Not Ready", category=category, status="draft")
    assert client.get(f"/api/v1/sites/{draft.slug}/").status_code == 404


# ---------------------------------------------------------------------------
# Photos and moderation
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_pending_visitor_photos_are_hidden_until_approved(client, published_site, visitor):
    from django.core.files.uploadedfile import SimpleUploadedFile

    image = published_site.images.create(
        image=SimpleUploadedFile("rim.jpg", b"not-a-real-jpeg", content_type="image/jpeg"),
        source=ImageSource.VISITOR,
        contributor=visitor,
        moderation_status=ModerationStatus.PENDING,
    )

    assert client.get(f"/api/v1/sites/{published_site.slug}/").json()["images"] == []

    image.approve(reviewer=visitor)
    data = client.get(f"/api/v1/sites/{published_site.slug}/").json()
    assert len(data["images"]) == 1
    assert data["images"][0]["credit"] == "Photo · Marta Alemu"


@pytest.mark.django_db
def test_admin_may_show_any_number_of_photos(client, published_site, visitor):
    """
    `is_primary` is a visibility switch, not a top-three. An admin decides
    which approved photos display and in what order, however many that is.
    """
    from django.core.files.uploadedfile import SimpleUploadedFile

    for i in range(6):
        published_site.images.create(
            image=SimpleUploadedFile(f"{i}.jpg", b"x", content_type="image/jpeg"),
            moderation_status=ModerationStatus.APPROVED,
            is_primary=i < 5,
            order=i,
        )

    data = client.get(f"/api/v1/sites/{published_site.slug}/").json()
    assert len(data["images"]) == 6
    assert len(data["shown"]) == 5
    assert all(image["is_shown"] for image in data["shown"])


@pytest.mark.django_db
def test_uncurated_site_shows_everything_approved(client, published_site):
    """Nothing chosen means nothing hidden -- a new site still shows its
    photos rather than none."""
    from django.core.files.uploadedfile import SimpleUploadedFile

    for i in range(4):
        published_site.images.create(
            image=SimpleUploadedFile(f"u{i}.jpg", b"x", content_type="image/jpeg"),
            moderation_status=ModerationStatus.APPROVED,
            is_primary=False,
        )

    data = client.get(f"/api/v1/sites/{published_site.slug}/").json()
    assert len(data["shown"]) == 4


@pytest.mark.django_db
def test_photo_upload_requires_sign_in(client, published_site):
    assert client.post(f"/api/v1/sites/{published_site.slug}/photos/").status_code in (401, 403)


# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_comment_publishes_immediately(client, published_site, visitor):
    client.force_login(visitor)
    response = client.post(
        f"/api/v1/sites/{published_site.slug}/comments/",
        {"body": "Went down the east path at 6:40 and had the rim to myself."},
    )
    assert response.status_code == 201

    listing = client.get(f"/api/v1/sites/{published_site.slug}/comments/").json()
    assert listing["count"] == 1
    assert listing["results"][0]["author"]["name"] == "Marta Alemu"


@pytest.mark.django_db
def test_removed_comment_leaves_a_tombstone(client, published_site, visitor):
    comment = Comment.objects.create(site=published_site, author=visitor, body="Buy cheap tours!!")
    comment.remove(by=visitor, reason="Removed by a moderator — advertising.")

    result = client.get(f"/api/v1/sites/{published_site.slug}/comments/").json()["results"][0]
    assert result["removed"] is True
    assert result["body"] == ""
    assert result["author"] is None
    assert "advertising" in result["removed_reason"]


# ---------------------------------------------------------------------------
# Suggestions
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_a_name_is_enough_to_suggest_a_place(client, visitor):
    """The minimum viable submission. If this ever needs more fields, the
    progressive-enrichment premise has been broken."""
    client.force_login(visitor)
    response = client.post(
        "/api/v1/suggestions/",
        {"kind": "new_place", "payload": {"name_om": "Holqa Ciicoo"}},
        content_type="application/json",
    )
    assert response.status_code == 201
    assert Suggestion.objects.get().payload["name_om"] == "Holqa Ciicoo"


@pytest.mark.django_db
def test_field_edit_rejects_fields_outside_the_allowlist(client, published_site, visitor):
    client.force_login(visitor)
    response = client.post(
        "/api/v1/suggestions/",
        {"kind": "field_edit", "site": published_site.slug, "field": "status",
         "after_value": "published"},
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "field" in response.json()


@pytest.mark.django_db
def test_approving_a_field_edit_writes_it_through(published_site, visitor):
    suggestion = Suggestion.objects.create(
        kind=SuggestionKind.FIELD_EDIT,
        target_site=published_site,
        field="entrance_fee",
        before_value="ETB 30",
        after_value="ETB 50",
        submitted_by=visitor,
    )
    suggestion.apply(reviewer=visitor)

    published_site.refresh_from_db()
    assert published_site.entrance_fee == "ETB 50"
    assert suggestion.status == ModerationStatus.APPROVED


@pytest.mark.django_db
def test_approving_a_new_place_creates_a_draft_not_a_published_site(visitor, category):
    suggestion = Suggestion.objects.create(
        kind=SuggestionKind.NEW_PLACE,
        payload={"name_om": "Holqa Ciicoo", "category": category.slug, "geom": [8.68, 39.24]},
        submitted_by=visitor,
    )
    site = suggestion.apply(reviewer=visitor)

    # Approving says "this place is real", not "this page is ready".
    assert site.status == "draft"
    assert site.geom.y == pytest.approx(8.68)
    assert site.created_by == visitor


# ---------------------------------------------------------------------------
# Taxonomy and i18n
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_taxonomy_carries_live_counts_and_languages(client, published_site):
    data = client.get("/api/v1/taxonomy/").json()

    lake = next(c for c in data["categories"] if c["slug"] == published_site.category.slug)
    assert lake["site_count"] == 1
    assert {lang["code"] for lang in data["languages"]} >= {"en", "om", "am", "ar"}
    assert next(x for x in data["languages"] if x["code"] == "ar")["dir"] == "rtl"


@pytest.mark.django_db
def test_language_parameter_selects_the_content_language(client, published_site):
    published_site.name_en = "Mount Chukala"
    published_site.save()

    assert client.get("/api/v1/sites/?lang=en").json()["features"][0]["properties"]["name"] == "Mount Chukala"
    assert client.get("/api/v1/sites/?lang=om").json()["features"][0]["properties"]["name"] == "Tulluu Cuqqaalaa"


# ---------------------------------------------------------------------------
# Session
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_me_reports_signed_out_by_default(client):
    assert client.get("/api/v1/me/").json() == {"authenticated": False}


@pytest.mark.django_db
def test_me_carries_profile_and_contribution_counts(client, visitor):
    """Regression: contribution_counts() referenced Suggestion without
    importing it, so this crashed with a 500 for every signed-in visitor."""
    client.force_login(visitor)
    data = client.get("/api/v1/me/").json()

    assert data["authenticated"] is True
    assert data["name"] == "Marta Alemu"
    assert data["counts"] == {"photos": 0, "comments": 0, "suggestions": 0}


# ---------------------------------------------------------------------------
# Email verification
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_register_sends_a_verification_email(client):
    from django.core import mail

    response = client.post(
        "/api/v1/auth/register/",
        {"email": "new@example.com", "password": "a-decent-password-99"},
        content_type="application/json",
    )
    assert response.status_code == 201
    assert response.json()["email_verified"] is False
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["new@example.com"]
    assert "verify-email?token=" in mail.outbox[0].body


@pytest.mark.django_db
def test_verify_email_marks_the_profile_verified(client):
    from accounts.tokens import make_verification_token

    user = User.objects.create_user(username="tobeverified", email="verify@example.com", password="x9-tourist-pw")
    assert user.profile.email_verified is False

    token = make_verification_token(user)
    response = client.post("/api/v1/auth/verify-email/", {"token": token}, content_type="application/json")
    assert response.status_code == 200

    user.profile.refresh_from_db()
    assert user.profile.email_verified is True


@pytest.mark.django_db
def test_verify_email_rejects_a_bad_token(client):
    response = client.post("/api/v1/auth/verify-email/", {"token": "not-a-real-token"}, content_type="application/json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_resend_verification_requires_sign_in(client):
    assert client.post("/api/v1/auth/resend-verification/").status_code in (401, 403)


# ---------------------------------------------------------------------------
# Password reset
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_request_password_reset_emails_a_link_for_a_real_account(client, visitor):
    from django.core import mail

    response = client.post(
        "/api/v1/auth/request-password-reset/", {"email": visitor.email}, content_type="application/json"
    )
    assert response.status_code == 200
    assert response.json() == {"sent": True}
    assert len(mail.outbox) == 1
    assert "reset-password?uid=" in mail.outbox[0].body


@pytest.mark.django_db
def test_request_password_reset_is_silent_for_an_unknown_address(client):
    """Same response either way -- doesn't confirm or deny an account
    exists for that address."""
    from django.core import mail

    response = client.post(
        "/api/v1/auth/request-password-reset/", {"email": "nobody@example.com"}, content_type="application/json"
    )
    assert response.status_code == 200
    assert response.json() == {"sent": True}
    assert len(mail.outbox) == 0


@pytest.mark.django_db
def test_confirm_password_reset_sets_the_new_password_and_signs_in(client, visitor):
    from django.contrib.auth.tokens import default_token_generator
    from django.utils.encoding import force_bytes
    from django.utils.http import urlsafe_base64_encode

    uid = urlsafe_base64_encode(force_bytes(visitor.pk))
    token = default_token_generator.make_token(visitor)

    response = client.post(
        "/api/v1/auth/confirm-password-reset/",
        {"uid": uid, "token": token, "password": "a-decent-new-password-7"},
        content_type="application/json",
    )
    assert response.status_code == 200
    assert response.json()["authenticated"] is True

    visitor.refresh_from_db()
    assert visitor.check_password("a-decent-new-password-7")

    # The token folds the password hash in, so it dies with first use.
    reuse = client.post(
        "/api/v1/auth/confirm-password-reset/",
        {"uid": uid, "token": token, "password": "another-password-8"},
        content_type="application/json",
    )
    assert reuse.status_code == 400


@pytest.mark.django_db
def test_confirm_password_reset_rejects_a_bad_token(client, visitor):
    from django.utils.encoding import force_bytes
    from django.utils.http import urlsafe_base64_encode

    uid = urlsafe_base64_encode(force_bytes(visitor.pk))
    response = client.post(
        "/api/v1/auth/confirm-password-reset/",
        {"uid": uid, "token": "not-a-real-token", "password": "a-decent-new-password-7"},
        content_type="application/json",
    )
    assert response.status_code == 400


# ---------------------------------------------------------------------------
# Account settings
# ---------------------------------------------------------------------------
@pytest.mark.django_db
def test_patch_me_updates_display_name_and_home_town(client, visitor):
    client.force_login(visitor)
    response = client.patch(
        "/api/v1/me/",
        {"display_name": "Marta A.", "home_town": "Bishoftu"},
        content_type="application/json",
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Marta A."
    assert response.json()["home_town"] == "Bishoftu"

    visitor.profile.refresh_from_db()
    assert visitor.profile.display_name == "Marta A."


@pytest.mark.django_db
def test_patch_me_requires_sign_in(client):
    assert client.patch("/api/v1/me/", {"display_name": "x"}, content_type="application/json").status_code == 401


@pytest.mark.django_db
def test_change_password_requires_the_current_one(client, visitor):
    client.force_login(visitor)
    response = client.post(
        "/api/v1/me/change-password/",
        {"current_password": "wrong-password", "new_password": "a-decent-new-password-7"},
        content_type="application/json",
    )
    assert response.status_code == 400
    assert "current_password" in response.json()


@pytest.mark.django_db
def test_change_password_updates_it_and_keeps_the_session(client, visitor):
    client.force_login(visitor)
    response = client.post(
        "/api/v1/me/change-password/",
        {"current_password": "x9-tourist-pw", "new_password": "a-decent-new-password-7"},
        content_type="application/json",
    )
    assert response.status_code == 200

    visitor.refresh_from_db()
    assert visitor.check_password("a-decent-new-password-7")

    # update_session_auth_hash should have kept this request's session valid.
    assert client.get("/api/v1/me/").json()["authenticated"] is True


@pytest.mark.django_db
def test_update_avatar_requires_an_image(client, visitor):
    client.force_login(visitor)
    response = client.post("/api/v1/me/avatar/")
    assert response.status_code == 400


@pytest.mark.django_db
def test_update_avatar_requires_sign_in(client):
    assert client.post("/api/v1/me/avatar/").status_code in (401, 403)
