/* tv-cam.js · your real head moves the viewer of the Λ. The front camera finds your eyes
   (MediaPipe Face Landmarker, runs on this device: no picture leaves it). The distance between
   your pupils (about 63 mm in adults) is the ruler, so the head position comes out in metres:
   sideways, up and down, and how far you are from the screen.

   A camera picture is 30 to 80 ms old when it arrives, and the screen needs another frame to
   show the answer. So the head is not only measured but predicted: a filter that is steady
   when you sit still and quick when you move, a speed estimate, and at every frame of the
   screen the position the head will have when that frame lights up (TVCAM.at).

   Blinking twice quickly is reported too (TVCAM.onBlink2): the set takes it as OK.
   Library and model are fetched once from jsDelivr and Google's model storage. */
(function () {
'use strict';
const VER = '1.3.0';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const IPD_M = 0.063;
const FOCAL = 0.8;        // focal length in units of the picture's long side: a front camera sees about 64° along it
const SHOW = 0.022;       // from drawing a frame to light on the screen, seconds

// one-euro filter: steady when you sit still, quick when you move
function OneEuro(minCut, beta) {
 let xp = null, dp = 0, tp = 0;
 const a = (fc, dt) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
 return { reset() { xp = null; }, f(x, t) {
  if (xp === null) { xp = x; dp = 0; tp = t; return x; }
  const dt = Math.max(1e-3, t - tp); tp = t;
  const d = (x - xp) / dt; dp += a(4, dt) * (d - dp);
  xp += a(minCut + beta * Math.abs(dp), dt) * (x - xp); return xp;
 } };
}

const C = {
 on: false, state: 'off', msg: '', face: false,
 x: 0, y: 0, z: 1, dist: 0.5,   // metres sideways (+ = your right) and up from where you sat at the start; distance relative to then, and in metres
 fps: 0, lag: 0.05, eyes: null, closed: false,
 onPose: null, onState: null, onBlink2: null
};
let video = null, stream = null, lm = null, box = null, ov = null, busy = false, lastVT = -1, nFr = 0, tFr = 0, lostT = 0, cal = null;
// metres per second of speed raise the cut-off by this many hertz: 0.1 m/s is already answered within about 20 ms
const fX = OneEuro(1.5, 70), fY = OneEuro(1.5, 70), fZ = OneEuro(0.7, 12);
const S = { t: null, x: 0, y: 0, d: 0.5, vx: 0, vy: 0, vd: 0, ax: 0, ay: 0, rng: 0 };   // the last measurement, how fast it was changing, how that speed was changing, and how far the head got in the last 0.2 s
const TV = 0.045;         // the speed estimate itself is this old, seconds: smoothing, and a difference of two pictures
const EASE = 0.012;       // a new camera picture corrects the forecast; the correction is eased in over this time so the picture does not step
const H = [], O = { t: -1, x: 0, y: 0, d: 0.5 };
const BL = { down: 0, n: 0, last: 0 };

function setState(s, msg) { C.state = s; C.msg = msg || ''; if (C.onState) C.onState(C); }
function resetFilters() { cal = null; fX.reset(); fY.reset(); fZ.reset(); S.t = null; S.vx = S.vy = S.vd = S.ax = S.ay = S.rng = 0; H.length = 0; O.t = -1; }

function attach(el) { box = el; video = el.querySelector('video'); ov = el.querySelector('canvas'); }

async function start() {
 if (C.on) return;
 if (!video) { setState('err', 'Vorschau fehlt'); return; }
 if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
  setState('err', 'Die Kamera geht hier nicht. Öffne die Seite über https, zum Beispiel auf GitHub Pages.'); return;
 }
 C.on = true; setState('wait', 'Kamera wird gefragt …');
 try {
  // small pictures, many of them: what counts here is how fresh the picture is, not how sharp
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 } }, audio: false });
 } catch (e) {
  C.on = false;
  setState('err', e && e.name === 'NotAllowedError' ? 'Kamera nicht erlaubt. Erlaube sie in den Browser-Einstellungen und tippe noch einmal.' : 'Keine Kamera gefunden (' + (e && e.name || 'Fehler') + ').');
  return;
 }
 if (!C.on) { stream.getTracks().forEach(t => t.stop()); return; }
 video.srcObject = stream; video.muted = true; video.playsInline = true;
 try { await video.play(); } catch (e) { /* iOS plays once the stream runs */ }
 if (!lm) {
  setState('wait', 'Lade Gesichtserkennung (einmalig, etwa 12 MB) …');
  try {
   const V = await import(CDN + '/vision_bundle.mjs');
   const files = await V.FilesetResolver.forVisionTasks(CDN + '/wasm');
   const opts = d => ({ baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: false });
   try { lm = await V.FaceLandmarker.createFromOptions(files, opts('GPU')); }
   catch (e) { lm = await V.FaceLandmarker.createFromOptions(files, opts('CPU')); }
  } catch (e) {
   stop(); setState('err', 'Gesichtserkennung ließ sich nicht laden. Ist das Gerät online?'); return;
  }
 }
 if (!C.on) return;
 resetFilters();
 setState('run', 'Schau auf den Schirm');
 loop();
}

