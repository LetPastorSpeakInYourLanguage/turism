"""
Serialisers for the public v1 API.

Two rules hold throughout:

1. **The client never does translation logic.** Every text field arrives
   already resolved for the requested language, through
   `core.i18n_content.localized`, with its full fallback chain. The Next.js
   app asks for `?lang=am` and gets Amharic or the best available substitute
   -- it does not know the fallback order exists.

2. **Absent is absent.** A field with no value is omitted or null, never an
   empty string dressed up as content. The UI turns each gap into an
   invitation to contribute, and it can only do that if it can tell a real
   gap from a blank.
"""

from rest_framework import serializers
from rest_framework_gis.serializers import GeoFeatureModelSerializer

from community.models import Comment, Suggestion, SuggestionKind
from core.i18n_content import DEFAULT_LANG, localized, localized_from
from core.models import ModerationStatus
from geodata.models import AdminBoundary
from tourism.models import (
    Category,
    Facility,
    FacilityType,
    ImageSource,
    Site,
    SiteAttribute,
    SiteImage,
)


class LocalizedMixin:
    """Resolves `name`/`description`/... for the request language, using the
    bulk translation cache the view put in context when there is one."""

    @property
    def lang(self) -> str:
        return self.context.get("lang", DEFAULT_LANG)

    def loc(self, obj, base: str) -> str:
        cache = self.context.get("translations")
        if cache is None:
            return localized(obj, base, self.lang)
        return localized_from(cache, obj, base, self.lang)


