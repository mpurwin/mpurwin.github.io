// A band of pool water with lettering inlaid in navy mosaic tile, gentle caustics, and rings that follow the cursor.
// Used for the About header and every page footer; the homepage hero is the full interactive pool (pool_script.js).
import * as THREE from 'three';
import { isNight } from './clock.js?v=2';

export function poolBand(el, { text, size = (w, h) => Math.min(h * 0.26, w * 0.022), spacing = 0.08, video = null, poster = null, plain = false, textY = 0.5, above = false }) {
  const cv = el.querySelector('canvas') || el.appendChild(document.createElement('canvas'));
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); }
  catch (e) { still(el, text, textY); return; }      // no 3D on this device: the name set in plain type, and the rest of the page carries on
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let tex = null, vtex = null, vid = null;
  if (video) {                                   // a film playing on the pool floor, seen through the water
    vid = document.createElement('video');
    Object.assign(vid, { src: video, muted: true, loop: true, playsInline: true, autoplay: true, crossOrigin: 'anonymous', preload: 'auto' });
    if (poster) vid.poster = poster;
    vid.play().catch(() => {});
    vtex = new THREE.VideoTexture(vid); vtex.colorSpace = THREE.SRGBColorSpace;
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uFloor: { value: null }, uVideo: { value: vtex }, uHasVideo: { value: vtex ? 1 : 0 }, uPlain: { value: plain ? 1 : 0 }, uVidAspect: { value: 16 / 9 }, uTime: { value: 0 }, uNight: { value: 0 }, uTextY: { value: 1 - textY }, uMidGlow: { value: above ? 0 : 1 }, uRes: { value: new THREE.Vector2(1, 1) },
                uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, -99)) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D uFloor, uVideo; uniform float uTime, uNight, uTextY, uMidGlow, uHasVideo, uVidAspect, uPlain; uniform vec2 uRes; uniform vec3 uRip[10]; varying vec2 vUv;
      float caustic(vec2 p0, float time) {
        const float TAU = 6.28318530718;
        vec2 p = mod(p0 * TAU, TAU) - 250.0, i = p; float c = 1.0, inten = 0.005;
        for (int n = 0; n < 5; n++) {
          float t = time * (1.0 - (3.5 / float(n + 1)));
          i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
        }
        c /= 5.0; c = 1.17 - pow(c, 1.4);
        return pow(abs(c), 8.0);
      }
      void main() {
        vec2 px = vUv * uRes;
        vec2 g = vec2(sin(px.y * 0.045 + uTime * 1.3) + sin(px.x * 0.021 - uTime * 0.9), cos(px.x * 0.037 + uTime * 1.1) + sin(px.y * 0.03 + uTime)) * 0.5;
        float ring = 0.0;
        for (int k = 0; k < 10; k++) {
          vec2 dv = px - uRip[k].xy; float age = uTime - uRip[k].z, r = length(dv);
          float front = age * 140.0, fade = exp(-age * 2.2) * smoothstep(0.0, 0.05, age);
          float w = sin((r - front) * 0.35) * exp(-pow((r - front) / 14.0, 2.0)) * fade;
          g += dv / max(r, 1.0) * w * 3.0; ring += max(w, 0.0);
        }
        if (uPlain > 0.5) g *= 0.35;                                                   // plain: still water, only the cursor stirs it
        vec2 uv = vUv + g * vec2(2.0 / uRes.x, 2.0 / uRes.y);
        if (uPlain > 0.5) {
          float A = uRes.x / uRes.y; vec2 vu = uv;
          if (A > uVidAspect) vu.y = (vu.y - 0.5) * uVidAspect / A + 0.5; else vu.x = (vu.x - 0.5) * A / uVidAspect + 0.5;
          gl_FragColor = vec4(texture2D(uVideo, vu).rgb + vec3(1.0, 0.98, 0.94) * ring * 0.07, 1.0);
          #include <colorspace_fragment>
          return;
        }
        vec3 col;
        if (uHasVideo > 0.5) {
          float A = uRes.x / uRes.y; vec2 vu = uv;                                   // cover-fit the film
          if (A > uVidAspect) vu.y = (vu.y - 0.5) * uVidAspect / A + 0.5; else vu.x = (vu.x - 0.5) * A / uVidAspect + 0.5;
          vec3 v = texture2D(uVideo, vu).rgb;
          v = mix(v, v * vec3(0.8, 0.95, 0.98) + vec3(0.0, 0.03, 0.04), 0.4);    // tinted by the water
          vec4 o = texture2D(uFloor, uv);                                            // tile grout and the lettering on top
          col = mix(v, o.rgb, o.a);
        } else {
          col = texture2D(uFloor, uv).rgb * vec3(0.64, 0.83, 0.87);
        }
        col *= 1.0 - (1.0 - smoothstep(0.0, 18.0, (1.0 - vUv.y) * uRes.y)) * 0.25;
        vec2 e = vUv - 0.5; col *= 1.0 - dot(e, e) * 0.25;
        float ca = caustic(uv * vec2(uRes.x / uRes.y, 1.0) * (uRes.y > 300.0 ? 3.0 : 1.2), uTime * 0.4);
        // night (footers only): deep water lit by a row of lamps in the wall, the light swimming in their glow
        float glow = 0.0;
        float sp = max(260.0, uRes.x / 6.0);
        for (int k = 0; k < 8; k++) { vec2 dd = (px - vec2(sp * (float(k) + 0.5), uRes.y * 1.02)) / 95.0; glow += 0.85 * exp(-dot(dd, dd) * 1.6); }
        { vec2 dd = (px - uRes * vec2(0.5, uTextY)) / max(vec2(260.0, 70.0), uRes * vec2(0.3, 0.35)); glow += 0.45 * uMidGlow * exp(-dot(dd, dd) * 1.5); }   // footers: no light behind the name, so the white text stands out
        glow *= mix(1.0, smoothstep(140.0, 380.0, abs(px.x - uRes.x * 0.5)), 1.0 - uMidGlow);   // and no lamp right above it
        vec3 night = col * vec3(0.1, 0.18, 0.27) + col * vec3(0.3, 0.74, 0.84) * glow;
        col = mix(col, night, uNight);
        col += mix(vec3(1.0, 0.98, 0.92), vec3(0.55, 0.95, 1.0), uNight) * (ca * 0.1 * mix(1.0, clamp(glow * 1.3, 0.0, 1.6), uNight) + ring * 0.12);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false, depthTest: false, toneMapped: false,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  function floorTex(w, h) {
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const f = c.getContext('2d', { willReadFrequently: true }), d = dpr;
    const tile = Math.max(9, Math.round(Math.min(innerWidth, innerHeight) / 48)) * d, gap = Math.max(1, tile * 0.06);
    if (vid) {                                                     // over a film: just the grout lines, faintly
      f.fillStyle = 'rgba(225, 238, 236, 0.16)';
      for (let y = 0; y < c.height; y += tile * 2) f.fillRect(0, y, c.width, Math.max(1, gap));
      for (let x = 0; x < c.width; x += tile * 2) f.fillRect(x, 0, Math.max(1, gap), c.height);
    } else {
      f.fillStyle = '#c9d6d3'; f.fillRect(0, 0, c.width, c.height);
      for (let y = 0; y < c.height; y += tile) for (let x = 0; x < c.width; x += tile) {
        const v = Math.random() * 7; f.fillStyle = `rgb(${228 + v},${238 + v * 0.7},${236 + v * 0.7})`;
        f.beginPath(); f.roundRect(x + gap / 2, y + gap / 2, tile - gap, tile - gap, tile * 0.14); f.fill();
      }
    }
    if (above) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
    const n = document.createElement('canvas'); n.width = c.width; n.height = c.height;
    const g = n.getContext('2d', { willReadFrequently: true });
    const fs = size(w, h) * d;
    g.font = `400 ${fs}px Simpel`; if ('letterSpacing' in g) g.letterSpacing = `${fs * spacing}px`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
    g.fillText(text, c.width / 2, c.height * textY + fs * 0.04);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = vid ? '#d6e2e0' : '#c3cfcc'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-atop';
    const mt = Math.max(2 * d, Math.min(tile / 2, fs / 8)), mg = Math.max(0.6 * d, mt * 0.1);
    for (let y = 0; y < c.height; y += mt) for (let x = 0; x < c.width; x += mt) {
      const v = Math.random(); g.fillStyle = `rgb(${24 + v * 14},${42 + v * 14},${66 + v * 16})`;
      g.beginPath(); g.roundRect(x + mg / 2, y + mg / 2, mt - mg, mt - mg, mt * 0.15); g.fill();
    }
    f.drawImage(n, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  }
  // above: the name sits on the surface, crisp, with its shadow falling on the water below
  const name = above ? Object.assign(el.appendChild(document.createElement('span')), { className: 'pool-name', textContent: text }) : null;
  if (name) { name.setAttribute('aria-hidden', 'true'); Object.assign(name.style, { position: 'absolute', left: '0', right: '0', top: textY * 100 + '%', transform: 'translateY(-50%)', zIndex: '1',
    textAlign: 'center', fontFamily: 'Simpel, sans-serif', fontWeight: '400', lineHeight: '1', color: '#1a2a40', pointerEvents: 'none', whiteSpace: 'nowrap',
    textShadow: '0 5px 7px rgba(16, 40, 60, .22), 0 12px 18px rgba(16, 40, 60, .12)' }); }
  const foot = !plain && !vid;                          // the night look: footers and the About header band
  const link = el.querySelector('.footer-contact');
  let nightK = foot && isNight() ? 1 : 0, wasNight = null;
  function paintNight() {
    const n = nightK > 0.5; if (n === wasNight) return; wasNight = n;
    if (name) { name.style.transition = 'color 1.2s ease, text-shadow 1.2s ease'; name.style.color = n ? '#ffffff' : '#1a2a40';
      name.style.textShadow = n ? '0 4px 10px rgba(0, 10, 20, .5)' : '0 5px 7px rgba(16, 40, 60, .22), 0 12px 18px rgba(16, 40, 60, .12)'; }
    if (link) { link.style.transition = 'background-size .55s cubic-bezier(0.25, 0.46, 0.45, 0.94), color 1.2s ease'; link.style.color = n ? '#ffffff' : ''; }
    el.style.background = n ? '#0f2a38' : '';
    if (!above) document.documentElement.classList.toggle('pool-night', n);   // a header band: the page's nav turns light over it
  }
  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    if (name) { const fs = size(w, h); name.style.fontSize = fs + 'px'; name.style.letterSpacing = fs * spacing + 'px'; name.style.paddingLeft = fs * spacing + 'px'; }
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    tex?.dispose(); tex = floorTex(w, h); mat.uniforms.uFloor.value = tex; mat.uniforms.uRes.value.set(w, h);
    if (vid?.videoWidth) mat.uniforms.uVidAspect.value = vid.videoWidth / vid.videoHeight;
  }
  document.fonts.ready.then(resize);
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 150); });

  let ri = 0, last = 0;
  el.addEventListener('pointermove', e => {
    const t = performance.now() / 1000; if (t - last < 0.07) return; last = t;
    const b = el.getBoundingClientRect();
    mat.uniforms.uRip.value[ri++ % 10].set(e.clientX - b.left, b.bottom - e.clientY, t);
  });
  let on = false;
  vid?.addEventListener('loadedmetadata', () => { mat.uniforms.uVidAspect.value = vid.videoWidth / vid.videoHeight; });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (vid) on ? vid.play().catch(() => {}) : vid.pause(); }).observe(el);
  (function loop(now) {
    requestAnimationFrame(loop);
    if (foot) { nightK += ((isNight() ? 1 : 0) - nightK) * 0.03; mat.uniforms.uNight.value = nightK; paintNight(); }
    if (!on || !tex) return; mat.uniforms.uTime.value = now / 1000; renderer.render(scene, cam);
  })(0);
}

