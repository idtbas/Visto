// Animations-Studio: Zeitleiste mit Schluesselbildern. Jedes Bild ist eine ganze Pose, dazwischen wird fliessend gerechnet.
import { el, icon, slider, chips, act, buzz } from './controls.js';
import { POSES, poseBy, mirror, rotOf, handOf, BONES, blank } from './pose.js';
import { EASE, MOVES, span } from './motion.js';
import { poseShape, draw, canvas } from './picto.js';

const R2 = (v) => Math.round(v * 100) / 100, copy = (o) => JSON.parse(JSON.stringify(o)), PADX = 24;
/** Vorgabe als eigenes Posenobjekt */
export const toOwn = (x) => { if (typeof x !== 'string') return copy(x); const p = poseBy(x), o = blank(); for (const b of BONES) { const r = rotOf(p, b); if (r.some(Boolean)) o.b[b] = r.slice(); } o.l = handOf(p, 0); o.r = handOf(p, 1); o.y = p.y || 0; o.m = (p.m || [0, 0]).slice(); return o; };

export class Studio {
  /** a: { stage, p(), save(end), changed(), tell(text), expr } */
  constructor(a) { this.a = a; this.t = 0; this.sel = 0; this.run = false; this.onion = true; this.pics = new WeakMap(); }
  get c() { return this.a.p().clip; }
  get rig() { return this.a.stage.fig.rig; }
  get active() { return !!this.c && this.a.p().move === 'clip'; }

  // ---------- Abspielen
  attach(run = this.run, instant = false) { const c = this.c; if (!c) return; this.run = run; this.a.p().move = 'clip'; this.t = Math.min(this.t, c.d); if (!c.loop && run && this.t >= c.d - .02) this.t = 0; this.rig.setMove(c, { t: this.t, run, instant }); this.a.changed(); this.sync(); }
  toggle() { this.attach(!this.run, true); }
  seek(t) { const c = this.c; this.run = false; this.t = Math.max(0, Math.min(c.d, t)); const q = this.rig.play; if (q?.clip) { q.t = Math.min(this.t, c.d - 1e-4); q.run = false; } else this.attach(false, true); this.near(); this.sync(); }
  near() { const i = this.c.k.findIndex((k) => Math.abs(k.t - this.t) < .035); if (i !== this.sel) { this.sel = i; this.settings(); } }
  tick() {
    const q = this.rig.play; if (!this.track?.isConnected || !this.c) return; if (this.run && q?.clip) { const c = this.c; this.t = c.loop ? ((q.t % c.d) + c.d) % c.d : Math.min(c.d, q.t); if (!q.run) { this.run = false; this.sync(); } }
    const s = (this.t / this.c.d).toFixed(4); if (s !== this.ls) { this.ls = s; this.head.style.left = this.x(this.t) + 'px'; this.out.textContent = this.t.toFixed(1).replace('.', ',') + ' von ' + this.c.d.toFixed(1).replace('.', ',') + ' s'; }
  }
  x(t) { return PADX + (this.w - PADX * 2) * t / this.c.d; }

