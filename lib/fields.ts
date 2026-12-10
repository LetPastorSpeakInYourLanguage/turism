/* What the admin edits. One field list per kind drives both the form and
   the save, so adding a column means: add it to db/schema.sql, add it here.
   No database access in this file: the map editor uses it in the browser. */

import { CONDITION, DIRECTION, LOCATION_QUALITY, ROAD_CLASS, STATUS, SURFACE, VERIFICATION, WET_SEASON } from './labels';

export const KINDS = ['sites', 'facilities', 'roads'] as const;
export type Kind = (typeof KINDS)[number];
export const TABLE: Record<Kind, 'site' | 'facility' | 'road'> = { sites: 'site', facilities: 'facility', roads: 'road' };
export const KIND_LABEL: Record<Kind, string> = { sites: 'Sites', facilities: 'Services', roads: 'Roads' };
export const ONE: Record<Kind, string> = { sites: 'site', facilities: 'service', roads: 'road' };

export function isKind(value: string): value is Kind {
  return (KINDS as readonly string[]).includes(value);
}

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'date';
export interface Field {
  name: string;
  label: string;
  type: FieldType;
  options?: Record<string, string>; // value -> label; `lookup` fills these from a table
  lookup?: 'category' | 'facility_type' | 'woreda';
  wide?: boolean;
  required?: boolean;
  help?: string;
}
export interface Section {
  title: string;
  help?: string;
  fields: Field[];
}

const names: Section = {
  title: 'Name',
  fields: [
    { name: 'name_om', label: 'Afaan Oromoo', type: 'text' },
    { name: 'name_en', label: 'English', type: 'text' },
    { name: 'name_am', label: 'Amharic', type: 'text' },
  ],
};
const record: Section = {
  title: 'Publishing and checks',
  help: 'Only published records appear on the public map.',
  fields: [
    { name: 'status', label: 'Status', type: 'select', options: STATUS },
    { name: 'verification', label: 'Checked', type: 'select', options: VERIFICATION },
    { name: 'source', label: 'Source', type: 'text' },
    { name: 'issues', label: 'Known problem', type: 'textarea', wide: true, help: 'Leave empty when nothing is wrong.' },
  ],
};

export const SECTIONS: Record<Kind, Section[]> = {
  sites: [
    {
      title: 'Where it is',
      fields: [
        { name: 'location_quality', label: 'How the point was taken', type: 'select', options: LOCATION_QUALITY },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda', help: 'Set from the pin when it is inside a woreda.' },
        { name: 'kebele', label: 'Kebele', type: 'text' },
        { name: 'nearest_town', label: 'Nearest town', type: 'text' },
        { name: 'elevation_m', label: 'Elevation (m)', type: 'number' },
      ],
    },
    { ...names, fields: [...names.fields, { name: 'alt_names', label: 'Other names (separate with ;)', type: 'text', wide: true }] },
    {
      title: 'About',
      fields: [
        { name: 'category', label: 'Category', type: 'select', lookup: 'category' },
        { name: 'description_om', label: 'Description (Afaan Oromoo)', type: 'textarea', wide: true },
        { name: 'description_en', label: 'Description (English)', type: 'textarea', wide: true },
        { name: 'description_am', label: 'Description (Amharic)', type: 'textarea', wide: true },
        { name: 'history', label: 'History', type: 'textarea', wide: true },
      ],
    },
    {
      title: 'Visiting',
      fields: [
        { name: 'best_season', label: 'Best season', type: 'text' },
        { name: 'entrance_fee', label: 'Entrance fee', type: 'text' },
        { name: 'opening_hours', label: 'Opening hours', type: 'text' },
        { name: 'contact_name', label: 'Contact person', type: 'text' },
        { name: 'contact_phone', label: 'Contact phone', type: 'text' },
        { name: 'managing_office', label: 'Managing office', type: 'text' },
        { name: 'dist_addis_km', label: 'From Addis Ababa (km)', type: 'number' },
        { name: 'dist_adama_km', label: 'From Adama (km)', type: 'number' },
        { name: 'dist_woreda_town_km', label: 'From woreda town (km)', type: 'number' },
      ],
    },
    {
      ...record,
      fields: [
        ...record.fields,
        { name: 'collected_by', label: 'Collected by', type: 'text' },
        { name: 'collected_on', label: 'Collected on', type: 'date' },
      ],
    },
  ],
  facilities: [
    {
      title: 'Where it is',
      fields: [
        { name: 'location_quality', label: 'How the point was taken', type: 'select', options: LOCATION_QUALITY },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda', help: 'Set from the pin when it is inside a woreda.' },
        { name: 'town', label: 'Town', type: 'text' },
      ],
    },
    names,
    {
      title: 'Details',
      fields: [
        { name: 'type', label: 'Type', type: 'select', lookup: 'facility_type', required: true, help: 'Sets the code prefix (ACC, HLT, FUE…).' },
        { name: 'phone', label: 'Phone', type: 'text' },
        { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
      ],
    },
    record,
  ],
  roads: [
    names,
    {
      title: 'Road attributes',
      help: 'Codes follow the GIS team’s geodatabase.',
      fields: [
        { name: 'road_class', label: 'Class', type: 'select', options: { '': '—', ...ROAD_CLASS } },
        { name: 'surface', label: 'Surface', type: 'select', options: { '': '—', ...SURFACE } },
        { name: 'condition', label: 'Condition', type: 'select', options: CONDITION },
        { name: 'wet_season', label: 'Wet-season access', type: 'select', options: WET_SEASON },
        { name: 'width_m', label: 'Width (m)', type: 'number' },
        { name: 'length_km', label: 'Length (km)', type: 'number', help: 'Measured from the line once it is traced.' },
        { name: 'speed_kmh', label: 'Typical speed (km/h)', type: 'number' },
        { name: 'direction', label: 'Direction', type: 'select', options: DIRECTION },
        { name: 'carriageways', label: 'Carriageways traced', type: 'select', options: { '1': 'One line', '2': 'Two lines (dual carriageway)' } },
        { name: 'start_point', label: 'Starts at', type: 'text' },
        { name: 'end_point', label: 'Ends at', type: 'text' },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda' },
        { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
      ],
    },
    record,
  ],
};

export const FIELDS: Record<Kind, Field[]> = Object.fromEntries(
  KINDS.map((k) => [k, SECTIONS[k].flatMap((s) => s.fields)]),
) as Record<Kind, Field[]>;

/* -- list filters ---------------------------------------------------------- */
export const NEEDS: Record<Kind, Record<string, string>> = {
  sites: { draft: 'Not published', no_location: 'No location', unchecked: 'Not checked', problem: 'Known problem', no_photo: 'No photo', archived: 'Archived' },
  facilities: { draft: 'Not published', unchecked: 'Not checked', problem: 'Known problem', archived: 'Archived' },
  roads: { draft: 'Not published', no_location: 'Not traced', unchecked: 'Not checked', problem: 'Known problem', archived: 'Archived' },
};
