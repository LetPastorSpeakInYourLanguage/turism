import json

from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.gis.geos import GEOSGeometry
from django.core.files.base import ContentFile
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from core.models import ModerationStatus
from geodata.models import AdminBoundary, Layer
from tourism.models import Facility, ImageSource, Site, SiteImage

from . import services
from .forms import SRID_CHOICES, CRSForm, FacilityQuickForm, FieldMappingForm, SitePhotoUploadForm, SiteQuickForm, UploadForm
from .models import BatchStatus, UploadBatch


@staff_member_required
def dashboard(request):
    recent_batches = UploadBatch.objects.all()[:10]
    stats = {
        "sites_total": Site.objects.count(),
        "sites_with_geom": Site.objects.filter(geom__isnull=False).count(),
        "sites_published": Site.objects.filter(status="published").count(),
        "facilities_total": Facility.objects.count(),
        "layers_total": Layer.objects.count(),
    }
    return render(request, "ingest/dashboard.html", {"recent_batches": recent_batches, "stats": stats})


@staff_member_required
def qa_queue(request):
    sites_missing_geom = Site.objects.filter(geom__isnull=True).order_by("name_en", "name_om")
    sites_unverified = Site.objects.filter(geom__isnull=False, verification_status="unverified")
    flagged = Site.objects.exclude(data_issues="")
    site_dupes = services.find_nearby_pairs(Site)
    facility_dupes = services.find_nearby_pairs(Facility)
    no_photo = Site.objects.filter(geom__isnull=False, status="published", images__isnull=True)

    return render(
        request,
        "ingest/qa_queue.html",
        {
            "sites_missing_geom": sites_missing_geom,
            "sites_unverified": sites_unverified,
            "flagged": flagged,
            "site_dupes": site_dupes,
            "facility_dupes": facility_dupes,
            "no_photo": no_photo,
        },
    )


@staff_member_required
def upload_view(request):
    if request.method == "POST":
        form = UploadForm(request.POST, request.FILES)
        if form.is_valid():
            f = form.cleaned_data["file"]
            batch = UploadBatch(
                original_name=f.name,
                format=form.cleaned_data["format"],
                target=form.cleaned_data["target"],
                layer_name=form.cleaned_data.get("layer_name") or "",
                source=form.cleaned_data.get("source"),
                created_by=request.user,
            )
            batch.file.save(f.name, ContentFile(f.read()), save=True)
            if form.cleaned_data.get("admin_level"):
                batch.report = {"admin_level": form.cleaned_data["admin_level"]}
                batch.save(update_fields=["report"])
            try:
                services.parse_batch(batch)
            except services.IngestError as exc:
                batch.status = BatchStatus.FAILED
                batch.error_message = str(exc)
                batch.save(update_fields=["status", "error_message"])
                messages.error(request, f"Could not parse file: {exc}")
                return redirect("ingest:batch_detail", pk=batch.pk)
            return redirect("ingest:mapping", pk=batch.pk)
    else:
        form = UploadForm()
    return render(request, "ingest/upload.html", {"form": form})


@staff_member_required
def mapping_view(request, pk):
    batch = get_object_or_404(UploadBatch, pk=pk)
    columns = (batch.report or {}).get("columns", [])
    is_tabular = (batch.report or {}).get("tabular", False)

    samples = {}
    first_rows = batch.staged_features.all()[:3]
    for col in columns:
        samples[col] = [str(r.raw_properties.get(col, ""))[:40] for r in first_rows]

    if request.method == "POST":
        form = FieldMappingForm(request.POST, source_columns=columns, target=batch.target, is_tabular=is_tabular)
        if form.is_valid():
            field_map = form.as_field_map()
            lat_col = form.cleaned_data.get("lat_column")
            lon_col = form.cleaned_data.get("lon_column")
            services.apply_field_mapping(batch, field_map, lat_col=lat_col, lon_col=lon_col)
            return redirect("ingest:crs", pk=batch.pk)
    else:
        form = FieldMappingForm(source_columns=columns, target=batch.target, is_tabular=is_tabular)

    return render(request, "ingest/mapping.html", {"batch": batch, "form": form, "samples": samples})


@staff_member_required
def crs_view(request, pk):
    batch = get_object_or_404(UploadBatch, pk=pk)
    guessed = batch.detected_srid or services.guess_srid(batch)

    if request.method == "POST":
        form = CRSForm(request.POST)
        if form.is_valid():
            result = services.apply_crs(batch, form.cleaned_data["chosen_srid"])
            if not result["extent"]:
                messages.warning(request, "No features could be reprojected with that CRS -- check the choice and try again.")
            return redirect("ingest:preview", pk=batch.pk)
    else:
        form = CRSForm(initial={"chosen_srid": batch.chosen_srid or guessed})

    return render(
        request,
        "ingest/crs.html",
        {
            "batch": batch,
            "form": form,
            "guessed_srid": guessed,
            "detected_srid": batch.detected_srid,
            "srid_choices": SRID_CHOICES,
        },
    )


