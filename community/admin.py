"""
Django-admin registration for the community models.

This is the raw fallback, not the working surface -- moderators use
`/manage/moderation/`, which is built for saying yes quickly. What's here
exists so a superuser can always reach a record directly.
"""

from django.contrib import admin

from .models import Comment, CommentImage, CommentLike, CommentReport, Suggestion


class CommentImageInline(admin.TabularInline):
    model = CommentImage
    extra = 0


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("author_name", "site", "short_body", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("body", "author__username", "site__name_en", "site__name_om")
    raw_id_fields = ("site", "author", "removed_by")
    date_hierarchy = "created_at"
    inlines = [CommentImageInline]

    @admin.display(description="Comment")
    def short_body(self, obj):
        return obj.body[:60] + ("…" if len(obj.body) > 60 else "")


@admin.register(CommentReport)
class CommentReportAdmin(admin.ModelAdmin):
    list_display = ("comment", "reason", "reporter", "resolved", "created_at")
    list_filter = ("resolved", "reason")
    raw_id_fields = ("comment", "reporter", "resolved_by")


@admin.register(Suggestion)
class SuggestionAdmin(admin.ModelAdmin):
    list_display = ("kind", "target", "field", "submitted_by", "status", "created_at")
    list_filter = ("kind", "status", "created_at")
    search_fields = ("field", "after_value", "note", "submitted_by__username")
    raw_id_fields = (
        "target_site",
        "target_facility",
        "submitted_by",
        "reviewed_by",
        "created_site",
        "created_facility",
    )
    date_hierarchy = "created_at"


admin.site.register(CommentLike)
