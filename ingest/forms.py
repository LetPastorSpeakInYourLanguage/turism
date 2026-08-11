from django import forms
from django.contrib.gis.geos import Point

from geodata.models import AdminLevel
from tourism.models import Category, DataSource, Facility, FacilityType, Site, SiteAttribute

from .models import ImportTarget


class MultipleFileInput(forms.ClearableFileInput):
    allow_multiple_selected = True


class MultipleFileField(forms.FileField):
    """Standard Django pattern for a <input type=file multiple> that yields a list of files."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("widget", MultipleFileInput())
        super().__init__(*args, **kwargs)

    def clean(self, data, initial=None):
        single = super().clean
        if isinstance(data, (list, tuple)):
            return [single(d, initial) for d in data]
        return single(data, initial)


class SitePhotoUploadForm(forms.Form):
    photos = MultipleFileField(required=False, label="Add photos")
    credit = forms.CharField(required=False, help_text="Photographer/source credit applied to all uploaded photos.")

EXTENSION_FORMAT_MAP = {
    "zip": "shp_zip",
    "geojson": "geojson",
    "json": "geojson",
    "kml": "kml",
    "gpx": "gpx",
    "csv": "csv",
    "xlsx": "xlsx",
}

# A small curated menu instead of a free-text EPSG box: these are the CRSs
# that actually show up in East Shewa GIS work (see the sample data audit).
SRID_CHOICES = [
    (4326, "EPSG:4326 - WGS 84 (lat/lon degrees)"),
    (32637, "EPSG:32637 - WGS 84 / UTM zone 37N"),
    (20137, "EPSG:20137 - Adindan / UTM zone 37N"),
    (4210, "EPSG:4210 - Adindan (geographic degrees)"),
]


class UploadForm(forms.Form):
    file = forms.FileField(help_text="Zipped Shapefile, GeoJSON, KML, GPX, CSV, or XLSX.")
    target = forms.ChoiceField(choices=ImportTarget.choices, initial=ImportTarget.SITE)
    layer_name = forms.CharField(
        required=False,
        help_text="Only used when target = Generic layer. Name for the new/existing layer.",
    )
    admin_level = forms.ChoiceField(
        choices=[("", "---")] + list(AdminLevel.choices),
        required=False,
        help_text="Only used when target = Admin boundaries.",
    )
    source = forms.ModelChoiceField(
        queryset=DataSource.objects.all(), required=False,
        help_text="Which survey/document this data came from, if known.",
    )

    def clean_file(self):
        f = self.cleaned_data["file"]
        ext = f.name.rsplit(".", 1)[-1].lower() if "." in f.name else ""
        fmt = EXTENSION_FORMAT_MAP.get(ext)
        if not fmt:
            raise forms.ValidationError(
                f"Unsupported file type '.{ext}'. Use zipped Shapefile, GeoJSON, KML, GPX, CSV, or XLSX."
            )
        self.cleaned_data["format"] = fmt
        return f


class CRSForm(forms.Form):
    chosen_srid = forms.TypedChoiceField(choices=SRID_CHOICES, coerce=int)


TARGET_FIELD_CHOICES = {
    ImportTarget.SITE: [
        ("name_om", "Name (Afaan Oromoo)"),
        ("name_en", "Name (English)"),
        ("name_am", "Name (አማርኛ)"),
        ("description_om", "Description (Afaan Oromoo)"),
        ("description_en", "Description (English)"),
        ("kebele_ganda", "Kebele/Ganda"),
        ("nearest_town", "Nearest town"),
        ("elevation_m", "Elevation (m)"),
        ("contact_name", "Contact name"),
        ("contact_phone", "Contact phone"),
        ("collected_by", "Collected by"),
    ],
    ImportTarget.FACILITY: [
        ("name_om", "Name (Afaan Oromoo)"),
        ("name_en", "Name (English)"),
        ("name_am", "Name (አማርኛ)"),
        ("town", "Town"),
        ("phone", "Phone"),
        ("notes", "Notes"),
        ("collected_by", "Collected by"),
    ],
    ImportTarget.ADMIN_BOUNDARY: [
        ("name_en", "Name"),
        ("pcode", "P-code"),
        ("area_km2", "Area (km2)"),
    ],
    ImportTarget.LAYER: [("label", "Label (shown on map)")],
}


class FieldMappingForm(forms.Form):
    """
    Dynamic form: one choice field per source column, mapping it to a target
    model field (or "-- ignore --"). For tabular sources (CSV/XLSX), two
    extra required fields select which columns hold latitude/longitude,
    since those formats don't carry geometry natively.
    """

    def __init__(self, *args, source_columns=None, target=None, is_tabular=False, **kwargs):
        super().__init__(*args, **kwargs)
        self.source_columns = source_columns or []
        self.is_tabular = is_tabular
        target_fields = TARGET_FIELD_CHOICES.get(target, [])
        field_choices = [("", "-- ignore --")] + target_fields

        if is_tabular:
            col_choices = [(c, c) for c in self.source_columns]
            self.fields["lat_column"] = forms.ChoiceField(choices=col_choices, label="Latitude column")
            self.fields["lon_column"] = forms.ChoiceField(choices=col_choices, label="Longitude column")

        for col in self.source_columns:
            self.fields[f"col__{col}"] = forms.ChoiceField(
                choices=field_choices, required=False, label=col
            )

    def as_field_map(self) -> dict:
        return {
            col: self.cleaned_data.get(f"col__{col}")
            for col in self.source_columns
            if self.cleaned_data.get(f"col__{col}")
        }


class SiteQuickForm(forms.ModelForm):
    """Manual create/edit form used by the Leaflet map editor (click-to-place)."""

    latitude = forms.FloatField(min_value=-90, max_value=90)
    longitude = forms.FloatField(min_value=-180, max_value=180)

    class Meta:
        model = Site
        fields = [
            "name_om", "name_en", "name_am", "category", "woreda", "kebele_ganda",
            "nearest_town", "elevation_m", "description_om", "description_en",
            "description_am", "best_season", "entrance_fee", "opening_hours",
            "contact_name", "contact_phone", "managing_office", "status",
            "verification_status", "coordinate_confidence",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["category"].queryset = Category.objects.all()
        if self.instance and self.instance.pk and self.instance.geom:
            self.fields["latitude"].initial = self.instance.geom.y
            self.fields["longitude"].initial = self.instance.geom.x

    def save(self, commit=True):
        obj = super().save(commit=False)
        obj.geom = Point(self.cleaned_data["longitude"], self.cleaned_data["latitude"], srid=4326)
        if commit:
            obj.save()
        return obj


class FacilityQuickForm(forms.ModelForm):
    latitude = forms.FloatField(min_value=-90, max_value=90)
    longitude = forms.FloatField(min_value=-180, max_value=180)

    class Meta:
        model = Facility
        fields = [
            "name_om", "name_en", "name_am", "type", "woreda", "town", "phone",
            "notes", "status", "verification_status", "coordinate_confidence",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["type"].queryset = FacilityType.objects.all()
        self.fields["woreda"].required = False
        if self.instance and self.instance.pk and self.instance.geom:
            self.fields["latitude"].initial = self.instance.geom.y
            self.fields["longitude"].initial = self.instance.geom.x

    def save(self, commit=True):
        obj = super().save(commit=False)
        obj.geom = Point(self.cleaned_data["longitude"], self.cleaned_data["latitude"], srid=4326)
        if commit:
            obj.save()
        return obj


# ---------------------------------------------------------------------------
# Data management -- the full-detail CRUD form behind /manage/data/.
#
# Deliberately not SiteQuickForm: that form exists for the map editor, where
# a coordinate is inherent to the interaction (you got there by clicking the
# map). Here, location is optional -- a site may be nothing but a name, by
# design (see Site's docstring) -- and every field a staff member might
# actually need to audit or correct is present, not just the quick set.
# ---------------------------------------------------------------------------
class SiteRecordForm(forms.ModelForm):
    latitude = forms.FloatField(
        min_value=-90, max_value=90, required=False,
        help_text="Leave both blank if this place hasn't been located yet.",
    )
    longitude = forms.FloatField(min_value=-180, max_value=180, required=False)

    class Meta:
        model = Site
        fields = [
            "name_om", "name_en", "name_am", "category", "woreda", "kebele_ganda",
            "nearest_town", "elevation_m", "dist_addis_km", "dist_adama_km",
            "dist_woreda_town_km", "description_om", "description_en", "description_am",
            "history", "best_season", "entrance_fee", "opening_hours",
            "contact_name", "contact_phone", "managing_office", "status",
            "verification_status", "coordinate_confidence",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["category"].queryset = Category.objects.all()
        self.fields["category"].required = False
        self.fields["woreda"].required = False
        if self.instance and self.instance.pk and self.instance.geom:
            self.fields["latitude"].initial = self.instance.geom.y
            self.fields["longitude"].initial = self.instance.geom.x

    def clean(self):
        cleaned = super().clean()
        lat, lon = cleaned.get("latitude"), cleaned.get("longitude")
        if (lat is None) != (lon is None):
            raise forms.ValidationError("Give both latitude and longitude, or leave both blank.")
        return cleaned

    def save(self, commit=True):
        obj = super().save(commit=False)
        lat, lon = self.cleaned_data.get("latitude"), self.cleaned_data.get("longitude")
        obj.geom = Point(lon, lat, srid=4326) if lat is not None and lon is not None else None
        if commit:
            obj.save()
        return obj


class SiteAttributeForm(forms.ModelForm):
    class Meta:
        model = SiteAttribute
        fields = ["key_en", "key_om", "key_am", "value", "icon"]
