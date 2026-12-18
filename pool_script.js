import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { vinyl, FLAT, LUXE } from './vinyl.js?v=9';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';   // the floats file is Draco-compressed (since the luxe set)   // the floats file is meshopt-compressed (same shapes, ~70% smaller)
import { poolBand } from './pool_band.js?v=9';
import { isNight } from './clock.js?v=2';

// ---------- content ----------
const NAME = 'MAXWELL PURWIN';
// each project is a pool float; kind: ring | lounger | disc
// plane colour trials in upwind's colours (the orange deepened to a burnt orange): ?plane=1 orange wings + sand body (default), 2 bone wings + orange body,
// 3 ink wings + amber body; 0 the original red + yellow
const PLANE_COLORS = ({ 0: null, 1: { v_red: '#c4521f', v_yellow: '#f4e2c6' }, 2: { v_red: '#ece7de', v_yellow: '#c4521f' }, 3: { v_red: '#1f1f22', v_yellow: '#f2a33a' } })[new URLSearchParams(location.search).get('plane') ?? '1'];
// luxe camera trials (?cam=): body, top plate, lens ring, lens glass, button
const CAMS = {
  a: { v_black: '#1f3350', v_cream: '#f4efe6', v_silver: '#c2a878', v_navy: '#0f1824', v_red: '#c2a878' },   // rangefinder: navy body, ivory top, brass lens
  b: { v_black: '#f4efe6', v_cream: '#1f3350', v_silver: '#bdb3a0', v_navy: '#0f1824', v_red: '#1f3350' },   // ivory body, navy top plate, soft champagne lens
  c: { v_black: '#d8c9ac', v_cream: '#f4efe6', v_silver: '#1f3350', v_navy: '#0f1824', v_red: '#1f3350' },   // sand body, ivory top, navy lens ring
  x: { v_black: '#ece5d7', v_silver: '#1f3350', v_red: '#b8ab92' },                                          // the current trial, for comparison
};
const TOYS = [
  { label: 'Virgin Voyages',          type: 'Social Strategy & Content', href: 'virginvoyages/',        media: 'v1797626323/VV_Header_12_26', local: '/images/VV%20Header_12_26.mp4',     mesh: 'F_ship', size: 1.3 },
  { label: 'University Motors',       type: 'Automotive Video',          href: 'universitymotors/',     media: 'v1792859416/University_Motors_GIF_Website_2_redsjt', mesh: 'F_car' },
  { label: 'Comstock Park Body Shop', type: 'Branding & Video',          href: 'comstockparkbodyshop/', media: 'v1792858344/CPBS_HEADER_GIF_2_dp2tlg',              mesh: 'F_wrench' },
  { label: 'Digital Limelight Media', type: 'Commercial Production',     href: 'dlm/',                  media: 'v1792858727/DLM_HEADER_1_uop8be',                    mesh: 'F_heart' },
  { label: 'Photography',             type: 'Stills & Compositions',     href: 'photography/',          media: 'v1792859251/Photography_Header_GIF_1_1_ykdoae',       mesh: 'F_camera', colors: LUXE ? CAMS[new URLSearchParams(location.search).get('cam') || 'b'] : null },   // luxe: ivory body, navy lens ring, brass button
  { label: 'Just For Fun',            type: 'Personal Projects',         href: 'justforfun/',           media: 'v1792858987/mini_animation_header_wztuwn',            mesh: 'F_plane', tilt: [-0.13, -0.13], colors: LUXE ? { v_cream: '#1f3350' } : PLANE_COLORS },   // luxe: a navy propeller and nose cap, the plane's one touch of blue
  { label: 'About Max',               type: 'Say hello',                 href: 'about/',                media: 'v1792859785/about_header',                           mesh: 'F_face', noGrid: true },
];
// Trial (?few=1): fewer, bigger floats with more open water: the ship, the camera, the plane and you. The other projects
// stay one scroll away in the work list.
const FEW = new URLSearchParams(location.search).get('few') === '1';
// The pool (default): the fewer set plus two plain luxe rings that are only there for the pool: you can push them, they open nothing.
const MIX = new URLSearchParams(location.search).get('mix') !== '0';   // the default since 2026-12-17 (?mix=0 for all seven shapes)
if (FEW || MIX) TOYS.splice(0, TOYS.length, ...TOYS.filter(d => ['F_ship', 'F_camera', 'F_plane', 'F_face'].includes(d.mesh)));
if (MIX) TOYS.push({ label: '', mesh: 'F_ring', ring: 0 }, { label: '', mesh: 'F_ring', ring: 1 });
const CLOUD = 'https://res.cloudinary.com/dfscbinjh/video/upload/';

// ---------- renderer ----------
const hero = document.getElementById('hero');
let W = hero.clientWidth, H = hero.clientHeight;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const DPR = Math.min(devicePixelRatio || 1, 2);   // phones are 3x screens: at 1.5 the floats' glossy edges shimmered when upscaled; 2 keeps them clean
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
hero.prepend(renderer.domElement);
const cvs = renderer.domElement;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;   // glossy vinyl wants bright reflections
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -500, 500);   // world units = CSS px, y up
const sun = new THREE.DirectionalLight('#fff3e2', 2.2); sun.position.set(-0.5, 0.6, 1); scene.add(sun);
const sky = new THREE.HemisphereLight('#ffffff', '#9fc4c6', 0.5); scene.add(sky);

// ---------- pool by the clock: the day pool, or the night pool from 8pm to 6am (visitor's own time) ----------
let nightK = isNight() ? 1 : 0;
const C_DAY = new THREE.Color('#fff3e2'), C_NIGHT = new THREE.Color('#8fb3d6');
const SKY_DAY = new THREE.Color('#ffffff'), SKY_NIGHT = new THREE.Color('#40607e'), GND_DAY = new THREE.Color('#9fc4c6'), GND_NIGHT = new THREE.Color('#3fb7c4');
function applyLight() {
  sun.color.copy(C_DAY).lerp(C_NIGHT, nightK);
  sun.intensity = 2.2 * (1 - nightK * 0.72);
  sky.color.copy(SKY_DAY).lerp(SKY_NIGHT, nightK); sky.groundColor.copy(GND_DAY).lerp(GND_NIGHT, nightK);
  sky.intensity = 0.5 + nightK * 0.25;
  scene.environmentIntensity = 0.5 * (1 - nightK * 0.65);
  document.documentElement.classList.toggle('tod-night', nightK > 0.5);
}
applyLight();

await document.fonts.load('400 100px Simpel');

// ---------- pool shape: two soft circles melted together (a pear / kidney), in px with y up ----------
const portrait = W / H < 1.05;
const S = Math.min(W, H);
const POOL = portrait
  ? { c1: [W * 0.5, H * 0.66], r1: Math.min(W * 0.36, H * 0.22), c2: [W * 0.5, H * 0.37], r2: Math.min(W * 0.44, H * 0.27), k: S * 0.3 }
  : { c1: [W * 0.29, H * 0.52], r1: Math.min(W * 0.21, H * 0.33), c2: [W * 0.66, H * 0.49], r2: Math.min(W * 0.27, H * 0.39), k: S * 0.3 };
// the bite that makes it a kidney: a circle pressing in from the top, between the lobes
POOL.c3 = portrait ? [W * 1.02, H * 0.52] : [W * 0.47, H * 0.99]; POOL.r3 = portrait ? W * 0.26 : H * 0.25; POOL.k3 = S * 0.16;
// and a filler on the opposite side so that side bows outward
POOL.c4 = portrait ? [W * 0.4, H * 0.52] : [W * 0.48, H * 0.4]; POOL.r4 = portrait ? W * 0.3 : H * 0.3;
const COPE = Math.max(12, S * 0.026);          // width of the stone edge
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
const FULL = !location.search.includes('kidney');      // full-screen water by default; ?kidney shows the pool shape
function sdPool(x, y) {
  if (FULL) return Math.max(-Math.min(x, W - x), -Math.min(y, H - y));
  const lobes = smin(smin(Math.hypot(x - POOL.c1[0], y - POOL.c1[1]) - POOL.r1, Math.hypot(x - POOL.c2[0], y - POOL.c2[1]) - POOL.r2, POOL.k), Math.hypot(x - POOL.c4[0], y - POOL.c4[1]) - POOL.r4, POOL.k);
  return -smin(-lobes,
               Math.hypot(x - POOL.c3[0], y - POOL.c3[1]) - POOL.r3, POOL.k3);
}
function sdPoolOld(x, y) {
  return smin(Math.hypot(x - POOL.c1[0], y - POOL.c1[1]) - POOL.r1, Math.hypot(x - POOL.c2[0], y - POOL.c2[1]) - POOL.r2, POOL.k);
}
function poolNormal(x, y) {     // points outward
  const e = 1.5, gx = sdPool(x + e, y) - sdPool(x - e, y), gy = sdPool(x, y + e) - sdPool(x, y - e), l = Math.hypot(gx, gy) || 1;
  return [gx / l, gy / l];
}

