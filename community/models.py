"""
The community layer: what tourists contribute, and what admins do about it.

Two different trust models live here, on purpose:

* **Comments publish immediately.** Nothing kills a young community faster
  than a moderation queue between a visitor and their own sentence. Admins
  remove after the fact, and a removed comment leaves a tombstone rather
  than vanishing, so a thread never reads as if it were edited.

* **Everything factual is reviewed.** A photo, a new place, a corrected
  entrance fee -- these become part of the record, so they wait for an
  admin. `Suggestion` carries all three of those; photo review lives on
  `SiteImage` itself (see `tourism.models`) because a photo IS the record
  once approved, not a request to change it.

The moderation inbox reads the union of: pending `SiteImage`, pending
`Suggestion`, and open `CommentReport`.
"""

from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import ModerationStatus

# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------
class CommentStatus(models.TextChoices):
    VISIBLE = "visible", "Visible"
    REMOVED = "removed", "Removed by a moderator"


class Comment(models.Model):
    site = models.ForeignKey(
        "tourism.Site", on_delete=models.CASCADE, related_name="comments"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="comments"
    )
    body = models.TextField()

    status = models.CharField(
        max_length=20, choices=CommentStatus.choices, default=CommentStatus.VISIBLE
    )
    removed_reason = models.CharField(
        max_length=255,
        blank=True,
        help_text="Shown in place of the comment. Write it for the reader, not the log.",
    )
    removed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    removed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["site", "status", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.author_name} on {self.site_id}: {self.body[:40]}"

    @property
    def author_name(self) -> str:
        if not self.author:
            return "Deleted account"
        profile = getattr(self.author, "profile", None)
        return profile.name if profile else self.author.username

    @property
    def is_visible(self) -> bool:
        return self.status == CommentStatus.VISIBLE

    @property
    def like_count(self) -> int:
        return self.likes.count()

    def remove(self, by, reason: str = ""):
        self.status = CommentStatus.REMOVED
        self.removed_reason = reason or "Removed by a moderator."
        self.removed_by = by
        self.removed_at = timezone.now()
        self.save(update_fields=["status", "removed_reason", "removed_by", "removed_at"])


def comment_image_upload_to(instance, filename):
    return f"comments/{instance.comment_id}/{filename}"


class CommentImage(models.Model):
    """A photo attached inline to a comment.

    Not moderated up front -- it rides with the comment and is removed with
    it. A photo meant for the site's gallery goes through `SiteImage` instead.
    """

    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=comment_image_upload_to)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]


class CommentLike(models.Model):
    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="likes")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["comment", "user"], name="one_like_per_user_per_comment")
        ]


class CommentReport(models.Model):
    """
    A reader flagging a comment. Three open reports on one comment is the
    threshold that surfaces it in the moderation inbox on its own -- until
    then a single disagreement doesn't cost an admin any attention.
    """

    AUTO_FLAG_THRESHOLD = 3

    class Reason(models.TextChoices):
        SPAM = "spam", "Spam or advertising"
        ABUSE = "abuse", "Abusive or hateful"
        WRONG = "wrong", "Factually wrong"
        OTHER = "other", "Something else"

    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="reports")
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    reason = models.CharField(max_length=20, choices=Reason.choices, default=Reason.OTHER)
    detail = models.TextField(blank=True)

    resolved = models.BooleanField(default=False)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    resolved_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["comment", "reporter"], name="one_report_per_user_per_comment")
        ]
        indexes = [models.Index(fields=["resolved", "-created_at"])]


# ---------------------------------------------------------------------------
# Suggestions
# ---------------------------------------------------------------------------
class SuggestionKind(models.TextChoices):
    NEW_PLACE = "new_place", "New attraction"
    NEW_FACILITY = "new_facility", "New facility"
    FIELD_EDIT = "field_edit", "Correction to existing information"


#: Fields a visitor may propose a change to. An allowlist, not a denylist --
#: `field_edit` writes by attribute name, so anything not named here can never
#: be reached, including `status`, `slug` and the provenance columns.
EDITABLE_SITE_FIELDS = {
    "name_om": "Name (Afaan Oromoo)",
    "name_am": "Name (Amharic)",
    "name_en": "Name (English)",
    "description_om": "Description (Afaan Oromoo)",
    "description_am": "Description (Amharic)",
    "description_en": "Description (English)",
    "history": "History",
    "best_season": "Best season",
    "entrance_fee": "Entrance fee",
    "opening_hours": "Opening hours",
    "elevation_m": "Elevation (m)",
    "nearest_town": "Nearest town",
    "kebele_ganda": "Kebele / Ganda",
    "contact_name": "Contact name",
    "contact_phone": "Contact phone",
    "managing_office": "Managing office",
    "dist_addis_km": "Distance from Addis Ababa (km)",
    "dist_adama_km": "Distance from Adama (km)",
}

EDITABLE_FACILITY_FIELDS = {
    "name_om": "Name (Afaan Oromoo)",
    "name_am": "Name (Amharic)",
    "name_en": "Name (English)",
    "town": "Town",
    "phone": "Phone",
    "notes": "Notes",
}

#: Numeric fields need coercion before they're written back.
_FLOAT_FIELDS = {"elevation_m", "dist_addis_km", "dist_adama_km", "dist_woreda_town_km"}


