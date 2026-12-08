/* tv-models.js · fourteen television sets 1930–2005 and one concept (Televisor Λ), external loudspeakers and studio
   microphones: their technical data and their drawings (all made-up names, all drawn
   in canvas). Sizes are in centimetres. */
(function () {
'use strict';
/* ---------------- drawing kit ---------------- */
function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function sh(h, a) { const c = hex(h).map(v => Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a))); return `rgb(${c[0]},${c[1]},${c[2]})`; }
function rgba(h, a) { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function lg(c, x0, y0, x1, y1, st) { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((s, i) => g.addColorStop(s[0], s[1])); return g; }
function rg(c, x, y, r0, x1, y1, r1, st) { const g = c.createRadialGradient(x, y, r0, x1, y1, r1); st.forEach(s => g.addColorStop(s[0], s[1])); return g; }
function rnd(seed) { let r = seed || 7; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; }
function wood(c, x, y, w, h, base, dark, seed, vert) {
 c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
 c.fillStyle = lg(c, x, y, vert ? x + w : x, vert ? y : y + h, [[0, sh(base, 0.08)], [0.5, base], [1, sh(base, -0.14)]]); c.fillRect(x, y, w, h);
 const R = rnd(seed || 3), L = vert ? h : w, n = Math.max(8, Math.round((vert ? w : h) / 2.2));
 c.strokeStyle = dark;
 for (let i = 0; i < n; i++) {
  const p = R() * (vert ? w : h), a = 0.5 + R() * 2.2, f = 0.004 + R() * 0.02, ph = R() * 6; c.globalAlpha = 0.08 + R() * 0.16; c.lineWidth = 0.4 + R() * 1.4; c.beginPath();
  for (let t = 0; t <= 1.0001; t += 0.025) { const q = t * L, o = p + Math.sin(q * f + ph) * a * 3 + Math.sin(q * f * 3.3 + ph * 2) * a; if (vert) c.lineTo(x + o, y + q); else c.lineTo(x + q, y + o); }
  c.stroke();
 }
 c.globalAlpha = 1; c.restore();
}
function gloss(c, x, y, w, h, r, a) { c.save(); rr(c, x, y, w, h, r); c.clip(); c.fillStyle = lg(c, x, y, x, y + h, [[0, `rgba(255,255,255,${a || 0.22})`], [0.45, 'rgba(255,255,255,0.03)'], [1, 'rgba(0,0,0,0.12)']]); c.fillRect(x, y, w, h); c.restore(); }
function edge(c, x, y, w, h, r, lw) { rr(c, x, y, w, h, r); c.lineWidth = lw || 1.5; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke(); rr(c, x + 1, y + 1, w - 2, h - 2, r); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.stroke(); }
function cloth(c, x, y, w, h, r, col, k) {
 c.save(); rr(c, x, y, w, h, r); c.clip(); c.fillStyle = col; c.fillRect(x, y, w, h);
 const st = Math.max(1.6, k * 0.22); c.lineWidth = Math.max(0.5, st * 0.35);
 c.strokeStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); for (let i = x; i < x + w; i += st) { c.moveTo(i, y); c.lineTo(i, y + h); } c.stroke();
 c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); for (let j = y; j < y + h; j += st) { c.moveTo(x, j); c.lineTo(x + w, j); } c.stroke();
 c.fillStyle = lg(c, x, y, x, y + h, [[0, 'rgba(0,0,0,0.25)'], [0.15, 'rgba(0,0,0,0)'], [0.85, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]); c.fillRect(x, y, w, h);
 c.restore();
}
function slots(c, x, y, w, h, n, horiz, col, gap) {
 c.fillStyle = col; const g = gap || 0.45;
 for (let i = 0; i < n; i++) { if (horiz) { const yy = y + (i + 0.5) * h / n, t = h / n * (1 - g); rr(c, x, yy - t / 2, w, t, t / 2); } else { const xx = x + (i + 0.5) * w / n, t = w / n * (1 - g); rr(c, xx - t / 2, y, t, h, t / 2); } c.fill(); }
}
function holes(c, x, y, w, h, step, r, col, round) {
 c.fillStyle = col; let row = 0;
 for (let j = y + step / 2; j < y + h; j += step * 0.87, row++) for (let i = x + step / 2 + (row % 2 ? step / 2 : 0); i < x + w - step * 0.2; i += step) {
  if (round) { const dx = (i - x - w / 2) / (w / 2), dy = (j - y - h / 2) / (h / 2); if (dx * dx + dy * dy > 1) continue; }
  c.beginPath(); c.arc(i, j, r, 0, 7); c.fill();
 }
}
function txt(c, t, x, y, px, col, font, al, ls) { c.save(); c.font = `${font || '700'} ${px}px ${font && font.includes('serif') ? '' : '"Barlow Semi Condensed",Barlow,'}system-ui,sans-serif`; c.fillStyle = col; c.textAlign = al || 'center'; c.textBaseline = 'middle'; if (ls && 'letterSpacing' in c) c.letterSpacing = ls + 'px'; c.fillText(t, x, y); c.restore(); }
function serif(c, t, x, y, px, col, it) { c.save(); c.font = `${it ? 'italic ' : ''}700 ${px}px Georgia,"Times New Roman",serif`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); c.restore(); }
function shadowBelow(c, x, y, w, h) { c.fillStyle = rg(c, x + w / 2, y, 0, x + w / 2, y, w * 0.6, [[0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]); c.save(); c.translate(x + w / 2, y); c.scale(1, h / w); c.beginPath(); c.arc(0, 0, w * 0.6, 0, 7); c.fill(); c.restore(); }
// a recess around the screen: dark tube face rim
function tubeRim(c, k, s, shape) {
 const x = s.x * k, y = s.y * k, w = s.w * k, h = s.h * k, p = Math.max(3, k * 0.9);
 c.save();
 if (shape === 'round' || shape === 'lens') { c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 + p, h / 2 + p, 0, 0, 7); c.fillStyle = '#050505'; c.fill(); }
 else { rr(c, x - p, y - p, w + 2 * p, h + 2 * p, Math.min(w, h) * (s.rr || 0.1) + p); c.fillStyle = '#050505'; c.fill(); }
 c.restore();
}
function bezel(c, k, s, shape, col, wd, r2) {
 const x = s.x * k, y = s.y * k, w = s.w * k, h = s.h * k, b = wd * k;
 c.save();
 if (shape === 'round') {
  c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 + b, h / 2 + b, 0, 0, 7); c.fillStyle = lg(c, x, y - b, x + w, y + h + b, col); c.fill();
  c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2 + b * 0.45, h / 2 + b * 0.45, 0, 0, 7); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = Math.max(1, b * 0.12); c.stroke();
 } else {
  rr(c, x - b, y - b, w + 2 * b, h + 2 * b, Math.min(w, h) * (r2 || 0.12) + b); c.fillStyle = lg(c, x, y - b, x + w * 0.3, y + h + b, col); c.fill();
  rr(c, x - b * 0.4, y - b * 0.4, w + b * 0.8, h + b * 0.8, Math.min(w, h) * (r2 || 0.12) + b * 0.4); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = Math.max(1, b * 0.12); c.stroke();
 }
 c.restore();
}
function legs(c, k, x1, x2, y, h, col, splay) {
 c.fillStyle = lg(c, 0, y * k, 0, (y + h) * k, [[0, sh(col, 0.1)], [1, sh(col, -0.3)]]);
 for (const [x, d] of [[x1, -1], [x2, 1]]) { c.beginPath(); c.moveTo((x - 1.4) * k, y * k); c.lineTo((x + 1.4) * k, y * k); c.lineTo((x + 0.6 + d * (splay || 1.5)) * k, (y + h) * k); c.lineTo((x - 0.4 + d * (splay || 1.5)) * k, (y + h) * k); c.closePath(); c.fill(); }
 c.fillStyle = '#d9c08a'; for (const [x, d] of [[x1, -1], [x2, 1]]) c.fillRect((x - 0.5 + d * (splay || 1.5)) * k, (y + h - 1.2) * k, 1.2 * k, 1.2 * k);
}
function fret(c, cx, cy, R, n, col, k) { // sunburst fretwork
 c.save(); c.translate(cx, cy); c.fillStyle = col;
 for (let i = 0; i < n; i++) { c.rotate(Math.PI * 2 / n); c.beginPath(); c.moveTo(R * 0.16, -R * 0.03); c.lineTo(R * 0.95, -R * 0.075); c.lineTo(R * 0.95, R * 0.075); c.lineTo(R * 0.16, R * 0.03); c.closePath(); c.fill(); }
 c.beginPath(); c.arc(0, 0, R * 0.17, 0, 7); c.fill(); c.restore();
}
function cone(c, cx, cy, r, x, col) { // a visible driver; x = excursion −1…1
 c.save(); c.translate(cx, cy);
 c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(0, 0, r * 1.08, 0, 7); c.fill();
 c.fillStyle = rg(c, -r * 0.2 - x * r * 0.05, -r * 0.25 - x * r * 0.05, r * 0.1, 0, 0, r, [[0, sh(col, 0.25)], [0.6, col], [1, sh(col, -0.45)]]); c.beginPath(); c.arc(0, 0, r * 0.93, 0, 7); c.fill();
 c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = Math.max(1, r * 0.06); c.beginPath(); c.arc(0, 0, r * 0.97, 0, 7); c.stroke();
 const d = r * 0.32 * (1 + x * 0.08);
 c.fillStyle = rg(c, -d * 0.3, -d * 0.4, d * 0.1, 0, 0, d, [[0, sh(col, 0.45)], [1, sh(col, -0.3)]]); c.beginPath(); c.arc(0, 0, d, 0, 7); c.fill();
 c.restore();
}
function dome(c, cx, cy, r) { c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(cx, cy, r * 1.5, 0, 7); c.fill(); c.fillStyle = rg(c, cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r, [[0, '#9a9a9a'], [1, '#202020']]); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); }
function plate(c, x, y, w, h, t, k) { rr(c, x, y, w, h, h * 0.25); c.fillStyle = lg(c, x, y, x, y + h, [[0, '#f3e1a6'], [0.5, '#b8964a'], [1, '#e6cc84']]); c.fill(); txt(c, t, x + w / 2, y + h / 2 + 0.5, h * 0.62, '#3a2a10', '800', 'center', h * 0.08); }