// ---------- painted ground: travertine deck outside; small glazed tiles and the name in the pool ----------
let NAMEBOX = null;
function groundTexture() {
  const c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
  const g = c.getContext('2d', { willReadFrequently: true }), d = DPR;
  // the deck: fine paper-like grain, same as before
  const img = g.createImageData(c.width, c.height), p = img.data;
  for (let k = 0; k < p.length; k += 4) { const v = 236 + (Math.random() - 0.5) * 22; p[k] = v; p[k + 1] = v - 4; p[k + 2] = v - 10; p[k + 3] = 255; }
  g.putImageData(img, 0, 0);
  const floor = document.createElement('canvas'); floor.width = c.width; floor.height = c.height;
  const f = floor.getContext('2d', { willReadFrequently: true });
  f.fillStyle = '#c9d6d3'; f.fillRect(0, 0, c.width, c.height);
  const tile = Math.max(9, Math.round(S / 48)) * d, gap = Math.max(1, tile * 0.06);
  for (let y = 0; y < c.height; y += tile) for (let x = 0; x < c.width; x += tile) {
    const v = Math.random() * 7;
    f.fillStyle = `rgb(${228 + v},${238 + v * 0.7},${236 + v * 0.7})`;
    f.beginPath(); f.roundRect(x + gap / 2, y + gap / 2, tile - gap, tile - gap, tile * 0.14); f.fill();
  }
  // the name: crisp inlaid lettering in deep navy, with the grout running faintly across it
  const lines = portrait ? NAME.split(' ') : [NAME];
  let fs = 100 * d; f.font = `400 ${fs}px Simpel`;
  if ('letterSpacing' in f) f.letterSpacing = `${fs * 0.04}px`;
  const widest = Math.max(...lines.map(l => f.measureText(l).width));
  fs *= ((portrait ? W * 0.7 : W * 0.58) * d) / widest;
  f.font = `400 ${fs}px Simpel`; if ('letterSpacing' in f) f.letterSpacing = `${fs * 0.04}px`;
  f.textAlign = 'center'; f.textBaseline = 'middle';
  const cy = FULL ? H / 2 * d : (H - (POOL.c1[1] + POOL.c2[1]) / 2) * d, cx = FULL ? W / 2 * d : ((POOL.c1[0] + POOL.c2[0]) / 2) * d;
  const nameC = document.createElement('canvas'); nameC.width = c.width; nameC.height = c.height;
  const n = nameC.getContext('2d', { willReadFrequently: true });
  n.font = f.font; if ('letterSpacing' in n) n.letterSpacing = f.letterSpacing; n.textAlign = 'center'; n.textBaseline = 'middle';
  n.fillStyle = '#000';
  // where the name sits, in world units (y up), so the floats can start clear of it
  NAMEBOX = { cx: cx / d, cy: H - cy / d, hw: widest * (fs / (100 * d)) / 2 / d + fs * 0.04 / d, hh: ((lines.length - 1) * fs * 1.05 + fs * 0.8) / 2 / d };
  const nudge = 'letterSpacing' in n ? fs * 0.02 : 0;   // letter spacing adds space after the last letter: shift by half so the ink is centred
  const mm = n.measureText(lines[0]), capMid = (mm.actualBoundingBoxAscent - mm.actualBoundingBoxDescent) / 2;   // centre on the capitals' real height
  lines.forEach((l, i) => n.fillText(l, cx + nudge, cy + (i - (lines.length - 1) / 2) * fs * 1.05 + capMid));
  // where each word of the name lands on screen (CSS px), so the load-in name can sink into exactly that spot
  window.__poolName = { fs: fs / d, words: lines.flatMap((l, i) => {
    const ly = (cy + (i - (lines.length - 1) / 2) * fs * 1.05 + fs * 0.04) / d, m = t => n.measureText(t).width;
    let x = cx - m(l) / 2;
    return l.split(' ').map(w => { const ww = m(w), o = { text: w, cx: (x + ww / 2) / d, cy: ly, w: ww / d }; x += m(w + ' '); return o; });
  }) };
  n.globalCompositeOperation = 'source-in';
  n.fillStyle = '#c3cfcc'; n.fillRect(0, 0, c.width, c.height);                 // grout inside the letters
  n.globalCompositeOperation = 'source-atop';                                   // tiles only inside the letters, keep the rest
  const mt = Math.max(4 * d, tile / 2), mg = Math.max(0.8 * d, mt * 0.1);
  for (let y = 0; y < c.height; y += mt) for (let x = 0; x < c.width; x += mt) {
    const h = Math.sin(Math.round(x / mt) * 12.9898 + Math.round(y / mt) * 78.233) * 43758.5453, v = h - Math.floor(h);   // the same shade per tile every time, so the load-in can lay identical tiles
    n.fillStyle = `rgb(${24 + v * 14},${42 + v * 14},${66 + v * 16})`;
    n.beginPath(); n.roundRect(x + mg / 2, y + mg / 2, mt - mg, mt - mg, mt * 0.15); n.fill();
  }
  f.drawImage(nameC, 0, 0);
  f.globalCompositeOperation = 'source-over';
  const t1 = new THREE.CanvasTexture(c), t2 = new THREE.CanvasTexture(floor);
  for (const t of [t1, t2]) { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }
  return { deck: t1, floor: t2 };
}
const ground = groundTexture();

// ---------- water: ripple simulation on the CPU, only inside the pool ----------
const CELLS = 36000;                                   // the same amount of water to simulate on any screen (a tall phone used to get 3.5x a desktop's)
const NX = Math.round(Math.sqrt(CELLS * W / H)), NY = Math.max(40, Math.round(NX * H / W));
let hA = new Float32Array(NX * NY), hB = new Float32Array(NX * NY);
const inside = new Uint8Array(NX * NY);
for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) inside[y * NX + x] = sdPool((x + 0.5) / NX * W, (y + 0.5) / NY * H) < 0 ? 1 : 0;
const waveData = new Uint8Array(NX * NY * 4);
const waveTex = new THREE.DataTexture(waveData, NX, NY, THREE.RGBAFormat);
waveTex.magFilter = waveTex.minFilter = THREE.LinearFilter;
let DAMP = 0.985;                                   // calm water lets ripples die away sooner
function stepWater() {
  for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
    const i = y * NX + x;
    hB[i] = inside[i] ? ((hA[i - 1] + hA[i + 1] + hA[i - NX] + hA[i + NX]) * 0.5 - hB[i]) * DAMP : 0;   // the wall sends ripples back
  }
  [hA, hB] = [hB, hA];
}
function packWater() {
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x, h = hA[i], l = x > 0 ? hA[i - 1] : h, r = x < NX - 1 ? hA[i + 1] : h;
    const dn = y > 0 ? hA[i - NX] : h, up = y < NY - 1 ? hA[i + NX] : h, k = i * 4;
    waveData[k] = Math.max(0, Math.min(255, 128 + (r - l) * 90));
    waveData[k + 1] = Math.max(0, Math.min(255, 128 + (up - dn) * 90));
    waveData[k + 2] = Math.max(0, Math.min(255, 128 + (4 * h - l - r - up - dn) * 160));
    waveData[k + 3] = 255;
  }
  waveTex.needsUpdate = true;
}
window.__poolRipple = (...a) => disturb(...a);     // the load-in sends a ripple out from the name as it sinks in
function disturb(px, py, radius, amp) {          // world px, y up
  const gx = px / W * NX, gy = py / H * NY, gr = Math.max(1.2, radius / W * NX);
  for (let y = Math.max(1, Math.floor(gy - gr)); y < Math.min(NY - 1, Math.ceil(gy + gr)); y++)
    for (let x = Math.max(1, Math.floor(gx - gr)); x < Math.min(NX - 1, Math.ceil(gx + gr)); x++) {
      const dd = Math.hypot(x - gx, y - gy) / gr, i = y * NX + x;
      if (dd < 1 && inside[i]) hA[i] += amp * 0.5 * (1 + Math.cos(Math.PI * dd));
    }
}

