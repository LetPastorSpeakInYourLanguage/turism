/* Lucide-style single-path glyphs at stroke-width 1.5, per the Industry
   direction. The design system is mono -- no decorative colour -- so the
   glyph is what tells one category from another. Category tone only
   separates neighbouring markers on the plate.

   Keys match `Category.icon` / `FacilityType.icon` as seeded in
   `tourism/migrations/0002_seed_taxonomy.py`. */

export const CATEGORY_GLYPHS: Record<string, string> = {
  crater: 'M4 12a8 8 0 1016 0 8 8 0 10-16 0M9 12a3 3 0 106 0 3 3 0 10-6 0',
  water: 'M3 9c2 0 2 2 4.5 2S10 9 12 9s2 2 4.5 2S19 9 21 9M3 15c2 0 2 2 4.5 2s2.5-2 4.5-2 2 2 4.5 2 2.5-2 4.5-2',
  waves: 'M3 9c2 0 2 2 4.5 2S10 9 12 9s2 2 4.5 2S19 9 21 9M3 15c2 0 2 2 4.5 2s2.5-2 4.5-2 2 2 4.5 2 2.5-2 4.5-2',
  cave: 'M3 21v-7a9 9 0 0118 0v7M8 21v-6a4 4 0 018 0v6',
  mountain: 'M2 19l6-11 3.5 5.5L14 9l8 10z',
  island: 'M4 18c2.5 0 2.5-1.5 5-1.5s2.5 1.5 5 1.5 2.5-1.5 5-1.5M6 15a6 6 0 0112 0',
  'hot-spring': 'M12 3c2.5 3.5 4 5.8 4 8a4 4 0 11-8 0c0-2.2 1.5-4.5 4-8M5 20h14',
  spring: 'M12 3c2.5 3.5 4 5.8 4 8a4 4 0 11-8 0c0-2.2 1.5-4.5 4-8M5 20h14',
  tree: 'M12 4l5 7h-3l3 5H7l3-5H7z',
  forest: 'M12 4l5 7h-3l3 5H7l3-5H7z',
  waterfall: 'M4 4h16M7 6v9M11 6v12M15 6v9M4 20h16',
  landmark: 'M6 21h12M9 21V7l3-4 3 4v14',
  stele: 'M6 21h12M9 21V7l3-4 3 4v14',
  park: 'M3 20h18M8 20v-5a4 4 0 018 0v5M12 4v6',
  lodge: 'M3 11l9-7 9 7M6 10v10h12V10',
};

export const FACILITY_GLYPHS: Record<string, string> = {
  accommodation: 'M3 18v-6h13a4 4 0 014 4v2M3 18V7M3 18h18M7 12V9h5v3',
  bed: 'M3 18v-6h13a4 4 0 014 4v2M3 18V7M3 18h18M7 12V9h5v3',
  fork: 'M7 3v8a3 3 0 006 0V3M10 11v10M17 3c-1.5 2-2 4-2 6h4c0-2-.5-4-2-6zM17 9v12',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  pill: 'M8 4h8v16H8z',
  security: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  fuel: 'M4 20V5a1 1 0 011-1h8a1 1 0 011 1v15M4 20h11M4 11h10M17 8l2 2v7a2 2 0 01-4 0',
  finance: 'M3 20h18M5 20V10M19 20V10M12 3l8 6H4z',
  bank: 'M3 20h18M5 20V10M19 20V10M12 3l8 6H4z',
  transport: 'M4 17V6a2 2 0 012-2h12a2 2 0 012 2v11M4 17h16M7 20v-3M17 20v-3M4 11h16',
  bus: 'M4 17V6a2 2 0 012-2h12a2 2 0 012 2v11M4 17h16M7 20v-3M17 20v-3M4 11h16',
  train: 'M6 3h12v11H6zM6 14l-2 6M18 14l2 6M9 18h6',
  retail: 'M3 9h18l-2 11H5zM8 9l2-6M16 9l-2-6',
  basket: 'M3 9h18l-2 11H5zM8 9l2-6M16 9l-2-6',
  utensils: 'M7 3v8a3 3 0 006 0V3M10 11v10M17 3c-1.5 2-2 4-2 6h4c0-2-.5-4-2-6zM17 9v12',
  'shopping-cart': 'M3 4h2l2.5 11h11L21 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zM18 20a1 1 0 100-2 1 1 0 000 2z',
  parking: 'M5 3h14v18H5zM10 17V7h3a3 3 0 010 6h-3',
  antenna: 'M12 10v11M8 21h8M8.5 6.5a5 5 0 017 0M5.5 3.5a9 9 0 0113 0M12 10a1 1 0 100-2 1 1 0 000 2z',
  'ev-charge': 'M5 20V5a1 1 0 011-1h7a1 1 0 011 1v15M4 20h11M10 7l-2 4h3l-2 4M17 8l2 2v7a2 2 0 01-4 0',
  umbrella: 'M3 12a9 9 0 0118 0H3zM12 12v6a2 2 0 004 0',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  other: 'M12 3a9 9 0 100 18 9 9 0 000-18',
};

