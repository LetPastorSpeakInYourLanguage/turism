from django.urls import path

from . import auth_views, views

app_name = "api"

urlpatterns = [
    # -- read ---------------------------------------------------------------
    path("sites/", views.SiteFeatureList.as_view(), name="sites"),
    path("sites/search/", views.SiteSearchList.as_view(), name="site_search"),
    path("sites/<slug:slug>/", views.SiteDetail.as_view(), name="site_detail"),
    path("facilities/", views.FacilityFeatureList.as_view(), name="facilities"),
    path("taxonomy/", views.taxonomy, name="taxonomy"),
    path("strings/", views.ui_strings, name="strings"),
    path("basemap/", views.basemap, name="basemap"),
    # -- downloads (moved off the retired portal app) -----------------------
    path("sites/<slug:slug>/download.geojson", views.site_geojson_download, name="site_geojson"),
    path("sites/<slug:slug>/download.gpx", views.site_gpx_download, name="site_gpx"),
    # -- community ----------------------------------------------------------
    path("sites/<slug:slug>/comments/", views.SiteComments.as_view(), name="comments"),
    path("comments/<int:pk>/like/", views.comment_like, name="comment_like"),
    path("comments/<int:pk>/report/", views.comment_report, name="comment_report"),
    path("sites/<slug:slug>/photos/", views.SitePhotoUpload.as_view(), name="photo_upload"),
    path("suggestions/", views.SuggestionCreate.as_view(), name="suggestions"),
    # -- session ------------------------------------------------------------
    path("me/", views.me, name="me"),
    path("me/avatar/", auth_views.update_avatar, name="update_avatar"),
    path("me/change-password/", auth_views.change_password, name="change_password"),
    path("me/contributions/", views.my_contributions, name="my_contributions"),
    path("auth/csrf/", auth_views.csrf, name="csrf"),
    path("auth/register/", auth_views.register, name="register"),
    path("auth/login/", auth_views.login_view, name="login"),
    path("auth/logout/", auth_views.logout_view, name="logout"),
    path("auth/verify-email/", auth_views.verify_email, name="verify_email"),
    path("auth/resend-verification/", auth_views.resend_verification, name="resend_verification"),
    path("auth/request-password-reset/", auth_views.request_password_reset, name="request_password_reset"),
    path("auth/confirm-password-reset/", auth_views.confirm_password_reset, name="confirm_password_reset"),
]