/* ---------------- television sets ---------------- */
// std: lines, field, il (interlace), mech, col (0 none, 1 PAL, 2 NTSC), rx (0 B&W, 1 notch, 2 comb), pos, mod (0 FM, 1 AM), dev, tau, bwA, lineHz
const M = [];
M.push({ id: 't30', y: 1930, n: 'Televisor', d: 'Nipkow-Scheibe · 30 Zeilen · Neonlampe', W: 46, H: 38, stand: 'table',
 scr: { x: 22, y: 5, w: 19, h: 19, shape: 'lens', asp: 1 },
 std: { lines: 30, SW: 256, field: 12.5, il: 0, mech: 1, col: 0, rx: 0, pos: 1, mod: 1, bwA: 4500, ifBw: 4500, lineHz: 0, bw: 1, hb: 0.02, vb: 0.04 },
 tube: { mono: 1, phos: [1.0, 0.36, 0.11], flick: 0.45, grain: 0 },
 snd: { amp: 0, sysI: 0, nfb: 0.05, fade: 0.25, qrm: 0.12, visX: 0.12, motor: 1, crt: 0, deg: 0, clickT: 0, warm: 6, depth: 0.7, hum: 0.5, buzz: 0 },
 pre: { sharp: 0.3, bri: 0.55, con: 0.7, glare: 0.18 },
 ctl: [['pwr', 3.5, 28, 5, 6, 'tg', 'NETZ'], ['k', 'mot', 13.5, 31, 4.4, 'bk', 'MOTOR'], ['k', 'mph', 21, 31, 3.2, 'bk', 'BILDLAGE'], ['k', 'vol', 33, 31, 4.4, 'bk', 'TON'], ['sel', 41, 31, 3.4, 'bk', 'WAHL']],
 draw(c, k) {
  const W = 46 * k, H = 38 * k;
  c.save(); c.beginPath(); c.moveTo(0, H); c.lineTo(0, 9 * k); c.quadraticCurveTo(0, 0, 9 * k, 0); c.lineTo(W - 9 * k, 0); c.quadraticCurveTo(W, 0, W, 9 * k); c.lineTo(W, H); c.closePath(); c.clip();
  c.fillStyle = lg(c, 0, 0, W, H, [[0, '#4a3020'], [0.5, '#2e1d12'], [1, '#1d120b']]); c.fillRect(0, 0, W, H);
  const R = rnd(11); c.globalAlpha = 0.25; for (let i = 0; i < 900; i++) { c.fillStyle = R() < 0.5 ? '#000' : '#6a4630'; c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); } c.globalAlpha = 1;
  gloss(c, 0, 0, W, H, 9 * k, 0.16); c.restore();
  c.fillStyle = '#120b07'; c.fillRect(0, 26 * k, W, 0.6 * k); c.fillStyle = 'rgba(255,220,180,0.12)'; c.fillRect(0, 26.6 * k, W, 0.3 * k);
  // the disc, seen through a slot in the lid, and the motor vents
  c.fillStyle = '#0b0806'; rr(c, 3.5 * k, 6 * k, 15 * k, 15 * k, 2 * k); c.fill();
  holes(c, 4.5 * k, 7 * k, 13 * k, 13 * k, 1.5 * k, 0.42 * k, '#2c2017', true);
  plate(c, 4 * k, 22.5 * k, 14 * k, 2.2 * k, 'TELEVISOR', k);
  // chrome ring around the lens
  const cx = 31.5 * k, cy = 14.5 * k, r = 9.5 * k;
  c.lineWidth = 2.2 * k; c.strokeStyle = lg(c, cx - r, cy - r, cx + r, cy + r, [[0, '#f4f4f4'], [0.4, '#8d9096'], [0.7, '#e6e8ea'], [1, '#55585c']]); c.beginPath(); c.arc(cx, cy, r + 1.1 * k, 0, 7); c.stroke();
  for (const [x, l] of [[13.5, 'MOTOR'], [21, 'BILDLAGE'], [33, 'TON'], [41, 'WAHL'], [3.5, 'NETZ']]) txt(c, l, x * k, 35.5 * k, Math.max(7, 1.05 * k), 'rgba(240,220,190,0.75)', '700', 'center', 0.6);
 } });
M.push({ id: 't38', y: 1938, n: 'Spiegeldeckel', d: '441 Zeilen · Bild über den Spiegel', W: 60, H: 104, stand: 'floor',
 scr: { x: 10, y: 3, w: 40, h: 30, shape: 'mirror', rr: 0.06 },
 std: { lines: 441, SW: 560, field: 50, il: 1, mech: 0, col: 0, rx: 0, pos: 1, mod: 1, bwA: 7000, ifBw: 7000, lineHz: 11025, bw: 1.5, hb: 0.18, vb: 0.08 },
 tube: { mono: 1, phos: [0.86, 1.0, 0.92], curv: 0.75, focus: 0.45, bloom: 0.55, grain: 1, ion: 0.15 },
 snd: { amp: 1, sysI: 3, nfb: 0.12, fade: 0, qrm: 0, crt: 1, deg: 0, clickT: 0, warm: 9, depth: 0.8 },
 pre: { sharp: 0.35, pers: 0.25, halo: 0.6 },
 ctl: [['k', 'vol', 12, 84, 5, 'bk', 'pw'], ['k', 'con', 24, 84, 4, 'bk'], ['k', 'bri', 36, 84, 4, 'bk'], ['sel', 48, 84, 5, 'bk']],
 draw(c, k) {
  const W = 60 * k;
  // open lid with mirror
  const poly = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.closePath(); };
  poly([[6, 0], [54, 0], [56, 36.5], [4, 36.5]]); c.fillStyle = '#3b2212'; c.fill();
  c.save(); poly([[6.4, 0.4], [53.6, 0.4], [55.4, 36], [4.6, 36]]); c.clip(); wood(c, 4 * k, 0, 52 * k, 36.5 * k, '#6b3f1f', '#2a1206', 21, false); c.restore();
  poly([[9.6, 1.4], [50.4, 1.4], [52, 34.6], [8, 34.6]]); c.fillStyle = lg(c, 8 * k, 1.5 * k, 52 * k, 34 * k, [[0, '#4a5258'], [0.5, '#1d2226'], [1, '#3a4146']]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 0.3 * k; c.stroke();
  // hinges and stay
  c.fillStyle = '#b89a5a'; c.fillRect(7 * k, 35.5 * k, 4 * k, 1.4 * k); c.fillRect(49 * k, 35.5 * k, 4 * k, 1.4 * k);
  c.strokeStyle = '#a8a8a8'; c.lineWidth = 0.5 * k; c.beginPath(); c.moveTo(54.5 * k, 8 * k); c.lineTo(56.5 * k, 40 * k); c.stroke();
  // cabinet
  c.fillStyle = '#2a170b'; c.fillRect(0, 36.5 * k, W, 67.5 * k);
  wood(c, 0.8 * k, 37 * k, W - 1.6 * k, 63 * k, '#7a4620', '#2a1206', 5, true);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 37 * k, W, 1.4 * k);
  // grille: cloth behind vertical bars
  cloth(c, 12 * k, 44 * k, 36 * k, 30 * k, 2 * k, '#b69c6c', k);
  c.fillStyle = lg(c, 0, 0, W, 0, [[0, '#4f2a10'], [0.5, '#8a5428'], [1, '#4f2a10']]);
  for (let i = 0; i < 7; i++) c.fillRect((14 + i * 5.2) * k, 44 * k, 1.6 * k, 30 * k);
  edge(c, 12 * k, 44 * k, 36 * k, 30 * k, 2 * k, 1.5);
  c.fillStyle = '#2a170b'; c.fillRect(0, 100 * k, W, 4 * k);
  txt(c, 'EINHEIT', 30 * k, 40.8 * k, 1.5 * k, 'rgba(255,230,190,0.55)', '700', 'center', 2);
 } });
M.push({ id: 't49', y: 1949, n: 'Bullauge', d: 'Runde Röhre · 525 Zeilen · Ionenfleck', W: 56, H: 52, stand: 'table',
 scr: { x: 12, y: 4, w: 32, h: 32, shape: 'round', asp: 1 },
 std: { lines: 525, SW: 640, field: 60, il: 1, mech: 0, col: 0, rx: 0, pos: 0, mod: 0, dev: 25000, tau: 75e-6, lineHz: 15750, bw: 1.15, hb: 0.17, vb: 0.075 },
 tube: { mono: 1, phos: [0.84, 0.94, 1.08], curv: 0.9, focus: 0.55, bloom: 0.45, grain: 0.8, ion: 0.55 },
 snd: { amp: 1, sysI: 2, nfb: 0.2, crt: 1, deg: 0, clickT: 0, warm: 7 },
 pre: { fmt: 1 },
 ctl: [['k', 'vol', 8, 46, 4, 'cr', 'pw'], ['k', 'con', 16, 46, 3.4, 'cr'], ['sel', 40, 46, 4.6, 'cr'], ['k', 'tune', 48, 46, 3.4, 'cr']],
 draw(c, k) {
  const W = 56 * k, H = 52 * k;
  rr(c, 0, 0, W, H, 2.5 * k); c.fillStyle = '#3a1a0c'; c.fill();
  c.save(); rr(c, 0, 0, W, H, 2.5 * k); c.clip(); wood(c, 0, 0, W, H, '#6e2e14', '#260b02', 31, false); c.restore();
  gloss(c, 0, 0, W, H, 2.5 * k, 0.12); edge(c, 0, 0, W, H, 2.5 * k);
  bezel(c, k, this.scr, 'round', [[0, '#fff1b8'], [0.35, '#b38a3c'], [0.6, '#f7dc8a'], [1, '#6e5220']], 2.2);
  cloth(c, 6 * k, 38.5 * k, 44 * k, 3.6 * k, 0.6 * k, '#c8b48a', k);
  c.fillStyle = '#d6b56a'; for (let i = 0; i < 3; i++) c.fillRect(6 * k, (39.1 + i * 1.2) * k, 44 * k, 0.32 * k);
  txt(c, 'Vista', 28 * k, 49.8 * k, 1.5 * k, '#e9cf8a', 'italic 700', 'center');
  for (const [x, l] of [[8, 'AUS·LAUT'], [16, 'KONTRAST'], [40, 'KANAL'], [48, 'FEIN']]) txt(c, l, x * k, 49.9 * k, Math.max(6, 0.85 * k), 'rgba(240,220,190,0.6)', '600', 'center', 0.4);
 } });
