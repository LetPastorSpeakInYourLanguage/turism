"""
The core tourism domain: categories, attraction sites, facilities, and the
data-source registry that gives every imported record a paper trail back to
whichever survey round / document it came from.
"""

from django.contrib.gis.db import models as gis_models
from django.db import models
from django.db.models import Q
from django.urls import reverse
from django.utils.text import slugify

from core.models import (
    MultilingualNameMixin,
    ProvenanceMixin,
    PublishableMixin,
    TimeStampedModel,
)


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
    before someone gets a GPS reading on it. The public portal and API only
    ever surface sites where `geom` is set AND status is published.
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

    class Meta:
        ordering = ["name_en", "name_om"]
        constraints = [
            models.CheckConstraint(
                condition=Q(geom__isnull=False) | ~Q(status="published"),
                name="site_published_requires_geom",
            )
        ]
        indexes = [models.Index(fields=["status"])]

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
        super().save(*args, **kwargs)

    @property
    def description(self) -> str:
        return self.description_en or self.description_om or self.description_am

    def get_absolute_url(self):
        return reverse("portal:site_detail", kwargs={"slug": self.slug})


def site_image_upload_to(instance, filename):
    return f"sites/{instance.site.slug}/{filename}"


class SiteImage(TimeStampedModel):
    site = models.ForeignKey(Site, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=site_image_upload_to)
    caption_om = models.CharField(max_length=255, blank=True)
    caption_am = models.CharField(max_length=255, blank=True)
    caption_en = models.CharField(max_length=255, blank=True)
    credit = models.CharField(max_length=200, blank=True)
    taken_on = models.DateField(null=True, blank=True)
    is_primary = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-is_primary", "order", "id"]

    def __str__(self) -> str:
        return self.caption_en or f"Image for {self.site}"

    @property
    def caption(self) -> str:
        return self.caption_en or self.caption_om or self.caption_am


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