const MAXF = 8;
const poolMat = new THREE.ShaderMaterial({
  uniforms: {
    uDeck: { value: ground.deck }, uFloor: { value: ground.floor }, uWave: { value: waveTex }, uTime: { value: 0 }, uCalm: { value: 0 }, uNight: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) },
    uC1: { value: new THREE.Vector3(...POOL.c1, POOL.r1) }, uC2: { value: new THREE.Vector3(...POOL.c2, POOL.r2) }, uK: { value: POOL.k }, uCope: { value: COPE },
    uC3: { value: new THREE.Vector3(...POOL.c3, POOL.r3) }, uC4: { value: new THREE.Vector3(...POOL.c4, POOL.r4) }, uFull: { value: FULL ? 1 : 0 }, uK3: { value: POOL.k3 },
    uF: { value: Array.from({ length: MAXF }, () => new THREE.Vector4()) },
    uKind: { value: new Array(MAXF).fill(0) }, uAng: { value: new Array(MAXF).fill(0) }, uLift: { value: new Array(MAXF).fill(0) }, uN: { value: 0 },
    uShadow: { value: null },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D uDeck, uFloor, uWave; uniform float uCalm, uNight; uniform float uTime, uK, uCope; uniform vec2 uRes; uniform vec3 uC1, uC2, uC3, uC4; uniform float uK3, uFull;
    uniform vec4 uF[${MAXF}]; uniform float uKind[${MAXF}], uAng[${MAXF}], uLift[${MAXF}]; uniform int uN; uniform sampler2D uShadow;
    varying vec2 vUv;
    float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    float sdPool(vec2 p) {
      if (uFull > 0.5) { vec2 q = abs(p - uRes * 0.5) - uRes * 0.5; return max(q.x, q.y); }
      float l = smin(smin(length(p - uC1.xy) - uC1.z, length(p - uC2.xy) - uC2.z, uK), length(p - uC4.xy) - uC4.z, uK); return -smin(-l, length(p - uC3.xy) - uC3.z, uK3); }
    float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    float caustic(vec2 p0, float time) {
      const float TAU = 6.28318530718;
      vec2 p = mod(p0 * TAU, TAU) - 250.0, i = p; float c = 1.0, inten = 0.005;
      for (int n = 0; n < ${TOUCH ? 3 : 5}; n++) {              // phones: 3 passes of the light pattern instead of 5 (the costliest part of each pixel)
        float t = time * (1.0 - (3.5 / float(n + 1)));
        i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
      }
      c /= ${TOUCH ? '3.0' : '5.0'}; c = 1.17 - pow(c, 1.4);
      return pow(abs(c), 8.0);
    }
    float floatShadow(vec2 px, float spread) {
      // the floats' real outlines: each frame they are drawn in solid white into a small image, already shifted down
      // and to the right like a shadow; here that image is blurred with a few soft samples
      vec2 uv = (px + vec2(16.0, -22.0) * (1.0 - spread)) / uRes;
      vec2 r = vec2(7.0 + 5.0 * spread) / uRes;
      float c = texture2D(uShadow, uv).r * 0.16;
      for (int k = 0; k < 6; k++) {                                   // two soft rings of samples: a smooth, blurred edge
        float a = float(k) * 1.0472, b = a + 0.5236;
        c += texture2D(uShadow, uv + vec2(cos(a), sin(a)) * r).r * 0.09;
        c += texture2D(uShadow, uv + vec2(cos(b), sin(b)) * r * 2.1).r * 0.05;
      }
      return clamp(c, 0.0, 1.0);
    }
    void main() {
      vec2 px = vUv * uRes;
      float sd = sdPool(px);
      vec3 col;
      if (sd > 0.0) {
        col = texture2D(uDeck, vUv).rgb;
        float cope = 1.0 - smoothstep(uCope - 1.0, uCope + 1.0, sd);
        float bull = sin(clamp(sd / uCope, 0.0, 1.0) * 3.14159);                 // rounded bullnose catches the light
        col = mix(col, vec3(0.86, 0.82, 0.75) * (0.9 + 0.16 * bull), cope);
        col *= 1.0 - (1.0 - smoothstep(0.0, 6.0, sd - uCope)) * 0.08 * (1.0 - cope);
        col *= 1.0 - floatShadow(px, 0.55) * 0.3;
      } else {
        vec4 w = texture2D(uWave, vUv);
        vec2 g = (w.xy - 0.5) * 2.0; float lap = (w.z - 0.5) * 2.0;
        vec2 uv = vUv - g * 0.02;
        col = texture2D(uFloor, uv).rgb;
        float depth = uFull > 0.5 ? 0.55 : smoothstep(0.0, uC2.z * 0.9, -sd);
        col *= mix(vec3(0.72, 0.88, 0.9), vec3(0.55, 0.78, 0.83), depth);
        // night: deep blue water lit by lamps in the walls and one under the name
        float glow = 0.0;
        for (int k = 0; k < 3; k++) { vec2 lp = vec2(uRes.x * (0.18 + 0.32 * float(k)), -uRes.y * 0.04); vec2 dd = (px - lp) / uRes.y; glow += exp(-dot(dd, dd) * 7.0); }
        { vec2 dd = (px - uRes * 0.5) / uRes.y; glow += 0.75 * exp(-dot(dd * vec2(0.55, 1.0), dd * vec2(0.55, 1.0)) * 5.0); }
        vec3 nightCol = col * vec3(0.13, 0.22, 0.32) + col * vec3(0.32, 0.78, 0.86) * glow;
        col = mix(col, nightCol, uNight);
        vec2 fp = uv * uRes;
        float sh = floatShadow(fp, 1.0);
        col *= 1.0 - sh * 0.42;
        float wall = uFull > 0.5 ? 0.0 : smoothstep(-2.0, 10.0, sdPool(fp + vec2(-12.0, 16.0)));      // the coping shades the upper-left wall
        col *= 1.0 - wall * 0.22;
        if (uFull < 0.5) col *= 0.86 + 0.14 * smoothstep(0.0, 18.0, -sd);
        else { vec2 e = vUv - 0.5; col *= 1.0 - dot(e, e) * 0.3; }      // a gentle falloff toward the screen edges
        float ca = caustic(uv * vec2(uRes.x / uRes.y, 1.0) * 3.0, uTime);
        col *= mix(1.0, 0.95, uCalm);                                       // calm: a touch deeper, like a still spa pool
        vec3 lightCol = mix(vec3(1.0, 0.98, 0.92), vec3(0.55, 0.95, 1.0), uNight);
        float lampCa = mix(1.0, clamp(glow * 1.3, 0.0, 1.6), uNight);
        col += lightCol * (ca * (0.1 + 0.05 * uCalm) * lampCa + max(-lap, 0.0) * 0.35 * (1.0 - uNight * 0.5)) * (1.0 - sh * 0.85) * (1.0 - wall * 0.7);
        vec3 n = normalize(vec3(-g * 1.6, 1.0)), L = normalize(vec3(-0.35, 0.45, 1.0));
        col += pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 140.0) * 0.45 * (1.0 - uNight * 0.75);
        if (uFull < 0.5) col = mix(col, col * 0.75, 1.0 - smoothstep(0.0, 2.0, -sd));   // a wet line where water meets stone
      }
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  depthWrite: false, depthTest: false, toneMapped: false,
});
const shadowRT = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { depthBuffer: false });   // half size: smooth edges once blurred
shadowRT.texture.minFilter = shadowRT.texture.magFilter = THREE.LinearFilter; shadowRT.texture.generateMipmaps = false;
poolMat.uniforms.uShadow.value = shadowRT.texture;
const shadowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const clearKeep = new THREE.Color();
function drawShadows(list) {
  // each float, nudged down and right (further when lifted), drawn as a white silhouette into the shadow image
  list.forEach(f => { const k = 1 + Math.max(f.lift, 0) * 1.5; f.group.position.x += 16 * k; f.group.position.y -= 22 * k; });
  pool.visible = false; const a = renderer.getClearAlpha(); renderer.getClearColor(clearKeep);
  scene.overrideMaterial = shadowMat; renderer.setClearColor(0x000000, 1);
  renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
  scene.overrideMaterial = null; renderer.setClearColor(clearKeep, a); pool.visible = true;
  list.forEach(f => { const k = 1 + Math.max(f.lift, 0) * 1.5; f.group.position.x -= 16 * k; f.group.position.y += 22 * k; });
}
const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), poolMat);
pool.frustumCulled = false; pool.renderOrder = -1;
// phones: the water is soft, so it is drawn at a lower resolution and laid under the floats, which stay sharp at 2x.
// (Drawing the water at 2x on a phone is what cost the speed; desktops draw it directly, as before.)
const WATER_DPR = 0;   // a separate lower-res water layer was tried on phones; it blurred the name, so everything draws at one sharpness
let waterRT = null, poolScene = null;
if (WATER_DPR) {
  waterRT = new THREE.WebGLRenderTarget(Math.round(W * WATER_DPR), Math.round(H * WATER_DPR), { type: THREE.HalfFloatType, depthBuffer: false });   // half float: no banding in the dark night water
  waterRT.texture.minFilter = waterRT.texture.magFilter = THREE.LinearFilter; waterRT.texture.generateMipmaps = false;
  poolScene = new THREE.Scene(); poolScene.add(pool);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uWater: { value: waterRT.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D uWater; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uWater, vUv);\n#include <colorspace_fragment>\n}',
    depthWrite: false, depthTest: false, toneMapped: false,
  }));
  under.frustumCulled = false; under.renderOrder = -1;
  scene.add(under);
} else scene.add(pool);