M.push({ id: 't50', y: 1950, n: 'Haute Définition', d: '819 Zeilen · gestochen scharf', W: 56, H: 48, stand: 'table',
 scr: { x: 4.5, y: 5, w: 35, h: 26.25, shape: 'rect', rr: 0.14 },
 std: { lines: 819, SW: 1024, field: 50, il: 1, mech: 0, col: 0, rx: 0, pos: 1, mod: 1, bwA: 9000, ifBw: 9000, lineHz: 20475, bw: 0.72, hb: 0.18, vb: 0.065 },
 tube: { mono: 1, phos: [0.95, 1.0, 1.02], curv: 0.8, focus: 0.85, bloom: 0.35, grain: 0.6 },
 snd: { amp: 1, sysI: 3, nfb: 0.25, crt: 1, deg: 0, clickT: 0, warm: 7, depth: 0.85 },
 pre: { sharp: 0.55 },
 ctl: [['k', 'vol', 10, 41.5, 3.8, 'iv', 'pw'], ['k', 'bri', 19, 41.5, 3.4, 'iv'], ['k', 'con', 28, 41.5, 3.4, 'iv'], ['sel', 37, 41.5, 3.8, 'iv'], ['k', 'tune', 46, 41.5, 3.4, 'iv']],
 draw(c, k) {
  const W = 56 * k, H = 48 * k;
  rr(c, 0, 0, W, H, 5 * k); c.fillStyle = '#c69a5a'; c.fill();
  c.save(); rr(c, 0, 0, W, H, 5 * k); c.clip(); wood(c, 0, 0, W, H, '#d8ab68', '#8a5a26', 41, false); c.restore();
  gloss(c, 0, 0, W, H, 5 * k, 0.2); edge(c, 0, 0, W, H, 5 * k);
  bezel(c, k, this.scr, 'rect', [[0, '#2a2522'], [1, '#0d0b0a']], 1.6, 0.14);
  cloth(c, 42 * k, 5 * k, 10 * k, 26.25 * k, 1.5 * k, '#e7dcc4', k);
  c.fillStyle = '#b38a4c'; for (let i = 0; i < 6; i++) c.fillRect(42 * k, (7.5 + i * 4.3) * k, 10 * k, 0.45 * k);
  c.fillStyle = 'rgba(70,40,10,0.5)'; rr(c, 3 * k, 36 * k, 50 * k, 11 * k, 2 * k); c.fill();
  serif(c, 'Télé·819', 47 * k, 34 * k, 1.5 * k, '#5a3410', true);
 } });
