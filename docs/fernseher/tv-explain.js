/* tv-explain.js · "So malt die Scheibe": the disc of the Televisor Λ, explained so that a
   ten-year-old gets it. Eight small scenes one can touch, each with two or three plain
   sentences. Everything shown is the real principle with fewer parts: 12 lenses instead of
   180, and a slider that takes the disc from a snail's pace to its true 240 turns a second.
   The screen in these scenes keeps light for a moment and then lets it fade, the way an eye
   does; that alone turns a wandering point into a standing picture. */
(function () {
'use strict';
const el = document.getElementById('xpl'); if (!el) return;
const cv = el.querySelector('canvas'), c = cv.getContext('2d');
const hT = el.querySelector('.xpl-txt h2'), pT = el.querySelector('.xpl-txt p'), hint = el.querySelector('.xpl-hint');
const bPrev = el.querySelector('.xpl-prev'), bNext = el.querySelector('.xpl-next'), dots = el.querySelector('.xpl-dots');
const ctl = el.querySelector('.xpl-ctl'), spd = el.querySelector('.xpl-speed input'), spdO = el.querySelector('.xpl-speed output'), spdL = el.querySelector('.xpl-speed'), opts = el.querySelector('.xpl-opts');
const F = 'Barlow, system-ui, sans-serif', TAU = Math.PI * 2, N = 12, DUTY = 0.85;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hue = i => (i / N * 300 + 8) % 360;

const STEPS = [
 { id: 'dot', h: 'Ein Laser macht nur einen Punkt',
   p: 'Ein Laserstrahl ist ein dünner Faden aus Licht. Auf dem Schirm siehst du davon nur einen kleinen Punkt. Aber mit einem Punkt kann man malen: Man muss ihn nur bewegen.',
   hint: 'Zieh den Punkt mit dem Finger über den Schirm.' },
 { id: 'lens', h: 'Eine Linse schiebt den Punkt',
   p: 'Eine Linse ist wie eine kleine Lupe. Schiebst du sie durch den Strahl, wandert der Punkt mit. Einmal quer über den Schirm: Das ist eine Zeile.',
   hint: 'Schieb die Linse hin und her.' },
 { id: 'disc', h: 'Auf der Scheibe sitzen viele Linsen', speed: 0.09,
   p: 'Die Glasscheibe dreht sich, und eine Linse nach der anderen fährt durch den Laser. Jede zielt ein kleines Stück tiefer als die davor. Die rote malt die oberste Zeile, die nächste die zweite. Nach einer Umdrehung ist der ganze Schirm bemalt.' },
 { id: 'pic', h: 'Der Laser blinkt im richtigen Moment', speed: 0.12,
   p: 'Jetzt kommt der Trick. Während der Punkt wandert, wird der Laser blitzschnell heller und dunkler: hell, wo das Bild hell sein soll, dunkel, wo es dunkel ist. Aus Zeilen wird ein Bild.' },
 { id: 'fast', h: 'Schneller! Dein Auge ist zu langsam', slider: true,
   p: 'Erst siehst du den Punkt wandern. Dann nur noch Zeilen. Und irgendwann steht das Bild einfach da. Dein Auge merkt sich Licht einen Augenblick lang, wie bei einer Wunderkerze, mit der du Kreise in die Luft malst.',
   hint: 'Dreh das Tempo auf.' },
 { id: 'brush', h: 'Ein Pinsel aus Lichtpunkten', speed: 30, beams: true,
   p: 'Zwölf Zeilen sind zu grob. Darum gehen durch jede Linse mehrere Laserstrahlen nebeneinander, wie die Borsten eines Pinsels. Die echte Scheibe hat 180 Linsen. Mit 12 Strahlen malt sie 180 × 12 = 2160 Zeilen. So viele hat ein 4K-Fernseher.',
   hint: 'Probier aus, wie viele Strahlen der Pinsel hat.' },
 { id: 'race', h: 'So schnell wie ein Flugzeug',
   p: 'Die echte Scheibe dreht sich 240-mal in jeder Sekunde. Ihr Rand ist dabei über 800 km/h schnell. Damit sie nicht pfeift und nicht bremst, läuft sie in einem Gehäuse ohne Luft und schwebt auf Magneten. Sie berührt nichts.' },
 { id: 'eyes', h: 'Die Farbe lenkt das Licht in deine Augen',
   p: 'Der Laser kann seine Farbe ein winziges bisschen ändern, so wenig, dass du es nie sehen würdest. Die Linse merkt es und schickt das Licht ein Stück weiter nach links oder rechts. Eine Runde malt für dein linkes Auge, die nächste für dein rechtes. Wo du sitzt, verraten deine Augen selbst: Sie leuchten zurück wie Katzenaugen.',
   hint: 'Zieh den Kopf zur Seite. Das Licht kommt mit.' }
];
const S = { i: 0, t: 0, ph: 0, speed: 0.1, B: 1, W: 0, H: 0, d: 1, ptr: null, touched: false, dotX: 0.5, dotY: 0.5, lens: 0, head: 0, raf: 0, last: 0, open: false, round: 0 };
let buf = null, bx = null, pic = null, lines = {};

/* the picture that gets painted: a sunny face, simple enough to recognise in twelve lines */
function makePic() {
 pic = document.createElement('canvas'); pic.width = 640; pic.height = 400; const p = pic.getContext('2d');
 const g = p.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#0b3d91'); g.addColorStop(1, '#3fa9f5'); p.fillStyle = g; p.fillRect(0, 0, 640, 400);
 p.fillStyle = '#2f8f3a'; p.beginPath(); p.ellipse(320, 470, 520, 140, 0, 0, TAU); p.fill();
 p.fillStyle = '#fff'; for (const [x, y, r] of [[92, 78, 26], [128, 70, 34], [168, 82, 24], [520, 120, 22], [552, 112, 30], [588, 124, 20]]) { p.beginPath(); p.arc(x, y, r, 0, TAU); p.fill(); }
 p.fillStyle = '#ffd21f'; p.beginPath(); p.arc(320, 196, 128, 0, TAU); p.fill();
 p.strokeStyle = '#e8a400'; p.lineWidth = 8; p.stroke();
 p.fillStyle = '#20242c'; for (const x of [272, 368]) { p.beginPath(); p.ellipse(x, 160, 17, 25, 0, 0, TAU); p.fill(); }
 p.fillStyle = '#fff'; for (const x of [278, 374]) { p.beginPath(); p.arc(x, 151, 6, 0, TAU); p.fill(); }
 p.strokeStyle = '#20242c'; p.lineWidth = 13; p.lineCap = 'round'; p.beginPath(); p.arc(320, 204, 76, 0.18 * Math.PI, 0.82 * Math.PI); p.stroke();
 p.fillStyle = '#ff6b6b'; for (const x of [232, 408]) { p.beginPath(); p.ellipse(x, 222, 20, 12, 0, 0, TAU); p.globalAlpha = 0.55; p.fill(); p.globalAlpha = 1; }
}
// the same picture as the disc writes it: n lines, each the average of its strip, smooth along the line
function linesPic(n) {
 if (lines[n]) return lines[n];
 const a = document.createElement('canvas'); a.width = 640; a.height = n; const x = a.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, 640, n);
 return (lines[n] = a);
}

function layout(upright) {
 const W = S.W, H = S.H, land = W > H * 1.12 && !upright;
 let sw, sh, sx, sy, dx, dy, R;
 if (land) { sw = Math.min(W * 0.54, (H - 28) * 1.6); sh = sw / 1.6; sx = W - sw - Math.max(12, W * 0.03); sy = (H - sh) / 2; R = Math.min((sx - 24) * 0.46, (H - 64) * 0.44); dx = Math.max(R + 12, sx * 0.5); dy = 30 + R; }
 else { sw = Math.min(W - 24, (H * (upright ? 0.5 : 0.44)) * 1.6); sh = sw / 1.6; sx = (W - sw) / 2; sy = 10; R = Math.max(30, Math.min(W * 0.3, (H - sy - sh - 62) * 0.46)); dx = W / 2; dy = sy + sh + 28 + R; }
 return { W, H, land, sx, sy, sw, sh, dx, dy, R, lx: dx, ly: dy - R * 0.8 };   // lx, ly: where the laser shines through the rim
}
function ensureBuf(L) {
 const w = Math.max(8, Math.round(L.sw * S.d)), h = Math.max(8, Math.round(L.sh * S.d));
 if (!buf || buf.width !== w || buf.height !== h) { buf = document.createElement('canvas'); buf.width = w; buf.height = h; bx = buf.getContext('2d'); bx.fillStyle = '#000'; bx.fillRect(0, 0, w, h); }
}
function clearBuf() { if (bx) { bx.globalAlpha = 1; bx.globalCompositeOperation = 'source-over'; bx.fillStyle = '#000'; bx.fillRect(0, 0, buf.width, buf.height); } }

/* ---------- parts ---------- */
function glowDot(x, y, r, col) {
 const g = c.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, col); g.addColorStop(1, 'rgba(0,0,0,0)');
 c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 5, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
}
function beam(x0, y0, x1, y1, a, w) {
 c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
 c.strokeStyle = `rgba(120,220,255,${0.22 * a})`; c.lineWidth = (w || 3) * 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
 c.strokeStyle = `rgba(235,250,255,${0.95 * a})`; c.lineWidth = w || 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
 c.globalCompositeOperation = 'source-over';
}
function label(t, x, y, al, size, col) { c.font = `600 ${size || 14}px ${F}`; c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.fillStyle = col || 'rgba(230,236,242,.8)'; c.fillText(t, x, y); }
function frameScreen(L) {
 c.fillStyle = '#05070a'; c.beginPath(); c.roundRect(L.sx - 6, L.sy - 6, L.sw + 12, L.sh + 12, 10); c.fill();
 c.drawImage(buf, L.sx, L.sy, L.sw, L.sh);
 c.strokeStyle = 'rgba(210,225,240,.55)'; c.lineWidth = 2; c.beginPath(); c.roundRect(L.sx - 6, L.sy - 6, L.sw + 12, L.sh + 12, 10); c.stroke();
}
function laserBox(x, y, up) {
 c.save(); c.translate(x, y); if (!up) c.rotate(Math.PI / 2);
 c.fillStyle = '#2a2f38'; c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(-13, -6, 26, 40, 6); c.fill(); c.stroke();
 c.fillStyle = '#7fe0ff'; c.fillRect(-4, -10, 8, 6);
 c.restore();
}
function lensShape(x, y, w, h, col, a) {
 c.save(); c.globalAlpha = a === undefined ? 1 : a;
 const g = c.createLinearGradient(x - w, y, x + w, y); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(255,255,255,.15)');
 c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fill();
 c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.stroke();
 c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - w * 0.35, y - h * 0.3, w * 0.22, h * 0.18, -0.5, 0, TAU); c.fill();
 c.restore();
}
/* the disc from the front. ang: turns. blur: 0…1, how much the lenses smear into a ring */
function disc(L, ang, blur, B) {
 const { dx, dy, R } = L, rl = R * 0.8;
 c.save();
 let g = c.createRadialGradient(dx, dy, R * 0.1, dx, dy, R); g.addColorStop(0, 'rgba(170,205,235,.10)'); g.addColorStop(0.8, 'rgba(150,185,220,.16)'); g.addColorStop(1, 'rgba(215,238,255,.40)');
 c.fillStyle = g; c.beginPath(); c.arc(dx, dy, R, 0, TAU); c.fill();
 c.strokeStyle = 'rgba(230,245,255,.6)'; c.lineWidth = 2; c.stroke();
 if (blur > 0) {
  const cg = c.createConicGradient ? c.createConicGradient(0, dx, dy) : null;
  if (cg) { for (let i = 0; i <= N; i++) cg.addColorStop(i / N, `hsla(${hue(i % N)},90%,65%,${0.5 * blur})`); c.strokeStyle = cg; } else c.strokeStyle = `rgba(200,230,255,${0.5 * blur})`;
  c.lineWidth = R * 0.2; c.beginPath(); c.arc(dx, dy, rl, 0, TAU); c.stroke();
 }
 if (blur < 1) for (let i = 0; i < N; i++) {
  const th = (ang - i / N) * TAU;   // clockwise from the top, where the laser is: a lens passes it from left to right
  lensShape(dx + Math.sin(th) * rl, dy - Math.cos(th) * rl, R * 0.105, R * 0.105, `hsla(${hue(i)},90%,62%,.9)`, 1 - blur);
 }
 // hub: it floats on magnets
 g = c.createRadialGradient(dx - R * 0.04, dy - R * 0.04, 0, dx, dy, R * 0.2); g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.6, '#8e949c'); g.addColorStop(1, '#3d4148');
 c.fillStyle = '#1d2129'; c.beginPath(); c.arc(dx, dy, R * 0.24, 0, TAU); c.fill();
 c.strokeStyle = 'rgba(90,150,255,.7)'; c.lineWidth = R * 0.03; c.beginPath(); c.arc(dx, dy, R * 0.21, 0, TAU); c.stroke();
 c.fillStyle = g; c.beginPath(); c.arc(dx, dy, R * 0.15, 0, TAU); c.fill();
 if (blur < 0.6) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; const a = ang * TAU; c.beginPath(); c.moveTo(dx + Math.sin(a) * R * 0.03, dy - Math.cos(a) * R * 0.03); c.lineTo(dx + Math.sin(a) * R * 0.13, dy - Math.cos(a) * R * 0.13); c.stroke(); }
 c.restore();
}
// which way the disc turns
function turnArrow(L) {
 const { dx, dy, R } = L, r = R * 1.1; c.strokeStyle = 'rgba(230,236,242,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(dx, dy, r, Math.PI * 0.62, Math.PI * 0.9); c.stroke();
 const a = Math.PI * 0.9, x = dx + Math.cos(a) * r, y = dy + Math.sin(a) * r; c.fillStyle = 'rgba(230,236,242,.5)'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x - 6, y + 3); c.lineTo(x + 7, y + 2); c.closePath(); c.fill();
}

