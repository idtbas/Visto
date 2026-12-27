// Das Herz des Studios: haelt Drehort, Darsteller, Kamera, Effekte und Ton zusammen und zeigt jedes Bild eines Films.
import * as THREE from '../three.module.min.js';
import { Buehne, Darsteller } from './buehne.js';
import { Spiel } from './spiel.js';
import { Regie, kamera, cutBei, anfang } from './kamera.js';
import { Raumfx, bildwerte, glanz } from './effekte.js';
import { ebene } from './titel.js';
import { Ton } from './ton.js';
import { W } from './welt.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
export const FORMATE = { '16:9': [16, 9, 'Fernsehen'], '2.39:1': [2.39, 1, 'Kino'], '9:16': [9, 16, 'Hochkant'], '4:3': [4, 3, 'Klassisch'], '1:1': [1, 1, 'Quadrat'] };
export const BPS = 24;
const KLEID = (p) => ({ ...p, look: 'kamera', autoX: false, expr: 'neutral', mark: 'aus', fx: 'aus', talk: false, move: '', pose: 'stand', wind: 0 }), AUTOTIEFE = { augen: .75, gross: .6, nah: .42, schulter: .55, profil: .45, halbnah: .22, haende: .5, fuesse: .5, schraeg: .3 };

export class Werk {
  constructor(r) { this.r = r; this.B = new Buehne(r); this.S = new Spiel(this.B); this.R = new Regie(this.B, this.S); this.X = new Raumfx(this.B.scene); this.T = new Ton(); this.da = new Map(); this.t = 0; this.lauf = null; this.i = 0; this.skala = 1; this.ev = []; this.alt = -1; this.halt = document.createElement('canvas'); this.halt.width = 0; this.mal = 0; }
  // ---------- Film und Szene
  get sz() { return this.film?.sz[this.i]; }
  asp() { const f = FORMATE[this.film?.fmt] || FORMATE['16:9']; return f[0] / f[1]; }
  dauer() { return this.film.sz.reduce((a, s) => a + s.d, 0); }
  /** Beginn einer Szene im Film */
  beginn(i) { let t = 0; for (let k = 0; k < i; k++) t += this.film.sz[k].d; return t; }
  /** Figur ankleiden (gemerkt je Rolle im Film) */
  async figur(c) { let d = this.da.get(c.id); if (!d) { d = new Darsteller(this.B.scene); this.da.set(c.id, d); } d.nutz = ++this.mal; await d.kleide(KLEID(c.p)); if (!d.t0) { d.t0 = 1; let h = 0; for (const x of c.id) h = (h * 31 + x.charCodeAt(0)) % 997; d.f.t = h / 9; } return d; }
  async lade(film, melde) { if (this.film !== film) { const weg = this.film?.id !== film.id; this.film = film; if (weg) { for (const d of this.da.values()) d.weg(); this.da.clear(); this.halt.width = 0; } } const L = film.cast.filter((c) => film.sz.some((s) => s.rollen.some((r) => r.w === c.id))); let n = 0; for (const c of L) { await this.figur(c); melde?.(++n / L.length); } for (const [k, d] of this.da) if (!film.cast.some((c) => c.id === k)) { d.weg(); this.da.delete(k); } }
  /** Szene i zeigen. Alles, was noch fehlt, wird vorher geladen */
  async szene(i, t = 0) { const f = this.film; this.i = cl(i, 0, f.sz.length - 1); const sz = this.sz; for (const r of sz.rollen) { const c = f.cast.find((q) => q.id === r.w); if (c && (!this.da.has(c.id) || !this.da.get(c.id).sicht)) await this.figur(c); } this.ort(); this.frisch(); this.t = cl(t, 0, sz.d); this.sprung = true; }
  /** Szene ohne Warten wechseln (alles schon geladen), fuer die Vorfuehrung */
  gleich(i, t = 0) { this.i = i; this.ort(); this.frisch(); this.t = t; this.sprung = true; }
  ort() { const sz = this.sz; this.B.kulisse(sz.set); this.B.umgebung(sz); this.B.wetter.nb = 1e9; if (this.B.set.zug) this.B.set.zugT = 26 + 1.86 - (sz.zug ?? 3.9); }
  /** nach Aenderungen an der Szene neu auswerten */
  frisch() { const sz = this.sz, da = new Map(); for (const [k, d] of this.da) { const an = sz.rollen.some((r) => r.w === k); if (an !== d.g.visible) { d.zeig(an); d.neu = true; d.seg = null; } if (an) da.set(k, d); } sz.camTh = (t, o) => { const k = kamera(sz, t, this.wo); return k ? Math.atan2(k.p.x - o.x, k.p.z - o.z) * 180 / Math.PI : null; }; Object.defineProperty(sz, 'camTh', { enumerable: false, writable: true, configurable: true }); this.S.plane(sz, da, this.film.cast); this.ev = this.S.ereignisse(); this.sicht = [...da.values()]; this.tonP = null; this.loese(); }
  /** Cuts, die erst als Absicht vorliegen, in echte Kameras verwandeln */
  loese() { const sz = this.sz; if (!sz.cuts.some((c) => !c.a)) return false; if (this.sicht.length) { this.S.stelle(0, 0, true); this.sprung = true; } let t = 0; for (const c of sz.cuts) { if (!c.a) this.R.loese(c, t, this.asp()); t += c.d; } return true; }
  schneide(mkId) { const sz = this.sz; this.S.stelle(0, 0, true); this.sprung = true; sz.cuts = this.R.schneide(sz, this.asp(), mkId); return sz.cuts; }
  // ---------- Ton
  /** Tonplan der Szene oder des ganzen Films (Zeiten ab Beginn) */
  tonplan(ganz) { const F = this.film; if (!ganz) return (this.tonP ??= this.T.plan(F, this.sz, this.S)); const L = [], duck = [], i = this.i; let t = 0; F.sz.forEach((sz, k) => { const da = new Map(); for (const r of sz.rollen) if (this.da.has(r.w)) da.set(r.w, this.da.get(r.w)); this.S.plane(sz, da, F.cast); const P = this.T.plan(F, sz, this.S); for (const q of P) { const e = q.d ?? 0; if (q.t + e > sz.d && !q.weiter && q.d) q.d = Math.max(.05, sz.d - q.t); q.t += t; L.push(q); } for (const [a, b] of P.duck) duck.push([a + t, b + t]); t += sz.d; }); L.duck = duck; this.i = i; this.frisch(); return L; }
  wo = (w, t) => { const r = this.S.R.get(w); if (!r) return null; const q = r.ort(t); return { x: q.x, z: q.z, y: this.S.boden(q.x, q.z) }; };
  kam(t = this.t) { this.wo.weich ??= (w, t) => { let x = 0, y = 0, z = 0; for (let k = -3; k <= 3; k++) { const q = this.wo(w, Math.max(0, t + k * .06)); x += q.x; y += q.y; z += q.z; } return { x: x / 7, y: y / 7, z: z / 7 }; }; return kamera(this.sz, t, this.wo); }

