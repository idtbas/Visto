// Der Film als Daten: Szenen, Besetzung, Clips. Dazu Rueckgaengig, Speicher auf dem Geraet und Projektdateien.
import { defaults } from '../params.js';
import { PRESETS } from '../presets.js';
import { MOVES, span } from '../motion.js';
import { silben, hash } from './sprache.js';
import { EFFEKTE } from './effekte.js';
import { TITEL } from './titel.js';

let zahl = 0; export const neuId = () => Date.now().toString(36).slice(-6) + (zahl++).toString(36) + Math.random().toString(36).slice(2, 5);
export const kopie = (o) => JSON.parse(JSON.stringify(o)), rd = (x) => Math.round(x * 1000) / 1000, aufBild = (t) => rd(Math.round(t * 24) / 24);
export const FARBEN = ['#ff6f59', '#4db4ff', '#ffc83d', '#5bd38c', '#c690ff', '#ff94c8', '#7fe0d4', '#d7b48a'];
/** Stimmlage aus dem Koerper ableiten */
export const stimmeVon = (p) => ({ h: Math.max(.06, Math.min(.98, (p.base === 'f' ? .66 : .24) - ((p.height || 172) - (p.base === 'f' ? 168 : 180)) * .006 + (p.chibi || 0) / 100 * .28 - (p.mass || 0) / 100 * .08)), k: p.base === 'f' ? .12 : .25 });
/** In welchem Koerper steckt Figur w in Szene i zur Zeit t? { f: Form, z: Ziel, s: Anteil }. Eine Verwandlung gilt bis zur naechsten, auch ueber Szenen hinweg */
export function formBei(F, i, w, t) { let f = '', z, s = 0, vor, wie; for (let k = 0; k <= i; k++) for (const c of (F.sz[k]?.clips || []).filter((c) => c.k === 'fx' && c.n === 'wandel' && c.w === w && c.zu !== undefined).sort((a, b) => a.t - b.t)) if (k < i || t >= c.t + (c.d <= .06 ? 0 : c.d)) { /* Stufen: von und bis, 0 bis 1 */ if (c.bis === undefined || c.bis >= 1) { if (c.zu !== f) { vor = f; wie = c.wie; } f = c.zu; z = undefined; } else if (c.bis <= 0) z = undefined; else { z = c.zu; s = c.bis; wie = c.wie; } } else if (t >= c.t) { const u = (t - c.t) / c.d; z = c.zu; wie = c.wie; s = (c.von || 0) + ((c.bis ?? 1) - (c.von || 0)) * u; } return z === undefined || z === f ? { f, ...(vor !== undefined ? { vor } : {}), ...(wie ? { wie } : {}) } : { f, z, s, ...(wie ? { wie } : {}) }; }
/** Stimme zur Form: wandelt sich mit dem Koerper */
export function stimmeBei(F, i, c, t) { const st = c.st || {}, o = formBei(F, i, c.id, t), von = (k) => { if (!k) return st.h ?? .5; if (/^(als|ganz)\./.test(k)) { const [id, ...r] = k.slice(k.indexOf('.') + 1).split('/'), o = F.cast.find((q) => q.id === id); return !o ? st.h ?? .5 : /^gegen/.test(r[0] || '') ? Math.max(.1, Math.min(.92, (o.st?.h ?? .5) + (o.p.base === 'f' ? -.4 : .4))) : o.st?.h ?? st.h ?? .5; } if (k.startsWith('gegen')) return Math.max(.1, Math.min(.92, (st.h ?? .5) + (c.p.base === 'f' ? -.4 : .4))); const p = c.formen?.[k]?.p; return p ? stimmeVon(p).h : st.h ?? .5; }; return { ...st, h: o.z === undefined ? von(o.f) : von(o.f) + (von(o.z) - von(o.f)) * o.s }; }
export const figur = (p, name, i = 0) => ({ id: neuId(), name: (name || 'Figur').slice(0, 24), c: FARBEN[i % FARBEN.length], p: { ...kopie(p) }, st: stimmeVon(p) });
export const ausVorlage = (id, i = 0, o = {}) => { const q = PRESETS.find((x) => x.id === id) || PRESETS[0]; return figur({ ...defaults(), ...q.p, ...o }, q.name, i); };
/** Vorlage fuer ein neues Set: steht normal da, und die Waffe bleibt erst einmal in der Requisite */
export const fuersSet = (id, i = 0) => { const c = ausVorlage(id, i, { pose: 'stand', move: '' }); if (c.p.gw && c.p.gw !== 'ohne') { c.waffe = c.p.gw; c.p.gw = 'ohne'; } return c; };
export const redeDauer = (s, x = '') => aufBild(Math.max(.6, silben(s).d * (/traurig|weinen|muede/.test(x) ? 1.18 : /wut|ruf|schock/.test(x) ? .94 : 1.04)));
export const ROH = (e, w, f = 'atem', o = {}) => ({ roh: { e, w, f, ...o } });
export function neuSzene(o = {}) { return { id: neuId(), name: o.name || '', set: 'sakura', zeit: 'tag', wetter: 'klar', wind: 30, saat: 0, sonne: 0, luft: 'aus', look: 'klar', auto: true, d: 5, rollen: [], cuts: [{ id: neuId(), d: 5, roh: { e: 'gruppe', w: '', f: 'atem' } }], clips: [], ue: { n: 'schnitt', d: .8 }, ...o }; }
export function neuFilm(o = {}) { return { v: 1, id: neuId(), name: 'Neuer Film', fmt: '16:9', t: Date.now(), ut: true, stimmen: 'murmel', zweier: false, akz: '#ff4b33', misch: {}, cast: [], sz: [], ...o }; }
export const TAETIG = { spiel: 1, text: 1, mimik: 1, blick: 1 };
/** Laenge der Szene = Summe der Cuts */
export const laenge = (sz) => (sz.d = rd(sz.cuts.reduce((a, c) => a + c.d, 0)));
/** Szene mindestens bis t verlaengern: der letzte Cut waechst mit */
export function reicht(sz, t) { const e = laenge(sz); if (t > e + .001) { const c = sz.cuts[sz.cuts.length - 1]; c.d = aufBild(c.d + t - e); laenge(sz); } return sz.d; }
/** Musik, die aus frueheren Szenen in Szene i hineinlaeuft: { c, von } mit von = Beginn relativ zu Szene i */
export function musikDavor(F, i) { let t = 0, L = []; for (let k = 0; k < i; k++) { const M = F.sz[k].clips.filter((c) => c.k === 'musik').sort((a, b) => a.t - b.t); if (M.length) L = []; for (const c of M) if (c.weiter) L = [{ c, von: t + c.t, k }]; t += F.sz[k].d; } return L.map((q) => ({ ...q, von: q.von - t })); }
/** Wie lange ein durchlaufendes Stueck klingt: bis zur naechsten eigenen Musik oder bis zum Schluss */
export function musikBis(F, i, c) { let d = F.sz[i].d - c.t; for (let k = i + 1; k < F.sz.length; k++) { const M = F.sz[k].clips.filter((q) => q.k === 'musik'); if (M.length) return d + Math.min(...M.map((q) => q.t)); d += F.sz[k].d; } return d; }
export const ende = (sz) => sz.clips.reduce((a, c) => (c.k === 'musik' || c.k === 'fx' && EFFEKTE[c.n]?.g === 'luft' ? a : Math.max(a, c.t + c.d)), 0);
export const dauerVon = (c) => (c.art === 'move' ? (MOVES[c.n]?.once ? MOVES[c.n].T : Math.max(2, Math.round(2.4 / span(c.n)) * span(c.n))) : 2);

