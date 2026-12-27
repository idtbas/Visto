// Standby-Designs und digitales Dekor. Antippen weckt das Display.
import { get, set, on } from './store.js';
import { h, tap, clock, now, ico } from './ui.js';
import { rings } from './icons.js';
const lerp = (a, b, t) => a + (b - a) * t;
function streaks(x, W, H, t) {
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#020203'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  for (const [ox, s, dl] of [[.33, 1, 0], [.60, .86, 1.7]]) for (let i = 0; i < 26; i++) {
    const u = i / 25, br = .55 + .45 * Math.sin(t * .5 + dl + u * 5), y0 = H * (.24 + u * .10), yA = H * (.40 + u * .16) + Math.sin(t * .22 + dl) * H * .012, y1 = H * (.70 + u * .17), x0 = W * (ox - .16 * s + u * .02), xA = W * (ox + .13 * s - u * .05) + Math.sin(t * .27 + u * 3 + dl) * W * .008, x1 = W * (ox - .10 * s - u * .06);
    const g = x.createLinearGradient(x0, y0, x1, y1), c = i % 5 === 0 ? '255,214,150' : i % 3 === 0 ? '255,120,30' : '226,74,8'; g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.3 + .1 * Math.sin(t * .6 + u * 6), `rgba(${c},${.62 * br})`); g.addColorStop(.62, `rgba(${c},${.5 * br})`); g.addColorStop(1, `rgba(${c},0)`); x.strokeStyle = g; x.lineWidth = (i % 5 === 0 ? 2.4 : 4.6 - u * 2) * W / 1600; x.beginPath(); x.moveTo(x0, y0); x.bezierCurveTo(lerp(x0, xA, .55), y0 + H * .03, xA, yA - H * .09, xA, yA); x.bezierCurveTo(xA, yA + H * .08, lerp(x1, xA, .5), y1 - H * .06, x1, y1); x.stroke();
  }
  const g = x.createRadialGradient(W * .48, H * .55, 0, W * .48, H * .55, W * .34); g.addColorStop(0, 'rgba(120,42,4,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function swoosh(x, W, H, t) {
  x.globalCompositeOperation = 'source-over'; let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0a0b0e'); g.addColorStop(.5, '#23262e'); g.addColorStop(1, '#090a0c'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) { const a = t * .05 + i * 1.9, cx = W * (.5 + .1 * Math.sin(a)), cy = H * (1.15 + i * .22), R = H * (1.02 + i * .24); g = x.createRadialGradient(cx, cy, R * .8, cx, cy, R); g.addColorStop(0, 'rgba(150,158,176,0)'); g.addColorStop(.86, `rgba(172,180,198,${.42 - i * .1})`); g.addColorStop(.9, `rgba(210,216,230,${.34 - i * .08})`); g.addColorStop(.915, 'rgba(20,22,28,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  x.globalCompositeOperation = 'source-over'; g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#050608e6'); g.addColorStop(.3, '#05060800'); g.addColorStop(.72, '#05060800'); g.addColorStop(1, '#050608f0'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function face(x, W, H) {
  x.fillStyle = '#030406'; x.fillRect(0, 0, W, H); const d = now(), R = H * .4, S = d.getSeconds() + d.getMilliseconds() / 1000, M = d.getMinutes() + S / 60, Hh = d.getHours() % 12 + M / 60; x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); x.fillStyle = i % 5 ? '#ffffff70' : '#fff'; const w = i % 5 ? R * .008 : R * .022; x.fillRect(-w / 2, -R, w, i % 5 ? R * .05 : R * .12); x.restore(); }
  const hand = (a, l, w, c) => { x.save(); x.rotate(a); x.fillStyle = c; x.beginPath(); x.roundRect(-w / 2, -l, w, l + R * .1, w / 2); x.fill(); x.restore(); }; hand(Hh * Math.PI / 6, R * .56, R * .045, '#fff'); hand(M * Math.PI / 30, R * .84, R * .032, '#fff'); hand(S * Math.PI / 30, R * .9, R * .012, '#e0132f'); x.fillStyle = '#e0132f'; x.beginPath(); x.arc(0, 0, R * .035, 0, 7); x.fill(); x.restore();
}
export function standby(host, key, { decor } = {}) {
  const cv = Object.assign(document.createElement('canvas'), { width: 1280, height: 480 }), x = cv.getContext('2d'), rg = h('div.srg', rings()), tm = h('b.stm'), el = h('div.sby', cv, rg, tm); host.append(el); let on1 = false, t0 = performance.now(), raf = 0;
  const loop = () => { if (!on1) return; raf = requestAnimationFrame(loop); const r = host.clientWidth / (host.clientHeight || 1), hh = Math.round(1280 / r); if (Math.abs(cv.height - hh) > 2) cv.height = hh; const t = get('acc.motion') ? 3 : (performance.now() - t0) / 1000, m = get('disp.standby'); rg.style.display = m === 'Ringe' || m === 'Lichtspur' ? '' : 'none'; rg.style.opacity = m === 'Ringe' ? .9 : .28; tm.style.display = m === 'Minimal' ? '' : 'none'; tm.textContent = clock(); if (m === 'Lichtspur') streaks(x, 1280, cv.height, t); else if (m === 'Ringe') swoosh(x, 1280, cv.height, t); else if (m === 'Uhr') face(x, 1280, cv.height); else { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 1280, cv.height); } };
  on([key, decor].filter(Boolean), () => { const v = !!get(key) || !!(decor && get(decor)); if (v === on1) return; on1 = v; el.classList.toggle('on', v); if (v) { t0 = performance.now(); loop(); } else cancelAnimationFrame(raf); }); tap(el, () => { set(key, false); if (decor) set(decor, false); }); return el;
}
void ico;
