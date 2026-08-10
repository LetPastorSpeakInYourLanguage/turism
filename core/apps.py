from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'core'

    def ready(self):
        from django.db.models.signals import post_delete, post_save

        from .models import UIString

        def _clear_ui_cache(**kwargs):
            from django.core.cache import cache

            from .i18n_content import UI_STRINGS_CACHE_KEY

            cache.delete(UI_STRINGS_CACHE_KEY)

        post_save.connect(_clear_ui_cache, sender=UIString, dispatch_uid="core_uistring_cache_clear_save")
        post_delete.connect(_clear_ui_cache, sender=UIString, dispatch_uid="core_uistring_cache_clear_delete")