/** Alles ordnen und auf gueltige Werte bringen (fremde Dateien, aeltere Fassungen) */
export function sauber(f) {
  if (!f || typeof f !== 'object' || !Array.isArray(f.sz) || !f.sz.length) return null; const n = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), t = (v, l = 80) => (typeof v === 'string' ? v.slice(0, l) : ''), F = { ...neuFilm(), ...f }; F.id = t(F.id, 40) || neuId(); F.name = t(F.name, 60) || 'Film'; const D = defaults(), form = (v) => { const p = { ...D }; for (const k in v) if (k in D ? typeof v[k] === typeof D[k] || D[k] === null : /^(cp|mx|clip)$/.test(k)) p[k] = v[k]; for (const k in v) if (!(k in D) && /^(string|number|boolean)$/.test(typeof v[k])) p[k] = v[k]; if (p.base !== 'm') p.base = 'f'; if (p.base === 'f' && p.top === 'ohne') p.top = 'sport'; return p; };
  F.cast = (Array.isArray(f.cast) ? f.cast : []).slice(0, 24).filter((c) => c && c.p && typeof c.p === 'object').map((c, i) => { const p = form(c.p), Z = {}; for (const [k, q] of Object.entries(c.formen && typeof c.formen === 'object' ? c.formen : {}).slice(0, 12)) if (q?.p && typeof q.p === 'object') Z[k.slice(0, 50)] = { l: t(q.l, 24), p: form(q.p) }; return { ...(Object.keys(Z).length ? { formen: Z } : {}), ...(/^(katana|gross|stab)$/.test(c.waffe) ? { waffe: c.waffe } : {}), id: t(c.id, 40) || neuId(), name: t(c.name, 24) || 'Figur', c: /^#[0-9a-f]{6}$/i.test(c.c) ? c.c : FARBEN[i % 8], p, st: { h: n(c.st?.h, 0, 1, .5), k: n(c.st?.k, 0, 1, .2), ...(c.st?.a === 'stumm' ? { a: 'stumm' } : {}) } }; });
  const da = new Set(F.cast.map((c) => c.id)); F.sz = f.sz.slice(0, globalThis.EIGA_PRO ? 500 : 60).filter((s) => s && typeof s === 'object').map((s) => { const S = { ...neuSzene(), ...s }; S.id = t(S.id, 40) || neuId(); S.rollen = (Array.isArray(s.rollen) ? s.rollen : []).filter((r) => r && da.has(r.w)).map((r) => ({ ...r, x: n(r.x, -60, 60, 0), z: n(r.z, -60, 60, 0), th: n(r.th, -720, 720, 0) })); S.cuts = (Array.isArray(s.cuts) && s.cuts.length ? s.cuts : [{ d: 4, roh: { e: 'gruppe', w: '', f: 'atem' } }]).slice(0, 300).map((c) => { const q = { ...c, id: t(c.id, 40) || neuId(), d: aufBild(n(c.d, .125, 120, 3)) }; const ok = (k) => k && [k.p, k.z].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) && Number.isFinite(k.f); if (!ok(q.a)) { delete q.a; q.b = null; q.roh ??= { e: 'gruppe', w: '', f: 'atem' }; } if (q.b && !ok(q.b)) q.b = null; return q; }); S.clips = (Array.isArray(s.clips) ? s.clips : []).slice(0, 1200).filter((c) => c && typeof c.k === 'string' && (!TAETIG[c.k] || da.has(c.w))).map((c) => ({ ...c, id: t(c.id, 40) || neuId(), t: n(c.t, 0, 3600, 0), d: n(c.d, .05, 600, 1) })); laenge(S); return S; }); return F.sz.length ? F : null;
}

// ---------- Bearbeiten mit Rueckgaengig
export class Akte {
  constructor(film, neu) { this.film = film; this.neu = neu; this.v = [JSON.stringify(film)]; this.i = 0; this.schmutz = false; }
  /** nach einer Aenderung festhalten; gleiche Marke innerhalb kurzer Zeit wird zusammengefasst */
  merke(marke = '') { const s = JSON.stringify(this.film), n = performance.now(); if (s === this.v[this.i]) return; if (marke && marke === this.marke && n - this.mt < 900 && this.i > 0) { this.v[this.i] = s; this.v.length = this.i + 1; } else { this.v.length = this.i + 1; this.v.push(s); if (this.v.length > 120) this.v.shift(); this.i = this.v.length - 1; } this.marke = marke; this.mt = n; this.schmutz = true; this.film.t = Date.now(); this.neu?.('merke'); }
  get kannZ() { return this.i > 0; } get kannV() { return this.i < this.v.length - 1; }
  geh(d) { const j = this.i + d; if (j < 0 || j >= this.v.length) return false; this.i = j; const o = JSON.parse(this.v[j]); for (const k in this.film) delete this.film[k]; Object.assign(this.film, o); this.marke = ''; this.schmutz = true; this.neu?.('zeit'); return true; }
}

// ---------- Speicher: IndexedDB, sonst nur fuer diese Sitzung
const LAGER = { filme: new Map(), ton: new Map(), kv: new Map() }; let db, dbV;
export const fest = () => !!db;
function oeffne() { return (dbV ??= new Promise((ok) => { try { const r = indexedDB.open('eiga', 1); r.onupgradeneeded = () => { for (const s of ['filme', 'ton', 'kv']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => { db = r.result; db.onclose = () => { db = null; dbV = null; }; ok(db); }; r.onerror = r.onblocked = () => ok(null); setTimeout(() => ok(db || null), 2500); } catch { ok(null); } })); }
const tx = async (s, m, f) => { const d = await oeffne(); if (!d) return f(null); return new Promise((ok, no) => { let r; try { const t = d.transaction(s, m); r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('Speicher')); } catch (e) { no(e); } }); };
const hol = async (s, k) => { try { const v = await tx(s, 'readonly', (o) => o?.get(k)); if (db) return v; } catch { /* weiter unten */ } return LAGER[s].get(k); }, leg = async (s, k, v) => { LAGER[s].set(k, v); try { await tx(s, 'readwrite', (o) => o?.put(v, k)); return !!db; } catch { return false; } }, loesch = async (s, k) => { LAGER[s].delete(k); try { await tx(s, 'readwrite', (o) => o?.delete(k)); } catch { /* war nur im Speicher */ } }, alle = async (s) => { try { const v = await tx(s, 'readonly', (o) => o?.getAll()); if (db) return v; } catch { /* weiter unten */ } return [...LAGER[s].values()]; };
export const Lager = {
  filme: async () => (await alle('filme')).filter((f) => f?.film).sort((a, b) => b.t - a.t), film: (id) => hol('filme', id), sichern: (film, img) => leg('filme', film.id, { id: film.id, film: kopie(film), img, t: Date.now(), d: film.sz.reduce((a, s) => a + s.d, 0) }),
  weg: async (id) => { const f = await hol('filme', id); await loesch('filme', id); for (const a of toene(f?.film)) if (!(await Lager.filme()).some((q) => toene(q.film).has(a))) await loesch('ton', a); }, ton: (id) => hol('ton', id), tonSichern: async (blob) => { const id = 'a' + neuId(); await leg('ton', id, blob); return id; }, kv: (k) => hol('kv', k), setzeKv: (k, v) => leg('kv', k, v), wegKv: (k) => loesch('kv', k),
};
export const toene = (f) => { const s = new Set(); for (const z of f?.sz || []) for (const c of z.clips) if (c.aud) s.add(c.aud); return s; };
/** Projektdatei mit allen Aufnahmen */
export async function datei(film) { const ton = {}; for (const id of toene(film)) { const b = await Lager.ton(id); if (b) ton[id] = { t: b.type, d: await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(b); }) }; } return new Blob([JSON.stringify({ eiga: 1, film, ton })], { type: 'application/json' }); }
export async function oeffneDatei(file) { const o = JSON.parse(await file.text()), f = sauber(o?.eiga ? o.film : null); if (!f) throw new Error('keine Filmdatei'); f.id = neuId(); const neu = {}; for (const [k, q] of Object.entries(o.ton || {})) { const s = atob(q.d), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); neu[k] = await Lager.tonSichern(new Blob([a], { type: String(q.t || 'audio/mp4') })); } for (const z of f.sz) for (const c of z.clips) if (c.aud) { if (neu[c.aud]) c.aud = neu[c.aud]; else delete c.aud; } await Lager.sichern(f, ''); return f; }
export { hash, TITEL };