class Suggestion(models.Model):
    """
    One visitor contribution awaiting review: a new place, a new facility,
    or a correction to one field of an existing record.

    A new-place suggestion may be nothing but a name. That is the whole point
    of the progressive model -- `payload` holds whatever the contributor knew,
    and the record grows from there.
    """

    kind = models.CharField(max_length=20, choices=SuggestionKind.choices)

    target_site = models.ForeignKey(
        "tourism.Site", null=True, blank=True, on_delete=models.CASCADE, related_name="suggestions"
    )
    target_facility = models.ForeignKey(
        "tourism.Facility", null=True, blank=True, on_delete=models.CASCADE, related_name="suggestions"
    )

    # field_edit
    field = models.CharField(max_length=50, blank=True)
    before_value = models.TextField(blank=True)
    after_value = models.TextField(blank=True)

    # new_place / new_facility -- whatever the contributor supplied, and only that
    payload = models.JSONField(default=dict, blank=True)

    note = models.TextField(blank=True, help_text="The contributor's own note to the reviewer.")

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="suggestions"
    )
    status = models.CharField(
        max_length=20, choices=ModerationStatus.choices, default=ModerationStatus.PENDING
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(
        blank=True, help_text="Shown to the contributor when a suggestion needs changes."
    )
    #: Set when approval created a record, so the inbox can link straight to it.
    created_site = models.ForeignKey(
        "tourism.Site", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_facility = models.ForeignKey(
        "tourism.Facility", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["kind", "status"]),
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} ({self.get_status_display()})"

    @property
    def field_label(self) -> str:
        if self.target_facility_id:
            return EDITABLE_FACILITY_FIELDS.get(self.field, self.field)
        return EDITABLE_SITE_FIELDS.get(self.field, self.field)

    @property
    def target(self):
        return self.target_site or self.target_facility

    def apply(self, reviewer):
        """
        Approve and write the change through. Returns the affected record.

        Field edits are constrained to the allowlists above; anything else
        raises rather than silently doing nothing, because a suggestion that
        approves without applying is worse than one that errors.
        """
        from django.contrib.gis.geos import Point

        from tourism.models import Category, Facility, FacilityType, Site

        result = None

        if self.kind == SuggestionKind.FIELD_EDIT:
            target = self.target
            if target is None:
                raise ValueError("A field edit needs a target record.")
            allowed = EDITABLE_FACILITY_FIELDS if isinstance(target, Facility) else EDITABLE_SITE_FIELDS
            if self.field not in allowed:
                raise ValueError(f"{self.field!r} is not an editable field.")
            value = self.after_value
            if self.field in _FLOAT_FIELDS:
                value = float(value) if str(value).strip() else None
            setattr(target, self.field, value)
            target.updated_by = reviewer
            target.save()
            result = target

        elif self.kind == SuggestionKind.NEW_PLACE:
            p = self.payload
            site = Site(
                name_om=p.get("name_om", ""),
                name_am=p.get("name_am", ""),
                name_en=p.get("name_en", ""),
                description_om=p.get("description_om", ""),
                description_am=p.get("description_am", ""),
                description_en=p.get("description_en", ""),
                nearest_town=p.get("nearest_town", ""),
                # Contributed places land as drafts: approving the suggestion
                # says "this is real", not "this is ready to publish".
                status="draft",
                coordinate_confidence="approximate",
                created_by=self.submitted_by,
                updated_by=reviewer,
            )
            if p.get("category"):
                site.category = Category.objects.filter(slug=p["category"]).first()
            if p.get("woreda"):
                from geodata.models import AdminBoundary

                site.woreda = AdminBoundary.objects.filter(pcode=p["woreda"], level="woreda").first()
            if p.get("geom"):
                lat, lon = p["geom"]
                site.geom = Point(float(lon), float(lat), srid=4326)
            site.save()
            self.created_site = site
            result = site

        elif self.kind == SuggestionKind.NEW_FACILITY:
            p = self.payload
            if not p.get("geom"):
                raise ValueError("A facility needs coordinates -- Facility.geom is not nullable.")
            ftype = FacilityType.objects.filter(slug=p.get("type", "")).first()
            if ftype is None:
                raise ValueError("A facility needs a known facility type.")
            lat, lon = p["geom"]
            facility = Facility(
                name_om=p.get("name_om", ""),
                name_am=p.get("name_am", ""),
                name_en=p.get("name_en", ""),
                type=ftype,
                geom=Point(float(lon), float(lat), srid=4326),
                town=p.get("town", ""),
                phone=p.get("phone", ""),
                notes=p.get("notes", ""),
                status="draft",
                created_by=self.submitted_by,
                updated_by=reviewer,
            )
            if p.get("woreda"):
                from geodata.models import AdminBoundary

                facility.woreda = AdminBoundary.objects.filter(
                    pcode=p["woreda"], level="woreda"
                ).first()
            facility.save()
            self.created_facility = facility
            result = facility

        else:
            raise ValueError(f"Unknown suggestion kind {self.kind!r}.")

        self.status = ModerationStatus.APPROVED
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        self.save()
        return result

    def reject(self, reviewer, note: str = ""):
        self.status = ModerationStatus.REJECTED
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        self.review_note = note
        self.save(update_fields=["status", "reviewed_by", "reviewed_at", "review_note"])
