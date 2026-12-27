// Gefahrene Strecke aus dem Spiel: BeamNG verraet keine Karte, aber die Position. Daraus waechst hier
// eine eigene Karte, gezeichnet wie die Navigationsansicht im Audi virtual cockpit (Fahrtrichtung oben, schraeg).
import { get, on } from './store.js';
import { h, raf, svg } from './ui.js';

const pts = [], MAX = 9000; let last = null; // [x, y, neues Teilstueck?]
on('tele.xy', () => { const q = get('tele.xy'); if (!q) return; const d = last ? Math.hypot(q[0] - last[0], q[1] - last[1]) : 1e9; if (d < 3) return; last = [q[0], q[1], d > 80]; pts.push(last); if (pts.length > MAX) pts.splice(0, 500); });

const GRID = 50;
/** Zeichnet die Spur in Bewegung; size() liefert Breite und Hoehe in Zeicheneinheiten */
export function spurView(mark = 78) {
  const c = h('canvas.spur'), arrow = svg('<circle cx="24" cy="24" r="21" fill="#0b1020" stroke="#8fb4ff" stroke-width="2.500"/><path d="M24 10 36 35 24 29 12 35z" fill="#fff"/>'), box = h('div.spv', c, h('i.spm', { style: `width:${mark}px;height:${mark}px` }, arrow), h('span.spl', 'Gefahrene Strecke')); const x = c.getContext('2d');
  let W = 0, H = 0, k = 1, hd = 0, px = 0, py = 0, zoom = 1, first = true, skip = 0;
  raf(dt => {
    if (skip ^= 1) return; const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; const kk = Math.min(1.5, devicePixelRatio || 1); if (w !== W || hh !== H || kk !== k) { W = w; H = hh; k = kk; c.width = W * k; c.height = H * k; }
    const q = get('tele.xy') || (last ? [last[0], last[1], hd] : null), v = get('sim.speed') / 3.6, e = Math.min(1, dt * 2 * 7); if (q) { if (first || Math.hypot(q[0] - px, q[1] - py) > 80) { px = q[0]; py = q[1]; hd = q[2]; first = false; } px += (q[0] - px) * e; py += (q[1] - py) * e; hd += Math.atan2(Math.sin(q[2] - hd), Math.cos(q[2] - hd)) * Math.min(1, dt * 2 * 3); }
    zoom += (Math.min(2.2, 1 + v / 45) - zoom) * Math.min(1, dt * 1.2);
    // Kamera hinter und ueber dem Wagen; z nach vorn, l nach rechts
    const back = 230 * zoom, up = 215 * zoom, f = H * 1.35, cx = W / 2, my = H * .62, sn = Math.sin(hd), cs = Math.cos(hd); const off = my - f * up / back; const P = (X, Y) => { const dx = X - px, dy = Y - py, z = dx * sn + dy * cs + back, l = dx * cs - dy * sn; return z < 24 ? null : [cx + l * f / z, off + f * up / z, f / z, z]; };
    x.setTransform(k, 0, 0, k, 0, 0); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1020'); g.addColorStop(.3, '#1a2338'); g.addColorStop(1, '#263250'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // Bodenraster, damit man die Bewegung sieht
    const far = 900 * zoom; x.lineWidth = 1.2; const x0 = Math.floor(px / GRID) * GRID, y0 = Math.floor(py / GRID) * GRID, n = Math.ceil(far / GRID);
    for (let i = -n; i <= n; i++) for (const vert of [0, 1]) { x.beginPath(); let on1 = false; for (let j = -n; j <= n; j++) { const p = vert ? P(x0 + i * GRID, y0 + j * GRID) : P(x0 + j * GRID, y0 + i * GRID); if (!p || p[3] > far) { on1 = false; continue; } on1 ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); on1 = true; } x.strokeStyle = '#8ea6e01f'; x.stroke(); }
    // Fahrspur: erst der Rand, dann die Bahn; nah und fern in eigener Breite
    const seg = []; let a = null; for (const p of [...pts, [px, py, false]]) { const b = Math.abs(p[0] - px) + Math.abs(p[1] - py) > far * 1.4 ? null : P(p[0], p[1]); if (a && b && !p[2] && b[3] < far * 1.3) seg.push([a, b]); a = b; }
    x.lineCap = 'round'; for (const [col, m, o] of [['#0a0f1e', 9.5, 3], ['#dfe7ff', 6.5, 0]]) { x.strokeStyle = col; for (const [p, r] of seg) { x.lineWidth = Math.max(1.6 + o, Math.min(70, m * (p[2] + r[2]) / 2)); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(r[0], r[1]); x.stroke(); } }
    const s = x.createLinearGradient(0, 0, 0, H * .34); s.addColorStop(0, '#0b1020'); s.addColorStop(1, '#0b102000'); x.fillStyle = s; x.fillRect(0, 0, W, H * .34);
  });
  return box;
}