// ---------- pool floats ----------
const R = (portrait ? THREE.MathUtils.clamp(S * 0.09, 41, 86) : THREE.MathUtils.clamp(S * 0.104, 41, 115)) * (MIX ? 1.15 : FEW ? 1.25 : 1);   // desktop gets bigger floats; phones keep theirs
const draco = new DRACOLoader().setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/gltf/');
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco).loadAsync('floats.glb?v=17');
// Trial (?rings=1): plain luxe pool rings in place of the shapes (your head stays): ivory, sand and navy vinyl, some with
// thin cabana stripes. Drawn here rather than loaded from the model file.
const RINGS = new URLSearchParams(location.search).get('rings') === '1';
const RING_LOOKS = [['#f4efe6', '#1f3350', 8, 'mark'], new URLSearchParams(location.search).get('ring2') !== 'pin' ? ['#dccfb6', '#1f3350', 0, 'band'] : ['#dccfb6', '#1f3350', 28, 0.16], ['#1f3350', '#f4efe6', 12], ['#f4efe6', null, 0], ['#f4efe6', '#b8ab92', 16], ['#dccfb6', '#f4efe6', 10], ['#1f3350', null, 0]];
function ring(k) {
  // like a real vinyl tube: one smooth, round chamber all the way round, with the flat welded edge on the outside like
  // the other floats, and a little inflation valve. The stripes are printed on: even bands with crisp edges.
  const [base, stripe, n, thin] = RING_LOOKS[k % RING_LOOKS.length];
  const W = 2048, Hh = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d');
  const paintTube = () => {
  g.fillStyle = base; g.fillRect(0, 0, W, Hh);
  if (thin === 'band') {
    // a yacht band, branded: two fine navy lines round the crest of the tube, broken in one place for MP in Simpel.
    // The texture is wider round the ring than across the tube, so the letters are stretched to come out true.
    const gap = 0.085, c0 = 0.245;   // c0: lands at the bottom of the ring at reset, so MP reads upright                                   // the break, as a share of the way round
    g.fillStyle = stripe;
    for (const v of [0.19, 0.31]) { g.fillRect(0, v * Hh - 4, (c0 - gap / 2) * W, 8); g.fillRect((c0 + gap / 2) * W, v * Hh - 4, (1 - c0 - gap / 2) * W, 8); }
    g.save(); g.translate(c0 * W, 0.25 * Hh); g.scale(1.4, 1); g.rotate(Math.PI);   // 1.4: the ring's texture is 1.4 times as long round the ring as across the tube, per unit, so the letters keep their shape
    g.font = `400 ${Hh * 0.1}px Simpel`; if ('letterSpacing' in g) g.letterSpacing = `${Hh * 0.012}px`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MP', 0, Hh * 0.006); g.restore();
  } else if (thin === 'mark') {
    // bold bands, with MP printed in ivory on the navy band that lands at the bottom of the ring at reset
    const c0 = 0.245, off = c0 - 0.5 / n;
    g.fillStyle = stripe; for (let i = 0; i < n; i += 2) { const x = ((i / n + off) % 1 + 1) % 1 * W; g.fillRect(x, 0, W / n, Hh); g.fillRect(x - W, 0, W / n, Hh); }   // the band that crosses the seam is drawn on both ends, so all eight are even
    g.fillStyle = base; g.save(); g.translate(c0 * W, 0.25 * Hh); g.scale(1.4, 1); g.rotate(Math.PI);
    g.font = `400 ${Hh * 0.12}px Simpel`; if ('letterSpacing' in g) g.letterSpacing = `${Hh * 0.014}px`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MP', 0, Hh * 0.006); g.restore();
  } else if (stripe && thin) { g.fillStyle = stripe; for (let i = 0; i < n; i++) g.fillRect((i + 0.5 - thin / 2) * W / n, 0, thin * W / n, Hh); }   // fine pinstripes
  else if (stripe) { g.fillStyle = stripe; for (let i = 0; i < n; i += 2) g.fillRect(i * W / n, 0, W / n, Hh); }
  };
  paintTube();
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  if ((thin === 'band' || thin === 'mark') && document.fonts) document.fonts.load('400 40px Simpel').then(() => { paintTube(); map.needsUpdate = true; }).catch(() => {});
  const m = new THREE.MeshPhysicalMaterial({ name: 'v_white', color: '#ffffff', map, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.2, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(base) });
  const Rm = 1, rt = 0.4;
  const geo = new THREE.TorusGeometry(Rm, rt, 48, 160); geo.scale(1, 1, 0.88); geo.rotateX(Math.PI / 2);   // a touch flatter than round
  // the welded edge: a thin flat lip standing out round the outside, in the same printed vinyl so the stripes run onto it
  const lipGeo = new THREE.TorusGeometry(Rm + rt * 0.96, 0.07, 12, 160); lipGeo.scale(1, 1, 0.22); lipGeo.rotateX(Math.PI / 2);
  const o = new THREE.Group(); o.add(new THREE.Mesh(geo, m), new THREE.Mesh(lipGeo, m));
  const vm = new THREE.MeshPhysicalMaterial({ name: 'v_white', color: base === '#1f3350' ? '#f4efe6' : '#f7f3ec', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const a0 = 0.7 + k * 1.3 + (thin === 'band' ? Math.PI : 0), top = rt * 0.86;   // the valve keeps clear of the MP
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.06, 28), vm); valve.position.set(Math.cos(a0) * (Rm + 0.08), top, Math.sin(a0) * (Rm + 0.08));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12), vm); cap.scale.y = 0.55; cap.position.copy(valve.position).y += 0.04;
  o.add(valve, cap);
  return o;
}
const DEPTH = { F_camera: 1.25, F_plane: 1.8, F_ring: 1.55 };   // these read too flat from above: blown up a little fuller (the face and ship stay as they are)
function makeFloat(d) {
  const group = new THREE.Group(), inner = new THREE.Group(); group.add(inner);
  const src = d.mesh === 'F_ring' ? ring(d.ring) : RINGS && d.mesh !== 'F_face' ? ring(TOYS.indexOf(d)) : gltf.scene.getObjectByName(d.mesh).clone(true);
  src.position.set(0, 0, 0);
  src.scale.y *= FLAT * (DEPTH[d.mesh] || 1);   // the model file is y-up, so this sets its height
  const holder = new THREE.Group(); holder.rotation.x = Math.PI / 2;      // model file is y-up; the pool looks straight down
  holder.add(src); inner.add(holder);
  const box = new THREE.Box3().setFromObject(holder), size = new THREE.Vector3(); box.getSize(size);
  const k = (R * (d.mesh === 'F_ring' ? 1.75 : RINGS && d.mesh !== 'F_face' ? 2.1 : 2.5 * (d.size || 1))) / Math.max(size.x, size.y);
  holder.scale.setScalar(k);
  src.traverse(o => { if (o.isMesh) { o.material = vinyl(o.material.clone()); if (d.colors?.[o.material.name]) o.material.color.set(d.colors[o.material.name]); if (LUXE && o.material.name === 'v_silver') { o.material.metalness = 0.2; o.material.roughness = 0.5; o.material.clearcoat = 0.3; }   // luxe metal: brushed and quiet, not bright brass
    o.material.envMapIntensity = 1;
    if (o.material.name === 'v_face') { o.material.roughness = 0.5; o.material.clearcoat = 0.35; o.material.clearcoatRoughness = 0.35; o.material.envMapIntensity = 0.6; } } });
  if (!new URLSearchParams(location.search).has('nofloats')) scene.add(group);
  const w = size.x * k, h = size.y * k;
  return { d, group, inner, shape: { a: w / 2, b: h / 2, hit: Math.max(w, h) * 0.42 }, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, lift: 0, wet: 1, inPool: true, phase: Math.random() * 6.28 };
}
const floats = TOYS.map(makeFloat);
function layout(glide = false) {
  const cx = (POOL.c1[0] + POOL.c2[0]) / 2, cy = (POOL.c1[1] + POOL.c2[1]) / 2;
  const spots = MIX ? (portrait ? [[0.3, 0.76], [0.27, 0.16], [0.73, 0.15], [0.5, 0.5], [0.73, 0.7], [0.2, 0.36]]   // phone: a pair above the name, a ring beside you, a pair at the bottom
                              : [[0.33, 0.2], [0.3, 0.8], [0.7, 0.8], [0.5, 0.5], [0.925, 0.5], [0.075, 0.5]])   // an even ring round the name: a pair above, one each side, a pair below
    : FEW ? (portrait ? [[0.3, 0.8], [0.32, 0.24], [0.7, 0.2], [0.5, 0.5]] : [[0.24, 0.23], [0.3, 0.79], [0.72, 0.78], [0.5, 0.5]])
    : portrait
    ? [[0.32, 0.8], [0.68, 0.79], [0.3, 0.6], [0.7, 0.42], [0.34, 0.25], [0.66, 0.2], [0.5, 0.1]]
    // full-screen pool: a ring round the name, the middle floats top and bottom set halfway between their neighbours
    : FULL ? [0, 1, 2, 3, 4, 5, 6].map(k => [[0.16, 0.36], [0.45, 0.19], [0.74, 0.25], [0.74, 0.75], [0.45, 0.81], [0.16, 0.64], [0.88, 0.5]][k]) : [[0.2, 0.68], [0.75, 0.68], [0.82, 0.32], [0.38, 0.27], [0.6, 0.2], [0.15, 0.4], [0.5, 0.72]];
  floats.forEach((f, i) => {
    f.slot ??= i;                                                    // a float keeps its own spot, even after dragging reorders the list
    let x = spots[f.slot][0] * W, y = spots[f.slot][1] * H;
    for (let k = 0; k < 60 && sdPool(x, y) > -f.shape.hit - COPE; k++) { x += (cx - x) * 0.06; y += (cy - y) * 0.06; }
    f.hx = x; f.hy = y; f.ha = f.d.mesh === 'F_ring' ? (f.d.ring === 0 ? 70 * Math.PI / 180 : 0) : (Math.random() - .5) * 0.6;   // the yacht band rests square with MP at the bottom; the striped ring turned 70° anticlockwise so the two don't match
    if (!glide) { f.x = x; f.y = y; f.vx = f.vy = 0; f.a = f.ha; f.va = 0; }
    if (f.d.mesh === 'F_face') {                                     // Max's head always starts just right of the name
      const nameHalf = (portrait ? W * 0.7 : W * 0.58) / 2;
      const ny = FULL ? H / 2 : H - (H - (POOL.c1[1] + POOL.c2[1]) / 2);
      f.hx = portrait ? W / 2 : Math.min(W / 2 + nameHalf + 18 + f.shape.a, W - f.shape.a - 12);
      f.hy = portrait ? ny - H * 0.16 : ny; f.ha = -0.08;
      if ((FEW || MIX) && !portrait && NAMEBOX) {                             // fewer floats: you sit just under PURWIN, balancing the ship on the left
        f.hx = W / 2 + nameHalf * 0.5; f.hy = NAMEBOX.cy - NAMEBOX.hh - f.shape.b - 10; f.ha = -0.05;
      }
      if (MIX) { f.hx += S * 0.025; f.hy -= S * 0.02; f.ha = -0.2; }   // a touch down and right, tilted a little to the right
      if (!glide) { f.x = f.hx; f.y = f.hy; f.a = f.ha; }
    }
  });
  // homes can crowd each other on short or narrow windows: nudge them apart (your head stays put), inside the screen
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let a = 0; a < floats.length; a++) for (let b = a + 1; b < floats.length; b++) {
      const A = floats[a], B = floats[b], dx = B.hx - A.hx, dy = B.hy - A.hy, d = Math.hypot(dx, dy) || 1;
      const need = (Math.max(A.shape.a, A.shape.b) + Math.max(B.shape.a, B.shape.b)) * 0.82 + 14;
      if (d >= need) continue;
      const push = (need - d), wa = A.d.mesh === 'F_face' ? 0 : B.d.mesh === 'F_face' ? 1 : 0.5, wb = 1 - wa;
      A.hx -= dx / d * push * wa; A.hy -= dy / d * push * wa; B.hx += dx / d * push * wb; B.hy += dy / d * push * wb;
      moved = true;
    }
    if (NAMEBOX) for (const f of floats) {                          // and off the name: out past its nearest edge
      const r = Math.max(f.shape.a, f.shape.b) * 1.05 + 14, nb = NAMEBOX;
      const ox = nb.hw + r - Math.abs(f.hx - nb.cx), oy = nb.hh + r - Math.abs(f.hy - nb.cy);
      if (ox <= 0 || oy <= 0) continue;
      const face = f.d.mesh === 'F_face';            // your head: beside the name on wide screens, under it on tall ones
      if (face ? (portrait || FEW || MIX) : oy <= ox) f.hy += Math.sign(f.hy - nb.cy || 1) * oy; else f.hx += Math.sign(f.hx - nb.cx || 1) * ox;
      moved = true;
    }
    for (const f of floats) {
      const m = f.shape.hit * 0.8 + 12;
      f.hx = THREE.MathUtils.clamp(f.hx, m, W - m); f.hy = THREE.MathUtils.clamp(f.hy, m + (W <= 600 ? 96 : 56), H - m - 24);   // clear of the hint and switches below, and the nav above
    }
    if (!moved) break;
  }
  if (!glide) for (const f of floats) { f.x = f.hx; f.y = f.hy; }
}
layout();