function stop() {
 C.on = false; C.face = false; C.closed = false;
 if (stream) stream.getTracks().forEach(t => t.stop());
 stream = null; if (video) video.srcObject = null;
 if (ov) ov.getContext('2d').clearRect(0, 0, ov.width, ov.height);
 C.x = 0; C.y = 0; C.z = 1; S.t = null;
 setState('off', '');
 if (C.onPose) C.onPose(C);
}

function recenter() { resetFilters(); }

function loop(nowMs, md) {
 if (!C.on) return;
 const next = () => { if (!C.on) return; if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop); };
 if (video.readyState >= 2 && video.currentTime !== lastVT && !busy) {
  lastVT = video.currentTime; busy = true;
  const t0 = performance.now();
  // when was this picture taken? The browser says so for a camera, or at least when it showed it
  let tc = t0 - 65;
  if (md && md.captureTime > 0 && md.captureTime <= t0) tc = md.captureTime;
  else if (md && md.presentationTime > 0 && md.presentationTime <= t0) tc = md.presentationTime - 50;
  let res = null;
  try { res = lm.detectForVideo(video, t0); } catch (e) { res = null; }
  busy = false;
  const now = performance.now() / 1000;
  C.lag += (Math.min(0.2, Math.max(0, now - tc / 1000)) - C.lag) * 0.1;
  nFr++; if (now - tFr > 1) { C.fps = nFr / (now - tFr); nFr = 0; tFr = now; }
  const L = res && res.faceLandmarks && res.faceLandmarks[0];
  if (L) {
   let bl = null; const bs = res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories;
   if (bs) { let a = null, b = null; for (const c of bs) { if (c.categoryName === 'eyeBlinkLeft') a = c.score; else if (c.categoryName === 'eyeBlinkRight') b = c.score; } if (a !== null && b !== null) bl = Math.min(a, b); }
   pose(L, video.videoWidth, video.videoHeight, tc / 1000, bl);
  } else { C.face = false; C.eyes = null; lostT += 1 / 30; S.vx = S.vy = S.vd = S.ax = S.ay = 0; if (lostT > 1.5) { C.x *= 0.9; C.y *= 0.9; S.x = C.x; S.y = C.y; } if (C.state === 'run' && lostT > 0.4) setState('run', 'Kein Gesicht im Bild'); if (C.onPose) C.onPose(C); }
  draw();
 }
 next();
}

