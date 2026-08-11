/* Language plumbing.

   Deliberately thin: the Django side already owns translation. Content
   arrives already resolved for `?lang=`, and chrome strings come from the
   `UIString` table through `/api/v1/strings/`. Nothing here duplicates a
   translation, so `manage.py translate_content` still reaches every string
   in the product. */

export const LANGS = [
  { code: 'en', native: 'English', dir: 'ltr' },
  { code: 'om', native: 'Afaan Oromoo', dir: 'ltr' },
  { code: 'am', native: 'አማርኛ', dir: 'ltr' },
  { code: 'fr', native: 'Français', dir: 'ltr' },
  { code: 'es', native: 'Español', dir: 'ltr' },
  { code: 'ar', native: 'العربية', dir: 'rtl' },
  { code: 'zh-CN', native: '中文', dir: 'ltr' },
  { code: 'ru', native: 'Русский', dir: 'ltr' },
  { code: 'sw', native: 'Kiswahili', dir: 'ltr' },
] as const;

export const LANG_CODES = LANGS.map((l) => l.code);
export const DEFAULT_LANG = 'en';

export function isLang(value: string): boolean {
  return (LANG_CODES as readonly string[]).includes(value);
}

export function dirFor(code: string): 'ltr' | 'rtl' {
  return LANGS.find((l) => l.code === code)?.dir ?? 'ltr';
}

export function nativeName(code: string): string {
  return LANGS.find((l) => l.code === code)?.native ?? code;
}

/** `<html lang>` wants a BCP-47 tag; our codes already are, bar the case. */
export function htmlLang(code: string): string {
  return code;
}