// ---------- hover preview: the wide strip ----------
const peek = document.getElementById('peek'), peekVid = peek.querySelector('video');
let peeking = null;
function showPeek(f, e) {
  if (!f.d.href) return hidePeek();   // the plain rings are just for the pool
  if (peeking !== f) {
    peeking = f;
    peek.querySelector('.peek-title').textContent = f.d.label;
    if (peekVid.dataset.for !== f.d.media) {
      peekVid.dataset.for = f.d.media;
      peekVid.poster = `${CLOUD}so_1.5,q_auto,f_jpg,w_520,c_limit/${f.d.media}.jpg`;
      peekVid.onerror = f.d.local ? () => { peekVid.onerror = null; peekVid.src = f.d.local; peekVid.play().catch(() => {}); } : null;   // the copy on GitHub if Cloudinary fails
      peekVid.src = `${CLOUD}q_auto,w_520,c_limit/${f.d.media}.mp4`;
    }
    peekVid.play().catch(() => {});
  }
  peek.classList.add('on');
  const pw = peek.offsetWidth, ph = peek.offsetHeight;
  const x = e.clientX + 18 + pw > innerWidth ? e.clientX - 18 - pw : e.clientX + 18;
  const y = Math.min(e.clientY + 18, innerHeight - ph - 12);
  peek.style.translate = `${x}px ${y}px`;
}
function hidePeek() { peek.classList.remove('on'); if (peeking) { peekVid.pause(); peeking = null; } }

// ---------- interaction ----------
const toWorld = (cx, cy) => { const r = cvs.getBoundingClientRect(); return { x: cx - r.left, y: H - (cy - r.top) }; };
function floatAt(cx, cy) {
  const p = toWorld(cx, cy);
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i], dx = p.x - f.x, dy = p.y - f.y;
    const ca = Math.cos(-f.a), sa = Math.sin(-f.a), lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
    if (Math.abs(lx) < f.shape.a * 0.92 && Math.abs(ly) < f.shape.b * 0.92) return f;
  }
  return null;
}
let held = null, down = null, hover = null, last = null, leaving = null, dropOn = null;   // dropOn: the float just let go of, which stays down until the pointer leaves it
const hint = document.getElementById('hint'), veil = document.getElementById('veil');
const quiet = () => hint.classList.add('gone'); setTimeout(quiet, 9000);

