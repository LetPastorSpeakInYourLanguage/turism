"""
The core tourism domain: categories, attraction sites, facilities, and the
data-source registry that gives every imported record a paper trail back to
whichever survey round / document it came from.
"""

from django.conf import settings
from django.contrib.gis.db import models as gis_models
from django.db import models
from django.db.models import Q
from django.urls import reverse
from django.utils.text import slugify

from core.models import (
    ModerationStatus,
    MultilingualNameMixin,
    ProvenanceMixin,
    PublishableMixin,
    TimeStampedModel,
)
from core.search import fold_all


class DataSource(models.Model):
    """One originating document/survey round. Every imported record points here."""

    title = models.CharField(max_length=255)
    organisation = models.CharField(max_length=255, blank=True, default="ASTU")
    survey_round = models.CharField(max_length=100, blank=True)
    date = models.DateField(null=True, blank=True)
    file_reference = models.CharField(
        max_length=500, blank=True, help_text="Original filename, for traceability."
    )
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-date", "title"]

    def __str__(self) -> str:
        return self.title


class Category(models.Model):
    name_om = models.CharField("Name (Afaan Oromoo)", max_length=100)
    name_am = models.CharField("Name (አማርኛ)", max_length=100, blank=True)
    name_en = models.CharField("Name (English)", max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    icon = models.CharField(
        max_length=50, blank=True, help_text="Icon key rendered on the map (e.g. 'water', 'mountain')."
    )
    color = models.CharField(max_length=7, default="#2563eb", help_text="Hex colour for map markers.")
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name_en"]
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name_en or self.name_om

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name_en or self.name_om)
        super().save(*args, **kwargs)


class FacilityType(models.Model):
    class Group(models.TextChoices):
        ACCOMMODATION = "accommodation", "Catering & Accommodation"
        HEALTH = "health", "Health"
        SECURITY = "security", "Police / Security"
        FUEL = "fuel", "Fuel station"
        FINANCE = "finance", "Finance / Bank"
        TRANSPORT = "transport", "Transport (bus/rail)"
        RETAIL = "retail", "Retail / Grocery"
        OTHER = "other", "Other"

    name_om = models.CharField("Name (Afaan Oromoo)", max_length=100)
    name_am = models.CharField("Name (አማርኛ)", max_length=100, blank=True)
    name_en = models.CharField("Name (English)", max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    group = models.CharField(max_length=20, choices=Group.choices, default=Group.OTHER)
    icon = models.CharField(max_length=50, blank=True)
    color = models.CharField(max_length=7, default="#059669")

    class Meta:
        ordering = ["group", "name_en"]

    def __str__(self) -> str:
        return self.name_en or self.name_om

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name_en or self.name_om)
        super().save(*args, **kwargs)


