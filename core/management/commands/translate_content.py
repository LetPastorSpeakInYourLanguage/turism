"""
Fill in machine translations for UI chrome strings and content fields
(Site/Facility name + description) in every language beyond the three
first-class DB columns (Afaan Oromoo, Amharic, English).

Uses deep-translator's free Google Translate backend -- no API key, but
also not an officially supported API: it can rate-limit or change shape
without notice. Fine for filling gaps in a low-traffic MVP; swap
GoogleTranslator for an official provider (DeepL, Google Cloud Translation)
behind the same `_translate()` call if this needs to be production-grade.

Existing translations are left alone unless --force is passed, so this is
safe to re-run after adding new content -- it only fills gaps.
"""

import time

from django.contrib.contenttypes.models import ContentType
from django.core.management.base import BaseCommand

from core.i18n_content import CORE_LANGUAGES, LANGUAGE_CODES
from core.models import ContentTranslation, UIString
from tourism.models import Category, Facility, FacilityType, Site

EXTRA_LANGUAGES = [c for c in LANGUAGE_CODES if c not in CORE_LANGUAGES]

# (model, {status filter} or None, translatable field base names).
#
# Site/Facility "name" is deliberately excluded: those are place names /
# proper nouns, and running them through machine translation produces
# nonsense like "Tulluu Cuqqaalaa" (a mountain name) becoming "La Colline du
# Coucou" ("The Cuckoo's Hill") -- Google's free backend translates the
# Afaan Oromo words literally instead of recognizing a proper noun. Place
# names stay in their original language in every UI language, same
# convention as international maps/atlases.
#
# Category/FacilityType "name" is the opposite case: "Lake", "Cave",
# "Fuel station" are common nouns/taxonomy labels, not place names --
# translating them ("Lake" -> "Lac") is exactly what's wanted.
CONTENT_MODEL_CONFIG = [
    (Site, {"status": "published"}, ["description"]),
    (Facility, {"status": "published"}, ["description"]),
    (Category, None, ["name"]),
    (FacilityType, None, ["name"]),
]


def _translate(text: str, target: str, source: str = "en") -> str | None:
    from deep_translator import GoogleTranslator
    from deep_translator.exceptions import TranslationNotFound

    if not text or not text.strip():
        return None
    try:
        return GoogleTranslator(source=source, target=target).translate(text)
    except (TranslationNotFound, Exception) as exc:  # noqa: BLE001 -- network/service errors, keep going
        return None


class Command(BaseCommand):
    help = "Populate machine translations for UI strings and Site/Facility content."

    def add_arguments(self, parser):
        parser.add_argument("--languages", nargs="*", default=EXTRA_LANGUAGES, help="Target language codes.")
        parser.add_argument("--force", action="store_true", help="Re-translate even if a translation already exists.")
        parser.add_argument("--skip-ui", action="store_true", help="Skip UI chrome strings.")
        parser.add_argument("--skip-content", action="store_true", help="Skip Site/Facility content.")
        parser.add_argument("--delay", type=float, default=0.2, help="Seconds to sleep between translate calls.")

    def handle(self, *args, **options):
        langs = options["languages"]
        delay = options["delay"]
        ok = fail = skipped = 0

        if not options["skip_ui"]:
            for row in UIString.objects.all():
                for lang in langs:
                    if not options["force"] and row.translations.get(lang):
                        skipped += 1
                        continue
                    text = _translate(row.text_en, lang)
                    time.sleep(delay)
                    if text:
                        row.translations[lang] = text
                        ok += 1
                    else:
                        fail += 1
                row.save(update_fields=["translations"])
            self.stdout.write(f"UI strings: {ok} translated, {fail} failed, {skipped} already present.")

        c_ok = c_fail = c_skip = 0
        if not options["skip_content"]:
            for model, status_filter, fields in CONTENT_MODEL_CONFIG:
                ct = ContentType.objects.get_for_model(model)
                queryset = model.objects.filter(**status_filter) if status_filter else model.objects.all()
                for obj in queryset:
                    for field in fields:
                        source_text = getattr(obj, f"{field}_en", "") or getattr(obj, f"{field}_om", "")
                        source_lang = "en" if getattr(obj, f"{field}_en", "") else "om"
                        if not source_text:
                            continue
                        for lang in langs:
                            exists = ContentTranslation.objects.filter(
                                content_type=ct, object_id=obj.pk, field=field, lang_code=lang
                            ).first()
                            if exists and not options["force"]:
                                c_skip += 1
                                continue
                            text = _translate(source_text, lang, source=source_lang)
                            time.sleep(delay)
                            if not text:
                                c_fail += 1
                                continue
                            ContentTranslation.objects.update_or_create(
                                content_type=ct,
                                object_id=obj.pk,
                                field=field,
                                lang_code=lang,
                                defaults={"text": text, "source_lang": source_lang, "is_machine_translated": True},
                            )
                            c_ok += 1
            self.stdout.write(f"Content: {c_ok} translated, {c_fail} failed, {c_skip} already present.")

        self.stdout.write(self.style.SUCCESS("Done."))