// both eyes in camera pixels -> head position in metres. t: when the picture was taken (seconds); bl: how closed both eyes are (0…1) or null
function pose(L, vw, vh, t, bl) {
 const pt = i => [L[i].x * vw, L[i].y * vh];
 const mean = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
 const eA = L.length > 473 ? pt(468) : mean(pt(33), pt(133));
 const eB = L.length > 473 ? pt(473) : mean(pt(362), pt(263));
 const ipd = Math.hypot(eA[0] - eB[0], eA[1] - eB[1]);
 if (!(ipd > 4)) return;
 const mx = (eA[0] + eB[0]) / 2, my = (eA[1] + eB[1]) / 2, mpp = IPD_M / ipd;
 // the camera looks at you: your right is the picture's left
 const X = -(mx - vw / 2) * mpp, Y = -(my - vh / 2) * mpp, dist = FOCAL * Math.max(vw, vh) * mpp;
 if (!cal) cal = { X, Y, ipd, dist };
 // two quick blinks: closed, open, closed, open within a good half second
 const closed = bl !== null && (C.closed ? bl > 0.3 : bl > 0.55);
 if (closed && !C.closed) BL.down = t;
 if (!closed && C.closed) { const len = t - BL.down; if (len > 0.03 && len < 0.45) { BL.n = t - BL.last < 0.7 ? BL.n + 1 : 1; BL.last = t; if (BL.n === 2) { BL.n = 0; if (C.onBlink2) C.onBlink2(C); } } else BL.n = 0; }
 C.closed = closed;
 if (!closed) {   // with the lids shut the eyes cannot be placed well: hold the position
  const x = fX.f(X - cal.X, t), y = fY.f(Y - cal.Y, t), d = fZ.f(dist, t);
  if (S.t !== null) {
   const dt = Math.max(1e-3, t - S.t), k = dt / (dt + 0.025), ka = dt / (dt + 0.08), vx0 = S.vx, vy0 = S.vy;
   S.vx += k * ((x - S.x) / dt - S.vx); S.vy += k * ((y - S.y) / dt - S.vy); S.vd += k * ((d - S.d) / dt - S.vd);
   S.ax += ka * ((S.vx - vx0) / dt - S.ax); S.ay += ka * ((S.vy - vy0) / dt - S.ay);
  }
  S.x = x; S.y = y; S.d = d; S.t = t;
  // at rest or on the move? the unfiltered way of the last 0.2 s tells at once, a speed estimate only later
  H.push([t, X, Y]); while (H.length && t - H[0][0] > 0.2) H.shift();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const h of H) { x0 = Math.min(x0, h[1]); x1 = Math.max(x1, h[1]); y0 = Math.min(y0, h[2]); y1 = Math.max(y1, h[2]); }
  S.rng = Math.max(x1 - x0, y1 - y0);
  C.x = x; C.y = y; C.dist = d; C.z = d / cal.dist;
 }
 C.eyes = [eA, eB, vw, vh];
 C.face = true; lostT = 0;
 if (C.state === 'run' && C.msg !== 'Kopf erkannt') setState('run', 'Kopf erkannt');
 if (C.onPose) C.onPose(C);
}

/* where the head will be when a frame drawn at nowMs (performance.now()) lights up: the last
   measurement carried forward by its speed over the age of the camera picture plus the way to the screen.
   While the head really moves, the change of speed counts too: it makes up for the speed estimate being
   old itself, and it brakes the picture when the head brakes. At rest it stays out and the speed counts
   for a third only, so nothing trembles. Call it once per frame of the screen. */
function at(nowMs) {
 if (S.t === null) return [C.x, C.y, C.z, C.dist];
 const now = nowMs / 1000, dt = Math.min(0.14, Math.max(0, now - S.t + SHOW)) + EASE, cd = cal ? cal.dist : 0.5, c01 = v => Math.min(1, Math.max(0, v));
 const gv = 0.35 + 0.65 * c01((S.rng - 0.0008) / 0.0022), w = c01((S.rng - 0.0012) / 0.0028) * (TV * dt + 0.5 * dt * dt), lim = v => Math.max(-0.02, Math.min(0.02, v));
 const x = S.x + S.vx * gv * dt + lim(S.ax * w), y = S.y + S.vy * gv * dt + lim(S.ay * w), d = S.d + S.vd * gv * dt;
 if (O.t < 0 || now - O.t > 0.2 || now < O.t) { O.x = x; O.y = y; O.d = d; }
 else { const k = 1 - Math.exp(-(now - O.t) / EASE); O.x += (x - O.x) * k; O.y += (y - O.y) * k; O.d += (d - O.d) * k; }
 O.t = now;
 return [O.x, O.y, O.d / cd, O.d];
}

function draw() {
 if (!ov || !video) return;
 const w = ov.clientWidth, h = ov.clientHeight;
 if (!w || !h) return;
 if (ov.width !== w * 2) { ov.width = w * 2; ov.height = h * 2; }
 const c = ov.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, w, h);
 if (!C.eyes) return;
 const [a, b, vw, vh] = C.eyes, s = Math.max(w / vw, h / vh), ox = (w - vw * s) / 2, oy = (h - vh * s) / 2;
 const P = q => [w - (ox + q[0] * s), oy + q[1] * s];   // the preview is mirrored, like a mirror
 c.strokeStyle = '#8dffb8'; c.lineWidth = 2;
 for (const q of [a, b]) { const [x, y] = P(q); c.beginPath(); if (C.closed) { c.moveTo(x - 6, y); c.lineTo(x + 6, y); } else c.arc(x, y, 5, 0, 7); c.stroke(); }
 const [x1, y1] = P(a), [x2, y2] = P(b); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.globalAlpha = 1;
}

C.attach = attach; C.start = start; C.stop = stop; C.recenter = recenter; C.at = at;
if (window.__DBG) { C._pose = pose; C._S = S; }
window.TVCAM = C;
})();
