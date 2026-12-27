// Parkplatz als 3D-Szene: Draufsicht, Front-, Heck-, Seitenkamera und frei drehbare 3D-Umgebung.
import * as T from '../vendor/three.module.js';
import { carGeometry, buildCar, groundShadow } from './car3d.js';

const L = 4.83, B = 1.9, AX = 1.355;   // Laenge, Breite, Abstand Mitte -> Hinterachse
const fwd = h => [-Math.cos(h), Math.sin(h)];
export const DIM = { L, B, AX };
export const LOT = { cars: [[-2.7, -6.1, Math.PI / 2, '#8b1420'], [7.9, -6.2, -Math.PI / 2, '#c9ccd2'], [-8.0, -6.1, -Math.PI / 2, '#22262e'], [-4.9, 4.55, 0, '#e9ebee'], [8.6, 4.5, 0, '#243a5c'], [13.2, -6.1, Math.PI / 2, '#3c4a3f']] };

function groundTex() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); const S = 2048 / 48, X = v => (v + 24) * S, Y = v => (v + 12) * S;
  x.fillStyle = '#4b4e54'; x.fillRect(0, 0, 2048, 1024); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) { const g = 55 + r() * 70; x.fillStyle = `rgba(${g},${g},${g + 5},.35)`; x.fillRect(r() * 2048, r() * 1024, 1 + r() * 2.4, 1 + r() * 2); }
  for (let i = 0; i < 16; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(24,27,34,.42)'); g.addColorStop(1, 'rgba(24,27,34,0)'); x.save(); x.translate(r() * 2048, r() * 1024); x.scale(60 + r() * 160, 24 + r() * 60); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
  x.fillStyle = '#6b6f76'; x.fillRect(0, Y(-24), 2048, Y(-9.2)); x.fillStyle = '#8f939a'; x.fillRect(0, Y(-9.2), 2048, 7); x.fillStyle = '#767a80'; x.fillRect(0, Y(5.8), 2048, 1024); x.fillStyle = '#a2a6ad'; x.fillRect(0, Y(5.75), 2048, 8);
  x.fillStyle = 'rgba(236,238,242,.86)'; for (let b = -9; b <= 9; b++) x.fillRect(X(2.6 + (b - .5) * 2.65) - 2, Y(-8.9), 4.4, (8.9 - 3.4) * S); x.fillRect(X(-21.2), Y(-3.4), 42.5 * S, 3);
  for (let i = -20; i < 22; i += 3) x.fillRect(X(i), Y(0) - 2, 1.4 * S, 3.4); for (let i = -20; i < 22; i += 6.8) x.fillRect(X(i), Y(3.3), 4, 2.3 * S);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function facade() { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#53657d'); g.addColorStop(1, '#1d2531'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256); for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(190,215,240,${.05 + (i * 7 % 5) * .035})`; x.fillRect(i * 64 + 4, 18, 56, 100); x.fillRect(i * 64 + 4, 128, 56, 108); } x.fillStyle = '#c4c9d0'; x.fillRect(0, 0, 1024, 14); x.fillStyle = '#10151d'; for (let i = 0; i <= 16; i++) x.fillRect(i * 64 - 2, 14, 4, 242); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function sky() { const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5b7fae'); g.addColorStop(.46, '#c4d3e2'); g.addColorStop(.5, '#dfe5ea'); g.addColorStop(.52, '#777b80'); g.addColorStop(1, '#4a4d52'); x.fillStyle = g; x.fillRect(0, 0, 16, 256); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

export async function parkScene(cvTop, cvCam) {
  const geo = await carGeometry(); const cv = document.createElement('canvas'); const r = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const s = new T.Scene(), st = sky(); const dome = new T.Mesh(new T.SphereGeometry(70, 24, 16), new T.MeshBasicMaterial({ map: st, side: T.BackSide })); s.add(dome);
  { const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ map: st, side: T.BackSide }))); const p = new T.PMREMGenerator(r); s.environment = p.fromScene(e, .03).texture; p.dispose(); }
  const sun = new T.DirectionalLight(0xfff3df, 1.7); sun.position.set(-6, 9, 7); s.add(sun);
  const gr = new T.Mesh(new T.PlaneGeometry(48, 24), new T.MeshStandardMaterial({ map: groundTex(), roughness: .82, metalness: 0 })); gr.rotation.x = -Math.PI / 2; s.add(gr); const far = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: 0x55585e, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -.03; s.add(far);
  const fm = new T.MeshStandardMaterial({ map: facade(), roughness: .35, metalness: .25 }), box = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); s.add(b); return b; };
  box(46, 7, 3, 0, 3.5, -13.8, fm); box(20, 5, 3, -14, 2.5, 13, fm); box(3, 6, 26, -25.5, 3, 0, fm); const hg = new T.MeshStandardMaterial({ color: 0x2e4a2a, roughness: 1 }); box(16, 1.1, .9, 8, .55, 7.4, hg); box(44, .3, .22, 0, .15, -9.3, new T.MeshStandardMaterial({ color: 0x9a9da2, roughness: .9 }));
  const cone = (x, z) => { const m = new T.Mesh(new T.CylinderGeometry(.03, .19, .62, 20), new T.MeshStandardMaterial({ color: 0xff5a14, roughness: .6 })); m.position.set(x, .31, z); s.add(m); }; cone(-12, 2.2); cone(-12, -2.4);
  for (const [x, z, h, col] of LOT.cars) { const c = buildCar(geo, { color: col, simple: true }), g = new T.Group(); g.add(c, groundShadow()); g.position.set(x, 0, z); g.rotation.y = h; s.add(g); }
  const ego = new T.Group(), solid = buildCar(geo, { color: '#eef0f3' }), ghost = buildCar(geo, { color: '#dfe6f2', ghost: .8 }); ghost.visible = false; ego.add(solid, ghost, groundShadow()); s.add(ego);
  // Hilfslinien am Boden
  const ribbon = (col, w = .055, n = 40) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide, transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 3; ego.add(m); return pts => { const p = g.attributes.position; for (let i = 0; i < n; i++) { const q = pts(i / (n - 1)), q2 = pts(Math.min(1, i / (n - 1) + .01)), q1 = pts(Math.max(0, i / (n - 1) - .01)); const dx = q2[0] - q1[0], dz = q2[1] - q1[1], l = Math.hypot(dx, dz) || 1; p.setXYZ(i * 2, q[0] - dz / l * w, .02, q[1] + dx / l * w); p.setXYZ(i * 2 + 1, q[0] + dz / l * w, .02, q[1] - dx / l * w); } p.needsUpdate = true; m.visible = true; }; };
  const cy = 0x5fe0dc, gl = ribbon(cy), grr = ribbon(cy), cl = ribbon(cy, .02), red = ribbon(0xff3b30, .03, 12), way = []; let wayG = null;
  const pose = { x: 0, z: 0, h: 0, steer: 0, dir: 1 }; let view = '3d', orb = { a: -.75, e: .42, d: 7.6 }, dirty = true, target = null;
  const seg = (side, dir) => t => { const len = 4.2, sx = dir > 0 ? -L / 2 : L / 2, d = t * len * dir; const R = pose.steer ? 2.9 / Math.tan(pose.steer * .55) : 1e6; const a = d / R; const cx = AX; const px = -(L / 2) * dir - 0; const base = [cx - 0, 0]; void sx; void base; const loc = dir > 0 ? (AX + L / 2) + t * len : -(L / 2 - AX) - t * len; const th = loc / R; const lat = R + -side; const X = Math.sin(th) * lat, Z = R - Math.cos(th) * lat; void a; void px; return [AX - X, -Z]; };
  function lines() { const w = B / 2; const rev = pose.dir < 0; gl(seg(w, rev ? -1 : 1)); grr(seg(-w, rev ? -1 : 1)); const e = seg(w, rev ? -1 : 1), f = seg(-w, rev ? -1 : 1); cl(t => { const a = e(.62), b = f(.62); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }); red(t => { const a = e(.12), b = f(.12); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }); }
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, .1, 60), per = new T.PerspectiveCamera(50, 1, .05, 200); ortho.up.set(-1, 0, 0);
  function setCam(a) {
    const [fx, fz] = fwd(pose.h), P = (f, l, y) => new T.Vector3(pose.x + fx * f + fz * l, y, pose.z + fz * f - fx * l); per.aspect = a; per.up.set(0, 1, 0); solid.visible = !api.ghost || view !== '3d'; ghost.visible = !!api.ghost && view === '3d';
    if (view === 'front') { per.fov = 74; per.position.copy(P(2.44, 0, .82)); per.lookAt(P(8, 0, -.9)); } else if (view === 'rear') { per.fov = 74; per.position.copy(P(-2.44, 0, .98)); per.lookAt(P(-7, 0, -.9)); } else if (view === 'left' || view === 'right') { const s2 = view === 'left' ? -1 : 1; per.fov = 70; per.position.copy(P(.9, s2 * 1.25, 1.35)); per.lookAt(P(3.6, s2 * 1.1, .05)); }
    else { per.fov = 38; const A = orb.a + pose.h; per.position.set(pose.x + Math.cos(A) * Math.cos(orb.e) * orb.d, .5 + Math.sin(orb.e) * orb.d, pose.z + Math.sin(-A) * Math.cos(orb.e) * orb.d); per.lookAt(pose.x, .55, pose.z); } per.updateProjectionMatrix();
  }
  function draw() {
    ego.position.set(pose.x, 0, pose.z); ego.rotation.y = pose.h; lines(); solid.userData.wheels.forEach((w, i) => { w.rotation.y = (i % 2 ? Math.PI : 0) + (i < 2 ? -pose.steer * .55 : 0); });
    const cp = (c, cam) => { if (!c.width || !c.isConnected) return; r.setSize(c.width, c.height, false); r.render(s, cam); c.getContext('2d').drawImage(cv, 0, 0); };
    { solid.visible = true; ghost.visible = false; dome.visible = false; const hh = 4.0, a = cvTop.width / (cvTop.height || 1); ortho.left = -hh * a; ortho.right = hh * a; ortho.top = hh; ortho.bottom = -hh; ortho.updateProjectionMatrix(); ortho.position.set(pose.x, 14, pose.z); const [fx, fz] = fwd(pose.h); ortho.up.set(fx, 0, fz); ortho.lookAt(pose.x, 0, pose.z); cp(cvTop, ortho); dome.visible = true; }
    if (cvCam.offsetParent) { setCam(cvCam.width / (cvCam.height || 1)); cp(cvCam, per); solid.visible = true; }
  }
  const api = { pose, ghost: false, get view() { return view; }, set view(v) { view = v; dirty = true; }, orb, touch() { dirty = true; }, tick() { if (dirty) { dirty = false; draw(); } }, dispose() { r.dispose(); r.forceContextLoss?.(); }, sensors, target };
  void way; void wayG; return api;

  // Abstand je Sektor in Metern (2 = frei)
  function sensors() {
    const O = [...LOT.cars.map(([x, z, h]) => ({ x, z, h, l: L / 2, b: B / 2 })), { x: 0, z: -9.5, h: 0, l: 22, b: .25 }, { x: 0, z: 6.0, h: 0, l: 22, b: .1 }]; const [fx, fz] = fwd(pose.h); const hit = (X, Z) => O.some(o => { const [a, b] = fwd(o.h), dx = X - o.x, dz = Z - o.z; return Math.abs(dx * a + dz * b) < o.l && Math.abs(-dx * b + dz * a) < o.b; });
    const ray = (f, l, df, dl) => { for (let d = 0; d < 1.7; d += .07) { const F = f + df * d, Q = l + dl * d; if (hit(pose.x + fx * F + fz * Q, pose.z + fz * F - fx * Q)) return d; } return 2; };
    const e = L / 2, w = B / 2; return { f: [ray(e - .3, -w, .6, -.8), ray(e, -.45, 1, 0), ray(e, .45, 1, 0), ray(e - .3, w, .6, .8)], r: [ray(-e + .3, -w, -.6, -.8), ray(-e, -.45, -1, 0), ray(-e, .45, -1, 0), ray(-e + .3, w, -.6, .8)], l: [ray(1.2, -w, 0, -1), ray(-.9, -w, 0, -1)], rt: [ray(1.2, w, 0, 1), ray(-.9, w, 0, 1)] };
  }
}
// Fahrwege: Hinterachse entlang Hermite-Stuecken; dir +1 vorwaerts, -1 rueckwaerts
const herm = (p0, t0, p1, t1) => u => { const a = 2 * u ** 3 - 3 * u * u + 1, b = u ** 3 - 2 * u * u + u, c = -2 * u ** 3 + 3 * u * u, d = u ** 3 - u * u; return [a * p0[0] + b * t0[0] + c * p1[0] + d * t1[0], a * p0[1] + b * t0[1] + c * p1[1] + d * t1[1]]; };
export function part(p0, h0, p1, h1, dir, k = 1) { const d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * k, f0 = fwd(h0).map(v => v * dir * d), f1 = fwd(h1).map(v => v * dir * d), c = herm(p0, f0, p1, f1); const pts = []; let len = 0, q = c(0); for (let i = 0; i <= 80; i++) { const u = i / 80, p = c(u), n = c(Math.min(1, u + .004)), m = c(Math.max(0, u - .004)); len += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; const tx = (n[0] - m[0]) * dir, tz = (n[1] - m[1]) * dir; pts.push({ s: len, x: p[0], z: p[1], h: Math.atan2(tz, -tx) }); } return { pts, len, dir }; }
export const PATHS = {
  quer: { name: 'Querparken rückwärts', start: [AX, 0, 0], parts: () => [part([AX, 0], 0, [-3.4, .05], .18, 1), part([-3.4, .05], .18, [2.6, -7.45], Math.PI / 2, -1, 1.45)] },
  laengs: { name: 'Längsparken', start: [-2.6 + AX, 1.3, 0], parts: () => [part([-2.6 + AX, 1.3], 0, [-3.4, 1.3], 0, 1), part([-3.4, 1.3], 0, [3.15, 4.55], 0, -1, 1.15), part([3.15, 4.55], 0, [1.75 + AX, 4.55], 0, 1)] },
};
export function runner(id, reverse = false) {
  let ps = PATHS[id].parts(); if (reverse) ps = ps.reverse().map(p => ({ len: p.len, dir: -p.dir, pts: [...p.pts].reverse().map(q => ({ ...q, s: p.len - q.s })) })); const total = ps.reduce((a, p) => a + p.len, 0); let i = 0, s = 0, done = 0;
  return { total, parts: ps, get dist() { return done; }, at() { const p = ps[Math.min(i, ps.length - 1)]; let k = p.pts.findIndex(q => q.s >= s); if (k < 1) k = k < 0 ? p.pts.length - 1 : 1; const a = p.pts[k - 1], b = p.pts[k], f = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); let dh = b.h - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = a.h + dh * f; const cur = dh / (b.s - a.s || 1); return { h, x: a.x + (b.x - a.x) * f + fwd(h)[0] * AX, z: a.z + (b.z - a.z) * f + fwd(h)[1] * AX, steer: Math.max(-1, Math.min(1, Math.atan(cur * p.dir * -2.9) / .55)), dir: p.dir, part: i }; }, step(d) { s += d; done += d; if (s >= ps[i].len) { if (i < ps.length - 1) { i++; s = 0; return 'gear'; } s = ps[i].len; return 'end'; } return ''; } };
}
