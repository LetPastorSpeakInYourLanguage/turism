/* Plate colour tokens, one step removed from the CSS custom properties in
   `east-shewa.css`.

   These duplicate `--plate-*` rather than reading them from the DOM. That
   was tried first (a hidden probe element + `getComputedStyle`) and it
   works, but it is a DOM round-trip to answer a question with a fixed,
   known answer -- the ground only ever has two looks, and this file *is*
   where they're declared for anything CSS can't reach (the SVG basemap is
   plain markup, not styled elements). Keep the two in step by eye; there
   are only two palettes and both are small. */

import type { Ground } from './types';

export interface Palette {
  ground: string;
  grid: string;
  water: string;
  waterLine: string;
  river: string;
  roadTrunk: string;
  roadMinor: string;
  boundary: string;
  contour: string;
  label: string;
  labelWater: string;
}

const DAY: Palette = {
  ground: '#f2f2f3',
  grid: 'rgba(29,31,32,0.05)',
  water: '#cbd8e4',
  waterLine: '#597ea3',
  river: '#749dc4',
  roadTrunk: 'rgba(29,31,32,.55)',
  roadMinor: 'rgba(29,31,32,.28)',
  boundary: '#597ea3',
  contour: 'rgba(89,128,166,.30)',
  label: 'rgba(29,31,32,.7)',
  labelWater: '#2c455d',
};

const NIGHT: Palette = {
  ground: '#1d2d3d',
  grid: 'rgba(233,240,246,.055)',
  water: '#28425a',
  waterLine: 'rgba(148,188,227,.5)',
  river: 'rgba(116,157,196,.6)',
  roadTrunk: 'rgba(214,235,255,.42)',
  roadMinor: 'rgba(214,235,255,.20)',
  boundary: 'rgba(148,188,227,.34)',
  contour: 'rgba(148,188,227,.16)',
  label: 'rgba(233,240,246,.55)',
  labelWater: 'rgba(181,217,253,.72)',
};

/** `terrain` is `plan` plus contour rings -- a variant, not a fourth look. */
export function paletteFor(ground: Ground): Palette {
  return ground === 'night' ? NIGHT : DAY;
}

/** Two named peaks the terrain ground rings, matching the original
 *  prototype's contour hack -- a light, deliberate flourish, not a real
 *  elevation model. */
export const CONTOUR_PEAKS: { lat: number; lon: number; rings: number }[] = [
  { lat: 8.54, lon: 38.893, rings: 5 }, // Mount Chukala
  { lat: 8.864, lon: 38.962, rings: 4 }, // Mount Erer
];
