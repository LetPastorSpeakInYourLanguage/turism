from django.urls import path

from . import views

app_name = "community"

urlpatterns = [
    path("", views.inbox, name="inbox"),
    path("photos/<int:pk>/decide/", views.photo_decide, name="photo_decide"),
    path("photos/batch/", views.photo_batch, name="photo_batch"),
    path("suggestions/<int:pk>/decide/", views.suggestion_decide, name="suggestion_decide"),
    path("comments/<int:pk>/decide/", views.comment_decide, name="comment_decide"),
    path("shown/", views.shown_index, name="shown_index"),
    path("shown/<slug:slug>/", views.shown, name="shown"),
]
