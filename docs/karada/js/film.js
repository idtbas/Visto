// Film: rechnet eine Bewegung Bild fuer Bild als GIF oder nimmt sie als Video auf.
import { Gif } from './gif.js';
import { h264, encode } from './mp4.js';
import { OVERS } from './wear.js';
import { leer } from './stage.js';
const wait = () => new Promise((r) => setTimeout(r, 0));
/** Rekorder des Browsers, nur wenn das Geraet nicht selbst kodieren laesst */
const recType = () => ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => { try { return window.MediaRecorder?.isTypeSupported(t) && HTMLCanvasElement.prototype.captureStream; } catch { return false; } });

export const canVideo = () => typeof VideoEncoder !== 'undefined' || !!recType();

/** Laenge einer nahtlosen Schleife in Sekunden */
export function loopTime(stage, span) { const q = stage.fig.rig.play; if (!q) return 0; return (q.clip ? q.clip.c.d : span(q.name)) / stage.fig.rig.speed; }

/** Fester Ausschnitt fuer den ganzen Film: die Bewegung laeuft einmal durch, dabei wird der Umriss vermessen. Nichts wird angeschnitten, die Kamera atmet nicht */
export function rahmen(stage, asp, dur, spin) {
  if (stage.to.k !== 'full' || stage.frei) return false; const f = stage.fig, th0 = stage.th, n = Math.max(2, Math.round(dur * 30)), e = { x0: 9, x1: -9, y0: 9, y1: -9 }; let y0 = 9;
  for (let i = 0; i < n; i++) { stage.th = f.th = spin ? th0 + i / n * Math.PI * 2 : th0; f.update(dur / n, stage.cam.position, true); if (n > 75 && i % 2) continue; const u = stage.umriss(); if (!u) continue; e.x0 = Math.min(e.x0, u.x0); e.x1 = Math.max(e.x1, u.x1); e.y1 = Math.max(e.y1, u.y1); y0 = Math.min(y0, u.y0); }
  stage.th = f.th = th0; if (e.x1 < e.x0) return false; e.y0 = y0; stage.passend(asp, e); const z = { dist: stage.dist, ty: stage.ty, tx: stage.tx, tz: 0 }; stage.target = () => z; return true;
}

export async function shoot(stage, o, tell, stopped) {
  stage.halt(); const { w, h, dur, spin, lines, video } = o, rig = stage.fig.rig, th0 = stage.th, t0 = rig.play?.t, run0 = rig.play?.run; if (rig.play) rig.play.run = true;
  // Physik erst einschwingen lassen, damit die Schleife rund laeuft
  if (rig.play) rig.play.t = 0; const warm = rig.play ? Math.max(1, Math.ceil(1.2 / dur)) * dur : 0; for (let t = 0; t < warm; t += 1 / 30) { stage.fig.th = stage.th; stage.fig.update(1 / 30, stage.cam.position, true); if (stage.to.k === 'full') stage.frameFull(stage.fig.height); }
  const fest = rahmen(stage, w / h, dur, spin); const take = stage.take(w, h, { lines }); let blob = null;
  try {
    const cfg = video ? await h264(w, h, 30) : null; if (cfg) { try { const n = Math.max(2, Math.round(dur * 30)), dt = dur / n; blob = await encode(cfg, n, dur, async (i) => { await o.vor?.(i / (n - 1)); if (spin) stage.th = th0 + i / n * Math.PI * 2; return take.grab(i ? dt : 0); }, tell, stopped); } catch (e) { console.warn('Kodieren:', e); } }
    if (video && !blob && !stopped()) {
      const type = recType(); if (!type) throw new Error('kein Video moeglich'); const rec = new MediaRecorder(take.c.captureStream(30), { mimeType: type, videoBitsPerSecond: 9e6 }), parts = []; rec.ondataavailable = (e) => e.data.size && parts.push(e.data); const done = new Promise((r) => (rec.onstop = r)); take.grab(0); rec.start(250);
      await new Promise((r) => { const s = performance.now(); let last = s; const f = (n) => { const t = (n - s) / 1000; if (t >= dur || stopped()) return r(); o.vor?.(t / dur); if (spin) stage.th = th0 + t / dur * Math.PI * 2; take.grab(Math.min(.05, Math.max(.001, (n - last) / 1000))); last = n; tell(t / dur); requestAnimationFrame(f); }; requestAnimationFrame(f); });
      rec.stop(); await done; blob = new Blob(parts, { type: type.split(';')[0] }); if (blob.size < 2000 && !stopped()) throw new Error('Aufnahme leer');
    } else if (!video) {
      const fps = 20, n = Math.max(2, Math.round(dur * fps)), dt = dur / n, g = new Gif(w, h, Math.round(dt * 100)), data = []; for (let i = 0; i < n; i++) { if (stopped()) break; await o.vor?.(i / (n - 1)); if (spin) stage.th = th0 + i / n * Math.PI * 2; const c = take.grab(i ? dt : 0), d = c.getContext('2d').getImageData(0, 0, w, h).data; data.push(d); if (i % 3 === 0) g.learn(d); tell(i / n * .55); await wait(); }
      if (!stopped()) { g.palette(); for (let i = 0; i < data.length; i++) { g.frame(data[i]); data[i] = null; tell(.55 + i / n * .45); await wait(); if (stopped()) break; } if (!stopped()) blob = g.blob(); }
    }
  } finally { if (fest) delete stage.target; take.end(); stage.th = th0; if (rig.play) { rig.play.t = t0; rig.play.run = run0; } }
  return stopped() ? null : blob;
}

