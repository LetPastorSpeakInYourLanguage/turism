from django.contrib import admin
from django.contrib.gis.admin import GISModelAdmin

from .models import AdminBoundary, Feature, Layer


@admin.register(AdminBoundary)
class AdminBoundaryAdmin(GISModelAdmin):
    gis_widget_kwargs = {"attrs": {"default_lat": 8.3, "default_lon": 39.0, "default_zoom": 8}}
    list_display = ("name_en", "level", "pcode", "parent", "area_km2")
    list_filter = ("level",)
    search_fields = ("name_en", "name_am", "name_om", "pcode")
    autocomplete_fields = ("parent",)


class FeatureInline(admin.TabularInline):
    model = Feature
    extra = 0
    fields = ("label", "properties")
    show_change_link = True


@admin.register(Layer)
class LayerAdmin(admin.ModelAdmin):
    list_display = ("name", "geom_type", "feature_count", "is_public", "updated_at")
    list_filter = ("geom_type", "is_public")
    search_fields = ("name", "description")
    prepopulated_fields = {"slug": ("name",)}
    readonly_fields = ("feature_count",)


@admin.register(Feature)
class FeatureAdmin(GISModelAdmin):
    gis_widget_kwargs = {"attrs": {"default_lat": 8.3, "default_lon": 39.0, "default_zoom": 8}}
    list_display = ("label", "layer", "updated_at")
    list_filter = ("layer",)
    search_fields = ("label",)
    autocomplete_fields = ("layer",)
