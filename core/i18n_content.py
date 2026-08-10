"""
Content-language fallback for multilingual model fields.

Three languages (Afaan Oromoo, Amharic, English) are first-class DB columns
on Site/Facility/etc. (see MultilingualNameMixin) -- they're what the field
surveys were actually collected in, edited directly by staff, never
machine-translated. Everything beyond those three is served from
`ContentTranslation` rows populated by the `translate_content` management
command, so "support another language" is a data operation, not a schema
change or a redeploy.
"""

from django.contrib.contenttypes.models import ContentType

CORE_LANGUAGES = ["om", "am", "en"]

# (code, native name) -- shown in the language switcher, in this order.
LANGUAGES = [
    ("en", "English"),
    ("om", "Afaan Oromoo"),
    ("am", "አማርኛ"),
    ("fr", "Français"),
    ("es", "Español"),
    ("ar", "العربية"),
    ("zh-CN", "中文"),
    ("ru", "Русский"),
    ("sw", "Kiswahili"),
]
LANGUAGE_CODES = [code for code, _ in LANGUAGES]

DEFAULT_LANG = "en"

# For the three core languages, which DB columns to fall back through when
# the requested one is empty.
CORE_FALLBACK_ORDER = {
    "om": ["om", "en", "am"],
    "en": ["en", "om", "am"],
    "am": ["am", "om", "en"],
}


def get_content_lang(request) -> str:
    lang = request.GET.get("lang") or request.session.get("content_lang") or DEFAULT_LANG
    return lang if lang in LANGUAGE_CODES else DEFAULT_LANG


def localized(obj, base: str, lang: str) -> str:
    """
    Return the best available text for `obj.<base>_<lang_code>` (core
    languages) or the matching ContentTranslation row (everything else),
    falling back through English then Afaan Oromoo if the requested
    language has no text yet.
    """
    if lang in CORE_LANGUAGES:
        for code in CORE_FALLBACK_ORDER[lang]:
            value = getattr(obj, f"{base}_{code}", "") or ""
            if value:
                return value
        return ""

    from .models import ContentTranslation

    ct = ContentType.objects.get_for_model(obj)
    row = ContentTranslation.objects.filter(
        content_type=ct, object_id=obj.pk, field=base, lang_code=lang
    ).first()
    if row and row.text:
        return row.text
    # No translation yet for this language -- fall back to English/Oromoo source.
    return localized(obj, base, "en")


UI_STRINGS_CACHE_KEY = "ui_strings_all_v1"


def _all_ui_strings() -> dict:
    from django.core.cache import cache

    cached = cache.get(UI_STRINGS_CACHE_KEY)
    if cached is not None:
        return cached
    from .models import UIString

    data = {row.key: {"en": row.text_en, **row.translations} for row in UIString.objects.all()}
    cache.set(UI_STRINGS_CACHE_KEY, data, timeout=None)
    return data


def ui(key: str, lang: str) -> str:
    strings = _all_ui_strings()
    row = strings.get(key)
    if not row:
        return key
    return row.get(lang) or row.get("en") or key