// the backup when 3D can't run: the same words in the site's display type on paper, like the homepage's still
function still(el, text, textY) {
  if (!document.getElementById('band-still-css')) {
    const css = document.createElement('style'); css.id = 'band-still-css';
    css.textContent = `.no-gl { background: var(--paper, #efece6) !important; }
      .pool-foot.no-gl { border-top: 1px solid rgba(29,27,25,.1); }
      html.dark .no-gl { background: #121619 !important; } html.dark .pool-foot.no-gl { border-top-color: rgba(236,230,220,.1); }
      .no-gl > canvas { display: none !important; }
      .band-still { position: absolute; left: 0; right: 0; transform: translateY(-50%); text-align: center; pointer-events: none;
        font-family: var(--display, 'Simpel', 'Syne', sans-serif); font-weight: 500; text-transform: uppercase; letter-spacing: .16em; margin-right: -.16em;
        color: #3a4656; font-size: clamp(12px, 1.2vw, 16px); }
      html.dark .band-still { color: #c9c2b6; }
      html.dark .no-gl .footer-contact { color: #c9c2b6 !important; }
      .band-hero .band-still { font-size: clamp(28px, 4.4vw, 64px); }`;
    document.head.appendChild(css);
  }
  el.classList.add('no-gl');
  const s = document.createElement('span'); s.className = 'band-still'; s.setAttribute('aria-hidden', 'true');
  s.textContent = text; s.style.top = textY * 100 + '%'; el.appendChild(s);
}