@staff_member_required
def preview_view(request, pk):
    batch = get_object_or_404(UploadBatch, pk=pk)

    if request.method == "POST":
        staged_ids = list(batch.staged_features.values_list("id", flat=True))
        for sid in staged_ids:
            included = request.POST.get(f"include_{sid}") == "on"
            batch.staged_features.filter(pk=sid).update(included=included)
        result = services.commit_batch(batch, user=request.user)
        messages.success(
            request,
            f"Committed: {result['created']} created, {result['updated']} updated, {result['skipped']} skipped.",
        )
        return redirect("ingest:batch_detail", pk=batch.pk)

    staged = batch.staged_features.all().order_by("row_index")
    return render(
        request,
        "ingest/preview.html",
        {
            "batch": batch,
            "staged": staged,
            "valid_count": staged.filter(validation_errors=[]).count(),
            "invalid_count": staged.exclude(validation_errors=[]).count(),
            "duplicate_count": staged.exclude(is_duplicate_of=None).count(),
        },
    )


@staff_member_required
def batch_geojson(request, pk):
    batch = get_object_or_404(UploadBatch, pk=pk)
    return JsonResponse(services.batch_features_geojson(batch))


@staff_member_required
def batch_list(request):
    batches = UploadBatch.objects.all()
    return render(request, "ingest/batch_list.html", {"batches": batches})


@staff_member_required
def batch_detail(request, pk):
    batch = get_object_or_404(UploadBatch, pk=pk)
    committed = batch.staged_features.exclude(committed_object_id=None) if batch.status == BatchStatus.COMMITTED else []
    return render(request, "ingest/batch_detail.html", {"batch": batch, "committed": committed})


# ---------------------------------------------------------------------------
# Manual entry: click-to-place / drag-to-edit on a live Leaflet map.
# Same underlying models as the bulk pipeline, so a single site can be
# corrected by hand without going through the whole upload flow.
# ---------------------------------------------------------------------------

@staff_member_required
def map_editor(request):
    return render(
        request,
        "ingest/map_editor.html",
        {
            "site_form": SiteQuickForm(),
            "facility_form": FacilityQuickForm(),
        },
    )


@staff_member_required
def sites_geojson(request):
    features = []
    for s in Site.objects.filter(geom__isnull=False).select_related("category"):
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(s.geom.geojson),
                "properties": {
                    "id": s.pk,
                    "kind": "site",
                    "name": s.display_name,
                    "status": s.status,
                    "category": s.category.name_en if s.category else "",
                    "color": s.category.color if s.category else "#2563eb",
                    "edit_url": reverse("ingest:site_edit", args=[s.pk]),
                },
            }
        )
    return JsonResponse({"type": "FeatureCollection", "features": features})


@staff_member_required
def facilities_geojson(request):
    features = []
    for f in Facility.objects.select_related("type"):
        features.append(
            {
                "type": "Feature",
                "geometry": json.loads(f.geom.geojson),
                "properties": {
                    "id": f.pk,
                    "kind": "facility",
                    "name": f.display_name,
                    "status": f.status,
                    "type": f.type.name_en if f.type else "",
                    "color": f.type.color if f.type else "#059669",
                    "edit_url": reverse("ingest:facility_edit", args=[f.pk]),
                },
            }
        )
    return JsonResponse({"type": "FeatureCollection", "features": features})


@staff_member_required
def boundaries_geojson(request):
    features = []
    for b in AdminBoundary.objects.filter(level="woreda"):
        features.append(
            {"type": "Feature", "geometry": json.loads(b.geom.geojson), "properties": {"name": b.name_en}}
        )
    return JsonResponse({"type": "FeatureCollection", "features": features})


@staff_member_required
def site_create(request):
    if request.method == "POST":
        form = SiteQuickForm(request.POST)
        if form.is_valid():
            obj = form.save(commit=False)
            obj.created_by = request.user
            obj.updated_by = request.user
            obj.save()
            messages.success(request, f'Created site "{obj.display_name}".')
            return redirect("ingest:map_editor")
    else:
        form = SiteQuickForm(initial={"latitude": request.GET.get("lat"), "longitude": request.GET.get("lng")})
    return render(request, "ingest/site_form.html", {"form": form, "is_new": True})


