"""
The moderation inbox.

Built for the job it actually is: an admin saying yes, quickly, many times.
So the queue is a card stack rather than a table, Approve and Reject are the
two largest things on screen, and A / R / arrow keys clear a backlog without
touching the mouse.

Three streams feed one queue -- pending photos (`SiteImage`), pending
suggestions (`Suggestion`), and comments that readers have reported
(`CommentReport`). They are different models because they mean different
things; they are one screen because they are one person's morning.
"""

from django.contrib import messages
from django.contrib.admin.views.decorators import staff_member_required
from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from core.models import ModerationStatus
from tourism.models import Site, SiteImage

from .models import (
    Comment,
    CommentReport,
    EDITABLE_SITE_FIELDS,
    Suggestion,
    SuggestionKind,
)

KINDS = [
    ("photos", "Photos"),
    ("places", "New places"),
    ("facilities", "New facilities"),
    ("edits", "Corrections"),
    ("flags", "Reported comments"),
]


def _pending_counts():
    return {
        "photos": SiteImage.objects.filter(
            moderation_status=ModerationStatus.PENDING
        ).count(),
        "places": Suggestion.objects.filter(
            status=ModerationStatus.PENDING, kind=SuggestionKind.NEW_PLACE
        ).count(),
        "facilities": Suggestion.objects.filter(
            status=ModerationStatus.PENDING, kind=SuggestionKind.NEW_FACILITY
        ).count(),
        "edits": Suggestion.objects.filter(
            status=ModerationStatus.PENDING, kind=SuggestionKind.FIELD_EDIT
        ).count(),
        "flags": Comment.objects.filter(
            reports__resolved=False, status="visible"
        ).distinct().count(),
    }


@staff_member_required
def inbox(request):
    kind = request.GET.get("kind") or "photos"
    if kind not in dict(KINDS):
        kind = "photos"

    cards = []
    if kind == "photos":
        # Grouped by site: a contributor usually uploads a set, and deciding
        # on the set at once is the difference between one click and eight.
        pending = (
            SiteImage.objects.filter(moderation_status=ModerationStatus.PENDING)
            .select_related("site", "contributor", "contributor__profile")
            .order_by("site_id", "created_at")
        )
        grouped: dict[int, dict] = {}
        for image in pending:
            group = grouped.setdefault(
                image.site_id,
                {"site": image.site, "contributor": image.contributor, "images": []},
            )
            group["images"].append(image)
        cards = list(grouped.values())

    elif kind == "flags":
        cards = (
            Comment.objects.filter(reports__resolved=False, status="visible")
            .select_related("site", "author", "author__profile")
            .annotate(report_count=Count("reports"))
            .prefetch_related("reports")
            .distinct()
        )

    else:
        kind_map = {
            "places": SuggestionKind.NEW_PLACE,
            "facilities": SuggestionKind.NEW_FACILITY,
            "edits": SuggestionKind.FIELD_EDIT,
        }
        cards = (
            Suggestion.objects.filter(
                status=ModerationStatus.PENDING, kind=kind_map[kind]
            )
            .select_related(
                "target_site", "target_facility", "submitted_by", "submitted_by__profile"
            )
            .order_by("created_at")
        )

    return render(
        request,
        "community/inbox.html",
        {
            "kind": kind,
            "kinds": KINDS,
            "cards": cards,
            "counts": _pending_counts(),
        },
    )


# ---------------------------------------------------------------------------
# Decisions
# ---------------------------------------------------------------------------
@staff_member_required
@require_POST
def photo_decide(request, pk):
    image = get_object_or_404(SiteImage, pk=pk)
    if request.POST.get("decision") == "approve":
        image.approve(request.user)
        messages.success(request, f"Approved a photo of {image.site.display_name}.")
    else:
        image.reject(request.user, request.POST.get("note", ""))
        messages.info(request, "Photo rejected.")
    return redirect(request.POST.get("next") or reverse("community:inbox"))