  // ---------- Bearbeiten
  start(clip) { this.a.p().clip = clip; this.t = 0; this.sel = 0; this.attach(clip.k.length > 1, true); this.a.save(true); this.rebuild(); }
  fresh() { const r = this.rig, now = r.play ? r.bake() : toOwn(this.a.p().pose === 'eigen' ? this.a.p().cp || 'stand' : this.a.p().pose), c = { d: 2, loop: true, k: [{ t: 0, p: now, e: 'fluss', turn: 0, x: '' }] }; r.setMove(null, { instant: true }); this.start(c); }
  /** fertige Bewegung in Schluesselbilder umrechnen */
  bake(name) {
    const r = this.rig, M = MOVES[name], once = !!M.once, d = once ? M.T : span(name), n = once ? Math.min(14, Math.max(7, Math.round(d * 6))) : Math.min(12, Math.max(6, Math.round(d * 6))), k = []; r.setMove(name, { instant: true, loop: !once, run: false }); r.fade = 1; let last = 0;
    for (let i = 0; i < n; i++) { const t = once ? d * i / (n - 1) * .985 : d * i / n; r.play && (r.play.t = t); const p = r.bake(), q = r.r || {}; k.push({ t: R2(d * i / (once ? n - 1 : n)), p, e: 'fluss', turn: Math.round((q.yaw || 0) * 180 / Math.PI), x: this.a.expr[q.x] ? q.x : '' }); last = t; } void last;
    r.setMove(null, { instant: true }); this.start({ d: R2(d), loop: true, k }); this.a.tell(M.label + ' liegt jetzt in der Zeitleiste');
  }
  touch(end = true) { const c = this.c; c.k.sort((a, b) => a.t - b.t); this.attach(false, true); this.a.save(end); this.keys(); }
  put(pose, t = this.t) { const c = this.c, i = c.k.findIndex((k) => Math.abs(k.t - t) < .035); if (i >= 0) { c.k[i].p = pose; this.sel = i; } else { if (c.k.length >= 40) { this.a.tell('Mehr als 40 Bilder gehen nicht'); return null; } const s = this.rig.r, k = { t: R2(t), p: pose, e: 'fluss', turn: Math.round((s?.yaw || 0) * 180 / Math.PI), x: '' }; c.k.push(k); c.k.sort((a, b) => a.t - b.t); this.sel = c.k.indexOf(k); } return c.k[this.sel]; }
  add() { const p = this.rig.bake(); if (this.c.k.some((k) => Math.abs(k.t - this.t) < .035)) { this.dup(); return; } if (this.put(p)) { buzz(10); this.touch(); this.settings(); } }
  dup() { const c = this.c, k = c.k[Math.max(0, this.sel)], nx = c.k[this.sel + 1]; let t = nx ? (k.t + nx.t) / 2 : Math.min(k.t + .4, 12); if (t > c.d) c.d = R2(t + (c.loop ? .4 : 0)); if (this.sel < 0) return; this.t = R2(t); const n = { ...copy(k), t: this.t }; c.k.push(n); c.k.sort((a, b) => a.t - b.t); this.sel = c.k.indexOf(n); buzz(10); this.touch(); this.settings(); }
  del() { const c = this.c; if (this.sel < 0 || c.k.length < 2) { this.a.tell('Ein Bild muss bleiben'); return; } c.k.splice(this.sel, 1); this.sel = Math.max(0, this.sel - 1); this.t = c.k[this.sel].t; buzz(14); this.touch(); this.settings(); }
  flip() { const k = this.c.k[this.sel]; if (!k) return; k.p = mirror(k.p); this.touch(); }
  clear() { this.a.p().clip = null; this.a.p().move = ''; this.rig.setMove(null); this.a.save(true); this.a.changed(); this.rebuild(); }
  // Schnittstelle fuer den Posen-Editor
  begin() { this.run = false; const have = this.c.k.findIndex((k) => Math.abs(k.t - this.t) < .035); if (have < 0) { const y = this.rig.r?.yaw; const k = this.put(this.rig.bake()); if (k && y !== undefined) k.turn = Math.round(y * 180 / Math.PI); this.keys(); this.settings(); } else this.sel = have; this.yaw = this.c.k[this.sel].turn * Math.PI / 180; this.rig.setMove(null, { instant: true }); this.rig.turn = this.yaw; this.edit = true; return copy(this.c.k[this.sel].p); }
  change(p) { this.c.k[this.sel].p = p; this.rig.setPose(p, true); }
  end() { this.edit = false; this.rig.turn = 0; const p = this.a.p(); this.rig.setPose(p.pose === 'eigen' && p.cp ? p.cp : p.pose, true); this.touch(); }