  // ---------- ein Bild
  /** Szenenzeit t zeigen. dt: Zeit seit dem letzten Bild (0 = Standbild). o: { kam (eigene Kamera), rein (ohne Titel), schnell } */
  zeige(t, dt, o = {}) {
    const sz = this.sz, B = this.B, z2 = this.film.zweier && !o.rein; if (!sz) return; const spr = this.sprung || Math.abs(t - this.alt - dt) > .30 && dt >= 0 && this.alt !== t; const w = {}; bildwerte(sz, t, this.ev, w); let K = o.kam || kamera(sz, t, (this.kam(t), this.wo), { stoss: o.still ? 0 : w.stoss }); if (!K) return; this.K = K; this.S.camP = K.p.clone();
    let da = dt; if (z2 && !spr && dt > 0) { this.zw = (this.zw || 0) + dt; if (this.zw < 1.9 / BPS) da = -1; else { da = this.zw; this.zw = 0; } } if (da >= 0 || spr) { const n = Math.max(1, Math.min(4, Math.round(da * 26))); if (spr) this.S.stelle(t, 0, true); else for (let i = 1; i <= n; i++) this.S.stelle(t - da + da * i / n, da / n, false); if (!spr && t > this.alt) this.los(this.alt, t); this.X.step(spr ? .02 : da, B.cam, this.sicht, this.S, B.z, spr); }
    const s = this.set = B.set; if (dt > 0 || spr) B.t = t - (dt || 0); if (w.gewitter) B.wetter.blitz = w.gewitter; W.uWind.value = (sz.wind ?? 30) / 100; for (const d of this.sicht) d.f.p.wind = s.innen ? 4 : (sz.wind ?? 30) * .8;
    const c = K.cut || {}, zi = c.fok && this.S.koepfe.get(c.fok) || c.w && AUTOTIEFE[c.ein] && this.S.koepfe.get(c.w), tf = c.tiefe ?? (AUTOTIEFE[c.ein] || 0); const O = { look: sz.look || 'klar', luft: sz.luft || 'aus', wolken: 1, strich: sz.strich ?? 1, ...w }; if (w.luft) O.luft = w.luft; if (tf > .02 && !(w.unschaerfe > tf) && !o.schnell) { const nah = K.p.distanceTo(zi || K.z); O.unschaerfe = tf * .85; O.fokus = nah * .985; } if (o.schnell) O.schnell = 1; const mi = (w.linien || w.schlag || w.iris != null) && this.mitte(w.linienW || w.irisW || c.w, K); if (mi) O.mitte = mi; if (w.gewitter) { O.blitz = Math.max(O.blitz || 0, w.gewitter * (s.innen ? .22 : .30)); O.blitzF = [.86, .90, 1]; } if (w.dunkel) { O.leuchten = .4; }
    if (o.kam && !o.voll) { delete O.blende; delete O.iris; delete O.blitz; delete O.schlag; } else this.uebergang(sz, t, O); if (o.nah) O.nah = o.nah; if (o.rein) { O.look = 'klar'; O.unschaerfe = 0; O.linien = 0; O.keinSchein = 1; } O.ziel = o.ziel; B.bild(this.sicht, K, dt || 0, O); this.alt = t; this.sprung = false; this.t = t; this.O = O; return K;
  }
  /** alles, was zwischen a und b Staub, Funken und Druckwellen ausloest */
  los(a, b) { this.X.ausloesen(this.ev, a, b, this.S); for (const c of this.sz.clips) if (c.k === 'fx' && c.n === 'welle' && c.t > a && c.t <= b) { const o = this.S.R.get(c.w)?.ort(c.t); if (o) this.X.stoss(o.x, this.S.boden(o.x, o.z), o.z, 1.3 * (c.s ?? 1)); } }
  mitte(w, K) { const p = w && this.S.koepfe.get(w); const cam = this.B.cam; void K; if (!p) return [.5, .52]; const v = p.clone(); v.y -= .12; v.project(cam); return v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 ? [v.x * .5 + .5, v.y * .5 + .5] : [.5, .5]; }
  /** Uebergaenge zwischen Szenen: die zweite Haelfte liegt am Anfang der naechsten Szene */
  uebergang(sz, t, O) { const F = this.film.sz, v = F[this.i - 1]?.ue, u = sz.ue, bl = (q, k) => { if (q.n === 'schwarz' || q.n === 'weiss') { if (k > (O.blende || 0)) { O.blende = k; O.blendeF = q.n === 'weiss' ? [1, 1, 1] : [0, 0, 0]; } } else if (q.n === 'iris') { O.iris = 1.3 * (1 - k); O.blendeF = [0, 0, 0]; } }; if (u && u.n !== 'blende' && u.d && t > sz.d - u.d / 2 && F[this.i + 1]) bl(u, ez((t - sz.d + u.d / 2) / (u.d / 2) * 1.05)); if (v && v.n !== 'blende' && v.d && t < v.d / 2) bl(v, 1 - ez(t / (v.d / 2))); }
  /** letztes Bild merken, um es in die naechste Szene hinein auszublenden */
  merke(quelle) { const a = this.halt; if (a.width !== quelle.width || a.height !== quelle.height) { a.width = quelle.width; a.height = quelle.height; } a.getContext('2d').drawImage(quelle, 0, 0); this.haltD = this.sz.ue?.n === 'blende' || this.sz.ue?.n === 'wisch' ? this.sz.ue : null; this.vorher = this.i; }
  /** Titel-Ebene zeichnen; g deckt genau das Bild ab */
  text(g, w, h, t = this.t, o = {}) { const v = this.haltD; if (v && this.vorher === this.i - 1 && t < v.d && this.halt.width) { const u = t / v.d; g.save(); if (v.n === 'wisch') { const x = w * (1.25 * ez(u)); g.beginPath(); g.moveTo(x, 0); g.lineTo(w * 1.3, 0); g.lineTo(w * 1.3, h); g.lineTo(x - w * .2, h); g.clip(); g.drawImage(this.halt, 0, 0, w, h); } else { g.globalAlpha = 1 - ez(u); g.drawImage(this.halt, 0, 0, w, h); } g.restore(); } for (const c of this.sz.clips) if (c.k === 'fx' && c.n === 'glanz' && t >= c.t && t < c.t + c.d && this.K) { const f = this.da.get(c.w)?.f, k = this.S.koepfe.get(c.w); if (f && k) { const P = (v) => { const q = v.clone().project(this.B.cam); return q.z > 1 ? null : [(q.x * .5 + .5) * w, (.5 - q.y * .5) * h]; }; glanz(g, w, h, t - c.t, c, P(k), P(f.root.position)); } } if (!o.ohneTitel) ebene(g, w, h, this.sz, t, this.film, o); }
  /** Standbild mit Vorlauf: Haare und Stoff liegen so, wie sie im Film an dieser Stelle liegen */
  still(t, o = {}) { const s = Math.max(0, t - .4), n = Math.round((t - s) * 24); if (this.sicht?.length && n) { this.S.camP = this.kam(t)?.p.clone(); this.S.stelle(s, 0, true); this.X.step(.02, this.B.cam, this.sicht, this.S, this.B.z, true); for (let i = 1; i <= n; i++) { const b = s + (t - s) * i / n; this.S.stelle(b, 1 / 24, false); this.los(b - (t - s) / n, b); this.X.step(1 / 24, this.B.cam, this.sicht, this.S, this.B.z, false); } this.alt = t; this.sprung = false; } else this.sprung = true; return this.zeige(t, 0, o); }
  /** Gesichter einer Figur in mehreren Gefuehlen, klein und quadratisch */
  mienen(c, K) { const f = this.film, i = this.i, t = this.t, k = this.K, r = { w: c.id, x: 0, z: 0, th: 0, pose: 'stand', gef: K[0], blick: 'cam' }, s = { id: 'foto', set: 'leere', zeit: 'tag', wetter: 'klar', wind: 0, look: 'klar', d: 2, rollen: [r], clips: [], cuts: [{ id: 'f', d: 2, roh: { e: 'gross', w: c.id, f: 'still', s: 1 } }] }, B = {}; this.film = { ...f, cast: [c], sz: [s], fmt: '16:9' }; this.i = 0; this.ort(); this.frisch(); const x = this.r.domElement, a = Math.min(x.width, x.height); const f1 = this.da.get(c.id).f; for (const g of K) { r.gef = g; f1.nextBlink = 9; f1.blinkT = undefined; this.da.get(c.id).neu = true; this.sprung = true; this.zeige(.5, 0, {}); const v = f1.boneWorld('head', 0, .052, .04).project(this.B.cam), o = f1.boneWorld('head', 0, .052 + .1, .04).project(this.B.cam), W = Math.hypot((v.x - o.x) * x.width, (v.y - o.y) * x.height) / 2 * 2.5, q = (B[g] = document.createElement('canvas')); q.width = q.height = 88; q.getContext('2d').drawImage(x, (v.x * .5 + .5) * x.width - W / 2, (.5 - v.y * .5) * x.height - W / 2, W, W, 0, 0, 88, 88); } this.film = f; this.i = i; this.t = t; this.K = k; this.sprung = true; return B; }
  /** kleines Bild einer einzelnen Figur: fuer Koepfe und Vorschauen */
  foto(c, o = {}) { const f = this.film, i = this.i, t = this.t, k = this.K, s = { id: 'foto', set: o.set || 'leere', zeit: o.zeit || 'tag', wetter: 'klar', wind: 8, look: 'klar', d: 2, rollen: [{ w: c.id, x: 0, z: 0, th: 0, pose: o.pose || 'stand', gef: o.gef || 'laecheln', blick: 'cam' }], clips: [], cuts: [{ id: 'f', d: 2, roh: { e: o.e || 'gross', w: c.id, f: 'still', s: 1 } }] }; this.film = { ...f, cast: [c], sz: [s], fmt: '16:9' }; this.i = 0; this.ort(); this.frisch(); this.still(.5); const x = this.r.domElement, a = Math.min(x.width, x.height), q = document.createElement('canvas'); q.width = o.w || 96; q.height = o.h || 96; const kk = Math.max(q.width / a, q.height / a) * (o.zoom || 1), W2 = q.width / kk, H2 = q.height / kk; q.getContext('2d').drawImage(x, (x.width - W2) / 2, (x.height - H2) / 2 + (o.y || 0) * a, W2, H2, 0, 0, q.width, q.height); this.film = f; this.i = i; this.t = t; this.K = k; this.sprung = true; return q; }
  groesse(w, h) { w = Math.max(16, Math.round(w / 2) * 2); h = Math.max(16, Math.round(h / 2) * 2); if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.B.groesse(w, h); } }
  cut(t = this.t) { return cutBei(this.sz, t); } cutAn(i) { return anfang(this.sz, i); }
}
export { V };