class Site(TimeStampedModel, ProvenanceMixin, PublishableMixin, MultilingualNameMixin):
    """
    An attraction site. `geom` is nullable on purpose: the proposal's Table 2
    lists 47 sites, but only ~17 currently have surveyed coordinates. A site
    should be able to exist -- with its woreda, distances, and description --
    before someone gets a GPS reading on it.

    A site may be **published without coordinates**. That reverses the
    original rule, and it is the point of the whole progressive model: a
    register entry that is nothing but a name has to be publicly findable,
    or nobody can ever contribute the pin that gives it a location. What
    changes with `geom` is only *where* a site appears -- the map endpoint
    filters `geom__isnull=False`; search, lists and detail pages do not.
    """

    slug = models.SlugField(max_length=255, unique=True, blank=True)
    alt_names = models.JSONField(
        default=list,
        blank=True,
        help_text="Other spellings/transliterations this site is known by, for search "
        "(e.g. ['Chukala', 'Cuqqaalaa']).",
    )
    category = models.ForeignKey(
        Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="sites"
    )
    geom = gis_models.PointField(srid=4326, null=True, blank=True, geography=True)
    elevation_m = models.FloatField(null=True, blank=True)

    woreda = models.ForeignKey(
        "geodata.AdminBoundary",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="sites",
        limit_choices_to={"level": "woreda"},
    )
    kebele_ganda = models.CharField(max_length=200, blank=True)
    nearest_town = models.CharField(max_length=200, blank=True)
    woreda_label_raw = models.CharField(
        max_length=200,
        blank=True,
        help_text="Original woreda name as given by the source document, kept even when "
        "it couldn't be confidently matched to a woreda in `woreda` above (short forms, "
        "alternate transliterations, ambiguous abbreviations like 'ATJK').",
    )

    dist_addis_km = models.FloatField(null=True, blank=True, verbose_name="Distance from Addis Ababa (km)")
    dist_adama_km = models.FloatField(null=True, blank=True, verbose_name="Distance from Adama (km)")
    dist_woreda_town_km = models.FloatField(null=True, blank=True, verbose_name="Distance from woreda town (km)")

    description_om = models.TextField(blank=True)
    description_am = models.TextField(blank=True)
    description_en = models.TextField(blank=True)
    history = models.TextField(blank=True)
    best_season = models.CharField(max_length=200, blank=True)
    entrance_fee = models.CharField(max_length=200, blank=True)
    opening_hours = models.CharField(max_length=200, blank=True)

    contact_name = models.CharField(max_length=200, blank=True)
    contact_phone = models.CharField(max_length=100, blank=True)
    managing_office = models.CharField(max_length=200, blank=True)

    search_key = models.CharField(
        max_length=1000,
        blank=True,
        editable=False,
        db_index=True,
        help_text="Phonetically folded form of every name this site is known by. "
        "Maintained on save; see core.search.fold.",
    )

    class Meta:
        ordering = ["name_en", "name_om"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["status", "geom"], name="site_status_geom_idx"),
        ]

    def __str__(self) -> str:
        return self.display_name

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.display_name) or "site"
            slug = base
            n = 1
            while Site.objects.exclude(pk=self.pk).filter(slug=slug).exists():
                n += 1
                slug = f"{base}-{n}"
            self.slug = slug
        self.search_key = fold_all(
            self.name_om, self.name_am, self.name_en, self.alt_names or []
        )
        # `update_fields` callers (there are several in ingest/) would
        # otherwise skip the recomputed key.
        update_fields = kwargs.get("update_fields")
        if update_fields is not None and "search_key" not in update_fields:
            kwargs["update_fields"] = list(update_fields) + ["search_key"]
        super().save(*args, **kwargs)

    @property
    def description(self) -> str:
        return self.description_en or self.description_om or self.description_am

    def get_absolute_url(self):
        return f"/en/sites/{self.slug}/"

    # -- progressive enrichment -------------------------------------------
    #: The checks the completeness ring scores against. Ten of them, so the
    #: percentage is readable at a glance and one new fact always moves it.
    COMPLETENESS_CHECKS = (
        "geom",
        "description",
        "images",
        "category",
        "distances",
        "best_season",
        "visiting",
        "attributes",
        "managing_office",
        "field_verified",
    )

    def completeness(self) -> int:
        """
        How filled-in this record is, 0-100.

        A record is never "incomplete" in a way that blocks anything -- this
        drives the invitation to contribute, nothing else.
        """
        checks = {
            "geom": self.geom is not None,
            "description": bool(self.description),
            "images": self.images.filter(moderation_status=ModerationStatus.APPROVED).exists(),
            "category": self.category_id is not None,
            "distances": bool(self.elevation_m or self.dist_addis_km or self.dist_adama_km),
            "best_season": bool(self.best_season),
            "visiting": bool(self.entrance_fee or self.opening_hours),
            "attributes": self.attributes.exists(),
            "managing_office": bool(self.managing_office),
            "field_verified": self.verification_status == "field_verified",
        }
        return round(sum(checks.values()) / len(checks) * 100)

    def shown_images(self):
        """
        The photos an admin has chosen to display, in the order they set.

        There is no cap. Approval decides whether a photo is *allowed*;
        this decides whether it is *shown*, and the admin can show as many
        as the place deserves. Falls back to every approved photo when
        nobody has curated the set yet, so a new site still shows what it
        has rather than nothing.
        """
        approved = self.images.filter(moderation_status=ModerationStatus.APPROVED)
        shown = list(approved.filter(is_primary=True))
        return shown or list(approved)


def site_image_upload_to(instance, filename):
    return f"sites/{instance.site.slug}/{filename}"


class ImageSource(models.TextChoices):
    OFFICIAL = "official", "Official / survey"
    VISITOR = "visitor", "Visitor contribution"


