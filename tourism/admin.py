from django.contrib import admin
from django.contrib.gis.admin import GISModelAdmin

from .models import Category, DataSource, Facility, FacilityType, Site, SiteImage


@admin.register(DataSource)
class DataSourceAdmin(admin.ModelAdmin):
    list_display = ("title", "organisation", "survey_round", "date")
    search_fields = ("title", "organisation", "file_reference")
    list_filter = ("organisation",)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name_en", "name_om", "slug", "order")
    prepopulated_fields = {"slug": ("name_en",)}
    ordering = ("order",)


@admin.register(FacilityType)
class FacilityTypeAdmin(admin.ModelAdmin):
    list_display = ("name_en", "name_om", "group", "slug")
    list_filter = ("group",)
    search_fields = ("name_en", "name_om", "name_am", "slug")
    prepopulated_fields = {"slug": ("name_en",)}


class SiteImageInline(admin.TabularInline):
    model = SiteImage
    extra = 1
    fields = ("image", "caption_en", "credit", "is_primary", "order")


@admin.register(Site)
class SiteAdmin(GISModelAdmin):
    """
    Uses GISModelAdmin (Django's current map-editing admin, since
    GeoModelAdmin/OSMGeoAdmin were removed in 5.0) so a staff user can drop or
    drag a pin to set/correct coordinates without touching raw lat/lon
    fields. This is the fastest path to closing the 30-of-47 sites gap.
    """

    gis_widget_kwargs = {"attrs": {"default_lat": 8.3, "default_lon": 39.0, "default_zoom": 9}}
    list_display = (
        "display_name",
        "category",
        "woreda",
        "status",
        "verification_status",
        "has_geom",
        "updated_at",
    )
    list_filter = ("status", "category", "woreda", "verification_status", "coordinate_confidence")
    search_fields = ("name_en", "name_om", "name_am", "alt_names", "kebele_ganda", "nearest_town")
    autocomplete_fields = ("woreda", "source")
    inlines = [SiteImageInline]
    readonly_fields = ("slug", "created_at", "updated_at")
    fieldsets = (
        ("Identity", {"fields": ("name_en", "name_om", "name_am", "alt_names", "slug", "category")}),
        ("Location", {"fields": ("geom", "elevation_m", "woreda", "woreda_label_raw", "kebele_ganda", "nearest_town")}),
        (
            "Distances (proposal Table 2)",
            {"fields": ("dist_addis_km", "dist_adama_km", "dist_woreda_town_km")},
        ),
        (
            "Description",
            {"fields": ("description_en", "description_om", "description_am", "history", "best_season")},
        ),
        ("Visitor info", {"fields": ("entrance_fee", "opening_hours", "contact_name", "contact_phone", "managing_office")}),
        (
            "Provenance & QA",
            {
                "fields": (
                    "source",
                    "collected_by",
                    "collected_on",
                    "gps_accuracy_m",
                    "verification_status",
                    "coordinate_confidence",
                    "data_issues",
                )
            },
        ),
        ("Publishing", {"fields": ("status", "published_at")}),
        ("Metadata", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    @admin.display(boolean=True, description="Has coordinates")
    def has_geom(self, obj):
        return obj.geom is not None

    def save_model(self, request, obj, form, change):
        if not obj.pk:
            obj.created_by = request.user
        obj.updated_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(Facility)
class FacilityAdmin(GISModelAdmin):
    gis_widget_kwargs = {"attrs": {"default_lat": 8.3, "default_lon": 39.0, "default_zoom": 9}}
    list_display = ("display_name", "type", "woreda", "town", "status", "updated_at")
    list_filter = ("status", "type__group", "type", "woreda", "verification_status")
    search_fields = ("name_en", "name_om", "name_am", "town", "phone")
    autocomplete_fields = ("woreda", "type", "source")
    readonly_fields = ("slug", "created_at", "updated_at")

    def save_model(self, request, obj, form, change):
        if not obj.pk:
            obj.created_by = request.user
        obj.updated_by = request.user
        super().save_model(request, obj, form, change)