let soundOn = false, actx = null, sfx = null;
const soundBtn = document.getElementById('sound');
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  if (soundOn) { actx ||= new AudioContext(); actx.resume(); sfx ||= makeSfx(actx); sfx.on(); plip(0.6); }
  else sfx?.off();
  soundBtn.setAttribute('aria-pressed', soundOn);
  soundBtn.querySelector('span').textContent = soundOn ? 'Sound on' : 'Sound off';
});
// ---------- calm water: the floats drift off and the pool goes still; tap again and they come back ----------
let calm = false, calmK = 0;
const calmBtn = document.getElementById('calm');
function setCalm(on) {
  calm = on; calmBtn.setAttribute('aria-pressed', on); hero.classList.toggle('is-calm', on);
  quiet(); hidePeek(); held = null; hover = null; cvs.style.cursor = '';
  const t0 = performance.now();
  if (on) {
    floats.forEach((f, i) => {
      const dx = f.x - W / 2, dy = f.y - H / 2, out = f.shape.hit * 2.2;
      let tx, ty;
      if (Math.abs(dx) / W > Math.abs(dy) / H) { tx = dx < 0 ? -out : W + out; ty = f.y + dy * 0.25; }
      else { ty = dy < 0 ? -out : H + out; tx = f.x + dx * 0.25; }
      f.tween = null;
      f.away = { x0: f.x, y0: f.y, tx, ty, a0: f.a, da: (Math.random() - 0.5) * 0.5, t0: t0 + i * 90, dur: 2600 + Math.random() * 600 };
    });
  } else {
    layout(true);
    floats.forEach((f, i) => {
      f.away = null; f.inPool = true;
      let da = f.ha - f.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      f.tween = { x0: f.x, y0: f.y, a0: f.a, da, t0: t0 + i * 80, dur: 2000 };
    });
  }
}
calmBtn.addEventListener('click', () => setCalm(!calm));
// the wave icon: browsers that can't animate the path in CSS (Safari) get the same morph here, point by point
if (!CSS.supports('d', 'path("M0 0")')) {
  const path = calmBtn.querySelector('path'), WAVE = path.getAttribute('d'), FLAT = 'M1 5C3.5 5 6 5 8.5 5S13.5 5 16 5S19.5 5 21 5';
  const nums = d => d.match(/-?[\d.]+/g).map(Number), A = nums(WAVE), B = nums(FLAT);
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // close to the CSS cubic-bezier(.65,0,.35,1)
  let from = 0, to = 0, t0 = 0, raf = 0;
  calmBtn.addEventListener('click', () => {
    const now = performance.now(), k = Math.min(1, (now - t0) / 900);
    from = from + (to - from) * ease(k); to = calm ? 1 : 0; t0 = now; cancelAnimationFrame(raf);
    const step = () => { const p = Math.min(1, (performance.now() - t0) / 900), v = from + (to - from) * ease(p); morph(v); if (p < 1) raf = requestAnimationFrame(step); };
    step();
  });
  function morph(v) { let i = 0; path.setAttribute('d', WAVE.replace(/-?[\d.]+/g, () => { const x = A[i] + (B[i] - A[i]) * v; i++; return +x.toFixed(2); })); }
}


// ---------- sound: all synthesised, nothing to download ----------
// rubbery bumps, wall knocks and splashes
function makeSfx(ac) {
  const out = ac.createGain(); out.gain.value = 0;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
  out.connect(comp).connect(ac.destination);
  const noise = (seconds, brown) => {                 // a loopable noise buffer; brown noise is the deep, watery kind
    const n = ac.sampleRate * seconds, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = brown ? (last = (last + 0.02 * w) / 1.02) * 3.5 : w; }
    return buf;
  };
  const white = noise(2, false);
  const env = (g, t, peak, attack, decay) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); };
  const burst = (t, dur, type, freq, q, peak, attack, decay, sweepTo) => {
    const s = ac.createBufferSource(); s.buffer = white;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ac.createGain(); env(g, t, peak, attack, decay);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  };
  const tone = (t, type, f0, f1, peak, attack, decay) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
    env(g, t, peak, attack, decay); o.connect(g).connect(out); o.start(t); o.stop(t + attack + decay + 0.05);
  };
  return {
    on() { out.gain.setTargetAtTime(1, ac.currentTime, 0.4); },
    off() { out.gain.setTargetAtTime(0, ac.currentTime, 0.15); },
    // two floats knock together: a soft vinyl thud with a little squeak of rubber
    bump(s) {
      const t = ac.currentTime + 0.005, p = 0.9 + Math.random() * 0.25;
      tone(t, 'sine', 150 * p, 70 * p, 0.32 * s, 0.004, 0.16);
      tone(t, 'triangle', 330 * p, 230 * p, 0.07 * s, 0.003, 0.09);
      burst(t, 0.06, 'bandpass', 1800 * p, 1.2, 0.05 * s, 0.002, 0.04);
      burst(t + 0.03, 0.25, 'lowpass', 900, 0.8, 0.06 * s, 0.03, 0.2, 300);   // the water slaps back
    },
    // a float knocks the pool edge: duller, more water
    knock(s) {
      const t = ac.currentTime + 0.005;
      tone(t, 'sine', 110, 60, 0.22 * s, 0.004, 0.14);
      burst(t, 0.3, 'lowpass', 1200, 0.7, 0.09 * s, 0.01, 0.25, 350);
    },
    // in or out of the water
    splash(s) {
      const t = ac.currentTime + 0.005;
      burst(t, 0.55, 'bandpass', 2600, 0.6, 0.16 * s, 0.006, 0.5, 500);
      burst(t + 0.02, 0.7, 'lowpass', 700, 0.7, 0.14 * s, 0.03, 0.6, 180);
      for (let i = 0; i < 4; i++) setTimeout(() => plip(0.35 * s), 80 + i * (60 + Math.random() * 90));   // a few drops falling back
    },
  };
}
function plip(strength) {
  if (!soundOn || !actx) return;
  const now = actx.currentTime, o = actx.createOscillator(), g = actx.createGain(), f = 700 + Math.random() * 500;
  o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f * 2.2, now + 0.06);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.12 * strength, now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.16);
}
const sound = (kind, s) => { if (soundOn && sfx) sfx[kind](Math.max(0.05, Math.min(1, s))); };
function toTop(f) { floats.splice(floats.indexOf(f), 1); floats.push(f); }

cvs.addEventListener('touchstart', e => {           // a finger on a float drags the float; anywhere else still scrolls the page
  const t = e.touches[0];
  if (t && !leaving && !calm && floatAt(t.clientX, t.clientY)) e.preventDefault();
}, { passive: false });
cvs.addEventListener('touchmove', e => { if (held) e.preventDefault(); }, { passive: false });
cvs.addEventListener('pointerdown', e => {
  if (leaving) return;
  const f = calm ? null : floatAt(e.clientX, e.clientY), p = toWorld(e.clientX, e.clientY);
  down = { x: e.clientX, y: e.clientY, at: performance.now(), f };
  last = { x: e.clientX, y: e.clientY, t: performance.now() };
  quiet(); hidePeek();
  if (f) {
    held = { f, ox: f.x - p.x, oy: f.y - p.y }; toTop(f); f.touched = performance.now(); f.tween = null;
    try { cvs.setPointerCapture(e.pointerId); } catch {}
    cvs.style.cursor = 'grabbing';
  } else if (sdPool(p.x, p.y) < 0) { disturb(p.x, p.y, 20, -2.2); plip(1); }
});
cvs.addEventListener('pointermove', e => {
  if (leaving) return;
  const now = performance.now(), p = toWorld(e.clientX, e.clientY);
  if (held) {
    const f = held.f, nx = p.x + held.ox, ny = p.y + held.oy, dt = Math.max(8, now - (last?.t || now));
    f.vx = (nx - f.x) * 16 / dt; f.vy = (ny - f.y) * 16 / dt;
    f.va += -(nx - f.x) * 0.0005;
    f.x = nx; f.y = ny;
  } else {
    const f = floatAt(e.clientX, e.clientY);
    if (f !== dropOn) dropOn = null;
    hover = f === dropOn ? null : f;
    cvs.style.cursor = f ? 'grab' : 'default';
    if (f) showPeek(f, e); else hidePeek();
    if (last && !f) {
      const sp = Math.hypot(e.clientX - last.x, e.clientY - last.y);
      if (sp > 3) disturb(p.x, p.y, 13, -Math.min(0.5, sp * 0.03));
    }
  }
  last = { x: e.clientX, y: e.clientY, t: now };
});
cvs.addEventListener('pointerleave', () => { if (!held) { hover = null; hidePeek(); } last = null; });
cvs.addEventListener('pointerup', e => {
  const tapped = down && down.f && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.at < 320;
  if (held) {
    const f = held.f; held = null; cvs.style.cursor = 'default'; f.touched = performance.now();
    const inNow = sdPool(f.x, f.y) < 0;
    if (inNow && !f.inPool) { disturb(f.x, f.y, f.shape.hit * 1.1, -3); sound('splash', 1); }
    else if (inNow) {                                                // let go over the water: it drops straight back in and settles, with a ring and a softer one after
      const k = 0.5 + 0.5 * Math.max(0, f.lift);
      disturb(f.x, f.y, f.shape.hit * 0.95, -2.2 * k); plip(0.5 * k);
      setTimeout(() => disturb(f.x, f.y, f.shape.hit * 1.25, -0.9 * k), 230);
    }
    f.inPool = inNow; f.dropped = performance.now(); f.dropLift = Math.max(0, f.lift);
    hover = null; dropOn = f; hidePeek();
  }
  if (tapped && down.f.d.href) go(down.f);
  else if (tapped) { disturb(down.f.x, down.f.y, down.f.shape.hit, -1.4); plip(0.6); }   // a plain ring just bobs
  down = null;
});
function go(f) {
  leaving = { f, t0: performance.now() };
  hidePeek(); disturb(f.x, f.y, R * 1.2, -3); plip(1);
  setTimeout(() => veil.classList.add('on'), 220);
  setTimeout(() => { location.href = f.d.href; }, 640);
}
addEventListener('pageshow', e => { if (e.persisted) { veil.classList.remove('on'); leaving = null; layout(); } });
addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'r' || !heroVisible || held || calm) return;
  layout(true);
  const t0 = performance.now();
  floats.forEach((f, i) => {
    let da = f.ha - f.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    const dist = Math.hypot(f.hx - f.x, f.hy - f.y);
    f.tween = { x0: f.x, y0: f.y, a0: f.a, da, t0: t0 + i * 40, dur: 900 + Math.min(700, dist * 0.8) };
  });
});
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastW) location.reload(); });