class SiteImage(TimeStampedModel):
    """
    A photo of a site, whoever took it.

    Visitor uploads and survey photos share one table because once a visitor
    photo is approved it IS a photo of the site -- there's nothing left to
    distinguish in the data model, only in the credit line.

    Two independent decisions live here, and confusing them is the easy
    mistake: `moderation_status` is whether a photo may be shown at all,
    `is_primary` is whether the admin has chosen to show it and `order` is
    where. Any number may be shown. See `Site.shown_images`.
    """

    site = models.ForeignKey(Site, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=site_image_upload_to)
    caption_om = models.CharField(max_length=255, blank=True)
    caption_am = models.CharField(max_length=255, blank=True)
    caption_en = models.CharField(max_length=255, blank=True)
    credit = models.CharField(max_length=200, blank=True)
    taken_on = models.DateField(null=True, blank=True)
    is_primary = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    source = models.CharField(
        max_length=20, choices=ImageSource.choices, default=ImageSource.OFFICIAL
    )
    contributor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="contributed_photos",
    )
    moderation_status = models.CharField(
        max_length=20,
        choices=ModerationStatus.choices,
        default=ModerationStatus.PENDING,
        help_text="Visitor uploads start pending. Staff uploads are approved on save.",
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(blank=True)

    class Meta:
        ordering = ["-is_primary", "order", "id"]
        indexes = [models.Index(fields=["site", "moderation_status"])]

    def __str__(self) -> str:
        return self.caption_en or f"Image for {self.site}"

    @property
    def caption(self) -> str:
        return self.caption_en or self.caption_om or self.caption_am

    @property
    def credit_line(self) -> str:
        """What renders under a visitor photo. Empty for official ones --
        the survey is the default and doesn't need saying."""
        if self.source != ImageSource.VISITOR:
            return self.credit
        if self.contributor and hasattr(self.contributor, "profile"):
            return f"Photo · {self.contributor.profile.name}"
        return self.credit or "Photo · visitor"

    def approve(self, reviewer):
        from django.utils import timezone

        self.moderation_status = ModerationStatus.APPROVED
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        self.save(update_fields=["moderation_status", "reviewed_by", "reviewed_at"])

    def reject(self, reviewer, note: str = ""):
        from django.utils import timezone

        self.moderation_status = ModerationStatus.REJECTED
        self.reviewed_by = reviewer
        self.reviewed_at = timezone.now()
        self.review_note = note
        self.save(
            update_fields=["moderation_status", "reviewed_by", "reviewed_at", "review_note"]
        )


class SiteAttribute(models.Model):
    """
    One open-ended fact about a site.

    The point of the whole progressive model: the field set is not fixed.
    "Crater diameter: 400 m" and "Camel trekking available: Yes — arranged at
    the gate" are both legitimate, and neither deserves a schema migration.
    Keys are multilingual because the label is content, not chrome.
    """

    site = models.ForeignKey(Site, on_delete=models.CASCADE, related_name="attributes")
    key_om = models.CharField("Key (Afaan Oromoo)", max_length=120, blank=True)
    key_am = models.CharField("Key (አማርኛ)", max_length=120, blank=True)
    key_en = models.CharField("Key (English)", max_length=120)
    value = models.CharField(max_length=500)
    icon = models.CharField(
        max_length=50, blank=True, help_text="Lucide icon name, if one fits. Optional."
    )
    order = models.PositiveSmallIntegerField(default=0)
    source = models.CharField(
        max_length=20, choices=ImageSource.choices, default=ImageSource.OFFICIAL
    )
    contributor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "id"]
        indexes = [models.Index(fields=["site", "order"])]

    def __str__(self) -> str:
        return f"{self.key_en}: {self.value}"


class Facility(TimeStampedModel, ProvenanceMixin, PublishableMixin, MultilingualNameMixin):
    """A supporting public facility near attraction sites (hotel, fuel, bank, ...)."""

    slug = models.SlugField(max_length=255, unique=True, blank=True)
    type = models.ForeignKey(FacilityType, on_delete=models.PROTECT, related_name="facilities")
    geom = gis_models.PointField(srid=4326, geography=True)
    woreda = models.ForeignKey(
        "geodata.AdminBoundary",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="facilities",
        limit_choices_to={"level": "woreda"},
    )
    town = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["name_en", "name_om"]
        verbose_name_plural = "facilities"

    def __str__(self) -> str:
        return self.display_name

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.display_name) or "facility"
            slug = base
            n = 1
            while Facility.objects.exclude(pk=self.pk).filter(slug=slug).exists():
                n += 1
                slug = f"{base}-{n}"
            self.slug = slug
        super().save(*args, **kwargs)
