"""
Assign the `woreda` FK on Site/Facility rows that have coordinates but no
woreda link yet, using spatial containment against AdminBoundary.

Falls back to nearest-woreda-by-distance when a point doesn't fall inside
any woreda polygon -- this happens for real coordinates near a lake shore
or zone edge, where COD-AB's admin3 polygons don't perfectly tile right up
to the water (confirmed during Phase 1 testing: a Batu-area point landed
~2.4km outside its nearest woreda polygon). A generous "nearest within
15km" fallback threshold catches these without silently guessing for
wildly out-of-zone points.
"""

from django.contrib.gis.db.models.functions import Distance
from django.core.management.base import BaseCommand

from geodata.models import AdminBoundary
from tourism.models import Facility, Site

NEAREST_FALLBACK_KM = 15


class Command(BaseCommand):
    help = "Backfill Site/Facility.woreda for rows with coordinates but no woreda link."

    def handle(self, *args, **options):
        for model in (Site, Facility):
            contained = fallback = unresolved = 0
            qs = model.objects.filter(geom__isnull=False, woreda__isnull=True)
            for obj in qs:
                hit = AdminBoundary.objects.filter(level="woreda", geom__contains=obj.geom).first()
                if hit:
                    obj.woreda = hit
                    obj.save(update_fields=["woreda"])
                    contained += 1
                    continue
                nearest = (
                    AdminBoundary.objects.filter(level="woreda")
                    .annotate(dist=Distance("geom", obj.geom))
                    .order_by("dist")
                    .first()
                )
                if nearest and nearest.dist.km <= NEAREST_FALLBACK_KM:
                    obj.woreda = nearest
                    obj.save(update_fields=["woreda"])
                    fallback += 1
                else:
                    unresolved += 1
                    self.stdout.write(self.style.WARNING(f"  unresolved: {model.__name__} #{obj.pk} {obj}"))

            self.stdout.write(
                f"{model.__name__}: {contained} by containment, {fallback} by nearest-within-"
                f"{NEAREST_FALLBACK_KM}km, {unresolved} unresolved."
            )