// ---------- scroll ----------
let heroVisible = true, scrollP = 0, scrollS = 0, lastCvs = '';
const foot = document.querySelector('.foot');
function onScrollHero() {
  const p = THREE.MathUtils.clamp(scrollY / hero.clientHeight, 0, 1);
  heroVisible = p < 0.999; scrollP = p;
  foot.style.opacity = 1 - Math.min(1, p * 3);
  if (p > 0.02) hidePeek();
}
addEventListener('scroll', onScrollHero, { passive: true }); onScrollHero();

// ---------- loop ----------
let nextDrop = 0, lastT = 0, lightT = 0;
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  if (!heroVisible) return;
  const t = clock.getElapsedTime(), now = performance.now(), dt = Math.min(0.05, t - (lastT || t)); lastT = t;
  calmK += ((calm ? 1 : 0) - calmK) * 0.02;
  DAMP = 0.985 - calmK * 0.02;
  lightT += dt * 0.4 * (1 - 0.6 * calmK);
  // (the random drops that used to land in the pool are off: the water only moves when you touch it or a float moves)
  stepWater(); stepWater(); packWater();

  for (const f of floats) {
    if (leaving?.f === f) {
      const k = Math.min(1, (now - leaving.t0) / 500), e = 1 - Math.pow(1 - k, 3);
      f.lift = 1; f.group.scale.setScalar(1.06 + e * 0.12);
      continue;
    }
    if (f.away) {                                          // calm: drifting slowly off the edge of the water
      const aw = f.away, p = Math.max(0, Math.min(1, (now - aw.t0) / aw.dur)), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const nx = aw.x0 + (aw.tx - aw.x0) * e, ny = aw.y0 + (aw.ty - aw.y0) * e, sp = Math.hypot(nx - f.x, ny - f.y);
      if (sp > 0.6 && p < 0.85) disturb(nx + (nx - f.x) * 5, ny + (ny - f.y) * 5, f.shape.hit * 0.6, -Math.min(0.6, sp * 0.04));
      f.x = nx; f.y = ny; f.a = aw.a0 + aw.da * e; f.vx = f.vy = f.va = 0; f.lift += (0 - f.lift) * 0.15;
      continue;
    }
    if (held?.f !== f) {
      if (f.inPool) {
        f.vx += Math.sin(t * 0.21 + f.phase) * 0.002; f.vy += Math.cos(t * 0.17 + f.phase) * 0.002;   // a faint wobble, not a current
      }
      if (f.tween) {                                       // R reset: a timed glide that always lands exactly on the spot
        const tw = f.tween, p = Math.max(0, Math.min(1, (now - tw.t0) / tw.dur)), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        f.dgx = (f.dgx || 0) * 0.97; f.dgy = (f.dgy || 0) * 0.97;   // a sidestep around other floats, gone by the time it lands
        const fade = 1 - e, nx = tw.x0 + (f.hx - tw.x0) * e + f.dgx * fade, ny = tw.y0 + (f.hy - tw.y0) * e + f.dgy * fade, sp = Math.hypot(nx - f.x, ny - f.y);
        if (sp > 0.6 && f.inPool) disturb(nx + (nx - f.x) * 5, ny + (ny - f.y) * 5, f.shape.hit * 0.7, -Math.min(0.9, sp * 0.06));   // a wake, like any moving float
        f.x = nx; f.y = ny; f.a = tw.a0 + tw.da * e;
        f.vx = f.vy = f.va = 0;
        if (p >= 1) disturb(f.x, f.y, f.shape.hit * 0.9, -0.8);       // a little settle as it arrives
        if (p >= 1) { f.tween = null; f.dgx = f.dgy = 0; }
      }
      f.x += f.vx; f.y += f.vy;
      const drag = f.inPool ? 0.968 : 0.86;
      f.vx *= drag; f.vy *= drag;
      const sd = sdPool(f.x, f.y), room = f.shape.hit * 0.8 + 4;
      if (!f.tween && f.inPool && sd > -room) {
        const [nx, ny] = poolNormal(f.x, f.y), vn = f.vx * nx + f.vy * ny;
        if (vn > 9 && !FULL) {                                                  // thrown hard enough: up and over the edge
          f.inPool = false; f.hop = now;
          disturb(f.x - nx * room, f.y - ny * room, f.shape.hit, -2); sound('splash', 0.8);
        } else {
          const over = sd + room; f.x -= nx * over; f.y -= ny * over;
          if (vn > 0) { f.vx -= 1.5 * vn * nx; f.vy -= 1.5 * vn * ny; if (vn > 1) { disturb(f.x + nx * room, f.y + ny * room, 18, -Math.min(1.2, vn * 0.2)); if (now - (f.lastKnock || 0) > 120) { f.lastKnock = now; sound('knock', vn / 7); } } }
        }
      } else if (!f.inPool && sd < -room * 0.5) {                        // slid back in: splash
        f.inPool = true; disturb(f.x, f.y, f.shape.hit * 1.1, -3); sound('splash', 1);
      }
      // the edges of the screen
      const mx = f.shape.hit * 0.7, my = f.shape.hit * 0.7;
      if (!f.tween && (f.x < mx || f.x > W - mx)) { f.x = THREE.MathUtils.clamp(f.x, mx, W - mx); f.vx *= -0.3; }
      if (!f.tween && (f.y < my + 40 || f.y > H - my)) { f.y = THREE.MathUtils.clamp(f.y, my + 40, H - my); f.vy *= -0.3; }
    }
    f.wet += ((f.inPool ? 1 : 0) - f.wet) * 0.1;
    f.a += f.va + Math.hypot(f.vx, f.vy) * 0.0008; f.va *= 0.94;
    const sp = Math.hypot(f.vx, f.vy);
    if (sp > 0.8 && f.inPool) disturb(f.x + f.vx * 5, f.y + f.vy * 5, f.shape.hit * 0.7, -Math.min(0.9, sp * 0.05));
    const target = held?.f === f ? 1 : hover === f ? 0.5 : 0;
    const st = f.dropped && held?.f !== f ? (now - f.dropped) / 620 : 1;
    if (st < 1) {                                                    // let go: down at once, a dip under the surface, one soft bob back up
      f.lift = f.dropLift * Math.pow(1 - Math.min(1, st * 2.2), 3);
      f.sink = Math.sin(st * Math.PI * 2) * Math.exp(-st * 2.6) * (0.5 + 0.5 * f.dropLift);
    } else { f.sink = 0; f.lift += (target - f.lift) * 0.15; }
  }
  // floats bump as the rotated shapes they are, not as big circles: find the shallowest overlap and push apart at once
  for (let i = 0; i < floats.length; i++) for (let j = i + 1; j < floats.length; j++) {
    const a = floats[i], b = floats[j], dx = b.x - a.x, dy = b.y - a.y;
    if (Math.hypot(dx, dy) > (a.shape.hit + b.shape.hit) * 1.3) continue;
    const sa = a.group.scale.x * 0.9, sb = b.group.scale.x * 0.9;
    const ax = [Math.cos(a.a), Math.sin(a.a)], ay = [-Math.sin(a.a), Math.cos(a.a)];
    const bx = [Math.cos(b.a), Math.sin(b.a)], by = [-Math.sin(b.a), Math.cos(b.a)];
    let best = Infinity, nx = 0, ny = 0;
    for (const u of [ax, ay, bx, by]) {
      const ra = Math.abs(ax[0] * u[0] + ax[1] * u[1]) * a.shape.a * sa + Math.abs(ay[0] * u[0] + ay[1] * u[1]) * a.shape.b * sa;
      const rb = Math.abs(bx[0] * u[0] + bx[1] * u[1]) * b.shape.a * sb + Math.abs(by[0] * u[0] + by[1] * u[1]) * b.shape.b * sb;
      const d = dx * u[0] + dy * u[1], o = ra + rb - Math.abs(d);
      if (o <= 0) { best = 0; break; }
      if (o < best) { best = o; const sg = d < 0 ? -1 : 1; nx = u[0] * sg; ny = u[1] * sg; }
    }
    if (!(best > 0) || best === Infinity) continue;
    if (a.tween || b.tween) {                                          // on a reset, floats steer around each other on the way home; your head keeps its line
      const aF = a.d.mesh === 'F_face', bF = b.d.mesh === 'F_face';
      const wa = aF ? 0 : bF ? 1 : 0.5, wb = bF ? 0 : aF ? 1 : 0.5;
      a.x -= nx * best * wa; a.y -= ny * best * wa; b.x += nx * best * wb; b.y += ny * best * wb;
      if (a.tween) { a.dgx = (a.dgx || 0) - nx * best * wa * 1.4; a.dgy = (a.dgy || 0) - ny * best * wa * 1.4; }
      if (b.tween) { b.dgx = (b.dgx || 0) + nx * best * wb * 1.4; b.dgy = (b.dgy || 0) + ny * best * wb * 1.4; }
      continue;
    }
    const aFixed = held?.f === a, bFixed = held?.f === b;
    if (held) { const tn = performance.now(); a.touched = b.touched = tn; }
    const wa = aFixed ? 0 : bFixed ? 1 : 0.5, wb = bFixed ? 0 : aFixed ? 1 : 0.5;
    a.x -= nx * best * wa; a.y -= ny * best * wa; b.x += nx * best * wb; b.y += ny * best * wb;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;                 // closing speed along the contact
    if (rv < -0.35) { const tn = performance.now(); if (tn - (a.lastBump || 0) > 110 && tn - (b.lastBump || 0) > 110) { a.lastBump = b.lastBump = tn; sound('bump', -rv / 6); } }
    if (rv < 0) {
      const imp = -rv * 0.7;                                            // a soft, rubbery bounce
      a.vx -= nx * imp * wa * 2 * (aFixed ? 0 : 1); a.vy -= ny * imp * wa * 2 * (aFixed ? 0 : 1);
      b.vx += nx * imp * wb * 2 * (bFixed ? 0 : 1); b.vy += ny * imp * wb * 2 * (bFixed ? 0 : 1);
      const spin = (nx * dy - ny * dx) * 0.00002 * imp;                // a glancing knock turns them a little
      if (!aFixed) a.va -= spin; if (!bFixed) b.va += spin;
    }
    if (held && (aFixed || bFixed)) { const o = aFixed ? b : a; o.vx += (aFixed ? nx : -nx) * 0.6; o.vy += (aFixed ? ny : -ny) * 0.6; }
  }

  const u = poolMat.uniforms;
  // phones send scroll positions in uneven steps: ease toward them, and move the canvas in the same frame as the floats
  scrollS += (scrollP - scrollS) * 0.22; if (Math.abs(scrollP - scrollS) < 0.0005) scrollS = scrollP;
  { const css = `translateY(${(scrollS * -12).toFixed(3)}%)|${(1 - scrollS * 0.5).toFixed(3)}`;
    if (css !== lastCvs) { lastCvs = css; const [tr, op] = css.split('|'); cvs.style.transform = tr; cvs.style.opacity = op; } }
  floats.forEach((f, i) => {
    const bob = Math.sin(t * 1.4 + f.phase);
    if (f.inPool && f.lift < 0.1 && !calm && bob > 0 && (f.lastBob ?? 0) <= 0) disturb(f.x, f.y, f.shape.hit * 0.75, -0.22);   // each bob sends a faint ring out across the water
    f.lastBob = bob;
    // scrolling down pushes the floats out from the middle and off the screen; scrolling back brings them home
    const push = Math.pow(scrollS, 1.6) * Math.max(W, H) * 0.9, pdx = f.x - W / 2, pdy = f.y - H / 2, pd = Math.hypot(pdx, pdy) || 1;
    f.group.position.set(f.x - W / 2 + pdx / pd * push, f.y - H / 2 + pdy / pd * push, 10 + i * 30);
    { const sx = f.x + pdx / pd * push, sy = f.y + pdy / pd * push, mv = f.spx === undefined ? 0 : Math.hypot(sx - f.spx, sy - f.spy);
      if (mv > 1.5 && f.inPool && sx > -40 && sx < W + 40 && sy > -40 && sy < H + 40) disturb(sx, sy, f.shape.hit * 0.7, -Math.min(0.9, mv * 0.05));   // a wake as it is pushed away (and as it comes back)
      f.spx = sx; f.spy = sy; }
    f.group.rotation.z = f.a + (f.phase > 3.14 ? 1 : -1) * scrollS * 0.6;   // and they turn a little as they drift away
    f.inner.rotation.x = -0.75 * f.lift + (f.sink || 0) * 0.1 + Math.sin(t * 1.1 + f.phase) * 0.12 * f.wet + (f.d.tilt?.[0] || 0);   // tilt: a resting lean toward the light, up and to the left   // turns to show its side when you point at it or pick it up     // rocking on the water, still on the deck
    f.inner.rotation.y = Math.cos(t * 0.9 + f.phase * 1.3) * 0.12 * f.wet + (f.d.tilt?.[1] || 0);
    const hop = f.hop ? Math.max(0, 1 - (now - f.hop) / 380) : 0;    // a little arc as it clears the edge
    if (leaving?.f !== f) f.group.scale.setScalar((1 + bob * 0.012 * f.wet) * (1 + f.lift * 0.06) * (1 - (f.sink || 0) * 0.045) * (1 + Math.sin(hop * Math.PI) * 0.18));
    const s = f.group.scale.x;
    u.uF.value[i].set(f.x, f.y, f.shape.a * s, f.shape.b * s);
    u.uAng.value[i] = f.a; u.uLift.value[i] = Math.max(f.lift, Math.sin(hop * Math.PI));
  });
  nightK += ((isNight() ? 1 : 0) - nightK) * 0.03; applyLight();
  u.uNight.value = nightK;
  u.uN.value = floats.length; u.uTime.value = lightT; u.uCalm.value = calmK;
  drawShadows(floats);
  if (waterRT) { renderer.setRenderTarget(waterRT); renderer.render(poolScene, camera); renderer.setRenderTarget(null); }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('gl-ready')));