/* paint what the disc wrote between two phases (in lens passes) into the afterglow of the screen.
   src: the picture as n lines; band b of N is written by lens b; colour: paint plain colour instead */
function paint(p0, p1, B, mode) {
 const w = buf.width, h = buf.height, bh = h / N, n = N * B, src = mode === 'pic' ? linesPic(n) : null;
 if (p1 - p0 >= N) { if (src) { bx.imageSmoothingEnabled = n > h; bx.drawImage(src, 0, 0, w, h); } else for (let i = 0; i < N; i++) { bx.fillStyle = `hsl(${hue(i)},90%,60%)`; bx.fillRect(0, i * bh + bh * 0.2, w, bh * 0.6); } return; }
 for (let k = Math.floor(p0); k <= Math.floor(p1); k++) {
  const a = Math.max(p0, k) - k, b = Math.min(p1, k + 1) - k; if (a >= DUTY || b <= a) continue;
  const x0 = a / DUTY * w, x1 = Math.min(1, b / DUTY) * w, i = ((k % N) + N) % N;
  if (src) { const xa = Math.floor(x0), xb = Math.min(w, Math.ceil(x1) + 1); bx.imageSmoothingEnabled = false; bx.drawImage(src, xa / w * 640, i * B, Math.max(0.5, (xb - xa) / w * 640), B, xa, Math.round(i * bh), xb - xa, Math.round((i + 1) * bh) - Math.round(i * bh)); }
  else { bx.fillStyle = `hsl(${hue(i)},90%,60%)`; bx.fillRect(Math.floor(x0) - 1, Math.round(i * bh + bh * 0.2), Math.ceil(x1 - x0) + 2, Math.round(bh * 0.6)); }
 }
}
function fade(dt, tau) { bx.globalCompositeOperation = 'source-over'; bx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt / tau)})`; bx.fillRect(0, 0, buf.width, buf.height); }

/* ---------- the scenes ---------- */
function sceneDot(L, dt) {
 // the point wanders by itself until a finger takes it
 if (!S.touched) { S.dotX = 0.5 + 0.34 * Math.sin(S.t * 0.9); S.dotY = 0.5 + 0.3 * Math.sin(S.t * 1.7 + 0.6); }
 fade(dt, 1.1);
 const x = S.dotX * buf.width, y = S.dotY * buf.height, r = Math.max(3, buf.height * 0.016);
 if (S.pdot) { bx.strokeStyle = `hsl(${(S.t * 60) % 360},95%,65%)`; bx.lineWidth = r * 1.6; bx.lineCap = 'round'; bx.beginPath(); bx.moveTo(S.pdot[0], S.pdot[1]); bx.lineTo(x, y); bx.stroke(); }
 S.pdot = [x, y];
 frameScreen(L);
 const lx = L.land ? L.sx * 0.42 : L.W / 2, ly = L.land ? L.H * 0.78 : L.sy + L.sh + (L.H - L.sy - L.sh) * 0.62, px = L.sx + S.dotX * L.sw, py = L.sy + S.dotY * L.sh;
 laserBox(lx, ly, true); label('Laser', lx, ly + 48, 'center', 14);
 beam(lx, ly - 10, px, py, 1, 2.5); glowDot(px, py, Math.max(4, L.sh * 0.02), 'rgba(120,220,255,.9)');
}
function sceneLens(L, dt) {
 if (!S.touched) S.lens = Math.sin(S.t * 1.1);
 fade(dt, 0.9);
 const u = 0.5 + 0.44 * S.lens, w = buf.width, h = buf.height, y = h * 0.5, x = u * w;
 if (S.pdot) { bx.strokeStyle = '#8fe6ff'; bx.lineWidth = Math.max(3, h * 0.03); bx.lineCap = 'round'; bx.beginPath(); bx.moveTo(S.pdot[0], y); bx.lineTo(x, y); bx.stroke(); }
 S.pdot = [x, y];
 frameScreen(L);
 // laser below, lens above it, beam bends to the point
 const bxm = L.W / 2, by = L.H - 46, lyy = (L.sy + L.sh + by) / 2 + 2, lw = Math.min(L.W * 0.16, 110), lxx = bxm + S.lens * lw * 0.75;
 const px = L.sx + u * L.sw, py = L.sy + L.sh * 0.5;
 laserBox(bxm, by, true); label('Laser', bxm + 26, by + 12, 'left', 14);
 beam(bxm, by - 10, bxm, lyy, 1, 2.5); beam(bxm, lyy, px, py, 1, 2.5);
 lensShape(lxx, lyy, lw, lw * 0.26, 'rgba(150,220,255,.5)');
 label('Linse', lxx, lyy + lw * 0.26 + 16, 'center', 14);
 // arrows: lens goes this way, point goes the same way
 const dir = Math.cos(S.t * 1.1) >= 0 ? 1 : -1;
 if (!S.touched) { c.fillStyle = 'rgba(141,255,184,.9)'; const ax = lxx + dir * (lw + 16); c.beginPath(); c.moveTo(ax + dir * 12, lyy); c.lineTo(ax, lyy - 8); c.lineTo(ax, lyy + 8); c.closePath(); c.fill(); }
 glowDot(px, py, Math.max(4, L.sh * 0.022), 'rgba(120,220,255,.9)');
}
function sceneDisc(L, dt, st) {
 const mode = st.id === 'disc' ? 'col' : 'pic', B = st.beams ? S.B : 1, adv = S.speed * N * dt;     // lens passes in this frame
 const p0 = S.ph, p1 = S.ph + adv; S.ph = p1 % (N * 1000);
 fade(dt, st.id === 'disc' ? 9 : st.id === 'pic' ? 6 : st.id === 'fast' ? 0.22 : 0.3);   // how long the light stays: long while one learns, an eye's moment later
 paint(p0, p1, B, mode);
 frameScreen(L);
 const blur = clamp((adv - 0.12) / 0.5, 0, 1), k = Math.floor(p1), f = p1 - k, i = ((k % N) + N) % N, onL = f < DUTY;
 // the lens that is in the beam sits exactly at the laser while it writes the middle of its line
 const ang = (p1 - DUTY / 2) / N;
 laserBox(L.lx, L.ly + L.R * 0.02, true);   // behind the glass
 disc(L, ang, blur, B); turnArrow(L);
 const bh = L.sh / N, px = L.sx + clamp(f / DUTY, 0, 1) * L.sw, py = L.sy + (i + 0.5) * bh;
 if (blur < 0.55) {
  if (onL) {
   beam(L.lx, L.ly - 8, px, py, 1 - blur, 2.5);
   if (B > 1) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(200,240,255,.95)'; for (let j = 0; j < B; j++) c.fillRect(px - 1.5, L.sy + i * bh + (j + 0.5) * bh / B - 1, 3, 2); c.globalCompositeOperation = 'source-over'; }
   else glowDot(px, py, Math.max(3.5, L.sh * 0.018), mode === 'col' ? `hsla(${hue(i)},95%,65%,.95)` : 'rgba(120,220,255,.9)');
  }
 } else {   // too fast to follow: a fan of light from the laser to the whole screen
  c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(150,225,255,${0.16 * blur})`; c.beginPath(); c.moveTo(L.lx, L.ly - 8);
  if (L.land) { c.lineTo(L.sx, L.sy); c.lineTo(L.sx, L.sy + L.sh); } else { c.lineTo(L.sx, L.sy + L.sh); c.lineTo(L.sx + L.sw, L.sy + L.sh); }
  c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
 }
 label('Laser', L.lx - 20, L.ly - L.R * 0.3, 'right', 13);
 // which lens writes which line
 if (st.id === 'disc' && blur < 0.3) { c.fillStyle = `hsl(${hue(i)},90%,62%)`; c.beginPath(); c.arc(L.sx - 16, py, 5, 0, TAU); c.fill(); label('Linse ' + (i + 1) + ' malt Zeile ' + (i + 1), L.dx, L.dy + L.R + 20, 'center', 15, `hsl(${hue(i)},90%,72%)`); }
 if (st.id === 'pic' && blur < 0.3) {
  // the brightness of the laser right now, as a little lamp
  let v = 0; if (onL) { const s = linesPic(N); if (!s.px) s.px = s.getContext('2d').getImageData(0, 0, 640, N).data; const o = (i * 640 + clamp(Math.round(f / DUTY * 639), 0, 639)) * 4; v = (s.px[o] * 0.3 + s.px[o + 1] * 0.59 + s.px[o + 2] * 0.11) / 255; }
  const mx = L.dx - 56, my = L.dy + L.R + 22; c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.roundRect(mx + 62, my - 6, 90, 12, 6); c.fill(); c.fillStyle = '#8fe6ff'; c.beginPath(); c.roundRect(mx + 62, my - 6, 90 * v, 12, 6); c.fill();
  label('Laser hell', mx + 54, my, 'right', 14);
 }
 if (st.beams) label('12 Linsen × ' + B + (B === 1 ? ' Strahl' : ' Strahlen') + ' = ' + N * B + ' Zeilen', L.dx, L.dy + L.R + 20, 'center', 15, '#8dffb8');
}
const RACE = [['Fahrrad', 20, '#7fe0ff'], ['Auto', 130, '#7fe0ff'], ['Schnellzug', 300, '#7fe0ff'], ['Rand der Scheibe', 814, '#8dffb8'], ['Flugzeug', 900, '#7fe0ff']];
function sceneRace(L, dt) {
 const W = L.W, H = L.H, land = L.land, R = land ? Math.min(W * 0.17, H * 0.34) : Math.min(W * 0.26, H * 0.2), dx = land ? W * 0.22 : W / 2, dy = land ? H * 0.5 : R + 26;
 // the chamber without air, the disc inside, floating
 c.fillStyle = 'rgba(120,160,200,.08)'; c.strokeStyle = 'rgba(200,225,250,.45)'; c.lineWidth = 2; c.beginPath(); c.roundRect(dx - R * 1.28, dy - R * 1.28, R * 2.56, R * 2.56, R * 0.3); c.fill(); c.stroke();
 disc({ dx, dy, R }, S.t * 0.4, 1, 1);
 c.strokeStyle = 'rgba(90,150,255,.55)'; c.lineWidth = 2; c.setLineDash([4, 5]); for (const r of [0.3, 0.38]) { c.beginPath(); c.arc(dx, dy, R * r, 0, TAU); c.stroke(); } c.setLineDash([]);
 label('ohne Luft · schwebt auf Magneten', dx, dy + R * 1.28 + 18, 'center', 14);
 // the race
 const x0 = land ? W * 0.47 : 18, x1 = W - 18, y0 = land ? H * 0.16 : dy + R * 1.28 + 46, rowH = Math.min(52, (H - y0 - 10) / RACE.length), t = clamp(S.t / 2.2, 0, 1), e = 1 - Math.pow(1 - t, 3);
 RACE.forEach((r, i) => {
  const y = y0 + i * rowH, w = (x1 - x0) * r[1] / 900 * e;
  label(r[0], x0, y + 9, 'left', 15, i === 3 ? '#8dffb8' : 'rgba(230,236,242,.85)');
  c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.roundRect(x0, y + 20, x1 - x0, 14, 7); c.fill();
  c.fillStyle = r[2]; c.beginPath(); c.roundRect(x0, y + 20, Math.max(14, w), 14, 7); c.fill();
  label(Math.round(r[1] * e) + ' km/h', x1, y + 9, 'right', 15, i === 3 ? '#8dffb8' : 'rgba(230,236,242,.7)');
 });
}
function sceneEyes(L, dt) {
 const W = L.W, H = L.H, sy = Math.max(34, H * 0.12), sw = Math.min(W * 0.62, 560), sx = (W - sw) / 2, ey = H - Math.max(70, H * 0.2);
 if (!S.touched) S.head = 0.5 * Math.sin(S.t * 0.6);
 const hx = W / 2 + S.head * Math.min(W * 0.3, sw * 0.5), ed = Math.max(13, Math.min(W, H) * 0.035);
 S.round += dt / 1.5; const rd = Math.floor(S.round) % 2, f = S.round % 1, lit = f < 0.86;
 const eyes = [[hx - ed, ey, 'hsla(190,95%,62%,', 'linkes Auge'], [hx + ed, ey, 'hsla(310,95%,68%,', 'rechtes Auge']];
 // the screen from above
 c.fillStyle = '#d5dade'; c.beginPath(); c.roundRect(sx, sy - 5, sw, 7, 3); c.fill(); label('Schirm, von oben gesehen', W / 2, sy - 20, 'center', 14);
 // the search beam nobody sees, and what the eyes send back
 c.globalCompositeOperation = 'lighter';
 const sa = -0.6 + 1.2 * ((S.t * 0.5) % 1); c.fillStyle = 'rgba(255,60,40,.10)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + sw, sy); c.lineTo(sx + sw + Math.tan(sa) * (H - sy), H); c.lineTo(sx + Math.tan(sa) * (H - sy), H); c.closePath(); c.fill();
 // this round's light: all of the screen aims at one pupil
 if (lit) { const E = eyes[rd]; c.fillStyle = E[2] + '.32)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + sw, sy); c.lineTo(E[0], E[1]); c.closePath(); c.fill(); }
 c.globalCompositeOperation = 'source-over';
 c.strokeStyle = 'rgba(110,255,170,.75)'; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.lineDashOffset = S.t * 40;
 for (const E of eyes) { c.beginPath(); c.moveTo(E[0], E[1] - 6); c.lineTo(W / 2, sy + 4); c.stroke(); } c.setLineDash([]);
 c.fillStyle = '#8dffb8'; c.beginPath(); c.arc(W / 2, sy + 4, 4, 0, TAU); c.fill(); label('Sensor sieht das Leuchten', W / 2 + 10, sy + 20, 'left', 13, 'rgba(141,255,184,.85)');
 // you
 c.fillStyle = '#3b2f29'; c.beginPath(); c.arc(hx, ey + ed * 1.5, ed * 2.3, 0, TAU); c.fill();
 c.fillStyle = '#e8c3a2'; c.beginPath(); c.moveTo(hx - ed * 0.4, ey - ed * 0.5); c.lineTo(hx, ey - ed * 1.15); c.lineTo(hx + ed * 0.4, ey - ed * 0.5); c.closePath(); c.fill();
 eyes.forEach((E, i) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(E[0], E[1], ed * 0.52, 0, TAU); c.fill(); c.fillStyle = lit && rd === i ? E[2] + '1)' : '#16202a'; c.beginPath(); c.arc(E[0], E[1], ed * 0.27, 0, TAU); c.fill(); });
 label('du', hx, ey + ed * 4.2, 'center', 15, '#fff');
 // someone beside you gets no light
 const nx = hx > W / 2 ? W * 0.12 : W * 0.88; c.globalAlpha = 0.45; c.fillStyle = '#4a3d36'; c.beginPath(); c.arc(nx, ey + ed * 1.5, ed * 2, 0, TAU); c.fill(); c.globalAlpha = 1; label('sieht nichts', nx, ey + ed * 4.2, 'center', 13, 'rgba(230,236,242,.55)');
 // round counter and the colour knob that turns a hair
 const kx = 16, ky = sy + 92;
 label('Runde ' + (Math.floor(S.round) % 100 + 1) + ': ' + eyes[rd][3], kx, sy + 42, 'left', 16, eyes[rd][2] + '1)');
 label('Laserfarbe', kx, ky - 20, 'left', 13);
 const g = c.createLinearGradient(kx, 0, kx + 130, 0); g.addColorStop(0, '#22e06a'); g.addColorStop(1, '#3ef07e'); c.fillStyle = g; c.beginPath(); c.roundRect(kx, ky, 130, 10, 5); c.fill();
 const nx2 = kx + 65 + (rd ? 1 : -1) * 8 + S.head * 34; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(nx2, ky - 2); c.lineTo(nx2 - 6, ky - 11); c.lineTo(nx2 + 6, ky - 11); c.closePath(); c.fill();
 label('ändert sich nur ein winziges bisschen', kx, ky + 24, 'left', 12, 'rgba(230,236,242,.55)');
}

