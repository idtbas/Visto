// Eine inszenierte Verwandlung in einen Film setzen: als eigene kleine Szene oder mitten hinein. Studio, Visual Novel und Claude (MCP) gehen alle hier durch.
import { formBei, kopie, laenge, neuId, neuSzene, rd } from '../eiga/modell.js';
import { gegenForm, imKoerper, STILE } from '../wandel.js';
import { PRESETS } from '../presets.js';
import { ARTEN } from './fluss.js';
import { Rolle } from '../eiga/spiel.js';
import { inszeniere, einfuegen, ORT } from './regie.js';

const hell = (c) => { const n = parseInt((c || '#8fdcff').slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map((v) => Math.round(v * .55 + 255 * .45).toString(16).padStart(2, '0')).join(''); };
const SITZT = /stuhl|sitz|seiza|hocke|knien|liegen|bauch|bettkante/;
/** fertige Werte einer Form: '' = wie am Anfang, gegen.stil, als.<Figur>/<Form>, eigene */
export function koerper(F, c, k, n = 0) { if (!k || n > 4) return c.p; if (/^(als|ganz)\./.test(k)) { const [id, ...r] = k.slice(k.indexOf('.') + 1).split('/'), o = F.cast.find((q) => q.id === id), p = o && koerper(F, o, r.join('/'), n + 1); return !o ? c.p : k[0] === 'g' ? { ...p, name: c.p.name } : imKoerper(c.p, p); } return k.startsWith('gegen') ? gegenForm(c.p, k) : c.formen?.[k]?.p || c.p; }
/** ist das eine Form, die diese Figur annehmen kann? */
export const formGibt = (F, c, k) => k === '' || !!c.formen?.[k] || /^gegen(\.(\w+))?\+?$/.test(k) && (!/\./.test(k) || !!STILE[k.replace(/^gegen\.|\+$/g, '')]) || /^(als|ganz)\./.test(k) && F.cast.some((q) => q.id === k.slice(k.indexOf('.') + 1).split('/')[0] && q.id !== c.id);
/** wer sich in eine Frau verwandelt, steht nicht mit nacktem Oberkoerper da */
const bedeckt = (c) => { if (c.p.base === 'm' && c.p.top === 'ohne') { c.p.top = 'shirt'; c.p.cTop = '#f6f5f1'; c.p.cTop2 = '#b9bdc6'; } };
const leer = (sz) => !sz.clips.some((c) => /^(text|spiel|titel|mimik|fx)$/.test(c.k));
/** steht w in dieser Szene still? Dann beginnt die neue am selben Platz */
function platzVon(sz, w) { const r = sz.rollen.find((q) => q.w === w); return r && !r.sitz && !SITZT.test(r.pose || '') && !sz.clips.some((c) => c.k === 'spiel' && c.w === w && (c.art === 'weg' || c.hin || c.art === 'dreh')) ? { x: r.x, z: r.z, th: r.th } : null; }

/** Wo steht w zur Zeit t und wie? */
function standBei(sz, w, t) { const r = sz.rollen.find((q) => q.w === w); if (!r) return null; try { const R = new Rolle(r, sz, null, 172), i = R.abschnitt(t), s = R.S[i], o = R.ort(t, i); return { x: rd(o.x), z: rd(o.z), th: rd(o.th ?? r.th), sitz: rd(o.sitz || 0), pose: s.art === 'weg' ? 'stand' : s.pose || r.pose || 'stand' }; } catch { return { x: r.x, z: r.z, th: r.th, sitz: r.sitz || 0, pose: r.pose || 'stand' }; } }
const sofort = (w, q, t = 0) => ({ id: neuId(), k: 'spiel', art: 'pose', w, n: q.pose || 'stand', sitz: q.sitz || 0, ...(q.sitz || SITZT.test(q.pose || '') ? { bleibt: true } : {}), hin: [q.x, q.z, q.th], t, d: .05, sofort: 1 });

/** o: { w, zu, art, tempo, worte, mit, hier, davor, t, musik, zuA, zuB, bleibt }. hier: in die laufende Szene ab t, sonst als eigene Szene danach (oder in die leere Szene).
 *  Aendert den Film und liefert { i: erste Szene, n: wie viele, t, d } */
export function drehe(F, i, o) {
  const sz = F.sz[i], c = F.cast.find((q) => q.id === o.w), m = o.mit ? F.cast.find((q) => q.id === o.mit) : null; if (!sz || !c) throw Error('Diese Figur gibt es im Film nicht'); let art = ARTEN[o.art] ? o.art : m ? 'tausch' : 'genetisch'; if (ARTEN[art].paar && (!m || m === c)) throw Error('Für einen Tausch braucht es zwei verschiedene Figuren: Es fehlt „mit“');
  if (!ARTEN[art].paar && m) throw Error(`„${ARTEN[art].l}“ geht nur mit einer Figur. Für zwei: Körpertausch oder Seelentausch`); laenge(sz); const t = Math.max(0, Math.min(sz.d, o.t ?? sz.d)), tv = o.hier ? Math.max(0, t - .001) : o.davor ? -1 : sz.d + .001, fa = formBei(F, i, c.id, tv).f, fb = m ? formBei(F, i, m.id, tv).f : '';
  const seele = !!ARTEN[art].nurlicht, vor = seele ? 'ganz.' : 'als.', steckt = (f, id) => (f === vor + id ? '' : f?.startsWith(vor + id + '/') ? f.slice((vor + id).length + 1) : null), hA = m ? steckt(fb, c.id) : null, hB = m ? steckt(fa, m.id) : null, /* jeder steckt gerade im Koerper des anderen, vielleicht in einem verwandelten: dann geht es nach Hause */ heim = hA !== null && hB !== null, zuA = o.zuA !== undefined ? o.zuA : heim ? hA : m ? vor + m.id + (fb ? '/' + fb : '') : o.zu ?? '', zuB = o.zuB !== undefined ? o.zuB : heim ? hB : m ? vor + c.id + (fa ? '/' + fa : '') : '';
  if (!m && zuA === fa) throw Error(zuA || fa ? `${c.name} steckt schon in diesem Körper` : `${c.name} ist an dieser Stelle gar nicht verwandelt`); if (!m && !formGibt(F, c, zuA)) throw Error(`Die Form „${zuA}“ gibt es für ${c.name} nicht`);
  bedeckt(c); if (m) bedeckt(m); const a = koerper(F, c, fa), b = m ? koerper(F, m, fb) : koerper(F, c, zuA), nurZimmer = /^(spiegel|schlaf)$/.test(art), hier = o.hier && !(nurZimmer && (sz.set !== 'zimmer' || art === 'schlaf')), set = nurZimmer ? 'zimmer' : sz.set;
  const I = inszeniere({ w: c.id, mit: m?.id, zu: zuA, zuB, von: fa, art, heim: m ? o.heim || heim : zuA === '', tempo: o.tempo, worte: o.worte, a, b, set, fa: hell(c.c), fb: hell(m?.c), ...(hier && m ? { ort: { mitte: mitteVon(sz, c.id, m.id) } } : {}) });
  /* Seelentausch: Danach steckt jede Figur ganz im Koerper der anderen und steht auch dort. Im Bild aendert sich nichts, aber jeder spricht nun aus dem anderen Mund */
  const wechsel = (tt, pa, pb) => (seele ? [[c, zuA], [m, zuB]].map(([q, k]) => ({ id: neuId(), k: 'fx', n: 'wandel', w: q.id, zu: k, t: tt, d: .05 })).concat(pa && pb ? [sofort(c.id, pa, tt), sofort(m.id, pb, tt)] : []) : []), frei = { x: 0, z: 0, th: 0, pose: 'stand' };
  if (hier) {
    const da = [c, m].filter(Boolean).map((q) => { const s = standBei(sz, q.id, tv), p = I.rollen?.[q.id]; if (!sz.rollen.some((r) => r.w === q.id)) sz.rollen.push({ w: q.id, ...frei, ...(p || {}), gef: 'neutral', blick: 'auto' }); const sitzt = s && (s.sitz || SITZT.test(s.pose)), a = p ? { ...frei, ...s, ...p } : sitzt ? { x: rd(s.x + Math.sin(s.th * Math.PI / 180) * .55), z: rd(s.z + Math.cos(s.th * Math.PI / 180) * .55), th: s.th, pose: 'stand', sitz: 0 } : null; if (a) I.clips.unshift(sofort(q.id, a)); return a ? s || a : s; });
    /* wer mit dem Ruecken zum Publikum steht, wendet sich zu und danach zurueck */ const um = !m && da[0] && !I.clips.some((x) => x.sofort || x.art === 'dreh') ? ((da[0].th + 180) % 360 + 360) % 360 - 180 : 0, dreht = Math.abs(um) > 80, dre = (th, tt, d) => ({ id: neuId(), k: 'spiel', art: 'dreh', w: c.id, zu: Math.round((th + 360) % 360), t: tt, d }); if (dreht) I.clips.unshift(dre(um < 0 ? -42 : 42, 0, .8)); /* waehrend der Verwandlung ganz bei sich: niemand zieht den Blick (und damit den Koerper) weg */ if (!m && sz.rollen.length > 1 && !I.clips.some((x) => x.k === 'blick' && x.w === c.id)) I.clips.unshift({ id: neuId(), k: 'blick', w: c.id, zu: '', t: 0, d: I.d });
    einfuegen(sz, I, t); const e = rd(t + I.d); if (dreht) sz.clips.push(dre(um, e, .8)); if (seele && !o.bleibt) sz.clips.push(...wechsel(e, da[1], da[0])); else { sz.clips.push(...wechsel(e)); for (const [n, q] of [c, m].filter(Boolean).entries()) if (da[n] && I.clips.some((x) => x.sofort && x.w === q.id)) sz.clips.push(sofort(q.id, da[n], e)); }
    return { i, n: 1, t, d: I.d, art: I.art };
  }
  const neu = (Q, vor, rollen, patch = {}) => { const n = neuSzene({ set, zeit: sz.zeit, wetter: sz.wetter, wind: sz.wind, saat: sz.saat, sonne: sz.sonne, luft: sz.luft, look: sz.look, ...(sz.zeichnung ? { zeichnung: sz.zeichnung } : {}), ...patch, auto: false, name: patch.name || ARTEN[art].l, ue: vor ? { n: 'blende', d: 1 } : { n: 'schnitt', d: .8 }, rollen, cuts: Q.cuts, clips: Q.clips }); laenge(n); if (o.musik !== false && Q.m) n.clips.push({ id: neuId(), k: 'musik', n: Q.m, t: 0, d: n.d, saat: Math.floor(Math.random() * 40), v: .8 }); return n; };
  const mitte = ORT[set]?.mitte || [0, 0], rolle = (w) => ({ w, x: mitte[0], z: mitte[1], th: 0, pose: 'stand', gef: 'neutral', blick: 'auto', ...((set === sz.set && platzVon(sz, w)) || {}), ...(I.rollen?.[w] || {}) }), S = [neu(I, 0, [rolle(c.id), ...(m ? [rolle(m.id)] : [])], art === 'schlaf' ? { zeit: 'nacht' } : {})];
  if (I.weiter) { const q = I.weiter; S.push(neu({ cuts: q.cuts, clips: q.clips, m: q.m || I.m }, 1, S[0].rollen.map((r) => ({ ...r, ...(q.rollen?.[r.w] || {}) })), { ...(q.patch || {}), name: q.name || 'Am nächsten Morgen' })); }
  if (seele) { const q = S[0], [ra, rb] = q.rollen; q.clips.push(...wechsel(rd(q.d - .01), rb, ra)); }
  const ersetzt = leer(sz) && !o.immerNeu && !o.davor, k = ersetzt || o.davor ? i : i + 1; if (ersetzt) S[0].ue = sz.ue || S[0].ue; F.sz.splice(k, ersetzt ? 1 : 0, ...S); return { i: k, n: S.length, t: 0, d: rd(S.reduce((x, s) => x + s.d, 0)), art: I.art };
}
function mitteVon(sz, a, b) { const A = sz.rollen.find((r) => r.w === a), B = sz.rollen.find((r) => r.w === b); return A && B ? [rd((A.x + B.x) / 2), rd((A.z + B.z) / 2)] : A || B ? [(A || B).x, (A || B).z] : ORT[sz.set]?.mitte || [0, 0]; }

/** Wort zu Form: „frau“, „mann“, „elegant“, „frau elegant neue kleidung“, „Mira“, „zurück“, Vorlagen. Fuer Claude */
export function formWort(F, c, wort) {
  const k = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}. +]/gu, ' ').replace(/\s+/g, ' ').trim(), s = k(wort), neu = /neue?r? (kleid|outfit|garderobe|sachen)|passend|\+$/.test(s), r = s.replace(/(mit |in )?neue?r?n? (kleidung|kleider|kleid|outfit|garderobe|sachen)|passend|\+$/g, '').trim(); if (formGibt(F, c, String(wort ?? ''))) return String(wort ?? '');
  if (/^(zurueck|zuruck|original|normal|vorher|selbst)$/.test(r) || !r) return ''; for (const [q, f] of Object.entries(c.formen || {})) if (k(q) === r || k(f.l) === r) return q; const T = r.split(' '), st = T.find((x) => STILE[x] || Object.values(STILE).some((q) => k(q.l) === x)), stil = st && (STILE[st] ? st : Object.keys(STILE).find((q) => k(STILE[q].l) === st));
  if (T.some((x) => /^(frau|weiblich|mann|mannlich|maennlich|gegenstuck|gegenstueck|gegen)$/.test(x)) || stil) { const b = T.some((x) => /^(mann|mannlich|maennlich)$/.test(x)) ? 'm' : T.some((x) => /^(frau|weiblich)$/.test(x)) || stil ? 'f' : c.p.base === 'f' ? 'm' : 'f'; return b === c.p.base ? '' : 'gegen' + (stil && b === 'f' ? '.' + stil : '') + (neu ? '+' : ''); }
  const o = F.cast.find((q) => q !== c && k(q.name) === r); if (o) return 'als.' + o.id; const v = PRESETS.find((q) => q.id === r || k(q.name) === r); if (v) { const p = { ...kopie(c.p), ...kopie(v.p), gw: 'ohne' }; (c.formen ??= {})['v' + v.id] = { l: v.name, p }; return 'v' + v.id; }
  throw Error(`Die Form „${wort}“ kenne ich nicht. Möglich: frau, mann, zurück, ein Stil (${Object.keys(STILE).join(', ')}), dazu „neue kleidung“, der Name einer anderen Figur im Film oder eine Vorlage (${PRESETS.map((q) => q.id).join(', ')})`);
}

