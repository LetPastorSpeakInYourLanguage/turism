from django.contrib import admin

from .models import ContentTranslation, UIString


@admin.register(UIString)
class UIStringAdmin(admin.ModelAdmin):
    list_display = ("key", "text_en")
    search_fields = ("key", "text_en")


@admin.register(ContentTranslation)
class ContentTranslationAdmin(admin.ModelAdmin):
    list_display = ("content_type", "object_id", "field", "lang_code", "is_machine_translated", "updated_at")
    list_filter = ("lang_code", "field", "content_type", "is_machine_translated")
    search_fields = ("text",)