/* ---------- loop, steps, input ---------- */
function resize() {
 const r = cv.parentElement.getBoundingClientRect(); S.d = Math.min(window.devicePixelRatio || 1, 2); S.W = Math.max(50, r.width); S.H = Math.max(50, r.height);
 cv.width = Math.round(S.W * S.d); cv.height = Math.round(S.H * S.d); buf = null;
}
function tick(now) {
 S.raf = 0; if (!S.open) return;
 const dt = Math.min(0.05, Math.max(0, (now - S.last) / 1000)); S.last = now; S.t += dt;
 if (!S.W) resize();
 const st = STEPS[S.i], L = layout(st.id === 'lens'); ensureBuf(L);
 c.setTransform(S.d, 0, 0, S.d, 0, 0); c.clearRect(0, 0, S.W, S.H);
 if (st.id === 'dot') sceneDot(L, dt); else if (st.id === 'lens') sceneLens(L, dt); else if (st.id === 'race') sceneRace(L, dt); else if (st.id === 'eyes') sceneEyes(L, dt); else sceneDisc(L, dt, st);
 S.raf = requestAnimationFrame(tick);
}
const SPD = v => 0.04 * Math.pow(240 / 0.04, v);
function speedTxt(s) { return s < 0.95 ? 'eine Umdrehung in ' + Math.round(1 / s) + ' s' : s > 200 ? 'echt: 240 Umdrehungen je Sekunde' : Math.round(s) + (Math.round(s) === 1 ? ' Umdrehung' : ' Umdrehungen') + ' je Sekunde'; }
function go(i) {
 S.i = clamp(i, 0, STEPS.length - 1); const st = STEPS[S.i];
 S.t = 0; S.ph = 0; S.touched = false; S.pdot = null; S.round = 0; clearBuf();
 hT.textContent = (S.i + 1) + '. ' + st.h; pT.textContent = st.p; hint.textContent = st.hint || ''; hint.hidden = !st.hint;
 spdL.hidden = !st.slider; opts.hidden = !st.beams; ctl.hidden = !st.slider && !st.beams;
 if (st.slider) { spd.value = 0.12; S.speed = SPD(0.12); spdO.textContent = speedTxt(S.speed); } else if (st.speed) S.speed = st.speed;
 if (st.beams) setB(S.B > 1 ? S.B : 1);
 bPrev.disabled = S.i === 0; bNext.textContent = S.i === STEPS.length - 1 ? 'Fertig' : 'Weiter';
 [...dots.children].forEach((d, k) => d.setAttribute('aria-current', String(k === S.i)));
}
function setB(b) { S.B = b; [...opts.querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.b === b))); clearBuf(); }
function open(i) {
 if (!pic) makePic();
 el.hidden = false; S.open = true; document.documentElement.classList.add('xplon'); resize(); go(i || 0); S.last = performance.now();
 if (!S.raf) S.raf = requestAnimationFrame(tick);
 bNext.focus({ preventScroll: true });
}
function close() { if (!S.open) return; S.open = false; el.hidden = true; document.documentElement.classList.remove('xplon'); if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; }

