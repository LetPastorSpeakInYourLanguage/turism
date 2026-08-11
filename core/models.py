"""
Shared abstract base models used across geodata/tourism/ingest.

These exist so that provenance (who collected this, from what source, how
confident are we in the coordinates) and publish workflow (draft -> review ->
published) are consistent everywhere data can enter the system, whether it
was typed into the admin, dragged on the map editor, or committed by the
ingest pipeline.
"""

from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    """created/updated timestamps + the user who last touched the record."""

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )

    class Meta:
        abstract = True


class VerificationStatus(models.TextChoices):
    UNVERIFIED = "unverified", "Unverified"
    DESK_VERIFIED = "desk_verified", "Desk-verified"
    FIELD_VERIFIED = "field_verified", "Field-verified"


class CoordinateConfidence(models.TextChoices):
    UNKNOWN = "unknown", "Unknown"
    APPROXIMATE = "approximate", "Approximate (placed from description/area)"
    GPS = "gps", "GPS-surveyed"
    SURVEY_GRADE = "survey_grade", "Survey-grade"


class ProvenanceMixin(models.Model):
    """
    Where a record came from, and how much we trust its coordinates.

    Every field-collected point in the sample data arrived without any
    indication of how it was captured or how reliable it is — this is the
    fix, applied going forward, and it's what the QA queue (Phase 3) reads
    to prioritise what needs re-checking.
    """

    source = models.ForeignKey(
        "tourism.DataSource",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    collected_by = models.CharField(max_length=200, blank=True)
    collected_on = models.DateField(null=True, blank=True)
    gps_accuracy_m = models.FloatField(
        null=True, blank=True, help_text="Reported GPS accuracy in metres, if known."
    )
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.UNVERIFIED,
    )
    coordinate_confidence = models.CharField(
        max_length=20,
        choices=CoordinateConfidence.choices,
        default=CoordinateConfidence.UNKNOWN,
    )
    data_issues = models.TextField(
        blank=True,
        help_text="Free-text flag for known problems with this record (duplicate, "
        "suspect coordinates, missing photo, etc). Surfaced in the QA queue.",
    )

    class Meta:
        abstract = True


class PublishStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    IN_REVIEW = "in_review", "In review"
    PUBLISHED = "published", "Published"
    ARCHIVED = "archived", "Archived"


class ModerationStatus(models.TextChoices):
    """
    The review state of anything a visitor contributed.

    Distinct from `PublishStatus`, which is the editorial state of a record
    staff own. A photo can be `APPROVED` here and still sit on a `DRAFT`
    site: approval says "this contribution is genuine", publishing says
    "this record is ready to be seen".
    """

    PENDING = "pending", "Pending review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class PublishableMixin(models.Model):
    status = models.CharField(
        max_length=20, choices=PublishStatus.choices, default=PublishStatus.DRAFT
    )
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True

    def publish(self):
        self.status = PublishStatus.PUBLISHED
        self.published_at = timezone.now()

    @property
    def is_published(self) -> bool:
        return self.status == PublishStatus.PUBLISHED


class MultilingualNameMixin(models.Model):
    """
    Afaan Oromo is the primary language of the collected data, Amharic and
    English are added as they're translated. `display_name` falls back
    English -> Afaan Oromo -> Amharic so the UI never shows a blank name.
    """

    name_om = models.CharField("Name (Afaan Oromoo)", max_length=255, blank=True)
    name_am = models.CharField("Name (አማርኛ)", max_length=255, blank=True)
    name_en = models.CharField("Name (English)", max_length=255, blank=True)

    class Meta:
        abstract = True

    @property
    def display_name(self) -> str:
        return self.name_en or self.name_om or self.name_am or "(unnamed)"

    def __str__(self) -> str:
        return self.display_name


class ContentTranslation(models.Model):
    """
    Machine-translated text for a model field, in a language beyond the
    three (Afaan Oromoo/Amharic/English) that are first-class DB columns on
    Site/Facility/Category/FacilityType.

    Generic (content_type + object_id) rather than yet more per-model
    columns, since "many global languages" means the set of target
    languages is expected to grow -- adding a language here is a data
    change (run `translate_content`), not a schema migration.
    """

    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey("content_type", "object_id")

    field = models.CharField(max_length=50, help_text="Base field name, e.g. 'name' or 'description'.")
    lang_code = models.CharField(max_length=10)
    text = models.TextField(blank=True)
    source_lang = models.CharField(max_length=10, help_text="Language the text was machine-translated from.")
    is_machine_translated = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["content_type", "object_id", "field", "lang_code"], name="unique_translation_per_field_lang"
            )
        ]
        indexes = [models.Index(fields=["content_type", "object_id", "field"])]

    def __str__(self) -> str:
        return f"{self.content_type}#{self.object_id}.{self.field} [{self.lang_code}]"


class UIString(models.Model):
    """
    A chrome/UI text string (nav labels, buttons, headings) with per-language
    overrides. Deliberately not Django's gettext .po/.mo pipeline: that
    needs the `gettext`/`msgfmt` binaries, which aren't available on every
    deployment target (this dev machine included), and content already
    lives in the database rather than source-tree files for everything
    else in this project -- keeping UI strings there too means one
    translation mechanism, one `translate_content` command, for both.
    """

    key = models.SlugField(max_length=100, unique=True, help_text="e.g. 'nav.explore', 'site.nearby_facilities'")
    text_en = models.CharField(max_length=500)
    translations = models.JSONField(default=dict, blank=True, help_text="{'fr': '...', 'ar': '...', ...}")

    class Meta:
        ordering = ["key"]

    def __str__(self) -> str:
        return self.key

    def get(self, lang_code: str) -> str:
        if lang_code == "en":
            return self.text_en
        return self.translations.get(lang_code) or self.text_en