@staff_member_required
def site_edit(request, pk):
    site = get_object_or_404(Site, pk=pk)
    if request.method == "POST":
        form = SiteQuickForm(request.POST, instance=site)
        if form.is_valid():
            obj = form.save(commit=False)
            obj.updated_by = request.user
            obj.save()
            messages.success(request, f'Updated site "{obj.display_name}".')
            return redirect("ingest:site_edit", pk=obj.pk)
    else:
        form = SiteQuickForm(instance=site)
    return render(
        request,
        "ingest/site_form.html",
        {
            "form": form,
            "is_new": False,
            "obj": site,
            "photo_form": SitePhotoUploadForm(),
            "images": site.images.all(),
        },
    )


@staff_member_required
def site_photo_upload(request, pk):
    site = get_object_or_404(Site, pk=pk)
    if request.method == "POST":
        form = SitePhotoUploadForm(request.POST, request.FILES)
        files = request.FILES.getlist("photos")
        if files:
            credit = form.data.get("credit", "")
            has_primary = site.images.filter(is_primary=True).exists()
            for i, f in enumerate(files):
                # Staff uploads are the survey record itself -- approved on
                # arrival. Only visitor uploads go through moderation.
                SiteImage.objects.create(
                    site=site,
                    image=f,
                    credit=credit,
                    is_primary=(not has_primary and i == 0),
                    source=ImageSource.OFFICIAL,
                    moderation_status=ModerationStatus.APPROVED,
                    reviewed_by=request.user,
                    reviewed_at=timezone.now(),
                )
            messages.success(request, f"Uploaded {len(files)} photo(s).")
        else:
            messages.warning(request, "No files were selected.")
    return redirect("ingest:site_edit", pk=pk)


@staff_member_required
@require_POST
def site_photo_delete(request, pk, image_id):
    image = get_object_or_404(SiteImage, pk=image_id, site_id=pk)
    image.delete()
    messages.success(request, "Photo removed.")
    return redirect("ingest:site_edit", pk=pk)


@staff_member_required
@require_POST
def site_photo_set_primary(request, pk, image_id):
    site = get_object_or_404(Site, pk=pk)
    site.images.update(is_primary=False)
    site.images.filter(pk=image_id).update(is_primary=True)
    return redirect("ingest:site_edit", pk=pk)


@staff_member_required
def facility_create(request):
    if request.method == "POST":
        form = FacilityQuickForm(request.POST)
        if form.is_valid():
            obj = form.save(commit=False)
            obj.created_by = request.user
            obj.updated_by = request.user
            obj.save()
            messages.success(request, f'Created facility "{obj.display_name}".')
            return redirect("ingest:map_editor")
    else:
        form = FacilityQuickForm(initial={"latitude": request.GET.get("lat"), "longitude": request.GET.get("lng")})
    return render(request, "ingest/facility_form.html", {"form": form, "is_new": True})


@staff_member_required
def facility_edit(request, pk):
    facility = get_object_or_404(Facility, pk=pk)
    if request.method == "POST":
        form = FacilityQuickForm(request.POST, instance=facility)
        if form.is_valid():
            obj = form.save(commit=False)
            obj.updated_by = request.user
            obj.save()
            messages.success(request, f'Updated facility "{obj.display_name}".')
            return redirect("ingest:map_editor")
    else:
        form = FacilityQuickForm(instance=facility)
    return render(request, "ingest/facility_form.html", {"form": form, "is_new": False, "obj": facility})


@staff_member_required
@require_POST
def site_move(request, pk):
    """AJAX endpoint: drag a marker on the map editor to relocate a site."""
    site = get_object_or_404(Site, pk=pk)
    try:
        lat, lng = float(request.POST["lat"]), float(request.POST["lng"])
    except (KeyError, ValueError):
        return JsonResponse({"ok": False, "error": "Invalid coordinates."}, status=400)
    site.geom = GEOSGeometry(f"POINT({lng} {lat})", srid=4326)
    site.updated_by = request.user
    site.save(update_fields=["geom", "updated_by", "updated_at"])
    return JsonResponse({"ok": True})


@staff_member_required
@require_POST
def facility_move(request, pk):
    facility = get_object_or_404(Facility, pk=pk)
    try:
        lat, lng = float(request.POST["lat"]), float(request.POST["lng"])
    except (KeyError, ValueError):
        return JsonResponse({"ok": False, "error": "Invalid coordinates."}, status=400)
    facility.geom = GEOSGeometry(f"POINT({lng} {lat})", srid=4326)
    facility.updated_by = request.user
    facility.save(update_fields=["geom", "updated_by", "updated_at"])
    return JsonResponse({"ok": True})