  // ---------- Oberflaeche
  rebuild() { this.a.rebuild(); }
  pic(cv, pose) { let s = this.pics.get(pose); if (!s) { s = poseShape(this.a.stage.fig, pose, -.5); this.pics.set(pose, s); } draw(cv, s, this.a.p(), { min: 1.15 }); }
  page() {
    const a = this.a, c = this.c; this.track = null;
    if (!c) return [el('p', { class: 'hint', style: { padding: '8px 0' }, text: 'Hier baust du eigene Animationen: Pose einstellen, auf der Zeitleiste weiter, nächste Pose. Den Rest rechnet das Studio.' }), el('div', { class: 'row' }, act('Leer anfangen', () => this.fresh(), 'plus', 'main')), el('h3', { text: 'Oder von einer Bewegung aus' }), chips('', Object.entries(MOVES).map(([k, m]) => [k, m.label, this.a.card(k)]), () => null, (k) => this.bake(k), 'grid')];
    this.ls = ''; this.go = el('button', { type: 'button', class: 'go', onclick: () => this.toggle() }); this.out = el('output'); this.lp = el('button', { type: 'button', class: 'tool', 'aria-label': 'Endlos wiederholen', onclick: () => { c.loop = !c.loop; this.attach(this.run, true); a.save(true); } }, icon('loop')); this.gh = el('button', { type: 'button', class: 'tool', 'aria-label': 'Nachbarbilder als Schatten zeigen', onclick: () => { this.onion = !this.onion; this.sync(); } }, icon('ghost'));
    this.rule = el('canvas'); this.head = el('i', { class: 'ph' }); this.track = el('div', { class: 'track', role: 'group', 'aria-label': 'Zeitleiste' }, this.rule, this.head); this.set = el('div'); this.gesture(this.track);
    const lib = el('div', { class: 'chips pics' }, Object.entries(POSES).map(([k, q]) => { const cv = canvas(76, 84); const b = el('button', { type: 'button', class: 'chip', onclick: () => { if (this.put(toOwn(k))) { buzz(8); this.touch(); this.settings(); } } }, cv, el('span', { text: q.label })); this.lazy(cv, k); return b; }));
    requestAnimationFrame(() => { if (this.track?.isConnected) { this.w = this.track.clientWidth; this.keys(); this.sync(); this.tick(); } });
    const root = [el('div', { class: 'tl' }, el('div', { class: 'tlb' }, this.go, this.out, this.gh, this.lp), this.track), el('div', { class: 'row' }, act('Bild', () => this.add(), 'key'), act('Spiegeln', () => this.flip(), 'mirror'), act('Löschen', () => this.del(), 'trash')), this.set, el('div', { class: 'field' }, el('h3', { text: 'Pose an dieser Stelle einsetzen' }), lib), slider({ id: 'clipd', label: 'Länge', min: .4, max: 12, step: .1, unit: ' s' }, () => c.d, (v, end, ph) => { if (ph === 'start') return; const f = v / c.d; c.d = R2(v); c.k.forEach((k) => (k.t = R2(Math.min(c.d, k.t * f)))); this.t = Math.min(c.d, this.t * f); this.rig.play && (this.rig.play.t = this.t); this.keys(); this.ls = ''; if (end) { this.attach(this.run, true); a.save(true); } }), el('div', { class: 'row' }, act('Neu anfangen', () => this.clear(), 'reset'))]; this.settings(); return root;
  }
  lazy(cv, k) { (this.q ??= []).push([cv, k]); if (this.qr) return; const f = () => { const t = performance.now(); while (this.q.length && performance.now() - t < 5) { const [c, n] = this.q.shift(); if (c.isConnected) draw(c, poseShape(this.a.stage.fig, n, -.5), this.a.p(), { min: 1.12 }); } this.qr = this.q.length ? requestAnimationFrame(f) : 0; }; this.qr = requestAnimationFrame(f); }
  settings() {
    if (!this.set) return; const k = this.c?.k[this.sel], a = this.a; if (!k) { this.set.replaceChildren(el('p', { class: 'hint', style: { padding: '6px 0' }, text: 'Zieh an der Figur oder tippe auf „Bild“, um hier ein Schlüsselbild zu setzen.' })); return; }
    const live = (end) => { this.attach(false, true); if (end) a.save(true); }; this.set.replaceChildren(chips('Übergang zum nächsten Bild', Object.entries(EASE), () => k.e, (v) => { k.e = v; live(true); }), slider({ id: 'ky', label: 'Höhe über dem Boden', min: 0, max: 150, def: 0, unit: ' cm' }, () => (k.p.y || 0) * 100, (v, end, ph) => { if (ph === 'start') return; k.p.y = v / 100; live(end); }), slider({ id: 'kt', label: 'Drehung', min: -720, max: 720, step: 5, def: 0, unit: '°' }, () => k.turn || 0, (v, end, ph) => { if (ph === 'start') return; k.turn = v; live(end); }), chips('Mimik', [['', 'Wie eingestellt'], ...Object.entries(a.expr)], () => k.x || '', (v) => { k.x = v; live(true); }));
  }
  sync() {
    if (!this.track?.isConnected) return; const c = this.c; this.go.replaceChildren(icon(this.run ? 'pause' : 'play')); this.go.setAttribute('aria-label', this.run ? 'Anhalten' : 'Abspielen'); this.lp.setAttribute('aria-pressed', c.loop); this.gh.setAttribute('aria-pressed', this.onion); [...this.track.querySelectorAll('.kf')].forEach((b, i) => b.classList.toggle('sel', i === this.sel && !this.run)); this.ls = '';
  }
  keys() {
    if (!this.track?.isConnected) return; const c = this.c, d = 2, cv = this.rule, W = (cv.width = this.w * d), H = (cv.height = 112 * d), g = cv.getContext('2d'); g.fillStyle = '#5a5e6b'; g.strokeStyle = '#9aa1af'; g.lineWidth = d; g.font = `500 ${13 * d}px "Zen Kaku Gothic New",sans-serif`; g.textAlign = 'center'; const st = c.d > 6 ? 1 : c.d > 1.4 ? .5 : .2; for (let i = 0; i * st / 5 <= c.d + 1e-6; i++) { const t = i * st / 5, x = this.x(t) * d, big = i % 5 === 0; g.beginPath(); g.moveTo(x, 18 * d); g.lineTo(x, (big ? 25 : 22) * d); g.stroke(); if (big && t < c.d + 1e-6) g.fillText(String(R2(t)).replace('.', ','), x, 13 * d); } void W; void H;
    const old = [...this.track.querySelectorAll('.kf')]; c.k.forEach((k, i) => { let b = old[i]; if (!b) { b = el('button', { type: 'button', class: 'kf' }, canvas(44, 58)); this.track.insertBefore(b, this.head); } b.setAttribute('aria-label', 'Schlüsselbild bei ' + String(k.t).replace('.', ',') + ' Sekunden'); b.style.left = this.x(k.t) + 'px'; b.classList.toggle('sel', i === this.sel); if (b.pose !== k.p) { b.pose = k.p; this.pic(b.firstChild, k.p); } }); old.slice(c.k.length).forEach((b) => b.remove());
  }
  gesture(tr) {
    let g = null; const tm = (e) => { const r = tr.getBoundingClientRect(); return Math.max(0, Math.min(this.c.d, (e.clientX - r.left - PADX) / (this.w - PADX * 2) * this.c.d)); };
    tr.addEventListener('pointerdown', (e) => { const r = tr.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; tr.setPointerCapture(e.pointerId); let i = -1, m = 26; if (y > 26) this.c.k.forEach((k, j) => { const q = Math.abs(this.x(k.t) - x) - (j === this.sel ? 6 : 0); if (q < m) { m = q; i = j; } }); g = { id: e.pointerId, x: e.clientX, k: i >= 0 ? this.c.k[i] : null, off: i >= 0 ? this.c.k[i].t - tm(e) : 0, moved: false }; if (i >= 0) { this.sel = i; this.seek(this.c.k[i].t); this.settings(); buzz(5); } else this.seek(tm(e)); });
    tr.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; if (!g.k) { this.seek(tm(e)); return; } if (!g.moved && Math.abs(e.clientX - g.x) < 6) return; g.moved = true; const t = R2(Math.max(0, Math.min(this.c.d, tm(e) + g.off))); if (this.c.k.some((k) => k !== g.k && Math.abs(k.t - t) < .04)) return; g.k.t = t; this.c.k.sort((a, b) => a.t - b.t); this.sel = this.c.k.indexOf(g.k); this.t = t; this.keys(); this.attach(false, true); });
    const up = (e) => { if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (q.moved) this.a.save(true); }; tr.addEventListener('pointerup', up); tr.addEventListener('pointercancel', up);
  }
  /** Nachbarbilder als Schatten hinter der Figur */
  ghosts(svg) {
    const c = this.c, s = this.a.stage, on = this.onion && this.track?.isConnected && !this.run && c?.k.length > 1; const key = on ? [this.sel, this.t.toFixed(2), s.th.toFixed(2), s.ph.toFixed(2), s.span.toFixed(2), s.ty.toFixed(2), s.inset.bottom | 0, this.edit].join() : ''; if (key === this.gk) return; this.gk = key; svg.querySelectorAll('.gh').forEach((q) => q.remove()); if (!on || this.edit) return; const i = c.k.reduce((r, k, j) => (k.t <= this.t + .03 ? j : r), 0), at = this.sel >= 0, L = [[at ? i - 1 : i, 'g0'], [i + 1, 'g1']];
    for (const [j, cls] of L) { const k = c.k[c.loop ? (j + c.k.length) % c.k.length : j]; if (!k || (at && k === c.k[this.sel])) continue; const sh = poseShape(s.fig, k.p, s.th - (k.turn || 0) * Math.PI / 180); for (const q of [...sh.caps, { p: [...sh.head.c, sh.head.c[0], sh.head.c[1] + .001, sh.head.c[2]], r: [sh.head.r, sh.head.r] }]) { const A = s.project({ clone: () => new s.V3(q.p[0], q.p[1] + (k.p.y || 0) * 0, q.p[2]) }), B = s.project({ clone: () => new s.V3(q.p[3], q.p[4], q.p[5]) }), e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('class', 'gh ' + cls); e.setAttribute('d', `M${A.x.toFixed(1)} ${A.y.toFixed(1)}L${(B.x + .1).toFixed(1)} ${B.y.toFixed(1)}`); e.setAttribute('stroke-width', ((q.r[0] + q.r[1]) / s.span * s.h).toFixed(1)); svg.prepend(e); } }
  }
}
