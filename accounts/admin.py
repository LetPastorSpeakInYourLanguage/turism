from django.contrib import admin

from .models import Profile


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "home_town", "preferred_lang", "created_at")
    list_filter = ("preferred_lang",)
    search_fields = ("display_name", "user__username", "user__email", "home_town")
    raw_id_fields = ("user",)
