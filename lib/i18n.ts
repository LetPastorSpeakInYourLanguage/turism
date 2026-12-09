/* The three languages of the site. Content falls back om ⇄ en ⇄ am when a
   field has not been written in the reader's language. */

export const LANGS = [
  { code: 'en', native: 'English' },
  { code: 'om', native: 'Afaan Oromoo' },
  { code: 'am', native: 'አማርኛ' },
] as const;

export const LANG_CODES: string[] = LANGS.map((l) => l.code);
export const DEFAULT_LANG = 'en';

export function isLang(value: string): boolean {
  return LANG_CODES.includes(value);
}
