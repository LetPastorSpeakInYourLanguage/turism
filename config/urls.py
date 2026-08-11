"""
URL configuration for config project.
"""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("api.urls")),
    path("manage/", include("ingest.urls")),
    path("manage/analysis/", include("analysis.urls")),
    path("manage/moderation/", include("community.urls")),
    # The public site is served by the Next.js app; what remains here is the
    # redirect layer that keeps already-indexed Django URLs alive.
    path("", include("portal.urls")),
]

if settings.DEBUG:
    from django.conf.urls.static import static

    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

if settings.DEBUG:
    import debug_toolbar

    urlpatterns += [path("__debug__/", include(debug_toolbar.urls))]