for (let k = 0; k < STEPS.length; k++) { const d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', 'Schritt ' + (k + 1) + ': ' + STEPS[k].h); d.addEventListener('click', () => go(k)); dots.appendChild(d); }
for (const b of [1, 6, 12, 24]) { const x = document.createElement('button'); x.type = 'button'; x.dataset.b = b; x.textContent = b + (b === 1 ? ' Strahl' : ' Strahlen'); x.addEventListener('click', () => setB(b)); opts.appendChild(x); }
bPrev.addEventListener('click', () => go(S.i - 1));
bNext.addEventListener('click', () => { if (S.i === STEPS.length - 1) close(); else go(S.i + 1); });
el.querySelector('.xpl-x').addEventListener('click', close);
spd.addEventListener('input', () => { S.speed = SPD(+spd.value); spdO.textContent = speedTxt(S.speed); });
document.addEventListener('keydown', e => { if (!S.open) return; if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight' && e.target !== spd) go(S.i + 1); else if (e.key === 'ArrowLeft' && e.target !== spd) go(S.i - 1); }, true);
new ResizeObserver(() => { if (S.open) resize(); }).observe(cv.parentElement);
// fingers: the point, the lens and the head can be taken
function drag(e) {
 const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, id = STEPS[S.i].id, L = layout(id === 'lens');
 if (id === 'dot') { S.dotX = clamp((x - L.sx) / L.sw, 0.01, 0.99); S.dotY = clamp((y - L.sy) / L.sh, 0.01, 0.99); }
 else if (id === 'lens') S.lens = clamp(y < L.sy + L.sh ? (x - L.sx - L.sw / 2) / (L.sw * 0.44) : (x - L.W / 2) / (Math.min(L.W * 0.16, 110) * 0.75), -1, 1);
 else if (id === 'eyes') S.head = clamp((x - L.W / 2) / Math.min(L.W * 0.3, 280), -1, 1);
 else return;
 S.touched = true;
}
cv.addEventListener('pointerdown', e => { S.ptr = e.pointerId; cv.setPointerCapture(e.pointerId); if (STEPS[S.i].id === 'dot') S.pdot = null; drag(e); e.preventDefault(); });
cv.addEventListener('pointermove', e => { if (e.pointerId === S.ptr) drag(e); });
const end = e => { if (e.pointerId === S.ptr) S.ptr = null; };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

window.TVXPL = { open, close, go, get isOpen() { return S.open; }, steps: STEPS.length };
})();