/** Modellblatt: drei Ansichten, Gesichter, Farben und Masse auf einem Blatt */
export function modelSheet(stage, p, title, expr) {
  stage.halt(); const f = stage.fig, W = 1600, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), keep = { th: stage.th, ph: stage.ph, cam: stage.camName, zoom: stage.zoom, px: stage.px, py: stage.py, play: f.rig.play, box: stage.box, p: f.p }, disp = '"Dela Gothic One",Impact,sans-serif', body = '"Zen Kaku Gothic New",sans-serif';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#a9e2f2'; g.fillRect(0, 0, W, 910); f.rig.play = null; const pose = { ...p, wind: 0, pose: 'a', expr: 'neutral', fx: 'aus', mark: 'aus' }; f.p = pose; stage.fx.blank(); f.setPose(pose, true); f.look = false; const blink = f.noBlink; f.noBlink = true; f.phys.gust = 0; f.phys.reset(); stage.focus('full', true); stage.ph = 0; stage.box = null;
  const settle = (n) => { for (let i = 0; i < n; i++) { f.th = stage.th; f.update(1 / 30, stage.cam.position, false); stage.frameFull(f.height); } }; settle(30); const cut = [], K = [stage.w, stage.h, stage.inset]; Object.assign(stage, { w: 440, h: 800, inset: { top: 0, bottom: 0 }, box: null }); let ziel; for (let i = 0; i < 60; i++) ziel = stage.frameFull(f.height); [stage.w, stage.h, stage.inset] = K; stage.box = null;
  stage.target = () => ziel; stage.fov = 4; // alle Ansichten im selben Massstab, fast ohne Perspektive: so taugt das Blatt als Zeichenvorlage
 
  [0, Math.PI / 2, Math.PI].forEach((th) => { stage.th = th; f.phys.reset(); settle(30); for (let i = 0; i < 3; i++) stage.solve(1); cut.push(stage.photo(440, 800, { lines: false, clear: true })); }); delete stage.target; stage.fov = 20; const hh = f.height, m = f.measure, y = (v) => 445 - (v - ziel.ty) / ziel.dist * 800; // Linien nach Koepfen
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = '#fff'; g.lineWidth = 2; g.font = '700 20px ' + body; for (let i = 0; i <= Math.ceil(m.heads - .02); i++) { const Y = y(Math.max(0, hh - i * hh / m.heads)); g.setLineDash(i === 0 || i >= m.heads - .02 ? [] : [9, 9]); g.beginPath(); g.moveTo(0, Y); g.lineTo(W, Y); g.stroke(); } g.setLineDash([]); const X = [8, 372, 782];
  cut.forEach((q, i) => g.drawImage(q, X[i], 45)); leer(...cut); g.fillStyle = '#17161c'; g.font = '700 22px ' + body; ['Vorn', 'Seite', 'Hinten'].forEach((t, i) => g.fillText(t, X[i] + 220 - g.measureText(t).width / 2, 892));
  stage.th = .25; stage.focus('face', true); const faces = expr.map((e) => { f.p = { ...pose, expr: e[0] }; settle(26); for (let i = 0; i < 3; i++) stage.solve(1); return [stage.photo(320, 270, { lines: false, clear: true }), e[1]]; }); faces.forEach(([q, t], i) => { const Y = 30 + i * 292; g.fillStyle = '#5cc3e6'; g.fillRect(1230, Y, 340, 262); g.save(); g.beginPath(); g.rect(1230, Y, 340, 262); g.clip(); g.drawImage(q, 1240, Y - 4); leer(q); g.restore(); g.fillStyle = '#17161c'; g.fillRect(1230, Y + 232, g.measureText(t).width + 24, 30); g.fillStyle = '#fff'; g.fillText(t, 1242, Y + 255); });
  g.fillStyle = '#17161c'; g.fillRect(0, 910, W, 6); g.font = '400 64px ' + disp; g.fillText(title, 40, 1010); g.font = '700 26px ' + body; const r = (v) => Math.round(v), info = [`${r(p.height)} cm`, `${m.heads.toFixed(1).replace('.', ',')} Köpfe`, `Schultern ${r(m.shoulders)}`, `Brust ${r(m.chest)}`, `Taille ${r(m.waist)}`, `Hüfte ${r(m.hip)}`, `Beine ${r(m.leg)}`]; g.fillText(info.join('   '), 42, 1062);
  const cols = [['Haut', p.cSkin], ['Haar', p.cHair], ['Spitzen', p.cTip], ['Augen', p.cEye], ['Oben', p.cTop], ['Besatz', p.cTop2], ['Hose', p.cBottom], ['Schuhe', p.cShoe], ...(p.over !== 'ohne' ? [[OVERS[p.over], p.cOver]] : []), ...(p.waistw !== 'ohne' ? [[p.waistw === 'rock' ? 'Rock' : 'Mantel', p.cWaist]] : [])]; g.font = '700 18px ' + body; cols.forEach(([t, v], i) => { const X = 42 + i * 118; g.fillStyle = v; g.fillRect(X, 1092, 106, 52); g.strokeStyle = 'rgba(23,22,28,.25)'; g.lineWidth = 1.5; g.strokeRect(X, 1092, 106, 52); g.fillStyle = '#5a5e6b'; g.fillText(t, X, 1168); }); g.textAlign = 'right'; g.font = '400 30px ' + disp; g.fillStyle = '#ff4b33'; g.fillText('Karada', W - 40, 1168);
  Object.assign(stage, { th: keep.th, ph: keep.ph }); f.look = true; f.noBlink = blink; f.p = keep.p; f.rig.play = keep.play; f.setPose(keep.p, true); stage.focus(keep.cam, true); stage.zoom = keep.zoom; stage.px = keep.px; stage.py = keep.py; stage.box = keep.box; f.phys.reset(); settle(24); stage.render(0); return c;
}
