from django.urls import path

from . import views

app_name = "portal"

urlpatterns = [
    path("", views.explorer, name="explorer"),
    path("sites.geojson", views.sites_geojson, name="sites_geojson"),
    path("facilities.geojson", views.facilities_geojson, name="facilities_geojson"),
    path("sites/<slug:slug>/", views.site_detail, name="site_detail"),
    path("sites/<slug:slug>/download.geojson", views.site_geojson_download, name="site_geojson_download"),
    path("sites/<slug:slug>/download.gpx", views.site_gpx_download, name="site_gpx_download"),
    path("woredas/", views.woreda_list, name="woreda_list"),
    path("woredas/<str:pcode>/", views.woreda_detail, name="woreda_detail"),
    path("lang/<str:code>/", views.set_language, name="set_language"),
]
