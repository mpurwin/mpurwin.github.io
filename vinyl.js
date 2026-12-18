// Thin pool-float vinyl instead of hard bath-toy plastic: a softer satin shine, a pearly sheen that glows at the
// edges, a faint glow as if light passes through thin vinyl, and a pearl shimmer on the white and cream panels.
// Add ?vinyl=0 to the address to compare with the old look.
import * as THREE from 'three';
export const VINYL = new URLSearchParams(location.search).get('vinyl') !== '0';
// A resort palette with the site's own blue (#0057ff) as the accent: sun-faded sand, sage, navy and champagne, the blue
// softened a touch so it sits with them. Off: Max chose the original colours. Add ?palette=resort to see it again.
export const RESORT = new URLSearchParams(location.search).get('palette') === 'resort';
const PALETTE = {
  v_red: '#c8604c',     // heart, plane wings, camera button: a sun-warmed terracotta red
  v_vred: '#2f53a8',    // the ship's funnel: the one touch of the brand blue, deepened
  v_green: '#8a9e86',   // the car: sage instead of racing green
  v_yellow: '#e9dcc0',  // the plane's body: sand
  v_black: '#22304a',   // the camera: deep navy instead of black
  v_navy: '#22304a',
  v_white: '#f5f0e6',   // warm white
  v_cream: '#eee3cc',
  v_glass: '#c4d5ee',   // pale blue glass
  v_hull: '#a9a194',    // the ship's hull: warm stone
  v_silver: '#cdb78c',  // wrench and trims: champagne instead of chrome
};
// The luxe look (the default since 2026-12-17; ?look=toys for the old toy colours): one quiet colour family instead of toy colours. Ivory and sand vinyl, deep navy where the toys had
// black or a strong accent, muted brass for the metal, and a softer, more matte finish with no pearl shimmer.
export const LUXE = new URLSearchParams(location.search).get('look') !== 'toys';
const LUXE_PALETTE = {
  v_red: '#ece5d7', v_green: '#ece5d7', v_yellow: '#ece5d7',   // heart, car, plane: ivory
  v_white: '#f4efe6', v_cream: '#dccfb6',                     // warm white, and sand for the second tone
  v_black: '#1f3350', v_navy: '#1f3350', v_vred: '#1f3350',   // camera body, trims, the ship's funnel: deep navy
  v_hull: '#1f3350',                                          // a navy hull under an ivory deck, like a classic yacht
  v_glass: '#cfd9da', v_silver: '#b8ab92',                    // pale glass, muted brass
};
export function paint(m) {
  if (LUXE && m && LUXE_PALETTE[m.name]) { m.color.set(LUXE_PALETTE[m.name]); return m; }
  if (RESORT && m && PALETTE[m.name]) m.color.set(PALETTE[m.name]);   // three converts the hex into its working colour space itself
  return m;
}
export function vinyl(m) {
  paint(m);
  if (!VINYL || !m || m.name === 'v_face' || !m.isMeshPhysicalMaterial) return m;
  if (m.metalness > 0.3) { m.roughness = Math.max(m.roughness, 0.3); m.clearcoatRoughness = 0.2; return m; }   // silver parts: a touch softer
  const c = m.color.clone(), light = c.r + c.g + c.b > 2.2;
  m.roughness = LUXE ? 0.48 : 0.3;                        // satin vinyl, not polished rubber (softer still for luxe)
  m.clearcoat = LUXE ? 0.4 : 0.8; m.clearcoatRoughness = LUXE ? 0.3 : 0.14;   // a thin, soft wet shine on top
  m.sheen = 0.5; m.sheenRoughness = 0.5; m.sheenColor = c.clone();   // the edge glow in the float's own colour, so colours stay rich
  if (light && !LUXE) { m.iridescence = 0.2; m.iridescenceIOR = 1.3; m.iridescenceThicknessRange = [180, 420]; }   // a faint pearl shimmer on white and cream only
  m.needsUpdate = true;
  return m;
}
// Flatter, like floats sitting low and wide in the water rather than chunky bath toys (?flat=1 for the old height).
export const FLAT = parseFloat(new URLSearchParams(location.search).get('flat') || '0.86');