M.push({ id: 't53', y: 1953, n: 'Krönung', d: 'Bakelit · 405 Zeilen · pfeift', W: 40, H: 44, stand: 'table',
 scr: { x: 7, y: 4.5, w: 26, h: 19.5, shape: 'rect', rr: 0.2 },
 std: { lines: 405, SW: 480, field: 50, il: 1, mech: 0, col: 0, rx: 0, pos: 1, mod: 1, bwA: 6000, ifBw: 6000, lineHz: 10125, bw: 2.0, hb: 0.18, vb: 0.08 },
 tube: { mono: 1, phos: [0.9, 0.98, 1.06], curv: 0.95, focus: 0.5, bloom: 0.5, grain: 1, ion: 0.12 },
 snd: { amp: 1, sysI: 4, nfb: 0.12, crt: 1, deg: 0, clickT: 0, warm: 8, depth: 0.8 },
 pre: { whine: 0.6, sharp: 0.4 },
 ctl: [['k', 'vol', 8, 39.5, 3.6, 'bk', 'pw'], ['k', 'con', 16, 39.5, 3, 'bk'], ['k', 'bri', 24, 39.5, 3, 'bk'], ['sel', 32, 39.5, 3.6, 'bk']],
 draw(c, k) {
  const W = 40 * k, H = 44 * k;
  rr(c, 0, 0, W, H, 4 * k); c.fillStyle = lg(c, 0, 0, W, H, [[0, '#5b3218'], [0.5, '#3a1d0c'], [1, '#2a1306']]); c.fill();
  c.save(); rr(c, 0, 0, W, H, 4 * k); c.clip(); const R = rnd(5); c.globalAlpha = 0.18; for (let i = 0; i < 260; i++) { c.fillStyle = R() < 0.5 ? '#7a4520' : '#1c0b03'; c.beginPath(); c.ellipse(R() * W, R() * H, (1 + R() * 4) * k * 0.3, (0.5 + R() * 2) * k * 0.3, R() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; c.restore();
  gloss(c, 0, 0, W, H, 4 * k, 0.3); edge(c, 0, 0, W, H, 4 * k);
  bezel(c, k, this.scr, 'rect', [[0, '#f1e4c2'], [0.5, '#cbb27a'], [1, '#e9d7a8']], 1.4, 0.2);
  fret(c, 20 * k, 30.5 * k, 5.5 * k, 22, '#160903', k);
  c.strokeStyle = 'rgba(255,220,170,0.2)'; c.lineWidth = 0.3 * k; c.beginPath(); c.arc(20 * k, 30.5 * k, 5.8 * k, 0, 7); c.stroke();
 } });
M.push({ id: 't58', y: 1958, n: 'Schwenkkopf', d: 'Bildschirm auf dem Hals · 525 Zeilen', W: 56, H: 64, stand: 'table',
 scr: { x: 10, y: 4.5, w: 36, h: 27, shape: 'rect', rr: 0.2 },
 std: { lines: 525, SW: 640, field: 60, il: 1, mech: 0, col: 0, rx: 0, pos: 0, mod: 0, dev: 25000, tau: 75e-6, lineHz: 15750, bw: 1.1, hb: 0.17, vb: 0.075 },
 tube: { mono: 1, phos: [0.88, 0.96, 1.08], curv: 1, focus: 0.6, bloom: 0.42, grain: 0.7 },
 snd: { amp: 1, sysI: 5, nfb: 0.25, crt: 1, deg: 0, clickT: 1, warm: 6 },
 pre: {},
 ctl: [['k', 'vol', 10, 54.5, 3.6, 'gd', 'pw'], ['k', 'bri', 18, 54.5, 3, 'gd'], ['sel', 38, 54.5, 3.8, 'gd'], ['k', 'tune', 46, 54.5, 3, 'gd']],
 draw(c, k) {
  const W = 56 * k;
  // base cabinet
  rr(c, 3 * k, 46 * k, 50 * k, 18 * k, 2 * k); c.fillStyle = '#2b2b2b'; c.fill();
  c.save(); rr(c, 3 * k, 46 * k, 50 * k, 18 * k, 2 * k); c.clip(); wood(c, 3 * k, 46 * k, 50 * k, 18 * k, '#5b3018', '#200a02', 9, false); c.restore();
  gloss(c, 3 * k, 46 * k, 50 * k, 18 * k, 2 * k, 0.12);
  slots(c, 22 * k, 50 * k, 12 * k, 9 * k, 6, true, '#120804');
  c.fillStyle = '#d8b86c'; c.fillRect(3 * k, 46 * k, 50 * k, 0.6 * k);
  // neck
  c.fillStyle = lg(c, 24 * k, 0, 32 * k, 0, [[0, '#6c6c6c'], [0.35, '#f2f2f2'], [0.7, '#9a9a9a'], [1, '#4a4a4a']]); c.fillRect(25.5 * k, 34 * k, 5 * k, 12.5 * k);
  c.fillStyle = '#3a3a3a'; c.beginPath(); c.ellipse(28 * k, 46.2 * k, 6 * k, 1.2 * k, 0, 0, 7); c.fill();
  // head
  rr(c, 4 * k, 0, 48 * k, 36 * k, 7 * k); c.fillStyle = lg(c, 0, 0, W, 36 * k, [[0, '#d7d1c4'], [0.5, '#a8a294'], [1, '#6e695e']]); c.fill();
  gloss(c, 4 * k, 0, 48 * k, 36 * k, 7 * k, 0.35); edge(c, 4 * k, 0, 48 * k, 36 * k, 7 * k, 2);
  bezel(c, k, this.scr, 'rect', [[0, '#f7e3a6'], [0.4, '#b38a3c'], [1, '#f2d791']], 1.6, 0.2);
  txt(c, 'ORBIT', 28 * k, 34.2 * k, 1.2 * k, '#4a3a18', '800', 'center', 3);
 } });
M.push({ id: 't64', y: 1964, n: 'Rotkoffer', d: 'Transistor-Koffer · 625 Zeilen', W: 34, H: 36, stand: 'table',
 scr: { x: 5.5, y: 11, w: 20, h: 15, shape: 'rect', rr: 0.16 },
 std: { lines: 625, SW: 640, field: 50, il: 1, mech: 0, col: 0, rx: 0, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 1.25, hb: 0.18, vb: 0.08 },
 tube: { mono: 1, phos: [0.86, 0.95, 1.12], curv: 0.9, focus: 0.55, bloom: 0.35, grain: 0.6 },
 snd: { amp: 3, sysI: 6, nfb: 0.4, crt: 1, deg: 0, clickT: 1, warm: 1.5 },
 pre: {},
 ctl: [['k', 'vol', 29.5, 14, 2.6, 'bl', 'pw'], ['sel', 29.5, 20, 2.8, 'bl'], ['k', 'bri', 29.5, 26, 2.2, 'bl']],
 draw(c, k) {
  // handle
  c.strokeStyle = lg(c, 0, 0, 34 * k, 0, [[0, '#666'], [0.4, '#f4f4f4'], [1, '#777']]); c.lineWidth = 1.2 * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(6 * k, 8 * k); c.lineTo(9 * k, 1 * k); c.lineTo(25 * k, 1 * k); c.lineTo(28 * k, 8 * k); c.stroke();
  // trapezoid body leaning back
  c.beginPath(); c.moveTo(2 * k, 7.5 * k); c.lineTo(32 * k, 7.5 * k); c.lineTo(34 * k, 36 * k); c.lineTo(0, 36 * k); c.closePath();
  c.fillStyle = lg(c, 0, 7 * k, 34 * k, 36 * k, [[0, '#e0473a'], [0.6, '#b32418'], [1, '#7a140c']]); c.fill();
  c.save(); c.clip(); c.fillStyle = lg(c, 0, 7 * k, 0, 20 * k, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 7 * k, 34 * k, 13 * k); c.restore();
  // screen hood
  rr(c, 3.5 * k, 9.5 * k, 24 * k, 18.5 * k, 1.5 * k); c.fillStyle = '#d9d9d6'; c.fill(); edge(c, 3.5 * k, 9.5 * k, 24 * k, 18.5 * k, 1.5 * k);
  holes(c, 5 * k, 29.5 * k, 22 * k, 5 * k, 1.1 * k, 0.32 * k, '#3a0a05');
  txt(c, 'algol', 30 * k, 33.5 * k, 1.1 * k, '#fff', '600', 'center', 0.5);
 } });
M.push({ id: 't67', y: 1967, n: 'Farbtruhe', d: 'erstes PAL · Lochmaske · Röhrenendstufe', W: 110, H: 94, stand: 'floor',
 scr: { x: 7, y: 6, w: 52, h: 39, shape: 'rect', rr: 0.12 },
 std: { lines: 625, SW: 720, field: 50, il: 1, mech: 0, col: 1, rx: 1, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 1.0, hb: 0.18, vb: 0.08 },
 tube: { mono: 0, mask: 0, pitch: 0.55, curv: 0.75, focus: 0.55, bloom: 0.45, conv: 0.45, temp: 0.25 },
 snd: { amp: 1, sysI: 3, nfb: 0.3, crt: 1, deg: 1, clickT: 0, warm: 8 },
 pre: { sat: 0.6 },
 ctl: [['k', 'vol', 71, 55, 4.6, 'ch'], ['k', 'bri', 80, 55, 4.6, 'ch'], ['k', 'con', 89, 55, 4.6, 'ch'], ['k', 'sat', 98, 55, 4.6, 'ch'], ['keys', 68, 63, 31, 6, 'iv'], ['pwr', 100.5, 63, 5, 6, 'pu']],
 draw(c, k) {
  const W = 110 * k;
  c.fillStyle = '#2a1608'; c.fillRect(0, 0, W, 78 * k);
  wood(c, 0.6 * k, 0.6 * k, W - 1.2 * k, 76.8 * k, '#6d3c1a', '#230d02', 77, false);
  gloss(c, 0, 0, W, 78 * k, 0.8 * k, 0.1);
  bezel(c, k, this.scr, 'rect', [[0, '#2b2b2b'], [1, '#0b0b0b']], 2.2, 0.12);
  cloth(c, 66 * k, 6 * k, 38 * k, 39 * k, 1 * k, '#5a4a38', k);
  c.fillStyle = 'rgba(0,0,0,0.25)'; rr(c, 65 * k, 49 * k, 40 * k, 22 * k, 1.5 * k); c.fill();
  c.fillStyle = lg(c, 0, 50 * k, 0, 70 * k, [[0, '#1d1d1d'], [1, '#090909']]); rr(c, 65.5 * k, 49.5 * k, 39 * k, 21 * k, 1.3 * k); c.fill();
  c.fillStyle = '#c9c9c9'; c.fillRect(0, 71.5 * k, W, 0.6 * k);
  txt(c, 'COLOR', 33 * k, 50.5 * k, 2 * k, 'rgba(255,240,210,0.65)', '800', 'center', 6);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 76 * k, W, 2 * k);
  legs(c, k, 8, 102, 78, 16, '#4a2a12', 2);
 } });
M.push({ id: 't69', y: 1969, n: 'Streifen', d: 'Streifenmaske · NTSC · Dämpfungsdraht', W: 42, H: 34, stand: 'table',
 scr: { x: 3, y: 3.5, w: 27, h: 20.25, shape: 'rect', rr: 0.08 },
 std: { lines: 525, SW: 640, field: 60, il: 1, mech: 0, col: 2, rx: 1, pos: 0, mod: 0, dev: 25000, tau: 75e-6, lineHz: 15750, bw: 1.15, hb: 0.17, vb: 0.075 },
 tube: { mono: 0, mask: 2, pitch: 0.3, curv: 0.4, focus: 0.75, bloom: 0.3, conv: 0.2, temp: 0.75, damp: 1 },
 snd: { amp: 3, sysI: 5, nfb: 0.4, crt: 1, deg: 1, clickT: 1, warm: 2 },
 pre: { tint: 0.1 },
 ctl: [['k', 'vol', 36, 7, 3, 'sl', 'pw'], ['k', 'tint', 36, 13, 2.6, 'sl'], ['k', 'sat', 36, 19, 2.6, 'sl'], ['sel', 36, 26, 3.2, 'sl']],
 draw(c, k) {
  const W = 42 * k, H = 34 * k;
  rr(c, 0, 0, W, H, 1.2 * k); c.fillStyle = '#2b1a0e'; c.fill();
  c.save(); rr(c, 0, 0, W, H, 1.2 * k); c.clip(); wood(c, 0, 0, W, H, '#5a341a', '#1c0a02', 17, false);
  c.fillStyle = lg(c, 0, 0, 0, H, [[0, '#d9dbdd'], [0.5, '#a9adb1'], [1, '#c8cbce']]); rr(c, 1.2 * k, 1.2 * k, W - 2.4 * k, H - 2.4 * k, 0.6 * k); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 0.5; for (let y = 1.2 * k; y < H; y += 2) { c.beginPath(); c.moveTo(1.2 * k, y); c.lineTo(W - 1.2 * k, y); c.stroke(); }
  c.restore();
  bezel(c, k, this.scr, 'rect', [[0, '#1d1d1d'], [1, '#0a0a0a']], 1.1, 0.08);
  slots(c, 4 * k, 26.5 * k, 25 * k, 5 * k, 5, true, '#2a2c2e', 0.5);
  txt(c, 'STRIPE·COLOR', 16.5 * k, 32.4 * k, 0.9 * k, '#3a3d40', '800', 'center', 1);
 } });
M.push({ id: 't70', y: 1970, n: 'Sphäre', d: 'Kugelfernseher · schwarzweiß', W: 34, H: 46, stand: 'floor',
 scr: { x: 8, y: 8.5, w: 18, h: 13.5, shape: 'rect', rr: 0.3 },
 std: { lines: 625, SW: 640, field: 50, il: 1, mech: 0, col: 1, rx: 0, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 1.2, hb: 0.18, vb: 0.08, dots: 0.55 },
 tube: { mono: 1, phos: [0.9, 0.97, 1.08], curv: 1, focus: 0.55, bloom: 0.4, grain: 0.5 },
 snd: { amp: 3, sysI: 6, nfb: 0.45, crt: 1, deg: 0, clickT: 1, warm: 1.5 },
 pre: {},
 ctl: [['k', 'vol', 12.5, 3.4, 2.2, 'wh', 'pw'], ['sel', 21.5, 3.4, 2.2, 'wh']],
 draw(c, k) {
  // stand
  c.fillStyle = lg(c, 0, 0, 34 * k, 0, [[0, '#777'], [0.45, '#f1f1f1'], [1, '#666']]); c.fillRect(15.6 * k, 30 * k, 2.8 * k, 13 * k);
  c.beginPath(); c.ellipse(17 * k, 44 * k, 9 * k, 1.8 * k, 0, 0, 7); c.fillStyle = lg(c, 0, 42 * k, 0, 46 * k, [[0, '#f5f5f2'], [1, '#9c9c98']]); c.fill();
  // sphere
  const cx = 17 * k, cy = 15.5 * k, R = 15 * k;
  c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = rg(c, cx - R * 0.4, cy - R * 0.45, R * 0.05, cx, cy, R, [[0, '#ffffff'], [0.55, '#e9e8e2'], [0.85, '#bdbcb4'], [1, '#8f8e88']]); c.fill();
  // visor
  c.save(); c.beginPath(); c.ellipse(cx, cy + 0.2 * k, 11.5 * k, 9.8 * k, 0, 0, 7); c.fillStyle = '#111'; c.fill(); c.restore();
  c.beginPath(); c.ellipse(cx, cy + 0.2 * k, 11.5 * k, 9.8 * k, 0, 0, 7); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.4 * k; c.stroke();
  holes(c, 25 * k, 22 * k, 5 * k, 5 * k, 1 * k, 0.28 * k, '#7d7c76', true);
  c.beginPath(); c.arc(cx - R * 0.45, cy - R * 0.55, R * 0.12, 0, 7); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fill();
 } });
M.push({ id: 't75', y: 1975, n: 'Nussbaum', d: 'Schlitzmaske · Prägeband-Tasten', W: 72, H: 54, stand: 'table',
 scr: { x: 5, y: 5, w: 46, h: 34.5, shape: 'rect', rr: 0.1 },
 std: { lines: 625, SW: 720, field: 50, il: 1, mech: 0, col: 1, rx: 1, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 1.0, hb: 0.18, vb: 0.08 },
 tube: { mono: 0, mask: 1, pitch: 0.4, curv: 0.5, focus: 0.7, bloom: 0.4, conv: 0.25, temp: 0.35 },
 snd: { amp: 1, sysI: 2, nfb: 0.35, crt: 1, deg: 1, clickT: 1, warm: 4 },
 pre: {},
 ctl: [['k', 'vol', 58, 35, 4, 'ch'], ['k', 'klang', 65.5, 35, 4, 'ch'], ['k', 'bri', 58, 43, 4, 'ch'], ['k', 'con', 65.5, 43, 4, 'ch'], ['k', 'sat', 61.75, 50, 3.4, 'ch'], ['keys', 6, 44.5, 28, 6, 'iv', 'dymo'], ['pwr', 42, 44.5, 7, 6, 'pu']],
 draw(c, k) {
  const W = 72 * k, H = 54 * k;
  rr(c, 0, 0, W, H, 3 * k); c.fillStyle = '#4a2612'; c.fill();
  c.save(); rr(c, 0, 0, W, H, 3 * k); c.clip(); wood(c, 0, 0, W, H, '#6e3a1c', '#2a0e02', 75, false); c.restore();
  gloss(c, 0, 0, W, H, 3 * k, 0.15); edge(c, 0, 0, W, H, 3 * k);
  bezel(c, k, this.scr, 'rect', [[0, '#1d1a16'], [1, '#0d0c0a']], 1.6, 0.1);
  cloth(c, 54 * k, 5 * k, 15 * k, 25 * k, 1.5 * k, '#2b231c', k);
  slots(c, 54 * k, 5 * k, 15 * k, 25 * k, 5, false, 'rgba(0,0,0,0.25)', 0.6);
 } });
M.push({ id: 't82', y: 1982, n: 'Flachmann', d: 'Taschenfernseher · flache Seitenröhre · Fresnel-Linse', W: 15, H: 9.5, stand: 'table',
 scr: { x: 1.2, y: 1.7, w: 7.2, h: 5.4, shape: 'rect', rr: 0.08 },
 std: { lines: 625, SW: 420, field: 50, il: 1, mech: 0, col: 1, rx: 0, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 1.6, hb: 0.18, vb: 0.08, dots: 0.25 },
 tube: { mono: 1, phos: [0.84, 0.95, 1.1], curv: 0.05, focus: 0.45, bloom: 0.35, grain: 0.4, fres: 1, key: 0.05 },
 snd: { amp: 4, sysI: 8, nfb: 0.5, crt: 1, deg: 0, clickT: 2, warm: 0.6 },
 pre: { glare: 0.35 },
 ctl: [['k', 'vol', 13.6, 3.4, 1.9, 'tw', 'pw'], ['k', 'tune', 13.6, 7, 1.9, 'tw'], ['sel', 11, 8.2, 1.4, 'tw']],
 draw(c, k) {
  const W = 15 * k, H = 9.5 * k;
  rr(c, 0, 0, W, H, 0.9 * k); c.fillStyle = lg(c, 0, 0, 0, H, [[0, '#3a3c40'], [1, '#121315']]); c.fill();
  gloss(c, 0, 0, W, H, 0.9 * k, 0.25); edge(c, 0, 0, W, H, 0.9 * k);
  c.fillStyle = '#060606'; rr(c, 0.8 * k, 1.3 * k, 8 * k, 6.2 * k, 0.5 * k); c.fill();
  holes(c, 9.2 * k, 1.4 * k, 3.2 * k, 4.4 * k, 0.55 * k, 0.15 * k, '#050505');
  txt(c, 'POCKET·TV', 4.8 * k, 8.4 * k, 0.55 * k, '#c8ccd2', '700', 'center', 1.2);
  c.fillStyle = '#c33'; c.fillRect(9.4 * k, 6.6 * k, 0.6 * k, 0.25 * k);
 } });
M.push({ id: 't88', y: 1988, n: 'Stereo 88', d: 'Fernbedienung · Videotext · Zweikanalton', W: 76, H: 56, stand: 'table',
 scr: { x: 11, y: 4, w: 50, h: 37.5, shape: 'rect', rr: 0.06 },
 std: { lines: 625, SW: 720, field: 50, il: 1, mech: 0, col: 1, rx: 1, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 0.95, hb: 0.18, vb: 0.08 },
 tube: { mono: 0, mask: 1, pitch: 0.3, curv: 0.3, focus: 0.75, bloom: 0.32, conv: 0.15, temp: 0.5 },
 snd: { amp: 4, sysI: 10, nfb: 0.5, crt: 1, deg: 1, clickT: 2, warm: 1, stereo: 1 },
 pre: { klang: 0.8 },
 remote: 1, osd: 'g', txt: 1,
 ctl: [['pwr', 3, 46, 5.5, 5, 'bk2'], ['led', 10.5, 48.5, 0.9], ['pm', 52, 46.5, 9, 4], ['vm', 63, 46.5, 9, 4]],
 draw(c, k) {
  const W = 76 * k, H = 56 * k;
  rr(c, 0, 0, W, H, 1.2 * k); c.fillStyle = '#141414'; c.fill();
  c.save(); rr(c, 0, 0, W, H, 1.2 * k); c.clip(); wood(c, 0, 0, W, H, '#232120', '#050505', 88, false); c.restore();
  gloss(c, 0, 0, W, H, 1.2 * k, 0.08); edge(c, 0, 0, W, H, 1.2 * k);
  bezel(c, k, this.scr, 'rect', [[0, '#2a2a2a'], [1, '#101010']], 1.4, 0.06);
  for (const x of [2, 64]) { holes(c, x * k, 6 * k, 8 * k, 33 * k, 0.9 * k, 0.26 * k, '#030303'); }
  c.fillStyle = '#0a0a0a'; rr(c, 1.5 * k, 44 * k, 73 * k, 9.5 * k, 0.8 * k); c.fill();
  txt(c, 'STEREO', 70 * k, 42.6 * k, 0.9 * k, '#cfcfcf', '800', 'right', 1.2); txt(c, 'VIDEOTEXT', 54 * k, 42.6 * k, 0.9 * k, '#cfcfcf', '800', 'right', 1.2);
  txt(c, 'TV·88', 36 * k, 48.8 * k, 1.5 * k, '#d8d8d8', '800', 'center', 2);
 } });
M.push({ id: 't05', y: 2005, n: 'Flat 16:9', d: 'flache Streifenmaske · Kammfilter · 16:9', W: 100, H: 68, stand: 'table',
 scr: { x: 9, y: 5, w: 82, h: 46.125, shape: 'wide', rr: 0.02, asp: 16 / 9 },
 std: { lines: 625, SW: 960, field: 50, il: 1, mech: 0, col: 1, rx: 2, pos: 0, mod: 0, dev: 50000, tau: 50e-6, lineHz: 15625, bw: 0.9, hb: 0.18, vb: 0.08 },
 tube: { mono: 0, mask: 2, pitch: 0.25, curv: 0.04, focus: 0.82, bloom: 0.25, conv: 0.1, temp: 0.65, damp: 2 },
 snd: { amp: 4, sysI: 10, nfb: 0.6, crt: 1, deg: 1, clickT: 2, warm: 1, stereo: 1 },
 pre: { klang: 0.9, fmt: 0 },
 remote: 1, osd: 'b', txt: 1,
 ctl: [['pwr', 88, 61, 5, 2.6, 'sl2'], ['led', 84.5, 62.3, 0.8], ['pm', 11, 60.5, 10, 3.6]],
 draw(c, k) {
  const W = 100 * k, H = 68 * k;
  rr(c, 0, 0, W, 66 * k, 2 * k); c.fillStyle = lg(c, 0, 0, 0, 66 * k, [[0, '#d9dcdf'], [0.5, '#aeb3b8'], [1, '#8a8f94']]); c.fill();
  gloss(c, 0, 0, W, 66 * k, 2 * k, 0.3); edge(c, 0, 0, W, 66 * k, 2 * k);
  c.fillStyle = '#1d1f22'; rr(c, 4 * k, 2.5 * k, 92 * k, 51 * k, 1.2 * k); c.fill();
  bezel(c, k, this.scr, 'rect', [[0, '#2a2d30'], [1, '#141618']], 0.8, 0.02);
  holes(c, 25 * k, 56 * k, 50 * k, 7 * k, 0.8 * k, 0.22 * k, '#45494e');
  txt(c, 'FLAT·DISPLAY', 50 * k, 54.6 * k, 1.1 * k, '#2c3034', '800', 'center', 3);
  c.fillStyle = '#6b7075'; c.fillRect(30 * k, 66 * k, 40 * k, 2 * k);
 } });

M.push({ id: 'tl', y: 2030, n: 'Televisor Λ', d: 'Konzept · Smart TV · Licht nur in deine Pupillen', W: 116, H: 90.5, stand: 'table', tableH: 0.075, neo: 1,
 scr: { x: 3, y: 2, w: 110, h: 61.875, shape: 'neo', rr: 0.008, asp: 16 / 9 },
 std: { lines: 120, SW: 256, field: 50, il: 0, mech: 0, col: 1, rx: 2, pos: 0, mod: 0, dev: 50000, tau: 50e-6, bwA: 15000, lineHz: 0, bw: 1, hb: 0, vb: 0 },
 tube: { mono: 0 },
 snd: { amp: 4, sysI: 15, nfb: 0.7, fade: 0, qrm: 0, visX: 0, motor: 0, crt: 0, deg: 0, clickT: 2, warm: 0.3, depth: 0.9, hum: 0.02, buzz: 0, stereo: 1 },
 pre: { klang: 0.85, sat: 0.6 },
 progn: ['MEDIATHEK', 'STUDIO', 'RAUM 3D', 'TESTBILD', 'FENSTER'],
 keysn: [['home', 'START', '⌂'], ['back', 'ZURÜCK', '‹'], ['pm-', 'PROG −', '−'], ['pm+', 'PROG +', '+']],
 chamber: { x: 30, y: 63.4, w: 56, h: 27 },
 ctl: [['pwr', 37.2, 83.9, 4, 4, 'neo'], ['keys', 43, 84, 20, 3.8, 'neo'], ['oled', 64.4, 83.9, 10.6, 4], ['led', 76.6, 85.9, 0.9], ['k', 'vol', 81.2, 85.9, 4.8, 'neo']],
 draw(c, k) {
  // spine with the light pipe, behind everything
  c.save(); c.translate(28 * k, 24.4 * k);
  c.fillStyle = lg(c, 27.4 * k, 0, 32.6 * k, 0, [[0, '#5d6268'], [0.3, '#c9ced3'], [0.55, '#e9ecef'], [1, '#6b7076']]); rr(c, 27.4 * k, 38 * k, 5.2 * k, 11 * k, 0.8 * k); c.fill();
  c.fillStyle = '#07090b'; c.fillRect(29.3 * k, 38.5 * k, 1.4 * k, 10 * k);
  c.restore();
  // the screen: frameless glass, 16:9, 126 cm across, on a thin aluminium edge
  rr(c, 2.2 * k, 1.2 * k, 111.6 * k, 63.475 * k, 0.9 * k); c.fillStyle = lg(c, 0, 1.2 * k, 0, 64.675 * k, [[0, '#d7dbdf'], [0.5, '#8d9298'], [1, '#c2c7cc']]); c.fill();
  rr(c, 2.6 * k, 1.6 * k, 110.8 * k, 62.675 * k, 0.6 * k); c.fillStyle = '#060708'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = Math.max(1, 0.12 * k); c.beginPath(); c.moveTo(3.4 * k, 1.35 * k); c.lineTo(112.6 * k, 1.35 * k); c.stroke();
  txt(c, 'Λ', 58 * k, 64.27 * k, 0.62 * k, '#2a2e33', '800', 'center', 0);
  c.save(); c.translate(28 * k, 24.4 * k);
  // the puck: aluminium band around the vacuum chamber
  const cx = 30 * k, rx = 27 * k, ry = 27 * 0.23 * k, y0 = 51 * k, y1 = 59 * k;
  c.save(); c.beginPath(); c.moveTo(cx - rx, y0); c.lineTo(cx - rx, y1); c.ellipse(cx, y1, rx, ry, 0, Math.PI, 0, true); c.lineTo(cx + rx, y0); c.ellipse(cx, y0, rx, ry, 0, 0, Math.PI, false); c.closePath();
  c.fillStyle = lg(c, cx - rx, 0, cx + rx, 0, [[0, '#3c4045'], [0.12, '#8a9096'], [0.35, '#d3d7db'], [0.5, '#eef0f2'], [0.68, '#c3c8cd'], [0.9, '#7a8086'], [1, '#33373b']]); c.fill();
  c.clip();
  for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.025)`; c.fillRect(cx - rx, y0 + (i / 46) * (y1 + ry - y0), 2 * rx, (y1 + ry - y0) / 92); }
  c.fillStyle = lg(c, 0, y1 + ry * 0.4, 0, y1 + ry, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.35)']]); c.fillRect(cx - rx, y0, 2 * rx, y1 + ry - y0);
  c.restore();
  // front edge highlight of the lid rim, and the dark well inside the chamber
  c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = Math.max(1, 0.18 * k); c.beginPath(); c.ellipse(cx, y0, rx - 0.1 * k, ry - 0.05 * k, 0, 0.06, Math.PI - 0.06); c.stroke();
  c.beginPath(); c.ellipse(cx, y0, rx - 0.5 * k, ry - 0.3 * k, 0, 0, 7); c.fillStyle = rg(c, cx, y0 + ry * 0.4, rx * 0.1, cx, y0, rx, [[0, '#1d232b'], [0.7, '#0f1318'], [1, '#07090c']]); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = Math.max(1, 0.3 * k); c.beginPath(); c.ellipse(cx, y0, rx - 0.5 * k, ry - 0.3 * k, 0, 0, 7); c.stroke();
  // laser module under the back of the disc
  c.fillStyle = '#20252c'; rr(c, 27.6 * k, 45.6 * k, 4.8 * k, 1.6 * k, 0.4 * k); c.fill();
  // small print on the band
  txt(c, 'Λ · PUPILLENSTRAHL · VAKUUM', 30 * k, 64.1 * k, 0.62 * k, 'rgba(40,44,50,0.55)', '700', 'center', 0.4 * k);
  c.restore();
 } });

/* ---------------- external loudspeakers ---------------- */
const SPK = [
 { id: 'int', n: 'Eingebaut', d: 'der Lautsprecher im Gerät', sys: -1 },
 { id: 'horn', n: 'Trichter', y: 1925, d: 'Magnetsystem mit Schalltrichter', sys: 0, W: 40, H: 62,
  draw(c, k) {
   c.fillStyle = lg(c, 0, 0, 0, 62 * k, [[0, '#4a2a14'], [1, '#2a170b']]); rr(c, 8 * k, 52 * k, 24 * k, 10 * k, 1.5 * k); c.fill(); gloss(c, 8 * k, 52 * k, 24 * k, 10 * k, 1.5 * k, 0.2);
   c.strokeStyle = lg(c, 0, 0, 40 * k, 0, [[0, '#4d4433'], [0.5, '#a08c5e'], [1, '#4d4433']]); c.lineWidth = 3 * k; c.lineCap = 'round';
   c.beginPath(); c.moveTo(20 * k, 53 * k); c.bezierCurveTo(20 * k, 40 * k, 34 * k, 40 * k, 30 * k, 28 * k); c.stroke();
   c.save(); c.translate(22 * k, 18 * k);
   c.beginPath(); c.moveTo(8 * k, 9 * k); c.quadraticCurveTo(2 * k, 6 * k, -16 * k, -2 * k); c.lineTo(-10 * k, -16 * k); c.quadraticCurveTo(4 * k, 0, 10 * k, 6 * k); c.closePath();
   c.fillStyle = lg(c, -16 * k, -16 * k, 10 * k, 8 * k, [[0, '#2f4a2a'], [0.6, '#5f7a46'], [1, '#2a3a22']]); c.fill();
   c.beginPath(); c.ellipse(-13 * k, -9 * k, 4.5 * k, 9.5 * k, 0.45, 0, 7); c.fillStyle = rg(c, -13 * k, -9 * k, 0, -13 * k, -9 * k, 9 * k, [[0, '#050505'], [0.7, '#1a2618'], [1, '#d6b86a']]); c.fill();
   c.strokeStyle = '#d6b86a'; c.lineWidth = 0.8 * k; c.stroke(); c.restore();
  } },
 { id: 'fsw', n: 'Freischwinger', y: 1932, d: 'Papiermembran am Anker, Holzrahmen', sys: 11, W: 36, H: 40,
  draw(c, k) {
   c.beginPath(); c.moveTo(0, 40 * k); c.lineTo(0, 14 * k); c.arc(18 * k, 18 * k, 18 * k, Math.PI, 0); c.lineTo(36 * k, 40 * k); c.closePath();
   c.save(); c.clip(); wood(c, 0, 0, 36 * k, 40 * k, '#6a3a18', '#220b01', 32, true); c.restore();
   c.beginPath(); c.arc(18 * k, 19 * k, 13 * k, 0, 7); c.fillStyle = '#c8aa70'; c.fill(); cloth(c, 5 * k, 6 * k, 26 * k, 26 * k, 13 * k, '#c8aa70', k);
   fret(c, 18 * k, 19 * k, 13.2 * k, 16, '#4a2408', k);
   c.fillStyle = '#2a1406'; c.fillRect(0, 37 * k, 36 * k, 3 * k);
  } },
 { id: 'fc25', n: 'Feldspule', y: 1950, d: 'elektrodynamisch, Magnet aus dem Netzteil', sys: 12, W: 46, H: 56,
  draw(c, k) {
   rr(c, 0, 0, 46 * k, 56 * k, 2 * k); c.fillStyle = '#3a1e0c'; c.fill();
   c.save(); rr(c, 0, 0, 46 * k, 56 * k, 2 * k); c.clip(); wood(c, 0, 0, 46 * k, 56 * k, '#7a4420', '#2a0e02', 50, true); c.restore();
   gloss(c, 0, 0, 46 * k, 56 * k, 2 * k, 0.12);
   cloth(c, 5 * k, 5 * k, 36 * k, 40 * k, 3 * k, '#9c8a64', k);
   c.fillStyle = lg(c, 0, 0, 46 * k, 0, [[0, '#4f2a10'], [0.5, '#9a6030'], [1, '#4f2a10']]); for (let i = 0; i < 3; i++) c.fillRect(5 * k, (16 + i * 9) * k, 36 * k, 1.8 * k);
   c.fillStyle = '#2a170b'; c.fillRect(0, 52 * k, 46 * k, 4 * k);
  } },
 { id: 'bb20', n: 'Breitband-Box', y: 1962, d: '20-cm-Breitbänder, geschlossen', sys: 13, W: 34, H: 62,
  draw(c, k) {
   legs(c, k, 6, 28, 46, 16, '#3a2210', 1.2);
   rr(c, 0, 0, 34 * k, 47 * k, 1 * k); c.fillStyle = '#5a3418'; c.fill();
   c.save(); rr(c, 0, 0, 34 * k, 47 * k, 1 * k); c.clip(); wood(c, 0, 0, 34 * k, 47 * k, '#a8683a', '#4a2008', 62, true); c.restore();
   cloth(c, 3 * k, 3 * k, 28 * k, 41 * k, 0.6 * k, '#d9ccb0', k);
  } },
 { id: 'ball', n: 'Kugel', y: 1971, d: 'Kunststoffkugel auf Chromfuß', sys: 14, W: 30, H: 72,
  draw(c, k) {
   c.fillStyle = lg(c, 0, 0, 30 * k, 0, [[0, '#777'], [0.45, '#f4f4f4'], [1, '#666']]); c.fillRect(14 * k, 28 * k, 2 * k, 41 * k);
   c.beginPath(); c.ellipse(15 * k, 70 * k, 10 * k, 2 * k, 0, 0, 7); c.fillStyle = lg(c, 0, 68 * k, 0, 72 * k, [[0, '#f0f0f0'], [1, '#8a8a8a']]); c.fill();
   const cx = 15 * k, cy = 15 * k, R = 14 * k;
   c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = rg(c, cx - R * 0.4, cy - R * 0.45, R * 0.05, cx, cy, R, [[0, '#ffd08a'], [0.5, '#f08a1c'], [1, '#8a3a04']]); c.fill();
   c.beginPath(); c.arc(cx, cy + 1 * k, R * 0.58, 0, 7); c.fillStyle = '#1a1a1a'; c.fill(); holes(c, cx - R * 0.55, cy - R * 0.55 + 1 * k, R * 1.1, R * 1.1, 0.9 * k, 0.28 * k, '#3a3a3a', true);
   c.beginPath(); c.arc(cx - R * 0.45, cy - R * 0.55, R * 0.12, 0, 7); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
  } },
 { id: 'reg', n: 'Regalbox', y: 1972, d: '2-Wege, geschlossen', sys: 15, W: 30, H: 50, live: 1,
  draw(c, k, x) {
   rr(c, 0, 0, 30 * k, 46 * k, 0.8 * k); c.fillStyle = '#3a2210'; c.fill();
   c.save(); rr(c, 0, 0, 30 * k, 46 * k, 0.8 * k); c.clip(); wood(c, 0, 0, 30 * k, 46 * k, '#6a3c1a', '#220b01', 72, true); c.restore();
   c.fillStyle = '#101010'; rr(c, 2 * k, 2 * k, 26 * k, 42 * k, 0.5 * k); c.fill();
   dome(c, 15 * k, 9 * k, 1.6 * k); cone(c, 15 * k, 27 * k, 10 * k, x, '#3a3632');
   c.fillStyle = '#222'; c.fillRect(5 * k, 46 * k, 20 * k, 4 * k);
  } },
 { id: 'std', n: 'Standbox', y: 1985, d: '3-Wege, Bassreflex', sys: 16, W: 32, H: 98, live: 1,
  draw(c, k, x) {
   rr(c, 0, 0, 32 * k, 96 * k, 0.8 * k); c.fillStyle = lg(c, 0, 0, 32 * k, 0, [[0, '#1a1a1a'], [0.5, '#2a2a2a'], [1, '#121212']]); c.fill(); edge(c, 0, 0, 32 * k, 96 * k, 0.8 * k);
   dome(c, 16 * k, 10 * k, 1.5 * k); cone(c, 16 * k, 23 * k, 5.2 * k, x * 0.3, '#5a5650'); cone(c, 16 * k, 46 * k, 12.5 * k, x, '#2e2c2a');
   c.fillStyle = '#000'; c.beginPath(); c.ellipse(16 * k, 72 * k, 3.4 * k, 3.4 * k, 0, 0, 7); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 0.4 * k; c.stroke();
   c.fillStyle = '#0a0a0a'; c.fillRect(2 * k, 96 * k, 4 * k, 2 * k); c.fillRect(26 * k, 96 * k, 4 * k, 2 * k);
   txt(c, 'HIFI·3', 16 * k, 88 * k, 1.4 * k, '#777', '800', 'center', 2);
  } },
 { id: 'sat', n: 'Satellit + Bass', y: 2000, d: 'kleiner Satellit, Subwoofer mit Reflexrohr', sys: 17, W: 62, H: 70, live: 1,
  draw(c, k, x) {
   // subwoofer
   rr(c, 26 * k, 34 * k, 36 * k, 36 * k, 1 * k); c.fillStyle = lg(c, 0, 34 * k, 0, 70 * k, [[0, '#2c2c2c'], [1, '#121212']]); c.fill(); edge(c, 26 * k, 34 * k, 36 * k, 36 * k, 1 * k);
   cone(c, 44 * k, 50 * k, 11 * k, x, '#262626'); c.fillStyle = '#000'; c.beginPath(); c.arc(56 * k, 64 * k, 2.2 * k, 0, 7); c.fill();
   // satellite on a pole
   c.fillStyle = lg(c, 0, 0, 22 * k, 0, [[0, '#777'], [0.5, '#e8e8e8'], [1, '#666']]); c.fillRect(10 * k, 18 * k, 2 * k, 50 * k);
   c.beginPath(); c.ellipse(11 * k, 69 * k, 8 * k, 1.5 * k, 0, 0, 7); c.fillStyle = '#555'; c.fill();
   rr(c, 4 * k, 0, 14 * k, 19 * k, 2 * k); c.fillStyle = lg(c, 0, 0, 18 * k, 0, [[0, '#c9ccd0'], [0.5, '#eef0f2'], [1, '#9a9ea3']]); c.fill(); edge(c, 4 * k, 0, 14 * k, 19 * k, 2 * k);
   cone(c, 11 * k, 7 * k, 4.6 * k, x * 0.2, '#6a6e72'); dome(c, 11 * k, 15 * k, 1.1 * k);
  } }
];

/* ---------------- studio microphones ---------------- */
function stand(c, k, x, top, H, kind) {
 c.fillStyle = lg(c, (x - 1) * k, 0, (x + 1) * k, 0, [[0, '#4a4a4a'], [0.5, '#d8d8d8'], [1, '#3a3a3a']]); c.fillRect((x - 0.6) * k, top * k, 1.2 * k, (H - top - 1.5) * k);
 if (kind === 'tri') { c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.1 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * k, (H - 12) * k); c.lineTo((x - 10) * k, H * k); c.moveTo(x * k, (H - 12) * k); c.lineTo((x + 10) * k, H * k); c.moveTo(x * k, (H - 12) * k); c.lineTo((x + 1.5) * k, (H + 0.5) * k); c.stroke(); }
 else { c.beginPath(); c.ellipse(x * k, (H - 1) * k, 9 * k, 1.8 * k, 0, 0, 7); c.fillStyle = lg(c, 0, (H - 3) * k, 0, H * k, [[0, '#4a4a4a'], [1, '#111']]); c.fill(); }
}
const MIC = [
 { id: 'kohle', n: 'Kohle', y: 1925, d: 'Kohlekörner unter der Membran, Marmorblock', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 34, 150, 'tri');
   c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.2 * k; rr(c, 2 * k, 2 * k, 26 * k, 32 * k, 3 * k); c.stroke();
   c.strokeStyle = '#999'; c.lineWidth = 0.35 * k; for (const [a, b] of [[[2, 4], [8, 9]], [[28, 4], [22, 9]], [[2, 32], [8, 27]], [[28, 32], [22, 27]]]) { c.beginPath(); for (let i = 0; i <= 10; i++) { const t = i / 10; c.lineTo((a[0] + (b[0] - a[0]) * t + (i % 2 ? 0.6 : -0.6)) * k, (a[1] + (b[1] - a[1]) * t) * k); } c.stroke(); }
   rr(c, 7 * k, 8 * k, 16 * k, 20 * k, 1 * k); c.fillStyle = lg(c, 7 * k, 8 * k, 23 * k, 28 * k, [[0, '#f2efe8'], [0.5, '#cfcac0'], [1, '#a8a296']]); c.fill();
   c.strokeStyle = 'rgba(90,90,90,0.35)'; c.lineWidth = 0.3 * k; c.beginPath(); c.moveTo(8 * k, 12 * k); c.bezierCurveTo(12 * k, 16 * k, 14 * k, 10 * k, 22 * k, 22 * k); c.stroke();
   c.beginPath(); c.arc(15 * k, 18 * k, 4.5 * k, 0, 7); c.fillStyle = '#2a2622'; c.fill(); holes(c, 10.5 * k, 13.5 * k, 9 * k, 9 * k, 1 * k, 0.25 * k, '#8a8070', true);
  } },
 { id: 'krist', n: 'Kristall', y: 1937, d: 'Seignettesalz-Kristall, Piezo-Spannung', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 24, 150, 'disc');
   c.fillStyle = '#444'; c.fillRect(14 * k, 20 * k, 2 * k, 6 * k);
   c.beginPath(); c.ellipse(15 * k, 11 * k, 9 * k, 10 * k, 0, 0, 7); c.fillStyle = lg(c, 6 * k, 0, 24 * k, 0, [[0, '#6a6a6a'], [0.35, '#f5f5f5'], [0.7, '#a0a0a0'], [1, '#4a4a4a']]); c.fill();
   c.save(); c.beginPath(); c.ellipse(15 * k, 11 * k, 6.5 * k, 7.5 * k, 0, 0, 7); c.clip(); c.fillStyle = '#2a2a2a'; c.fillRect(0, 0, 30 * k, 30 * k); slots(c, 8 * k, 3.5 * k, 14 * k, 15 * k, 9, true, '#9a9a9a', 0.55); c.restore();
  } },
 { id: 'band', n: 'Bändchen', y: 1935, d: 'Alufolie im Magnetfeld, Achtercharakteristik', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 34, 150, 'disc');
   c.strokeStyle = '#555'; c.lineWidth = 0.8 * k; c.beginPath(); c.moveTo(6 * k, 27 * k); c.quadraticCurveTo(15 * k, 38 * k, 24 * k, 27 * k); c.stroke();
   rr(c, 6 * k, 1 * k, 18 * k, 30 * k, 8 * k); c.fillStyle = lg(c, 6 * k, 0, 24 * k, 0, [[0, '#5a5a5a'], [0.4, '#dcdcdc'], [1, '#4a4a4a']]); c.fill();
   c.save(); rr(c, 7.5 * k, 3 * k, 15 * k, 26 * k, 7 * k); c.clip(); c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, 30 * k, 40 * k);
   c.strokeStyle = '#9a9a9a'; c.lineWidth = 0.25 * k; for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(0, (i * 0.8 + 2) * k); c.lineTo(30 * k, (i * 0.8 + 2) * k); c.stroke(); } c.restore();
   c.fillStyle = '#8c6a2a'; c.fillRect(8 * k, 15.5 * k, 14 * k, 1 * k);
  } },
 { id: 'kond', n: 'Röhren-Kondensator', y: 1950, d: 'Membran als Kondensatorplatte, Röhrenvorverstärker', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 40, 150, 'tri');
   rr(c, 10 * k, 12 * k, 10 * k, 28 * k, 1 * k); c.fillStyle = lg(c, 10 * k, 0, 20 * k, 0, [[0, '#7a7466'], [0.4, '#e6e0cf'], [1, '#5f5a4e']]); c.fill();
   c.beginPath(); c.arc(15 * k, 9 * k, 6 * k, Math.PI, 0); c.lineTo(20 * k, 14 * k); c.lineTo(10 * k, 14 * k); c.closePath(); c.fillStyle = '#2a2a2a'; c.fill();
   c.save(); c.clip(); c.strokeStyle = '#b8b2a0'; c.lineWidth = 0.25 * k; for (let i = -10; i < 20; i++) { c.beginPath(); c.moveTo((5 + i) * k, 2 * k); c.lineTo((15 + i) * k, 15 * k); c.stroke(); c.beginPath(); c.moveTo((25 - i) * k, 2 * k); c.lineTo((15 - i) * k, 15 * k); c.stroke(); } c.restore();
   c.beginPath(); c.arc(15 * k, 9 * k, 6 * k, Math.PI, 0); c.strokeStyle = '#d6d0bc'; c.lineWidth = 0.6 * k; c.stroke();
   c.beginPath(); c.arc(15 * k, 22 * k, 1 * k, 0, 7); c.fillStyle = '#d8c68a'; c.fill();
  } },
 { id: 'dyn', n: 'Dynamisch', y: 1965, d: 'Tauchspule, Niere', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 30, 150, 'tri');
   c.save(); c.translate(15 * k, 18 * k); c.rotate(-0.35);
   c.fillStyle = lg(c, -2 * k, 0, 2 * k, 0, [[0, '#111'], [0.5, '#3a3a3a'], [1, '#0a0a0a']]); c.beginPath(); c.moveTo(-2.2 * k, -2 * k); c.lineTo(2.2 * k, -2 * k); c.lineTo(1.5 * k, 14 * k); c.lineTo(-1.5 * k, 14 * k); c.closePath(); c.fill();
   c.beginPath(); c.arc(0, -6 * k, 4.6 * k, 0, 7); c.fillStyle = rg(c, -1.5 * k, -8 * k, 0.3 * k, 0, -6 * k, 4.6 * k, [[0, '#f2f2f2'], [0.6, '#9a9a9a'], [1, '#4a4a4a']]); c.fill();
   c.strokeStyle = 'rgba(40,40,40,0.5)'; c.lineWidth = 0.18 * k; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * k, -10.5 * k); c.lineTo(i * k, -1.5 * k); c.stroke(); c.beginPath(); c.moveTo(-4.5 * k, (-6 + i) * k); c.lineTo(4.5 * k, (-6 + i) * k); c.stroke(); }
   c.restore();
   c.fillStyle = '#222'; c.fillRect(13.5 * k, 26 * k, 3 * k, 5 * k);
  } },
 { id: 'elek', n: 'Elektret', y: 1978, d: 'dauerpolarisierte Folie, FET im Kopf', W: 30, H: 150,
  draw(c, k) {
   stand(c, k, 15, 60, 150, 'disc');
   c.strokeStyle = '#3a3a3a'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(15 * k, 61 * k); c.bezierCurveTo(15 * k, 40 * k, 6 * k, 30 * k, 12 * k, 12 * k); c.stroke();
   c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 0.3 * k; c.setLineDash([0.6 * k, 0.6 * k]); c.stroke(); c.setLineDash([]);
   c.save(); c.translate(12.5 * k, 9 * k); c.rotate(0.3); rr(c, -1.6 * k, -4 * k, 3.2 * k, 6 * k, 1.4 * k); c.fillStyle = '#1a1a1a'; c.fill(); c.beginPath(); c.arc(0, -3.6 * k, 1.6 * k, 0, 7); c.fillStyle = '#3a3a3a'; c.fill(); c.restore();
  } }
];

/* ---------------- the room behind ---------------- */
function room(c, W, H, year, floorY) {
 const era = year < 1945 ? 0 : year < 1960 ? 1 : year < 1968 ? 2 : year < 1980 ? 3 : year < 1995 ? 4 : year < 2020 ? 5 : 6;
 const wall = ['#3a4434', '#c9c2a8', '#b9a888', '#8a5a2a', '#8e9296', '#cfc6b6', '#2a2f36'][era];
 c.fillStyle = lg(c, 0, 0, 0, floorY, [[0, sh(wall, -0.35)], [0.7, sh(wall, -0.12)], [1, sh(wall, -0.25)]]); c.fillRect(0, 0, W, floorY);
 c.save(); c.globalAlpha = 0.13;
 if (era === 0) { c.fillStyle = sh(wall, 0.35); for (let x = 0; x < W + 40; x += 46) for (let y = 0; y < floorY; y += 60) { c.save(); c.translate(x + ((y / 60) % 2) * 23, y); c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(10, 0, 0, 14); c.quadraticCurveTo(-10, 0, 0, -14); c.fill(); c.restore(); } }
 else if (era === 1) { c.strokeStyle = '#4a4030'; c.lineWidth = 1.2; for (let x = 10; x < W; x += 70) for (let y = 20; y < floorY; y += 80) { const ox = x + ((y / 80) % 2) * 35; c.beginPath(); c.arc(ox, y, 3, 0, 7); c.moveTo(ox - 12, y - 8); c.lineTo(ox + 12, y + 8); c.moveTo(ox + 12, y - 8); c.lineTo(ox - 12, y + 8); c.stroke(); } }
 else if (era === 2) { c.fillStyle = '#5a4630'; for (let x = 0; x < W; x += 24) c.fillRect(x, 0, 2, floorY); }
 else if (era === 3) { c.globalAlpha = 0.22; for (let x = 0; x < W + 60; x += 60) for (let y = 0; y < floorY + 60; y += 60) { c.fillStyle = '#e8a040'; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); c.fillStyle = '#5a2a08'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.fillStyle = '#c8701c'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } }
 else if (era === 4) { c.strokeStyle = '#d8dce0'; c.lineWidth = 1; for (let x = -floorY; x < W; x += 34) { c.beginPath(); c.moveTo(x, floorY); c.lineTo(x + floorY, 0); c.stroke(); } }
 else if (era === 6) { c.globalAlpha = 1; for (let x = W * 0.08; x < W; x += Math.max(90, W * 0.16)) { const g = lg(c, x - 26, 0, x + 26, 0, [[0, 'rgba(120,200,255,0)'], [0.5, 'rgba(150,215,255,0.10)'], [1, 'rgba(120,200,255,0)']]); c.fillStyle = g; c.fillRect(x - 26, 0, 52, floorY); c.fillStyle = 'rgba(190,235,255,0.22)'; c.fillRect(x - 0.75, 0, 1.5, floorY); } c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 1, floorY); }
 c.restore();
 c.fillStyle = rg(c, W * 0.5, floorY * 0.55, 0, W * 0.5, floorY * 0.55, Math.max(W, H) * 0.75, [[0, 'rgba(255,240,215,0.12)'], [1, 'rgba(0,0,0,0.45)']]); c.fillRect(0, 0, W, floorY);
 // skirting board and floor
 c.fillStyle = sh(wall, -0.5); c.fillRect(0, floorY - 8, W, 8);
 const fl = ['#4a2c18', '#6a4020', '#7a5030', '#5a4a3a', '#3a3a3e', '#a08060', '#3c3f44'][era];
 c.fillStyle = lg(c, 0, floorY, 0, H, [[0, sh(fl, -0.2)], [1, sh(fl, -0.55)]]); c.fillRect(0, floorY, W, H - floorY);
 if (era === 6) { c.fillStyle = lg(c, 0, floorY, 0, H, [[0, 'rgba(160,210,255,0.10)'], [0.4, 'rgba(255,255,255,0.03)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, floorY, W, H - floorY); c.globalAlpha = 0.1; const R = rnd(9); for (let i = 0; i < 900; i++) { c.fillStyle = R() < 0.5 ? '#000' : '#fff'; c.fillRect(R() * W, floorY + R() * (H - floorY), 1.2, 1.2); } c.globalAlpha = 1; }
 else if (era !== 3 && era !== 4) { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; for (let i = -20; i < 40; i++) { c.beginPath(); c.moveTo(W / 2 + i * 60, floorY); c.lineTo(W / 2 + i * 160, H); c.stroke(); } }
 else { c.globalAlpha = 0.15; const R = rnd(4); for (let i = 0; i < 1600; i++) { c.fillStyle = R() < 0.5 ? '#000' : '#fff'; c.fillRect(R() * W, floorY + R() * (H - floorY), 1.5, 1.5); } c.globalAlpha = 1; }
 return era;
}
function sideboard(c, x, y, w, h, era) {
 const col = ['#3a2010', '#5a3418', '#8a5a30', '#5a3a1a', '#d8d4cc', '#2a2a2c'][era];
 c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 6, y + h - 4, w, 8);
 if (era === 4) { c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#f0ede6'], [1, '#bcb8ae']]); c.fillRect(x, y, w, h); c.fillStyle = '#9a968e'; c.fillRect(x, y, w, 3); return; }
 if (era === 6) { c.fillStyle = 'rgba(120,200,255,0.18)'; c.fillRect(x + w * 0.04, y + h * 0.78, w * 0.92, h * 0.22); c.fillStyle = lg(c, 0, y, 0, y + h * 0.7, [[0, '#2a2e34'], [0.08, '#1a1d22'], [1, '#121418']]); c.fillRect(x, y, w, h * 0.7); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, w, 1.5); c.fillStyle = 'rgba(160,220,255,0.55)'; c.fillRect(x + w * 0.05, y + h * 0.7, w * 0.9, 1.5); return; }
 if (era === 5) { c.fillStyle = 'rgba(160,190,200,0.35)'; c.fillRect(x, y, w, 4); c.fillStyle = '#3a3a3c'; c.fillRect(x + 6, y + 4, 8, h - 4); c.fillRect(x + w - 14, y + 4, 8, h - 4); c.fillStyle = 'rgba(160,190,200,0.25)'; c.fillRect(x + 6, y + h * 0.6, w - 12, 3); return; }
 const legH = era === 2 || era === 3 ? h * 0.22 : 0;
 wood(c, x, y, w, h - legH, col, '#120600', 99, false);
 c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, y, w, 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + 6, w, 1);
 c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.strokeRect(x + w * 0.04, y + 10, w * 0.44, h - legH - 16); c.strokeRect(x + w * 0.52, y + 10, w * 0.44, h - legH - 16);
 c.fillStyle = '#c9b07a'; c.fillRect(x + w * 0.46, y + (h - legH) / 2, 3, 10); c.fillRect(x + w * 0.535, y + (h - legH) / 2, 3, 10);
 if (legH) { c.fillStyle = '#2a1a0a'; for (const lx of [x + w * 0.06, x + w * 0.92]) { c.beginPath(); c.moveTo(lx, y + h - legH); c.lineTo(lx + 6, y + h - legH); c.lineTo(lx + 4, y + h); c.lineTo(lx + 1, y + h); c.fill(); } }
}

window.TVM = { MODELS: M, SPK, MIC, room, sideboard, shadowBelow, tubeRim, sh, lg, rr };
})();