const klar = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const wer = (F, n) => { const c = F.cast.find((q) => q.id === n) || F.cast.find((q) => klar(q.name) === klar(n)) || F.cast.find((q) => klar(n) && klar(q.name).startsWith(klar(n))); if (!c) throw Error(`Die Figur „${n}“ gibt es im Film nicht. Es gibt: ${F.cast.filter((q) => !q.off).map((q) => q.name).join(', ')}`); return c; };
/** Auftrag in Worten, wie ihn Claude gibt: { figur, zu, art, tempo, mit, worte, szene (ab 1), bei }. Liefert { i, n, t, d, was } */
export function verwandle(F, o) {
  const c = wer(F, o.figur), m = o.mit ? wer(F, o.mit) : null, art = o.art ? Object.keys(ARTEN).find((k) => k === o.art || klar(ARTEN[k].l) === klar(o.art)) : undefined; if (o.art && !art) throw Error(`Die Art „${o.art}“ gibt es nicht. Möglich: ${Object.entries(ARTEN).map(([k, a]) => `${k} (${a.l})`).join(', ')}`);
  if (o.szene !== undefined && !F.sz[o.szene - 1]) throw Error(`Szene ${o.szene} gibt es nicht (1 bis ${F.sz.length})`); const i = o.szene ? o.szene - 1 : F.sz.length - 1, hier = o.bei !== undefined; if (o.worte && typeof o.worte === 'object') { const gut = m ? ['a1', 'b1', 'a2', 'b2', 'a3', 'b3', 'a4', 'b4'] : ['vor', 'mitte', 'stimme', 'nach']; for (const k in o.worte) if (!gut.includes(k)) throw Error(`Bei „worte“ gibt es „${k}“ nicht. Möglich: ${gut.join(', ')}`); }
  const fa = formBei(F, i, c.id, hier ? o.bei - .001 : 1e6).f, zu = m ? undefined : o.zu === undefined || o.zu === '' ? (fa ? '' : 'gegen') : formWort(F, c, o.zu), R = drehe(F, i, { w: c.id, mit: m?.id, zu, art, tempo: o.tempo, worte: o.worte, hier, t: o.bei }); const name = !m && (zu ? (F.cast.find((q) => /^(als|ganz)\./.test(zu) && q.id === zu.split(/[./]/)[1])?.name || F.cast.find((q) => q.id === c.id).formen?.[zu]?.l || zu.replace(/^gegen\.?/, c.p.base === 'm' ? 'Frau ' : 'Mann ').replace('+', ' mit neuer Kleidung').trim()) : 'sich selbst zurück');
  return { ...R, was: m ? `${c.name} und ${m.name}: ${ARTEN[R.art].l}` : `${c.name} wird ${name}: ${ARTEN[R.art].l}` };
}
