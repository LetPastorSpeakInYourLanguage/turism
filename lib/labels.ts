/* Code lists shared by the public map, the admin and the GIS export.
   Road codes are the GIS team's geodatabase domains. */

export const ROAD_CLASS: Record<string, string> = {
  '1': 'Primary', '2': 'Secondary', '3': 'Tertiary', '4': 'Residential', '5': 'Track', '6': 'Footpath',
};
export const SURFACE: Record<string, string> = {
  '1': 'Gravel', '2': 'Earth', '3': 'Footpath', '4': 'Asphalt', '5': 'Cobblestone',
};
export const CONDITION: Record<string, string> = {
  '1': 'Excellent', '2': 'Good', '3': 'Fair', '4': 'Poor', '5': 'Very poor', '6': 'Not assessed',
};
export const WET_SEASON: Record<string, string> = {
  '': 'Not known', all_year: 'Passable all year', dry_only: 'Dry season only', '4x4': 'Passable with 4x4 in the rains',
};
export const DIRECTION: Record<string, string> = { two_way: 'Two-way', one_way: 'One-way' };

export const STATUS: Record<string, string> = { draft: 'Draft', published: 'Published', archived: 'Archived' };
export const VERIFICATION: Record<string, string> = {
  unverified: 'Not checked', desk_verified: 'Checked at the desk', field_verified: 'Checked in the field',
};
export const LOCATION_QUALITY: Record<string, string> = {
  unknown: 'Unknown', approximate: 'Approximate (placed from a description)', gps: 'GPS', survey_grade: 'Survey-grade',
};

export const LANG_FIELDS = ['om', 'en', 'am'] as const;
export const LANG_LABEL: Record<string, string> = { om: 'Afaan Oromoo', en: 'English', am: 'Amharic' };

/** Pick the text for `lang`, falling back through the other two languages. */
export function pick(row: Record<string, unknown>, base: string, lang: string): string {
  for (const code of [lang, 'en', 'om', 'am']) {
    const value = row[`${base}_${code}`];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}
