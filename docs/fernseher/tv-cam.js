/* tv-cam.js · your real head moves the viewer of the Λ. The front camera finds your eyes
   (MediaPipe Face Landmarker, runs on this device: no picture leaves it). The distance between
   your pupils (about 63 mm in adults) is the ruler, so the head position comes out in metres
   whatever the camera's field of view: sideways, up and down, and nearer or farther.
   Library and model are fetched once from jsDelivr and Google's model storage. */
(function () {
'use strict';
const VER = '1.3.0';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const IPD_M = 0.063;

// one-euro filter: steady when you sit still, quick when you move
function OneEuro(minCut, beta) {
 let xp = null, dp = 0, tp = 0;
 const a = (fc, dt) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
 return { reset() { xp = null; }, f(x, t) {
  if (xp === null) { xp = x; dp = 0; tp = t; return x; }
  const dt = Math.max(1e-3, t - tp); tp = t;
  const d = (x - xp) / dt; dp += a(1, dt) * (d - dp);
  xp += a(minCut + beta * Math.abs(dp), dt) * (x - xp); return xp;
 } };
}

const C = {
 on: false, state: 'off', msg: '', face: false,
 x: 0, y: 0, z: 1,            // metres sideways (+ = your right) and up, distance relative to the start
 fps: 0, eyes: null,
 onPose: null, onState: null
};
let video = null, stream = null, lm = null, box = null, ov = null, busy = false, lastVT = -1, nFr = 0, tFr = 0, lostT = 0, cal = null;
const fX = OneEuro(1.2, 6), fY = OneEuro(1.2, 6), fZ = OneEuro(0.8, 3);

function setState(s, msg) { C.state = s; C.msg = msg || ''; if (C.onState) C.onState(C); }

function attach(el) {
 box = el; video = el.querySelector('video'); ov = el.querySelector('canvas');
}

async function start() {
 if (C.on) return;
 if (!video) { setState('err', 'Vorschau fehlt'); return; }
 if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
  setState('err', 'Die Kamera geht hier nicht. Öffne die Seite über https, zum Beispiel auf GitHub Pages.'); return;
 }
 C.on = true; setState('wait', 'Kamera wird gefragt …');
 try {
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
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
   const opts = d => ({ baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false });
   try { lm = await V.FaceLandmarker.createFromOptions(files, opts('GPU')); }
   catch (e) { lm = await V.FaceLandmarker.createFromOptions(files, opts('CPU')); }
  } catch (e) {
   stop(); setState('err', 'Gesichtserkennung ließ sich nicht laden. Ist das Gerät online?'); return;
  }
 }
 if (!C.on) return;
 cal = null; fX.reset(); fY.reset(); fZ.reset();
 setState('run', 'Schau auf den Schirm');
 loop();
}

function stop() {
 C.on = false; C.face = false;
 if (stream) stream.getTracks().forEach(t => t.stop());
 stream = null; if (video) video.srcObject = null;
 if (ov) ov.getContext('2d').clearRect(0, 0, ov.width, ov.height);
 C.x = 0; C.y = 0; C.z = 1;
 setState('off', '');
 if (C.onPose) C.onPose(C);
}

function recenter() { cal = null; fX.reset(); fY.reset(); fZ.reset(); }

function loop() {
 if (!C.on) return;
 const next = () => { if (!C.on) return; if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop); };
 if (video.readyState >= 2 && video.currentTime !== lastVT && !busy) {
  lastVT = video.currentTime; busy = true;
  let res = null;
  try { res = lm.detectForVideo(video, performance.now()); } catch (e) { res = null; }
  busy = false;
  const now = performance.now() / 1000;
  nFr++; if (now - tFr > 1) { C.fps = nFr / (now - tFr); nFr = 0; tFr = now; }
  const L = res && res.faceLandmarks && res.faceLandmarks[0];
  if (L) pose(L, video.videoWidth, video.videoHeight, now);
  else { C.face = false; C.eyes = null; lostT += 1 / 30; if (lostT > 1.5) { C.x *= 0.9; C.y *= 0.9; C.z += (1 - C.z) * 0.1; } if (C.state === 'run' && lostT > 0.4) setState('run', 'Kein Gesicht im Bild'); if (C.onPose) C.onPose(C); }
  draw();
 }
 next();
}

// both eyes in camera pixels -> head position in metres, relative to where you sat when it started
function pose(L, vw, vh, t) {
 const pt = i => [L[i].x * vw, L[i].y * vh];
 const mean = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
 const eA = L.length > 473 ? pt(468) : mean(pt(33), pt(133));
 const eB = L.length > 473 ? pt(473) : mean(pt(362), pt(263));
 const ipd = Math.hypot(eA[0] - eB[0], eA[1] - eB[1]);
 if (!(ipd > 4)) return;
 const mx = (eA[0] + eB[0]) / 2, my = (eA[1] + eB[1]) / 2, mpp = IPD_M / ipd;
 // the camera looks at you: your right is the picture's left
 const X = -(mx - vw / 2) * mpp, Y = -(my - vh / 2) * mpp;
 if (!cal) cal = { X, Y, ipd };
 C.x = fX.f(X - cal.X, t); C.y = fY.f(Y - cal.Y, t); C.z = fZ.f(cal.ipd / ipd, t);
 C.eyes = [eA, eB, vw, vh];
 C.face = true; lostT = 0;
 if (C.state === 'run' && C.msg !== 'Kopf erkannt') setState('run', 'Kopf erkannt');
 if (C.onPose) C.onPose(C);
}

function draw() {
 if (!ov || !video) return;
 const w = ov.clientWidth, h = ov.clientHeight;
 if (ov.width !== w * 2) { ov.width = w * 2; ov.height = h * 2; }
 const c = ov.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, w, h);
 if (!C.eyes) return;
 const [a, b, vw, vh] = C.eyes, s = Math.max(w / vw, h / vh), ox = (w - vw * s) / 2, oy = (h - vh * s) / 2;
 const P = q => [w - (ox + q[0] * s), oy + q[1] * s];   // the preview is mirrored, like a mirror
 c.strokeStyle = '#8dffb8'; c.lineWidth = 2;
 for (const q of [a, b]) { const [x, y] = P(q); c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); }
 const [x1, y1] = P(a), [x2, y2] = P(b); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.globalAlpha = 1;
}

C.attach = attach; C.start = start; C.stop = stop; C.recenter = recenter;
if (window.__DBG) C._pose = pose;
window.TVCAM = C;
})();
