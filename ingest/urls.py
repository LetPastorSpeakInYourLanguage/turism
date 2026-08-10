from django.urls import path

from . import views

app_name = "ingest"

urlpatterns = [
    path("", views.dashboard, name="dashboard"),
    path("qa/", views.qa_queue, name="qa_queue"),
    # Bulk upload pipeline
    path("upload/", views.upload_view, name="upload"),
    path("batches/", views.batch_list, name="batch_list"),
    path("batches/<int:pk>/", views.batch_detail, name="batch_detail"),
    path("batches/<int:pk>/mapping/", views.mapping_view, name="mapping"),
    path("batches/<int:pk>/crs/", views.crs_view, name="crs"),
    path("batches/<int:pk>/preview/", views.preview_view, name="preview"),
    path("batches/<int:pk>/geojson/", views.batch_geojson, name="batch_geojson"),
    # Manual Leaflet map editor
    path("map/", views.map_editor, name="map_editor"),
    path("map/sites.geojson", views.sites_geojson, name="sites_geojson"),
    path("map/facilities.geojson", views.facilities_geojson, name="facilities_geojson"),
    path("map/boundaries.geojson", views.boundaries_geojson, name="boundaries_geojson"),
    path("sites/new/", views.site_create, name="site_create"),
    path("sites/<int:pk>/edit/", views.site_edit, name="site_edit"),
    path("sites/<int:pk>/move/", views.site_move, name="site_move"),
    path("sites/<int:pk>/photos/upload/", views.site_photo_upload, name="site_photo_upload"),
    path("sites/<int:pk>/photos/<int:image_id>/delete/", views.site_photo_delete, name="site_photo_delete"),
    path("sites/<int:pk>/photos/<int:image_id>/primary/", views.site_photo_set_primary, name="site_photo_set_primary"),
    path("facilities/new/", views.facility_create, name="facility_create"),
    path("facilities/<int:pk>/edit/", views.facility_edit, name="facility_edit"),
    path("facilities/<int:pk>/move/", views.facility_move, name="facility_move"),
]