# ---------------------------------------------------------------------------
# Taxonomy
# ---------------------------------------------------------------------------
class CategorySerializer(LocalizedMixin, serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ("slug", "name", "icon", "color", "order")

    def get_name(self, obj):
        return self.loc(obj, "name")


class FacilityTypeSerializer(LocalizedMixin, serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = FacilityType
        fields = ("slug", "name", "group", "icon", "color")

    def get_name(self, obj):
        return self.loc(obj, "name")


class WoredaSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = AdminBoundary
        fields = ("pcode", "name", "name_en", "name_om", "name_am", "area_km2", "population")

    def get_name(self, obj):
        lang = self.context.get("lang", DEFAULT_LANG)
        return getattr(obj, f"name_{lang}", "") or obj.name_en


# ---------------------------------------------------------------------------
# Images and attributes
# ---------------------------------------------------------------------------
class SiteImageSerializer(LocalizedMixin, serializers.ModelSerializer):
    url = serializers.SerializerMethodField()
    caption = serializers.SerializerMethodField()
    credit = serializers.CharField(source="credit_line")
    is_shown = serializers.BooleanField(source="is_primary")
    contributor = serializers.SerializerMethodField()

    class Meta:
        model = SiteImage
        fields = (
            "id",
            "url",
            "caption",
            "credit",
            "taken_on",
            "is_shown",
            "order",
            "source",
            "contributor",
            "moderation_status",
        )

    def get_url(self, obj):
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def get_caption(self, obj):
        return self.loc(obj, "caption") or None

    def get_contributor(self, obj):
        if obj.source != ImageSource.VISITOR or not obj.contributor:
            return None
        profile = getattr(obj.contributor, "profile", None)
        return profile.name if profile else obj.contributor.username


class SiteAttributeSerializer(LocalizedMixin, serializers.ModelSerializer):
    key = serializers.SerializerMethodField()

    class Meta:
        model = SiteAttribute
        fields = ("id", "key", "value", "icon", "order", "source")

    def get_key(self, obj):
        return self.loc(obj, "key")


# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------
class SiteCardFieldsMixin(LocalizedMixin, serializers.Serializer):
    """
    The fields every compact representation of a site shares -- the map
    marker, the search row, the rail card, the "nearby" strip.

    Lives in a mixin because the two concrete serialisers below have
    different base classes: one emits GeoJSON, one emits a flat object, and
    `GeoFeatureModelSerializer` wraps its list output in a FeatureCollection
    which is wrong for a list that includes sites with no coordinates.

    It subclasses `Serializer` rather than being a plain mixin because DRF's
    metaclass only inherits declared fields from bases that carry
    `_declared_fields` -- on a plain mixin every field below is silently
    dropped.
    """

    name = serializers.SerializerMethodField()
    alt_name = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    category_slug = serializers.CharField(source="category.slug", default=None)
    woreda = serializers.SerializerMethodField()
    thumbnail = serializers.SerializerMethodField()
    photo_count = serializers.IntegerField(read_only=True)
    verified = serializers.SerializerMethodField()

    CARD_FIELDS = (
        "slug",
        "name",
        "alt_name",
        "category",
        "category_slug",
        "woreda",
        "thumbnail",
        "photo_count",
        "verified",
    )

    def get_name(self, obj):
        return self.loc(obj, "name")

    def get_alt_name(self, obj):
        """
        The name in whichever other language the visitor isn't reading --
        the muted second line under every place name in the design.

        Compared against the resolved name rather than against `self.lang`:
        most sites have no English name yet, so `localized()` already fell
        back to the Oromo one, and picking "the other language" naively
        would print the same string twice.
        """
        shown = self.loc(obj, "name")
        for code in ("om", "en", "am"):
            value = getattr(obj, f"name_{code}", "")
            if value and value != shown:
                return value
        return None

    def get_category(self, obj):
        return self.loc(obj.category, "name") if obj.category else None

    def get_woreda(self, obj):
        if not obj.woreda:
            return None
        return getattr(obj.woreda, f"name_{self.lang}", "") or obj.woreda.name_en

    def get_thumbnail(self, obj):
        image = next(
            (i for i in obj.images.all() if i.moderation_status == ModerationStatus.APPROVED),
            None,
        )
        if not image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(image.image.url) if request else image.image.url

    def get_verified(self, obj):
        return obj.verification_status == "field_verified"


class SiteFeatureSerializer(SiteCardFieldsMixin, GeoFeatureModelSerializer):
    """The map payload: one GeoJSON feature per site, and nothing the map
    doesn't draw."""

    class Meta:
        model = Site
        geo_field = "geom"
        id_field = "slug"
        fields = SiteCardFieldsMixin.CARD_FIELDS


class SiteListSerializer(SiteCardFieldsMixin, serializers.ModelSerializer):
    """
    Flat form for search results, the rail, and the crawlable list.

    These **include sites with no coordinates** -- a register entry that is
    only a name still has to be findable -- so this can't be a
    FeatureCollection. `geom` comes through as `[lat, lon]` or null.
    """

    geom = serializers.SerializerMethodField()
    has_location = serializers.SerializerMethodField()

    class Meta:
        model = Site
        fields = SiteCardFieldsMixin.CARD_FIELDS + ("geom", "has_location")

    def get_geom(self, obj):
        return [obj.geom.y, obj.geom.x] if obj.geom else None

    def get_has_location(self, obj):
        return obj.geom is not None


class NearbyFacilitySerializer(LocalizedMixin, serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    type = serializers.SerializerMethodField()
    type_slug = serializers.CharField(source="type.slug")
    icon = serializers.CharField(source="type.icon")
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = Facility
        fields = ("slug", "name", "type", "type_slug", "icon", "phone", "distance_km")

    def get_name(self, obj):
        return self.loc(obj, "name")

    def get_type(self, obj):
        return self.loc(obj.type, "name") if obj.type else None

    def get_distance_km(self, obj):
        dist = getattr(obj, "dist", None)
        return round(dist.km, 1) if dist is not None else None


class CommentSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    images = serializers.SerializerMethodField()
    like_count = serializers.IntegerField(read_only=True)
    liked_by_me = serializers.SerializerMethodField()
    removed = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = (
            "id",
            "author",
            "body",
            "created_at",
            "images",
            "like_count",
            "liked_by_me",
            "removed",
            "removed_reason",
        )
        read_only_fields = ("id", "created_at", "removed", "removed_reason")

    def get_author(self, obj):
        if obj.status != "visible" or not obj.author:
            return None
        profile = getattr(obj.author, "profile", None)
        return {
            "name": obj.author_name,
            "initials": profile.initials if profile else "?",
            "home_town": profile.home_town if profile else "",
        }

    def get_images(self, obj):
        if obj.status != "visible":
            return []
        request = self.context.get("request")
        return [
            request.build_absolute_uri(i.image.url) if request else i.image.url
            for i in obj.images.all()
        ]

    def get_liked_by_me(self, obj):
        user = getattr(self.context.get("request"), "user", None)
        if not user or not user.is_authenticated:
            return False
        return obj.likes.filter(user=user).exists()

    def get_removed(self, obj):
        return obj.status != "visible"

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # A removed comment leaves a tombstone: the thread keeps its shape,
        # but nothing of the original text or author survives to the client.
        if data["removed"]:
            data["body"] = ""
        return data


class SiteDetailSerializer(LocalizedMixin, serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    names = serializers.SerializerMethodField()
    description = serializers.SerializerMethodField()
    category = CategorySerializer(read_only=True)
    woreda = WoredaSerializer(read_only=True)
    geom = serializers.SerializerMethodField()
    images = serializers.SerializerMethodField()
    shown = serializers.SerializerMethodField()
    attributes = serializers.SerializerMethodField()
    facts = serializers.SerializerMethodField()
    completeness = serializers.IntegerField(read_only=True, source="completeness_value")
    stats = serializers.SerializerMethodField()

    class Meta:
        model = Site
        fields = (
            "slug",
            "name",
            "names",
            "alt_names",
            "description",
            "history",
            "category",
            "woreda",
            "geom",
            "elevation_m",
            "kebele_ganda",
            "nearest_town",
            "dist_addis_km",
            "dist_adama_km",
            "dist_woreda_town_km",
            "best_season",
            "entrance_fee",
            "opening_hours",
            "contact_name",
            "contact_phone",
            "managing_office",
            "verification_status",
            "coordinate_confidence",
            "images",
            "shown",
            "attributes",
            "facts",
            "completeness",
            "stats",
        )

    def get_name(self, obj):
        return self.loc(obj, "name")

    def get_names(self, obj):
        """All three survey languages, so the detail page can show the local
        name alongside the reader's without a second request."""
        return {k: v for k, v in
                (("om", obj.name_om), ("am", obj.name_am), ("en", obj.name_en)) if v}

    def get_description(self, obj):
        return self.loc(obj, "description") or None

    def get_geom(self, obj):
        return [obj.geom.y, obj.geom.x] if obj.geom else None

    def _approved(self, obj):
        return [i for i in obj.images.all()
                if i.moderation_status == ModerationStatus.APPROVED]

    def get_images(self, obj):
        return SiteImageSerializer(self._approved(obj), many=True, context=self.context).data

    def get_shown(self, obj):
        """
        The photos the admin chose to display, in their order. No cap --
        approval decides what may be shown, this decides what is. Falls
        back to everything approved when nobody has curated yet.
        """
        approved = self._approved(obj)
        shown = [i for i in approved if i.is_primary]
        return SiteImageSerializer(shown or approved, many=True, context=self.context).data

    def get_attributes(self, obj):
        return SiteAttributeSerializer(
            obj.attributes.all(), many=True, context=self.context
        ).data

    def get_facts(self, obj):
        """
        The key-facts grid, already assembled: the fixed columns that have a
        value, followed by the open-ended attributes. The client renders
        whatever it's given and never has to know which came from where --
        that's what makes the field set genuinely extensible.
        """
        facts = []

        def add(key, value, icon=None):
            if value not in (None, "", []):
                facts.append({"key": key, "value": str(value), "icon": icon})

        add("Elevation", f"{obj.elevation_m:,.0f} m" if obj.elevation_m else None, "mountain")
        add("From Addis Ababa", f"{obj.dist_addis_km:g} km" if obj.dist_addis_km else None, "map-pin")
        add("From Adama", f"{obj.dist_adama_km:g} km" if obj.dist_adama_km else None, "map-pin")
        add("Best season", obj.best_season, "calendar")
        add("Entrance fee", obj.entrance_fee, "ticket")
        add("Opening hours", obj.opening_hours, "clock")
        add("Nearest town", obj.nearest_town, "building")
        add("Managing office", obj.managing_office, "landmark")

        for attr in obj.attributes.all():
            facts.append(
                {"key": self.loc(attr, "key"), "value": attr.value, "icon": attr.icon or None}
            )
        return facts

    def get_stats(self, obj):
        return {
            "photos": len(self._approved(obj)),
            "comments": obj.comments.filter(status="visible").count(),
        }


# ---------------------------------------------------------------------------
# Facilities
# ---------------------------------------------------------------------------
class FacilityFeatureSerializer(LocalizedMixin, GeoFeatureModelSerializer):
    name = serializers.SerializerMethodField()
    type = serializers.SerializerMethodField()
    type_slug = serializers.CharField(source="type.slug")
    icon = serializers.CharField(source="type.icon")
    group = serializers.CharField(source="type.group")

    class Meta:
        model = Facility
        geo_field = "geom"
        id_field = "slug"
        fields = ("slug", "name", "type", "type_slug", "icon", "group", "phone", "town")

    def get_name(self, obj):
        return self.loc(obj, "name")

    def get_type(self, obj):
        return self.loc(obj.type, "name") if obj.type else None


# ---------------------------------------------------------------------------
# Contribution -- write paths
# ---------------------------------------------------------------------------
class CommentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ("body",)

    def validate_body(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Write a little more than that.")
        if len(value) > 4000:
            raise serializers.ValidationError("That's longer than a comment can be.")
        return value


class SuggestionCreateSerializer(serializers.ModelSerializer):
    site = serializers.SlugRelatedField(
        slug_field="slug", queryset=Site.objects.all(), source="target_site",
        required=False, allow_null=True,
    )
    facility = serializers.SlugRelatedField(
        slug_field="slug", queryset=Facility.objects.all(), source="target_facility",
        required=False, allow_null=True,
    )

    class Meta:
        model = Suggestion
        fields = ("kind", "site", "facility", "field", "before_value", "after_value",
                  "payload", "note")

    def validate(self, attrs):
        kind = attrs.get("kind")

        if kind == SuggestionKind.FIELD_EDIT:
            from community.models import EDITABLE_FACILITY_FIELDS, EDITABLE_SITE_FIELDS

            target_site = attrs.get("target_site")
            target_facility = attrs.get("target_facility")
            if not (target_site or target_facility):
                raise serializers.ValidationError(
                    "A correction needs to say which record it corrects."
                )
            allowed = EDITABLE_FACILITY_FIELDS if target_facility else EDITABLE_SITE_FIELDS
            if attrs.get("field") not in allowed:
                raise serializers.ValidationError(
                    {"field": "That field can't be edited by suggestion."}
                )
            if not str(attrs.get("after_value", "")).strip():
                raise serializers.ValidationError(
                    {"after_value": "A correction needs a new value."}
                )

        elif kind in (SuggestionKind.NEW_PLACE, SuggestionKind.NEW_FACILITY):
            payload = attrs.get("payload") or {}
            # The minimum viable submission is a name and nothing else. That
            # is the entire premise of the progressive model -- do not add
            # more required fields here.
            has_name = any(payload.get(k) for k in ("name_en", "name_om", "name_am"))
            if not has_name:
                raise serializers.ValidationError(
                    {"payload": "Tell us what the place is called. Everything else can wait."}
                )
            if kind == SuggestionKind.NEW_FACILITY and not payload.get("geom"):
                raise serializers.ValidationError(
                    {"payload": "A facility needs a location — drop a pin on the map."}
                )
        return attrs


class MySuggestionSerializer(serializers.ModelSerializer):
    """The contributor's own view of what they submitted, for /me/contributions."""

    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    field_label = serializers.CharField(read_only=True)
    target_name = serializers.SerializerMethodField()
    target_slug = serializers.SerializerMethodField()

    class Meta:
        model = Suggestion
        fields = ("id", "kind", "kind_label", "status", "status_label", "field",
                  "field_label", "before_value", "after_value", "payload", "note",
                  "review_note", "created_at", "reviewed_at", "target_name", "target_slug")

    def get_target_name(self, obj):
        target = obj.target or obj.created_site or obj.created_facility
        if target:
            return target.display_name
        payload = obj.payload or {}
        return payload.get("name_en") or payload.get("name_om") or payload.get("name_am")

    def get_target_slug(self, obj):
        target = obj.target or obj.created_site
        return target.slug if target else None
