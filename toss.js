// A single tossable float (the homepage's camera) for the About headshot set.
// Grab it, fling it, it spins and drifts back home. Same model, light and feel as the pool floats.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';   // the floats file is Draco-compressed

export async function toss(canvas, { mesh = 'F_camera', tilt = [Math.PI / 2, 0, 0], home = () => [0.5, 0.5], size = () => 160, glb = '../floats.glb?v=17', solid = null, onHit = null } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { canvas.hidden = true; document.querySelector('.credit')?.setAttribute('hidden', ''); return; }   // no 3D: no camera, and no credit for a camera that isn't there
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight('#fff3e2', 2.2); sun.position.set(-0.5, 0.6, 1); scene.add(sun);
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9d6d6', 0.6));
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000); cam.position.z = 1000;

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(new DRACOLoader().setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/gltf/')).loadAsync(glb);
  const group = new THREE.Group(), holder = new THREE.Group(); group.add(holder);
  const src = (mesh ? gltf.scene.getObjectByName(mesh) : gltf.scene).clone(true); src.position.set(0, 0, 0);
  if (!mesh) { const c = new THREE.Vector3(); new THREE.Box3().setFromObject(src).getCenter(c); src.position.sub(c); }   // a whole-file model: centre it
  holder.rotation.set(...tilt); holder.add(src); scene.add(group);
  src.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.envMapIntensity = 1; } });
  const raw = new THREE.Vector3(); new THREE.Box3().setFromObject(holder).getSize(raw);

  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(18,14,10,.92)'); gr.addColorStop(.3, 'rgba(18,14,10,.6)'); gr.addColorStop(.65, 'rgba(18,14,10,.2)'); gr.addColorStop(1, 'rgba(18,14,10,0)');   // a heavy object: dark core, soft falloff
  sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.z = -900; scene.add(shadow);
  let W = 1, H = 1, r = 60, halfH = 40, halfW = 60, base = 0;
  const b = { ghost: true, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, ry: 0, vry: 0, lift: 0, hx: 0, hy: 0, held: false };
  function resize() {
    const rc = canvas.getBoundingClientRect(); W = rc.width; H = rc.height;
    renderer.setSize(W, H, false);
    cam.right = W; cam.top = H; cam.updateProjectionMatrix();
    const s = size(W, H); holder.scale.setScalar(s / Math.max(raw.x, raw.y));
    const bx = new THREE.Vector3(); new THREE.Box3().setFromObject(holder).getSize(bx); halfW = bx.x / 2; halfH = bx.y / 2; r = Math.max(halfW, halfH);
    const [hx, hy] = home(W, H); base = H - hy; if (b.started) b.x += hx - b.hx; b.hx = hx; b.hy = base + halfH;   // on resize it keeps its place relative to home   // home y is the table line; it sits on it
    if (!b.started) { b.x = b.hx; b.y = b.hy; b.started = true; }
  }
  new ResizeObserver(resize).observe(canvas); resize();

  // pointer: the canvas lets clicks through; we only take the ones that land on the camera
  const pt = e => { const rc = canvas.getBoundingClientRect(); return [e.clientX - rc.left, H - (e.clientY - rc.top)]; };
  const over = e => { const [x, y] = pt(e); return Math.abs(x - b.x) < halfW * 0.95 && Math.abs(y - b.y) < halfH * 1.05; };
  let trail = [], off = [0, 0];
  addEventListener('pointermove', e => {
    if (b.held) {
      const [x, y] = pt(e); b.x = x - off[0]; b.y = y - off[1];
      trail.push([x, y, performance.now()]); if (trail.length > 6) trail.shift();
      e.preventDefault(); wake();
    } else document.body.style.cursor = over(e) ? 'grab' : '';
  }, { passive: false });
  addEventListener('pointerdown', e => {
    if (!over(e)) return;
    const [x, y] = pt(e); b.held = true; off = [x - b.x, y - b.y]; trail = [[x, y, performance.now()]];
    b.vx = b.vy = 0; document.body.style.cursor = 'grabbing'; e.preventDefault(); wake();
  });
  const drop = () => {
    if (!b.held) return; b.held = false; document.body.style.cursor = '';
    if (!b.ghost) b.dropped = true;   // let go over the frame (having been clear of it): it lands on top, it doesn't sink through
    const f = trail[0], l = trail[trail.length - 1], dt = Math.max(16, l[2] - f[2]) / 16.7;
    b.vx = (l[0] - f[0]) / dt; b.vy = (l[1] - f[1]) / dt;
    const sp = Math.min(Math.hypot(b.vx, b.vy), 34), k = sp / (Math.hypot(b.vx, b.vy) || 1);   // it's a heavy little camera: throws are capped
    b.vx *= k; b.vy *= k;
    b.va = -b.vx * 0.006; b.vry = b.vx * 0.01;   // a sideways fling tips it and turns it over
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  canvas.parentElement.style.touchAction = 'pan-y';
  addEventListener('touchstart', e => { if (b.held) e.preventDefault(); }, { passive: false });

  // R puts it back, like the homepage pool: it drops back onto its spot, facing front
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'r' || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
    b.held = false; b.ghost = true; b.x = b.hx; b.y = b.hy + 70; b.vx = 0; b.vy = 0; b.a = 0; b.va = 0; b.ry = 0; b.vry = 0; wake();
  });
  // the video frame is a solid thing on the table: it can land on top of it and knock off its sides.
  // ghost: when it starts (or is dropped) already overlapping the frame, it passes in front until it's clear
  const box = () => { if (!solid) return null; const q = solid(), t = canvas.getBoundingClientRect();
    return { x0: q.left - t.left, x1: q.right - t.left, y0: H - (q.bottom - t.top), y1: H - (q.top - t.top) }; };
  const overlaps = (R, e) => R && b.x + e.r > R.x0 && b.x - e.l < R.x1 && b.y + e.hi > R.y0 && b.y - e.lo < R.y1;
  // a fast scroll jolts the table: the camera hops and tumbles a little, harder the faster you flick
  let lastY = scrollY, lastT = performance.now();
  addEventListener('scroll', () => {
    const now = performance.now(), v = (scrollY - lastY) / Math.max(8, now - lastT);   // px per ms
    lastY = scrollY; lastT = now;
    const sp = Math.abs(v); if (b.held || sp < 1.6) return;
    const onTable = b.y <= (b.floorY ?? b.hy) + 2; if (!onTable) return;
    const j = () => Math.random() * 2 - 1, k = Math.min(sp - 1.6, 4);
    b.vy += 4 + k * 3.2; b.vx += j() * k * 1.5; b.va += j() * k * 0.03; b.vry += j() * k * 0.05;
    wake();
  }, { passive: true });
  let running = false;
  function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }
  function frame() {
    if (!b.held) {
      // where its lowest point is right now, at its current angle, so it sits on the line however it's turned
      group.position.set(0, 0, 0); group.rotation.set(-b.lift * 0.12, b.ry, b.a); group.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(holder), e = { lo: -bb.min.y, hi: bb.max.y, l: -bb.min.x, r: bb.max.x }, lo = e.lo;
      const R = box();
      if (b.ghost && !overlaps(R, e)) b.ghost = false;
      if (b.dropped) { if (overlaps(R, e)) { b.y = R.y1 + e.lo; b.vy = Math.max(b.vy, 0); } b.dropped = false; }
      let floor = base + lo;
      let tip = 0;
      if (R && !b.ghost && b.x + e.r > R.x0 + 2 && b.x - e.l < R.x1 - 2 && b.y - lo >= R.y1 - 2) {
        floor = R.y1 + lo;                              // over the frame: its top is the table
        // but only if its middle is over the frame: hanging further than that, it tips over the edge and falls
        if (b.x > R.x1) tip = 1; else if (b.x < R.x0) tip = -1;
      }
      const onFloor = b.y <= floor + 0.5;
      b.vy -= 0.75;                                   // gravity: toss it up and it comes back down
      b.vx *= onFloor && !tip ? 0.86 : 0.995;
      if (tip && onFloor) { b.vx = tip * Math.min(Math.abs(b.vx) + 0.3, 3); b.va -= tip * 0.014; }   // rolls off the edge, overhanging side going down first
      b.x += b.vx; b.y += b.vy;
      if (b.y < floor) {                              // the headshot's bottom edge is the table
        b.y = floor;
        if (b.vy < -4) {                              // a heavy, uneven landing: it hits on a corner, not flat
          const hit = -b.vy, j = () => Math.random() * 2 - 1;
          b.vy = hit * (0.12 + Math.random() * 0.18);
          b.vx = b.vx * (0.5 + Math.random() * 0.3) + j() * hit * 0.12;
          b.va += j() * hit * 0.006 + b.vx * 0.004;
          b.vry += j() * hit * 0.01;
          if (floor > base + lo + 1) onHit?.(hit, 'top');
        } else b.vy = 0;
      }
      if (R && !b.ghost && overlaps(R, e)) {           // knocked into the frame's side: push out and bounce off
        const pl = b.x + e.r - R.x0, pr = R.x1 - (b.x - e.l), pb = b.y + e.hi - R.y0;
        const m = Math.min(pl, pr, pb), sp = Math.abs(b.vx);
        if (m === pl) { b.x -= pl; b.vx = -Math.abs(b.vx) * (0.35 + Math.random() * 0.2); onHit?.(sp, 'left'); }
        else if (m === pr) { b.x += pr; b.vx = Math.abs(b.vx) * (0.35 + Math.random() * 0.2); onHit?.(sp, 'right'); }
        else { b.y -= pb; b.vy = -Math.abs(b.vy) * 0.3; }
        b.va += (Math.random() * 2 - 1) * sp * 0.006; b.vry += (Math.random() * 2 - 1) * sp * 0.008;
      }
      if (b.x < halfW) { b.x = halfW; b.vx = Math.abs(b.vx) * 0.4; } if (b.x > W - halfW) { b.x = W - halfW; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.y > H - halfH) { b.y = H - halfH; b.vy = -Math.abs(b.vy) * 0.3; }
      // resting on the table it stops where and how it landed
      if (b.y <= floor + 0.5 && !tip) {
        const flat = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2);   // it can't balance on a corner: it tips onto its nearest side
        b.va += (flat - b.a) * 0.06; b.va *= 0.72; b.vry *= 0.8;          // but keeps whichever way it ended up turned
      } else { b.va *= 0.99; b.vry *= 0.99; }
      b.a += b.va; b.ry += b.vry; b.floorY = floor; b.surf = floor - lo;
      if (Math.abs(b.vry) < 0.002) b.vry = 0; if (Math.abs(b.va) < 0.0005 && b.y <= floor + 0.5) { b.va = 0; b.a = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2); }
    }
    b.lift += ((b.held ? 1 : 0) - b.lift) * 0.15;
    group.position.set(b.x, b.y, 0); group.rotation.z = b.a; group.rotation.y = b.ry;
    group.rotation.x = -b.lift * 0.12; group.scale.setScalar(1 + b.lift * 0.08);
    const up = Math.max(0, b.y - (b.floorY ?? b.hy)) + b.lift * 30, k = 1 / (1 + up / 140);
    shadow.position.set(b.x, (b.surf ?? base) + 3, -900); shadow.scale.set(halfW * 2.5 * (0.55 + 0.45 * k), halfH * 0.42 * (0.55 + 0.45 * k), 1);
    shadow.material.opacity = Math.min(1, 1.05 * k);
    renderer.render(scene, cam);
    const still = !b.held && Math.hypot(b.vx, b.vy) < 0.05 && Math.abs(b.va) < 0.0005 && b.vry === 0 && b.y <= (b.floorY ?? b.hy) + 0.5 && b.lift < 0.01;
    if (still) { running = false; return; }
    requestAnimationFrame(frame);
  }
  new ResizeObserver(wake).observe(canvas); wake();
}
