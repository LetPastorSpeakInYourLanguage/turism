from django.contrib import admin

from .models import StagedFeature, UploadBatch


class StagedFeatureInline(admin.TabularInline):
    model = StagedFeature
    extra = 0
    fields = ("row_index", "action", "included", "validation_errors", "is_duplicate_of")
    readonly_fields = fields
    can_delete = False
    show_change_link = True

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(UploadBatch)
class UploadBatchAdmin(admin.ModelAdmin):
    list_display = ("original_name", "format", "target", "status", "chosen_srid", "created_at", "created_by")
    list_filter = ("status", "format", "target")
    readonly_fields = (
        "original_name",
        "format",
        "detected_srid",
        "detected_extent",
        "report",
        "error_message",
        "created_at",
        "updated_at",
    )
    search_fields = ("original_name",)
    inlines = [StagedFeatureInline]


@admin.register(StagedFeature)
class StagedFeatureAdmin(admin.ModelAdmin):
    list_display = ("batch", "row_index", "action", "included", "is_duplicate_of")
    list_filter = ("action", "included", "batch")
    readonly_fields = ("batch", "row_index", "raw_properties", "geom_original")