export const UI_GLYPHS = {
  search: 'M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-4-4',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  locate: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 100 8 4 4 0 000-8',
  filter: 'M3 5h18M6 12h12M10 19h4',
  more: 'M5 11a1 1 0 100 2 1 1 0 000-2zM12 11a1 1 0 100 2 1 1 0 000-2zM19 11a1 1 0 100 2 1 1 0 000-2z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M20 6L9 17l-5-5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 100-8 4 4 0 000 8',
  edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
  pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 8v6M9 11h6',
  external: 'M14 3h7v7M21 3l-9 9M10 5H5a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-5',
  share: 'M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M12 15V3M8 7l4-4 4 4',
  bookmark: 'M6 3h12v18l-6-4.5L6 21z',
  chevronLeft: 'M15 5l-7 7 7 7',
  chevronRight: 'M9 5l7 7-7 7',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  home: 'M4 4h6M4 4v6M20 4h-6M20 4v6M4 20h6M4 20v-6M20 20h-6M20 20v-6',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM6 15V9a4 4 0 014-4h2M18 9v6a4 4 0 01-4 4h-2',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
  chevronDown: 'M6 9l6 6 6-6',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  navigate: 'M3 11l18-8-8 18-2-8z',
} as const;

/** The step of the one steel ramp a category sits on. Mirrors the
 *  `--cat-*` tokens in `east-shewa.css`; see that file for why the palette
 *  is mono. */
export const CATEGORY_TONE: Record<string, string> = {
  'crater-lake': 'var(--color-accent-300)',
  lake: 'var(--color-accent-400)',
  island: 'var(--color-accent-350)',
  waterfall: 'var(--color-accent-380)',
  'hot-spring': 'var(--color-accent-450)',
  park: 'var(--color-accent-500)',
  forest: 'var(--color-accent-550)',
  mountain: 'var(--color-accent-600)',
  'cultural-heritage-site': 'var(--color-accent-650)',
  cultural: 'var(--color-accent-650)',
  cave: 'var(--color-accent-700)',
  'lodge-resort': 'var(--color-accent-250)',
  lodge: 'var(--color-accent-250)',
};

export function toneFor(categorySlug: string | null | undefined): string {
  if (!categorySlug) return 'var(--cat-default)';
  return CATEGORY_TONE[categorySlug] ?? 'var(--cat-default)';
}

/** A site category's or a facility type's glyph, by its `icon` key. */
export function glyphFor(icon: string | null | undefined): string {
  return CATEGORY_GLYPHS[icon ?? ''] ?? FACILITY_GLYPHS[icon ?? ''] ?? CATEGORY_GLYPHS.mountain;
}

export function serviceGlyph(icon: string | null | undefined): string {
  return FACILITY_GLYPHS[icon ?? ''] ?? FACILITY_GLYPHS.other;
}

/** An inline SVG string, for markers built as raw DOM outside React. */
export function svgMarkup(path: string, size = 15, stroke = 'currentColor'): string {
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" ` +
    `stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${path}"/></svg>`
  );
}
