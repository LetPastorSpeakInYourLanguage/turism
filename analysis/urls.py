from django.urls import path

from . import views

app_name = "analysis"

urlpatterns = [
    path("coverage/", views.coverage_gaps, name="coverage_gaps"),
    path("proximity/", views.proximity_tool, name="proximity_tool"),
    path("proximity/<slug:slug>/data/", views.proximity_data, name="proximity_data"),
]