@staff_member_required
@require_POST
def photo_batch(request):
    """Approve or reject a whole upload at once."""
    ids = request.POST.getlist("image_id")
    images = SiteImage.objects.filter(pk__in=ids, moderation_status=ModerationStatus.PENDING)
    approve = request.POST.get("decision") == "approve"

    count = images.update(
        moderation_status=(
            ModerationStatus.APPROVED if approve else ModerationStatus.REJECTED
        ),
        reviewed_by=request.user,
        reviewed_at=timezone.now(),
    )
    messages.success(
        request, f"{'Approved' if approve else 'Rejected'} {count} photo{'s' if count != 1 else ''}."
    )
    return redirect(request.POST.get("next") or f"{reverse('community:inbox')}?kind=photos")


@staff_member_required
@require_POST
def suggestion_decide(request, pk):
    suggestion = get_object_or_404(Suggestion, pk=pk)
    if request.POST.get("decision") == "approve":
        try:
            result = suggestion.apply(request.user)
        except ValueError as exc:
            # An approval that can't be applied must not silently mark itself
            # approved -- the contributor would be told their edit landed.
            messages.error(request, f"Could not apply: {exc}")
        else:
            messages.success(request, f"Applied to {result}.")
    else:
        suggestion.reject(request.user, request.POST.get("note", ""))
        messages.info(request, "Suggestion declined.")
    return redirect(request.POST.get("next") or reverse("community:inbox"))


@staff_member_required
@require_POST
def comment_decide(request, pk):
    comment = get_object_or_404(Comment, pk=pk)
    if request.POST.get("decision") == "remove":
        comment.remove(request.user, request.POST.get("note", ""))
        messages.info(request, "Comment removed.")
    comment.reports.filter(resolved=False).update(
        resolved=True, resolved_by=request.user, resolved_at=timezone.now()
    )
    return redirect(request.POST.get("next") or f"{reverse('community:inbox')}?kind=flags")


# ---------------------------------------------------------------------------
# Which photos a place shows
# ---------------------------------------------------------------------------
@staff_member_required
def shown(request, slug):
    """
    Choose which approved photos a place actually shows, and in what order.

    Not a top-N picker: an admin may show as many as they like. Approval
    said the photo is allowed; this says it is displayed. The map card
    carousel and the detail-page hero both read this set, in this order.
    """
    site = get_object_or_404(Site, slug=slug)
    approved = site.images.filter(moderation_status=ModerationStatus.APPROVED)

    if request.method == "POST":
        chosen = [int(pk) for pk in request.POST.getlist("shown") if pk]
        approved.update(is_primary=False)
        for order, pk in enumerate(chosen):
            approved.filter(pk=pk).update(is_primary=True, order=order)
        messages.success(
            request,
            f"{len(chosen)} photo{'s' if len(chosen) != 1 else ''} now shown for "
            f"{site.display_name}.",
        )
        return redirect("community:shown", slug=slug)

    return render(
        request,
        "community/shown.html",
        {
            "site": site,
            "images": approved,
            "shown_ids": list(
                approved.filter(is_primary=True).order_by("order").values_list("pk", flat=True)
            ),
        },
    )


@staff_member_required
def shown_index(request):
    """Sites with photos, uncurated ones first -- those are where a choice
    would change what a visitor sees."""
    sites = (
        Site.objects.annotate(
            approved=Count(
                "images",
                filter=Q(images__moderation_status=ModerationStatus.APPROVED),
                distinct=True,
            ),
            chosen=Count(
                "images",
                filter=Q(
                    images__moderation_status=ModerationStatus.APPROVED,
                    images__is_primary=True,
                ),
                distinct=True,
            ),
        )
        .filter(approved__gt=0)
        .order_by("chosen", "-approved")
    )
    return render(request, "community/shown_index.html", {"sites": sites})