// nav, work grid and card clicks live in the page itself, so they work even if this script can't run
const grid = document.getElementById('grid');
{ // layout options (test only)
  const bar = document.getElementById('layouts') || document.createElement('div');
  const set = l => { grid.dataset.layout = l; localStorage.poolLayout = l; bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l)); };
  bar.addEventListener('click', e => { if (e.target.dataset.l) set(e.target.dataset.l); });
  set('paired');
}
window.__pool = { floats, disturb, sdPool, sound: (k, s) => sound(k, s), sfx: () => sfx };
if (location.search.includes('debug')) {
  const px = (t) => { const c = t.image; const d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return [c.width, c.height, ...d]; };
  const gl = renderer.getContext();
  document.title = JSON.stringify({ fontOk: document.fonts.check('400 40px Simpel'), lost: [ground.deck.image.getContext('2d').isContextLost?.(), ground.floor.image.getContext('2d').isContextLost?.()], deck: px(ground.deck), floor: px(ground.floor), err: gl.getError(), max: gl.getParameter(gl.MAX_TEXTURE_SIZE), units: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) });
}

// ---------- footer: the same band as every other page ----------
{
  const foot = document.getElementById('poolFoot');
  poolBand(foot, { text: 'MAXWELL PURWIN', textY: 0.4, above: true, size: (w, h) => Math.min(h * 0.2, Math.max(15, w * 0.022)) });
  requestAnimationFrame(() => requestAnimationFrame(() => foot.classList.add('gl-ready')));
}

