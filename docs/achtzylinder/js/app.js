import { Klang, lade, NR } from './klang.js';
import { Bild, umriss } from './bild.js';
import { MOTOREN } from './motoren.js';
import { TEILE, stamm, serienwerte, umbau } from './baukasten.js';
import { VORLAGEN } from './vorlagen.js';
import { Bauseite } from './bauseite.js';
import { plane } from './bauplan.js';
import { bahn, ORTE, MEILE } from './strecke.js';
import { zylinderBild } from './zylinder.js';
import { Orgel, LIEDER } from './orgel.js';
import { Original, ORIGINALE } from './original.js';
import { Service } from './service.js';
import { info as teilInfo } from './namen.js';
import { Tastatur } from './tastatur.js';
import { Tipps } from './tipps.js';
import { aufgaben, freierTipp } from './aufgaben.js';
import { tonQuelle } from './geraeusch.js';
const $ = id => document.getElementById(id), zahl = (x, n = 0) => (+x).toFixed(n).replace('.', ',').replace('-', '−'), klemm = (x, a, b) => Math.min(b, Math.max(a, x));
// S.motor ist ein Serienmotor, 'eigen' oder ein Motor aus der eigenen Garage; S.um hält je Motor nur die Abweichungen von der Serie
const basis = (id = S.motor) => S.meine[id]?.stamm || id, um = () => S.um[S.motor] || {}, VON = Object.fromEntries(TEILE.map(t => [t.k, t]));
const motor = () => { const x = umbau(basis(), um(), S), m = S.meine[S.motor]; return m ? { ...x, name: m.name } : x; };
// Einstellungen, die zu einem Motor gehören
const serie = e => ({ kurbel: 0, klappe: 0, wolle: .10, kruemmer: 1, knall: .35, kat: 1, x: 0, anlage: 0, faecher: 0, weite: 1, kerzen: 0, ausfall: 0, grenze: e.daten.rot, hart: 0, pruefN: Math.round(e.daten.rot*.42/50)*50, aufl: e.serie?.aufl || 0, druck: e.serie?.druck || .6, ventil: 0, lachgas: 0, pressluft: 0 });
const KERNW = { gas: 0, bremse: 0, an: 0, modus: 0, gang: 0, ort: 0, raum: 0, zeit: 1, wirbel: 3, mx: -4.3, my: .4, mz: 1.15, dreh: 0, typ: 0, auto: 1, pegel: 125, strasse: 0, stumm: 0, bahn: 0, fahrer: 1, orgel: 0, belag: 0, solo: 0, schlupf: 0, giess: 0, stoffe: 1, ...serie(MOTOREN[0]) };
let alt = {}; try { alt = JSON.parse(localStorage.getItem('achtzylinder')) || {}; } catch {}
const hot = await Promise.race([new Promise(f => window.claude?.hot?.ready ? window.claude.hot.ready(f) : f(window.claude?.hot?.data)), new Promise(f => setTimeout(f, 1200))]) || {};
const FASSUNG = 6, gilt = x => x?.fassung === FASSUNG ? x : x?.best ? { best: x.best } : {}; // ältere gemerkte Einstellungen passen nicht zum neuen Kern
const S = Object.assign({ ...KERNW, motor: 'v8', je: {}, um: {}, meine: {}, best: {}, vorrat: {}, zoom: 'wagen', reiter: 'mikro', gruppe: '', huelle: 'glas', fein: -1, quelle: 'bauen', szene: 0 }, gilt(alt), gilt(hot.S), { fassung: FASSUNG }, { gas: 0, bremse: 0, an: 0, zeit: 1, orgel: 0, solo: 0, lachgas: 0, pressluft: 0, giess: 0 }, alt.vor || {}, { vor: null });
if (S.bahn) Object.assign(S, { bahn: 0, strasse: 0, mx: -4.3, my: .4, mz: 1.15, dreh: 0 });
const merke = () => { try { localStorage.setItem('achtzylinder', JSON.stringify(S)); } catch {} }; window.claude?.hot?.snapshot?.(() => ({ S }));
const entwurf = () => { S.ohne = S.mont?.[S.motor]?.o || []; return plane(e, S); }, montiert = () => { const f = new Float32Array(320); for (const [i, v] of S.mont?.[S.motor]?.f || []) f[i] = v; return f; }; // was gerade ausgebaut, lose oder falsch gesteckt ist
let e = motor(), P = entwurf();
const paket = () => ({ id: basis() + '/' + e.zyl.n, plan: P.plan, bahn: bahn(e.art === 'rad' ? 1.22 : 1.12), n: e.daten.rot });
const klang = new Klang(Object.fromEntries(Object.keys(KERNW).map(k => [k, S[k]])), paket(), () => { e = motor(); P = entwurf(); return paket(); }), bild = new Bild($('bild'), S, e, P); klang.fein = S.fein; klang.mont = montiert(); window.__v8 = { S, klang, bild, get P() { return P; }, get e() { return e; }, get info() { return info; } };
function setze(neu) { Object.assign(S, neu); const vor = P; klang.setze(Object.fromEntries(Object.entries(neu).filter(([k]) => k in KERNW))); if (P !== vor) umgebaut(); if (Object.keys(neu).some(k => WICHTIG.has(k))) kurveAlt = true; bild.neu = true; zeige(); merke(); }
const WICHTIG = new Set(['druck', 'lachgas', 'pressluft', 'klappe', 'ausfall', 'kerzen']); // ändern die Leistung, aber nicht die Rohre
function umgebaut() { if (!laeuft) bild.baue(e, P); modellAlt = kurveAlt = true; }

// ---------- Originale ----------
const TON = !/\.github\.io$/.test(location.hostname); // die Tondateien des Nutzers liegen nicht auf der öffentlichen Seite
if (!TON && S.quelle === 'original') S.quelle = 'bauen'; const szenen = () => TON && ORIGINALE[S.motor], original = () => S.quelle === 'original' && !!szenen(), datei = new Original($('oWelle'), () => zeige());
function quelle(q) { // bauen, fahren oder original
  if (q === S.quelle && (q !== 'original' || szenen())) return; const war = original();
  if (q === 'original') { orgelAus(); lauf = null; horche(0); tritt('gas', 0); tritt('bremse', 0); if (!szenen()) { S.quelle = q; tausche(ORIGINALE[basis()] ? basis() : 'v8'); return; } if (laeuft) { setze({ an: 0 }); klang.schlafen(true); } } else if (war) { datei.halt(); if (laeuft) klang.schlafen(false); }
  if (q === 'bauen') { if (S.bahn || S.strasse) { lauf = null; tritt('gas', 0); tritt('bremse', 0); setze({ bahn: 0, modus: 0, ...mitfahren() }); } modellAlt = kurveAlt = true; } else if (S.quelle === 'bauen') horche(0);
  setze({ quelle: q });
}

// ---------- Auswahlen ----------
const QUER = [[-15, 15], [-9.3, 9.3], [-4.4, 4.4], [-12, 6.8]];
const amRohr = (vor, neben) => { const o = P.ort[1], n = P.strahl[1], s = o[1] < -.08 ? -1 : 1; return { mx: +(o[0] + n[0]*vor - Math.abs(n[1])*neben).toFixed(2), my: +(o[1] + n[1]*vor + s*Math.abs(n[0])*neben).toFixed(2), mz: +Math.max(.08, o[2] + n[2]*vor + neben*.4).toFixed(2), dreh: 0 }; };
const heck = () => e.art === 'rad' ? P.ort[1][0] : Math.min(-2.2, P.ort[1][0]), punkt = (p, dreh) => ({ mx: +p[0].toFixed(2), my: +p[1].toFixed(2), mz: +p[2].toFixed(2), dreh });
const PLAETZE = [
  ['Dahinter', () => ({ mx: +(heck() - 2).toFixed(1), my: e.art === 'rad' ? -.2 : .4, mz: 1.15, dreh: 0 }), 'wagen'], ['Neben dem Endrohr', () => amRohr(.10, .17), 'nah'], ['Im Abgasstrahl', () => amRohr(.43, 0), 'nah'], [() => e.art === 'rad' ? 'Unterm Helm' : 'Fahrersitz', () => punkt(e.wagen.sitz, 0), 'wagen'],
  ['Über dem Motor', () => punkt(e.mik?.motor || [e.block[0], .1, e.block[2] + (e.block[0] < 0 ? .62 : .49)], 0), 'wagen'], ['An der Ansaugung', () => { const o = e.saug.ort; return punkt(e.mik?.saug || (o[0] > 1.9 ? [o[0] + .29, o[1] + .17, o[2] + .02] : [o[0] - .04, o[1] + (o[1] > .1 ? .26 : .10), o[2] + .20]), o[0] > 1.9 ? 180 : 0); }, 'nah'],
  ['Daneben', () => ({ mx: -.5, my: 3.2, mz: 1.6, dreh: -90 }), 'wagen'], ['Am Straßenrand', () => ({ mx: 0, my: -4, mz: 1.6, dreh: 90, strasse: 1, modus: 1 }), 'weit'] ];
const wahl = (id, namen, werte, tun, ist) => { const el = $(id); let n0 = ''; el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) tun((typeof werte === 'function' ? werte() : werte)[b.dataset.i]); }); return () => { const n = (typeof namen === 'function' ? namen() : namen).map(x => typeof x === 'function' ? x() : x), w = typeof werte === 'function' ? werte() : werte, h = n.join('|'); if (h !== n0) { n0 = h; el.innerHTML = n.map((t, i) => `<button data-i="${i}">${t}</button>`).join(''); } el.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', !!ist(w[i]))); }; };
const einfach = (id, k, namen, werte, extra) => wahl(id, namen, werte, v => setze({ [k]: v, ...extra?.(v) }), v => S[k] === v);
const zahlen = n => Array.from({ length: n }, (_, i) => i);
const gleich = p => Object.entries(p).every(([k, v]) => k === 'modus' || Math.abs(S[k] - v) < .006) && S.strasse === (p.strasse || 0);
const amEnde = (v, d) => { const nah = [1, 2].find(i => gleich(PLAETZE[i][1]())); if (nah) { const p = P; P = plane(e, { ...S, ...d, anlage: v }); Object.assign(d, PLAETZE[nah][1]()); P = p; } return d; }; // steht das Mikrofon am Endrohr, wandert es mit
const mitfahren = () => ({ ...PLAETZE[0][1](), strasse: 0 }), kurs = () => S.modus === 1 && S.bahn;
const stellen = (p, z) => { klang.springe(p); setze({ ...p, zoom: z }); };
const zeigen = [
  wahl('quelle', ['Bauen', 'Schrauben', 'Fahren', ...(TON ? ['Original'] : [])], ['bauen', 'hand', 'fahren', ...(TON ? ['original'] : [])], q => { const h = q === 'hand' ? 1 : 0; if (h || q === 'bauen') hand(h); quelle(h ? 'bauen' : q); }, q => S.quelle === (q === 'hand' ? 'bauen' : q) && (S.quelle !== 'bauen' || (q === 'hand') === !!S.hand)),
  wahl('szenen', () => (szenen() || []).map(s => s[0]), () => zahlen(szenen()?.length || 0), i => setze({ szene: i }), i => S.szene === i),
  einfach('zoom', 'zoom', () => ['Nah', e.art !== 'rad' ? 'Wagen' : 'Bike', kurs() && S.strasse ? 'Strecke' : 'Weit'], ['nah', 'wagen', 'weit']),
  wahl('plaetze', PLAETZE.map(p => p[0]), PLAETZE, ([, p, z]) => { p = p(); const neu = { strasse: 0, ...p, ...(p.strasse ? { bahn: 0 } : {}), ...(p.strasse && S.raum === 2 ? { my: -3 } : p.strasse && S.raum === 3 ? { raum: 0 } : {}) }; klang.springe(neu, p.strasse && !(S.strasse && !S.bahn) ? [[6, -45], [2, 14], [4, 2]] : []); setze({ zoom: z, ...neu }); }, p => !(S.bahn && S.strasse) && gleich(p[1]())),
  einfach('typ', 'typ', ['Kunstkopf', 'Übersteuert nie', 'Studiomikrofone', 'Handy'], [0, 3, 1, 2]), einfach('auto', 'auto', ['Automatisch', 'Von Hand'], [1, 0]),
  wahl('stumm', ['Auspuff', 'Ansaugung', 'Motor', 'Reifen'], [1, 2, 4, 8], b => { const n = S.stumm ^ b; setze({ stumm: (n & 7) === 7 && (n & 8 || S.modus !== 1) ? 0 : n }); }, b => !(S.stumm & b)),
  einfach('anlage', 'anlage', () => e.anlagen.map(a => a.name), () => zahlen(e.anlagen.length), v => amEnde(v, { kat: e.anlagen[v].kat, faecher: Math.min(e.anlagen[v].fae, e.kruemmer.length - 1), ...(e.anlagen[v].einzel && S.aufl === 2 ? { aufl: 0 } : {}) })),
  einfach('faecher', 'faecher', () => e.kruemmer.map(k => k[0]), () => zahlen(e.kruemmer.length)), einfach('kat', 'kat', ['Serie', 'Sport', 'Ohne'], [1, 2, 0]), einfach('belag', 'belag', VON.belag.w.map(x => x[0]), VON.belag.w.map(x => x[1])), einfach('schlupf', 'schlupf', ['An', 'Aus'], [0, 1]),
  wahl('huelle', ['Glas', 'Zu', 'Ohne'], ['glas', 'zu', 'aus'], v => { werk?.setzeHuelle(v); setze({ huelle: v }); }, v => S.huelle === v), wahl('blick', () => S.hand ? ['Motor', 'Matte', 'Fahrzeug'] : ['Motor', 'Brennraum', 'Fahrzeug'], () => S.hand ? ['motor', 'matte', 'alles'] : ['motor', 'brand', 'alles'], v => { werk?.blick(v); zeige(); }, v => werk ? werk.fokus === v : v === 'motor'),
  einfach('kurbel', 'kurbel', () => e.folgen.map(q => q.name), () => zahlen(e.folgen.length)), einfach('klappe', 'klappe', ['Nach Kennfeld', 'Auf', 'Zu'], [0, 1, 2]),
  einfach('raum', 'raum', ['Freies Feld', 'Häuserschlucht', 'Tunnel', 'Tiefgarage'], [0, 1, 2, 3], v => ({ ...(v && S.bahn ? { bahn: 0, ...mitfahren() } : {}), ...(!S.bahn ? { my: klemm(S.my, ...QUER[v]), mx: v === 3 ? Math.max(S.mx, -7.8) : S.mx, mz: v === 3 ? Math.min(S.mz, 2.5) : S.mz } : {}) })),
  einfach('zeit', 'zeit', ['Echtzeit', '1/10', '1/50', '1/200'], [1, .1, .02, .005]), einfach('zeit3', 'zeit', ['Echtzeit', '1/10', '1/50', '1/200'], [1, .1, .02, .005]),
  wahl('fein', ['Automatisch', 'Normal', 'Fein', 'Sehr fein', 'Maximum'], [-1, 2, 4, 5, 6], v => { if (v === S.fein) return; S.fein = klang.fein = v; if (laeuft) klang.knoten(); setze({}); }, v => S.fein === v),
  wahl('modus', ['Stand', 'Fahren', 'Prüfstand'], [0, 1, 2], v => { orgelAus(); lauf = null; setze({ modus: v, gang: 0, ...(v !== 1 && (S.strasse || S.bahn) ? { bahn: 0, ...(S.strasse ? { ...mitfahren(), zoom: 'wagen' } : {}) } : {}) }); }, v => S.modus === v),
  einfach('gaenge', 'gang', () => ['Auto', ...e.gaenge.map((_, i) => i + 1)], () => zahlen(e.gaenge.length + 1)),
  einfach('fahrer', 'fahrer', ['Er fährt selbst', 'Ich fahre'], [1, 0]),
  wahl('bahn', ['Keine', 'Rundkurs', 'Viertelmeile'], [0, 1, 2], v => { orgelAus(); lauf = rundeAb = null; zuletzt = ''; tritt('gas', 0); tritt('bremse', 0); if (!v) { stellen({ bahn: 0, ...mitfahren() }, 'wagen'); return; } const p = { modus: 1, gang: 0, raum: 0, bahn: v, strasse: 1, fahrer: v === 1 ? 1 : 0, ...(v === 1 ? ORTE : MEILE)[0][1] }; klang.springe(p, [[8, 0], [2, 0], [4, 1]]); setze({ ...p, zoom: 'weit' }); if (v === 1) anwerfen(); }, v => (kurs() || 0) === v),
  wahl('streckenort', () => ['Mitfahren', ...(S.bahn === 2 ? MEILE : ORTE).map(o => o[0])], () => [null, ...(S.bahn === 2 ? MEILE : ORTE)], o => o ? stellen({ ...o[1], strasse: 1 }, 'weit') : stellen(mitfahren(), 'wagen'), o => o ? S.strasse && gleich({ ...o[1], strasse: 1 }) : !S.strasse) ];
const regler = [['weite', v => zahl(v*100) + ' %'], ['wolle', v => zahl(v/.6*100) + ' %'], ['kruemmer', v => zahl(v*100) + ' %'], ['pegel', v => zahl(v) + ' dB'], ['pruefN', v => zahl(v) + '/min']];
for (const [k, t] of regler) { const el = $(k), bau = k === 'wolle' || k === 'kruemmer' || k === 'weite'; el.addEventListener('input', () => { if (bau) el.closest('label').querySelector('output').textContent = t(+el.value); else setze({ [k]: +el.value }); }); if (bau) el.addEventListener('change', () => setze({ [k]: +el.value })); }
$('x').addEventListener('change', ev => setze({ x: ev.target.checked ? 1 : 0 }));
$('kerzen').onclick = ev => { const n = +ev.target.closest('button')?.dataset.n; if (n) setze({ kerzen: S.kerzen ^ (1 << (n - 1)) }); };
const BAUWERT = ['aufl', 'druck', 'anlage', 'kat', 'faecher', 'weite', 'kruemmer', 'wolle', 'x', 'kurbel', 'klappe', 'kerzen', 'ausfall', 'lachgas', 'pressluft'], anders = () => { if (S.um[S.motor] || klang.mont?.some(x => x)) return true; const s = serie(stamm(basis(), {})); return BAUWERT.some(k => S[k] !== s[k]); };
let vorher = null; // was „Zurück auf Serie“ weggeräumt hat, für den Rückweg
$('serie').onclick = () => { const id = S.motor, p = platzNr(), da = vorher?.id === id && !anders() ? vorher : null; vorher = da ? null : { id, um: S.um[id], mont: S.mont?.[id], S: Object.fromEntries(Object.keys(serie(e)).map(k => [k, S[k]])) }; if (da?.um) S.um[id] = da.um; else delete S.um[id]; if (S.mont) { if (da?.mont) S.mont[id] = da.mont; else delete S.mont[id]; } delete S.je[id]; Object.assign(S, serie(stamm(basis(), um())), da?.S); e = motor(); einbauen(p); };
$('ablegen').onclick = () => { let i = 1; while (S.meine['m' + i]) i++; const id = 'm' + i, gleiche = Object.values(S.meine).filter(m => m.name.startsWith(e.name)).length; S.meine[id] = { stamm: basis(), name: e.name + (gleiche ? ' Nr. ' + (gleiche + 1) : ' Umbau') }; S.um[id] = { ...um() }; if (S.vorrat[S.motor]) S.vorrat[id] = [...S.vorrat[S.motor]]; if (S.mont?.[S.motor]) { S.mont[id] = S.mont[S.motor]; delete S.mont[S.motor]; } delete S.um[S.motor]; delete S.je[S.motor]; S.motor = id; e = motor(); setze({}); $('eckdaten').textContent = 'Steht jetzt als „' + S.meine[id].name + '“ in der Garage.'; };
let sicher = 0; $('loeschen').onclick = () => { const id = S.motor, z = basis(); if (!sicher) { sicher = setTimeout(() => { sicher = 0; zeige(); }, 4000); zeige(); return; } clearTimeout(sicher); sicher = 0; tausche(z).then(() => { delete S.meine[id]; delete S.um[id]; delete S.je[id]; delete S.best[id]; delete S.vorrat[id]; delete S.mont?.[id]; zeige(); merke(); }); };

// ---------- Werkstatt ----------
let werk = null, modellAlt = true, modellAb = 0, kurveAlt = true, kurveAb = 0, klopfCtx = null; const platzNr = () => PLAETZE.findIndex(p => gleich(p[1]()));
const teileWerte = () => { const w = um(); return { ...serienwerte(basis(), w, S), ...w }; };
async function werkstattAuf() { if (werk || werkstattAuf.los) return; werkstattAuf.los = true; $('werkText').textContent = 'Der Motor wird aufgebaut …'; try { const { Werkstatt } = await import('./werkstatt.js'); const w = new Werkstatt($('werk')); w.beiTipp = tipp; w.modus = S.huelle; await werkbankAuf(w); werk = w; window.__v8.werk = w; modellAlt = true; $('werkText').textContent = ''; } catch (f) { $('werkText').textContent = 'Das Modell lässt sich hier nicht zeigen: ' + f.message + ' Bauen und Hören geht trotzdem.'; } }
function modell() { const t = performance.now(); modellAlt = false; try { if (!laeuft) werk.vorrat = service.gemerkt(); werk.baue(e, P, S, teileWerte()); tisch?.neu(); if (!modell.da) { modell.da = true; werk.blick(sicht3(S.gruppe), true); } if (S.gruppe === 'alle' || !S.gruppe) bank.zeige(); } catch (f) { console.error(f); $('werkText').textContent = 'Dieser Umbau lässt sich nicht zeichnen.'; } bank.takt = Math.max(110, Math.min(600, 2.5*(performance.now() - t))); }
// Werkbank: Teile, Schrauben, Kabel von Hand
let tisch = null, hseite = null; const sage = (t, u = '') => { schild(''); const s = $('schild'); clearTimeout(schildUhr); s.hidden = false; s.innerHTML = `<b>${t}</b>${u ? `<span>${u}</span>` : ''}`; const B = $('buehne').getBoundingClientRect(); s.style.left = Math.max(14, (B.width - s.offsetWidth)/2) + 'px'; s.style.top = '86px'; schildUhr = setTimeout(() => { s.hidden = true; }, 3600); };
async function werkbankAuf(w) { const [{ Werkbank }, { Handseite }] = await Promise.all([import('./werkbank.js'), import('./handseite.js')]); tonQuelle(() => klang.ctx?.state === 'running' ? klang.ctx : null); if (!S.mont || typeof S.mont !== 'object') S.mont = {};
  tisch = new Werkbank(w, { S, klang, service, info: () => laeuft ? info : null, laeuft: () => laeuft, merke, setze, sage, klopfe: null, gemessen: () => { kurveAlt = true; }, neubau: () => { modellAlt = true; }, rohre: o => { if ((S.ohne || []).join() === o.join()) return; P = entwurf(); klang.umbaue(paket()); if (!laeuft) bild.baue(e, P); kurveAlt = true; } });
  hseite = new Handseite(tisch, { S, merke, sage }); tisch.hoerer.add(w_ => { tipps.takt(); if (w_ === 'wahl' && tisch.wahl && !tisch.wahl.zieht && $('auf').offsetParent && $('auf').getAttribute('aria-expanded') !== 'true') $('auf').click(); }); Object.assign(window.__v8, { tisch, hseite, tipps }); tisch.modus(!!S.hand); if (S.hand) hseite.zeige(); }
function hand(an) { S.hand = an; if (werk) { if (an) { werk.zerZiel = werk.zer = 0; $('zerlegen').value = 0; if (werk.fokus === 'brand') werk.blick('motor'); } tisch?.modus(!!an); werk.zerlegt = -1; } schild(''); hseite?.zeige(); zeige(); merke(); }
const wissen = () => ({ S, B: tisch, info: () => laeuft ? info : null, laeuft: () => laeuft, e: () => e, werte: () => P.werte, seite: () => hseite?.teil });
const tipps = new Tipps({ lage: () => tisch ? freierTipp(wissen()) : { t: 'Einen Moment, der Motor wird noch aufgebaut.' }, aufgaben: () => tisch?.w.welt ? aufgaben(wissen()) : [], zeige: z => { if (!S.hand) { hand(1); quelle('bauen'); } if (z.teil && tisch.wahl?.teil !== z.teil || z.stecker) hseite.teil = 'schrauben'; tisch.zeig(z); } });
const sicht3 = g => ({ stoffe: 'alles', alle: 'motor' }[g] || g || 'motor'), STOFFTEIL = new Set(['oel', 'wasser', 'benzin', 'strom']);
let teileVon = null, teileL = []; const teile = () => { if (!werk?.welt) return []; if (teileVon !== werk.welt) { teileVon = werk.welt; teileL = werk.teile(); } return teileL; };
function tipp(g, t, name, ort) { // erst der Name, dann die passende Seite. In der Teileliste und beim Anlasser bleibt die Seite, wie sie ist
  if (!S.an && !(info?.[0] > 40)) klopfen(t); schild(name, ort); if (S.gruppe === 'alle' || werk.fokus === 'brand') return; if (g === 'anlasser') { if (werk.fokus !== g) werk.blick(g); return; }
  const ziel = STOFFTEIL.has(g) ? 'stoffe' : g; if (ziel !== S.gruppe) { bank.oeffne(ziel, false, STOFFTEIL.has(g) ? g : undefined); } if (!$('auf').offsetParent) return; if ($('auf').getAttribute('aria-expanded') !== 'true') $('auf').click(); }
let schildUhr = 0; function schild(n, ort) { const s = $('schild'); clearTimeout(schildUhr); s.hidden = !n; if (!n) return; const t = teilInfo(n); s.innerHTML = `<b>${n}</b>${t ? `<span>${t}</span>` : ''}`; const B = $('buehne').getBoundingClientRect(), [x, y] = ort || [B.width/2, B.height*.30], w = s.offsetWidth, h = s.offsetHeight; s.style.left = klemm(x - w/2, 14, Math.max(14, B.width - w - 14)) + 'px'; s.style.top = klemm(y - h - 22, 74, Math.max(74, B.height - h - 70)) + 'px'; schildUhr = setTimeout(() => { s.hidden = true; }, 5200); }
function zeigeTeil(n) { werk?.zeigeTeil(n); schild(n); }
async function klopfen(t) { const { klopfe } = await import('./klopfen.js'); const c = klang.ctx?.state === 'running' ? klang.ctx : klopfCtx ??= new (window.AudioContext || window.webkitAudioContext)(); if (c.state !== 'running') await c.resume(); klopfe(c, t); }
function teil(k, v, zieht = false) { // ein Teil tauschen; ohne Wert zurück auf Serie
  const t = VON[k]; if (t.o) { setze({ [t.o]: v, ...(k === 'aufl' && v === 2 && e.anlagen[S.anlage].einzel ? amEnde(0, { anlage: 0, kat: e.anlagen[0].kat }) : {}) }); return; }
  const w = S.um[S.motor] ??= {}; delete w[k]; if (v !== undefined) { const G = serienwerte(basis(), w, S); if (v !== G[k === 'kroepf' ? 'kroepfN' : k]) w[k] = v; } if (!Object.keys(w).length) delete S.um[S.motor];
  const war = e.daten.rot, n = e.zyl.n, form = e.form, platz = platzNr(); e = motor(); S.anlage = Math.min(S.anlage, e.anlagen.length - 1); S.faecher = Math.min(S.faecher, e.kruemmer.length - 1); S.kurbel = Math.min(S.kurbel, e.folgen.length - 1); S.kerzen &= (1 << e.zyl.n) - 1; const D = e.daten, nach = {}; if (S.grenze === war || S.grenze > D.rot*1.04) nach.grenze = D.rot; nach.pruefN = klemm(S.pruefN, D.leer*1.2, D.rot*.95); Object.assign(S, nach);
  if (e.zyl.n !== n || k === 'form') { einbauen(platz); return; } P = entwurf(); if (platz >= 0 && !S.strasse && !S.solo) { const p = PLAETZE[platz][1](); if (!gleich(p)) { Object.assign(S, p); klang.springe(p); } } klang.setze(nach); klang.umbaue(paket(), zieht); umgebaut(); bild.neu = true; zeige(); merke();
}
const OHR = { auspuff: () => PLAETZE[1][1](), saug: () => PLAETZE[5][1](), rad: () => punkt([e.wagen.achsen[1] + .1, e.art === 'rad' ? -.6 : -1.35, .30], 90), bremse: () => punkt([e.wagen.achsen[0], e.art === 'rad' ? -.6 : -1.35, .35], 90), wagen: () => PLAETZE[3][1]() };
function horche(nr, g, fahrt) { // ein Teil allein: Das Mikrofon geht ganz nah heran und danach wieder an seinen Platz
  if (!nr && !S.solo) return; if (nr) { if (!S.solo) S.vor = { mx: S.mx, my: S.my, mz: S.mz, dreh: S.dreh }; const p = (nr === 9 ? PLAETZE[4][1] : OHR[g] || PLAETZE[4][1])(); klang.springe(p); setze({ solo: nr, ...p, ...(fahrt && S.modus !== 1 ? { modus: 1, gang: 0 } : {}) }); } else { const p = S.vor || {}; S.vor = null; klang.springe(p); setze({ solo: 0, ...p }); }
}
const bank = new Bauseite({ S, motor: () => e, basis, um, teil, solo: horche, teile, zeigeTeil, stoffe: () => service.kurz(), blick: g => werk?.blick(sicht3(g)), zeige: () => { zeige(); merke(); } });
const service = new Service({ S, klang, werte: () => P.werte, info: () => info, laeuft: () => laeuft, starten: () => starten(), werk: () => werk, setze: neu => setze(neu), anzeigen: () => zeige(), merke, oeffne: g => { if (S.quelle !== 'bauen') quelle('bauen'); bank.oeffne(g); if ($('auf').offsetParent && $('auf').getAttribute('aria-expanded') !== 'true') $('auf').click(); } }); window.__v8.service = service;
let messer = null, auftrag = 0; const serienKurve = {};
async function messen() { // Prüfstandslauf im eigenen Faden, erst der Umbau, dann einmal die Serie zum Vergleich
  kurveAlt = false; const nr = ++auftrag, D = e.daten, von = Math.max(D.leer*1.2, D.rot*.16), feld = q => { const f = new Float32Array(48); for (const k in KERNW) if (k in NR) f[NR[k]] = +q[k]; return f; }, id = basis(), e0 = stamm(id, {}), S0 = { ...S, ...serie(e0) }, eigen = anders();
  bank.kurven = { neu: bank.kurven.neu, alt: eigen ? serienKurve[id] : null, bis: D.rot }; if (!eigen && serienKurve[id]) { $('ergebnis').classList.remove('misst'); bank.kurve({ neu: serienKurve[id], alt: null }); return; }
  const roh = await lade(); if (nr !== auftrag) return; if (!messer) { try { messer = new Worker(new URL('./kurve.js', import.meta.url), { type: 'module' }); messer.onerror = () => { messer = 'nein'; kurveAlt = true; }; messer.postMessage({ kern: roh }); } catch { messer = 'nein'; } }
  const lauf = (a, melde) => messer === 'nein' ? import('./kurve.js').then(async ({ messe }) => (await messe(new WebAssembly.Module(roh), a, () => new Promise(f => setTimeout(() => f(nr !== auftrag), 4)), melde))?.punkte) : new Promise(f => { messer.onmessage = ({ data: d }) => { if (d.nr !== a.nr) return; if (d.fertig) f(nr === auftrag ? d.punkte : null); else if (nr === auftrag) melde(d.punkte); }; messer.postMessage(a); });
  $('ergebnis').classList.add('misst'); const neu = await lauf({ nr: nr*2, plan: P.plan, ein: feld(S), von, bis: D.rot, mont: klang.mont }, punkte => { if (eigen || !bank.kurven.neu) bank.kurve({ neu: punkte }); }); if (!neu || nr !== auftrag) return; bank.kurve({ neu }); if (!eigen) serienKurve[id] = neu;
  else if (!serienKurve[id]) { const e1 = umbau(id, {}, S0), D1 = e1.daten, q = await lauf({ nr: nr*2 + 1, plan: plane(e1, S0).plan, ein: feld(S0), von: Math.max(D1.leer*1.2, D1.rot*.16), bis: D1.rot }, () => {}); if (!q || nr !== auftrag) return; serienKurve[id] = q; bank.kurve({ alt: q }); } $('ergebnis').classList.remove('misst');
}
$('kalt').onclick = async () => { orgelAus(); if (!laeuft) await starten(); klang.direkt([[1, 0], [3, 1], [24, 20], [25, 20]]); setze({ an: 1, modus: 0, bahn: 0, ...(S.strasse ? mitfahren() : {}) }); };

// ---------- Garage ----------
const karten = () => { const k = (d, u, b, t, an) => `<button ${d}${an === undefined ? '' : ` aria-pressed="${an}"`}>${u}<b>${b}</b><span>${t}</span></button>`, M = Object.entries(S.meine), kurz = id => { try { return umbau(S.meine[id].stamm, S.um[id] || {}, { ...S, ...serie(stamm(S.meine[id].stamm, S.um[id])), ...S.je[id] }).kurz; } catch { return ''; } };
  $('garage').innerHTML = [...MOTOREN, stamm('eigen', S.um.eigen)].map(m => k(`data-id="${m.id}"`, umriss(m.wagen), m.id === 'eigen' ? 'Von Null' : m.name, m.id === 'eigen' ? 'Ein bis 16 Zylinder, alles deins' : m.kurz + (S.um[m.id] ? ', umgebaut' : ''), m.id === S.motor)).join('') + (M.length ? '<h3>Deine Motoren</h3>' + M.map(([id, m]) => k(`data-id="${id}"`, '', m.name, kurz(id), id === S.motor)).join('') : '') + '<h3>Vorlagen zum Weiterbauen</h3>' + VORLAGEN.map((v, i) => k(`data-v="${i}"`, '', v.name, v.kurz)).join(''); };
const garage = auf => { if (auf) karten(); $('garage').hidden = !auf; $('motorwahl').setAttribute('aria-expanded', auf); };
$('motorwahl').onclick = () => garage($('garage').hidden); $('garage').onclick = ev => { const d = ev.target.closest('button')?.dataset; if (!d) return; garage(false); if (d.v) vorlage(VORLAGEN[d.v]); else tausche(d.id); };
function vorlage(v) { const da = Object.entries(S.meine).find(([, m]) => m.name === v.name); let i = 1; while (S.meine['m' + i]) i++; const id = da ? da[0] : 'm' + i; if (!da) { S.meine[id] = { stamm: v.stamm, name: v.name }; S.um[id] = { ...v.um }; S.je[id] = { ...v.S }; } if (original()) S.quelle = 'bauen'; tausche(id); }
async function tausche(id) { // anderer Motor samt Fahrzeug; jeder behält seine Einstellungen
  if (id === S.motor) return; service.giesse(0); service.sichere(); horche(0); const platz = platzNr(), war = S.quelle === 'original'; orgelAus(); lauf = null; tritt('gas', 0); tritt('bremse', 0);
  S.je[S.motor] = Object.fromEntries(Object.keys(serie(e)).map(k => [k, S[k]])); S.motor = id; const e0 = stamm(basis(), um()); Object.assign(S, serie(e0), S.je[id]); e = motor(); if (!S.je[id]?.grenze) S.grenze = e.daten.rot; S.pruefN = klemm(S.pruefN, e.daten.leer*1.2, e.daten.rot*.95); Object.assign(S, { gang: 0, szene: 0 }); if (war && !ORIGINALE[id]) S.quelle = 'bauen'; if (original()) S.an = 0; if (laeuft) klang.schlafen(original()); bank.kurven = {}; await einbauen(platz);
}
async function einbauen(platz) {
  const n = S.an && laeuft ? info?.[0] || 0 : 0; P = entwurf(); klang.mont = montiert(); modellAlt = kurveAlt = true; if (platz >= 0 && !S.strasse) Object.assign(S, PLAETZE[platz][1]()); tritt('gas', 0); tritt('bremse', 0); info = null; klang.rohre = null; bild.flamme = [0, 0]; bild.baue(e, P); zeige(); merke(); const pk = paket();
  try { await klang.wechsel(pk, Object.fromEntries(Object.keys(KERNW).map(k => [k, S[k]])), service.gemerkt()); } catch (f) { $('stand').textContent = 'Der Motor ließ sich nicht laden: ' + f.message; return; } if (klang.motor === pk) { if (n > 300) klang.direkt([[1, klemm(n, e.daten.leer, e.daten.rot*.8)], [3, 0], [5, 0]]); zeige(); }
}

// ---------- Maße des Mikrofons ----------
const MASSE = [['mx', 'Längs', 'hinten − / vorn +', -30, 30, .01], ['my', 'Quer', 'rechts − / links +', -15, 15, .01], ['mz', 'Höhe', 'über dem Boden', .05, 6, .01], ['dreh', 'Blickrichtung', '0° nach vorn, 90° links', -180, 180, 5]];
$('masse').innerHTML = MASSE.map(([k, n, h]) => `<div class="mass"><label for="i-${k}">${n}<small>${h}</small></label><button data-k="${k}" data-r="-1" aria-label="${n} kleiner">−</button><input id="i-${k}" inputmode="decimal" autocomplete="off"><button data-k="${k}" data-r="1" aria-label="${n} größer">+</button></div>`).join('');
const grenzeM = (k, v) => { const [, , , a, b] = MASSE.find(m => m[0] === k); if (k === 'dreh') return ((v + 180) % 360 + 360) % 360 - 180; if (kurs() && S.strasse && k !== 'mz') return S.bahn === 2 ? k === 'mx' ? klemm(v, -40, 440) : klemm(v, -60, 60) : k === 'mx' ? klemm(v, -260, 260) : klemm(v, -140, 160); return k === 'my' ? klemm(v, ...QUER[S.raum]) : S.raum === 3 && k === 'mx' ? klemm(v, -7.8, b) : S.raum === 3 && k === 'mz' ? klemm(v, a, 2.5) : klemm(v, a, b); };
const mikro = p => { const q = {}; for (const k in p) q[k] = grenzeM(k, p[k]); setze(q); };
for (const [k, , , , , st] of MASSE) { const i = $('i-' + k); i.addEventListener('change', () => { const v = parseFloat(i.value.replace(',', '.').replace('−', '-')); if (isFinite(v)) mikro({ [k]: v }); i.blur(); zeige(); }); i.addEventListener('keydown', ev => { if (ev.key === 'Enter') i.blur(); });
  document.querySelectorAll(`#masse button[data-k=${k}]`).forEach(b => { let t; const tu = () => mikro({ [k]: S[k] + b.dataset.r*st*(kurs() && S.strasse && k !== 'dreh' ? 10 : 1) }), halt = () => { clearTimeout(t); t = null; }; b.addEventListener('pointerdown', ev => { b.setPointerCapture(ev.pointerId); tu(); let n = 0; const w = () => { tu(); t = setTimeout(w, ++n > 12 ? 30 : 90); }; t = setTimeout(w, 380); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, halt); b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tu(); } }); }); }

// ---------- Mikrofon ziehen ----------
const cv = $('bild'); let zug = null;
cv.addEventListener('pointerdown', ev => { garage(false); if (zug) return; const b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, oben = y < bild.hO, [gx, gy] = bild.griff(), mx = bild.X(S.mx), my = oben ? bild.Y(S.my) : bild.ZY(S.mz), r = Math.max(30, bild.s*.1);
  const art = oben && Math.hypot(x - gx, y - gy) < 24 ? 'dreh' : 'weg', am = Math.hypot(x - mx, y - my) < r; zug = { id: ev.pointerId, art, oben, dx: am ? mx - x : 0, dy: am ? my - y : 0 }; cv.setPointerCapture(ev.pointerId); bild.zieht = true; ziehe(x, y); });
function ziehe(x, y) { if (zug.art === 'dreh') { mikro({ dreh: Math.round(Math.atan2(bild.Y(S.my) - y, x - bild.X(S.mx))*180/Math.PI) }); return; } x += zug.dx; y += zug.dy; const [a, b] = zug.oben ? bild.vonOben(x, y) : bild.vonSeite(x, y); mikro(zug.oben ? { mx: a, my: b } : { mx: a, mz: b }); }
cv.addEventListener('pointermove', ev => { if (zug?.id !== ev.pointerId) return; const b = cv.getBoundingClientRect(); ziehe(ev.clientX - b.left, ev.clientY - b.top); });
for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, ev => { if (zug?.id === ev.pointerId) { zug = null; bild.zieht = false; bild.neu = true; } });
cv.addEventListener('keydown', ev => { const s = (ev.altKey ? .01 : .1)*(kurs() && S.strasse ? 20 : 1), r = { ArrowLeft: { mx: S.mx - s }, ArrowRight: { mx: S.mx + s }, ArrowUp: ev.shiftKey ? { mz: S.mz + s } : { my: S.my + s }, ArrowDown: ev.shiftKey ? { mz: S.mz - s } : { my: S.my - s } }[ev.key]; if (r) { ev.preventDefault(); mikro(r); } });

// ---------- Pedale ----------
const fuss = (k, v) => { if (original()) return; if (lauf && !lauf.eigen) { lauf = null; } if (S.fahrer && kurs() === 1 && v > 0) setze({ fahrer: 0 }); tritt(k, v); }; // wer selbst aufs Pedal tritt, übernimmt
for (const k of ['gas', 'bremse']) { const el = $(k); let id = null; const auf = y => { const b = el.getBoundingClientRect(); fuss(k, klemm((b.bottom - y)/b.height*1.12, .04, 1)); };
  el.addEventListener('pointerdown', ev => { id = ev.pointerId; el.setPointerCapture(id); auf(ev.clientY); }); el.addEventListener('pointermove', ev => { if (ev.pointerId === id) auf(ev.clientY); });
  for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, ev => { if (ev.pointerId !== id) return; id = null; if (!(k === 'gas' && $('halten').checked)) tritt(k, 0); }); }
function tritt(k, v) { S[k] = v; klang.setze({ [k]: v }); $(k).firstElementChild.style.transform = `scaleY(${v})`; }
$('halten').onchange = ev => { if (!ev.target.checked) tritt('gas', 0); };
const tastatur = new Tastatur({ S, werk: () => werk, tisch: () => tisch, hseite: () => hseite, tipps, fuss, los: (k, v) => tritt(k, v), info: () => laeuft ? info : null, sage, merke }); window.__v8.tastatur = tastatur;

// ---------- Start ----------
let laeuft = false, info = null, letzte = 0, lauf = null;
async function starten() { if (laeuft) return; $('stand').textContent = 'Rohre werden gefüllt …'; klang.vorrat = service.gemerkt(); try { await klang.an(); laeuft = true; } catch (f) { $('stand').textContent = 'Der Ton ließ sich nicht starten: ' + f.message; throw f; } }
async function anwerfen() { const kalt = !S.an || !(info?.[0] > e.daten.leer*.6); if (kalt && service.hindert()) return false; try { await starten(); } catch { return false; } if (kalt) { klang.direkt([[1, e.daten.leer*1.2], [3, 0], [5, 0], [24, 95], [25, 90]]); setze({ an: 1 }); } return true; } // läuft er noch nicht, sofort warm starten
$('start').onclick = async () => { if (original()) { datei.laeuft ? datei.halt() : datei.spiele(); return; } const an = S.an ? 0 : 1; orgelAus(); lauf = null; try { await starten(); } catch { return; } setze({ an }); };
klang.beiFehler = t => { $('stand').textContent = t + ' Bitte die Seite neu laden.'; };
klang.beiRohren = () => bild.baue(e, P); klang.beiStufe = () => zeige(); klang.beiKnacken = () => { $('stand').textContent = 'Zu viel für dieses Gerät, bitte eine kleinere Rechenstufe wählen'; };
klang.beiBild = d => { const vor = info; info = d.info; if (werk && d.takt) werk.leben.verlauf(d.j, d.takt, info); bild.auto = info[16]; if (kurs()) { bild.bahnOrt = [info[44], info[45], info[46]]; bild.neu = true; } bild.flamme = [info[38], info[39]]; if (klang.rohre) bild.wellen(d, klang.rohre, S.zeit < 1); if (vor && kurs()) rennen(vor, info); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { datei.halt(); service.giesse(0); service.sichere(); merke(); } if (laeuft && !original()) { if (document.hidden) { tritt('gas', 0); orgelAus(); klang.schlafen(true); } else klang.schlafen(false); } });

// ---------- Rennstrecke: Zeiten nehmen ----------
let rundeAb = null, zuletzt = '';
const bester = (k, v) => { const b = S.best[S.motor] ??= {}; if (!(b[k] <= v)) { b[k] = +v.toFixed(2); merke(); } };
function rennen(a, b) {
  if (S.bahn === 1) { if (b[47] < a[47] - 600) { if (rundeAb !== null) { const t = b[56] - rundeAb; bester('runde', t); zuletzt = 'Letzte Runde ' + zahl(t, 1) + ' s'; } else zuletzt = ''; rundeAb = b[56]; tafel(); } return; }
  if (!lauf) return; const zw = (i, z) => a[56] + (b[56] - a[56])*klemm((z - a[i])/((b[i] - a[i]) || 1), 0, 1), L = lauf;
  if (L.ab === undefined) L.ab = b[56]; if (L.stufe === 0) { if (b[56] - L.ab > 1.7) { tritt('bremse', 0); L.stufe = 1; } return; }
  if (L.stufe === 1) { if (b[3] > .3) { L.t0 = zw(3, .3); L.stufe = 2; } return; } const t = b[56] - L.t0;
  if (L.stufe === 2) { if (!L.h && b[3]*3.6 >= 100) { L.h = zw(3, 27.78) - L.t0; bester('h', L.h); } if (!L.z && b[3]*3.6 >= 200) L.z = zw(3, 55.56) - L.t0; if (b[47] >= 402.34) { L.q = zw(47, 402.34) - L.t0; L.v = b[3]*3.6; bester('q', L.q); L.stufe = 3; tritt('gas', 0); tritt('bremse', .7); } else if (t > 40) { L.stufe = 3; tritt('gas', 0); tritt('bremse', .7); }
    zuletzt = [L.h ? `100 km/h nach ${zahl(L.h, 1)} s` : zahl(t, 1) + ' s', L.z ? `200 nach ${zahl(L.z, 1)} s` : '', L.q ? `Ziel nach ${zahl(L.q, 1)} s mit ${zahl(L.v)} km/h` : ''].filter(Boolean).join(', '); if (L.stufe === 3 || !((L.n = (L.n || 0) + 1) % 4)) tafel(); return; }
  if (b[3] < .5) { tritt('bremse', 0); lauf = null; zeige(); }
}
$('sprint').onclick = async () => { if (!await anwerfen()) return; lauf = { stufe: 0 }; zuletzt = 'Startrampe: Vollgas gegen die Bremse …'; $('halten').checked = false; const p = { bahn: 2, modus: 1, gang: 0, gas: 1, bremse: 1, fahrer: 0 }; klang.springe(p, [[8, 0], [2, 0], [4, 1]]); Object.assign(S, p); tritt('gas', 1); tritt('bremse', 1); setze({}); };
function tafel() { $('zeit_').textContent = kurs() ? zuletzt : ''; const z = [...MOTOREN, { id: 'eigen', name: 'Eigenbau' }, ...Object.entries(S.meine).map(([id, m]) => ({ id, name: m.name }))].filter(m => S.best[m.id]), s = z.map(m => { const b = S.best[m.id], w = x => x ? zahl(x, 1) + ' s' : '–'; return `<tr><th scope="row">${m.name}</th><td>${w(b.h)}</td><td>${w(b.q)}</td><td>${w(b.runde)}</td></tr>`; }).join(''); $('besten').innerHTML = s ? `<caption>Deine Bestzeiten</caption><thead><tr><th></th><th scope="col">0–100</th><th scope="col">400 m</th><th scope="col">Runde</th></tr></thead><tbody>${s}</tbody>` : ''; }

// ---------- Motororgel ----------
const orgel = new Orgel({ ton: n => { if (n === null) { tritt('gas', 0); return; } klang.setze({ pruefN: n }); S.pruefN = n; tritt('gas', 1); }, stand: () => zeige() });
const orgelAus = () => { if (!S.orgel) return; orgel.halt(); tritt('gas', 0); setze({ orgel: 0, modus: 0 }); };
const orgelAn = async () => { if (!await anwerfen()) return false; lauf = null; orgel.stimme(e, S); if (!S.orgel) setze({ orgel: 1, modus: 2, bahn: 0, ...(S.strasse ? { ...mitfahren(), zoom: 'wagen' } : {}) }); return true; };
$('tasten').innerHTML = orgel.html(); $('lieder').innerHTML = LIEDER.map((l, i) => `<button data-i="${i}">${l.name}</button>`).join('');
$('lieder').onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (orgel.lied === +b.dataset.i) { orgel.halt(); return; } if (await orgelAn()) orgel.spiele(+b.dataset.i); }; $('orgelAus').onclick = orgelAus;
{ const t = $('tasten'); let id = null; const hin = async ev => { const b = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#tasten button'); if (!b) return; const n = +b.dataset.n; if (!S.orgel && !await orgelAn()) return; if (id !== null) orgel.druecke(n); }; t.addEventListener('pointerdown', ev => { id = ev.pointerId; t.setPointerCapture(id); orgel.halt(); hin(ev); }); t.addEventListener('pointermove', ev => { if (ev.pointerId === id) hin(ev); }); for (const x of ['pointerup', 'pointercancel']) t.addEventListener(x, ev => { if (ev.pointerId === id) { id = null; orgel.los(); } }); t.addEventListener('keydown', async ev => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat) { ev.preventDefault(); ev.stopPropagation(); const n = +ev.target.dataset.n; if (S.orgel || await orgelAn()) orgel.druecke(n); } }); t.addEventListener('keyup', () => orgel.los()); }

// ---------- Anzeige ----------
const GRENZE = [135, 138, 122, 999], TYP = ['Für AirPods und Kopfhörer: Der Schall trifft auf zwei Ohren, vermessen an einem echten Kunstkopf. Auf dem iPad im Kontrollzentrum „3D-Audio“ ausschalten, sonst wird der Raum doppelt berechnet.', 'Zwei Kondensatormikrofone, gut für Lautsprecher. Die Kapseln halten bis 138 dB durch.', 'Kleine Kapsel, dünner Klang. Macht bei 122 dB dicht und regelt die Lautstärke kräftig nach.', 'Zwei Ohren wie beim Kunstkopf, nur ohne Grenze: Nichts kratzt, nichts wird abgeschnitten, auch nicht mitten im Abgasstrahl. Der Bass bleibt satt, selbst wenn du leise hörst.'];
const RAUM = ['Der Boden wirft Schall zurück. Hauswände und Waldrand stehen weit weg, man hört sie nach einem Knall.', 'Hauswände 9,5 m links und rechts.', 'Betonröhre mit Wänden 4,6 m daneben und langem Nachhall.', 'Betondecke in 2,70 m Höhe, Wände hinten und links. Der Schall steht im Raum.'];
const REITER = [['mikro', 'Mikrofon'], ['spiel', 'Spielen'], ['ort', 'Umgebung']];
$('reiter').innerHTML = REITER.map(([k, n]) => `<button role="tab" data-r="${k}" aria-controls="b-${k}">${n}</button>`).join(''); $('reiter').onclick = ev => { const r = ev.target.dataset.r; if (r) { S.reiter = r; zeige(); merke(); } };
$('zerlegen').addEventListener('input', ev => werk?.zerlege(+ev.target.value));
$('auf').onclick = () => { garage(false); const o = $('tafel').classList.toggle('offen'); $('auf').setAttribute('aria-expanded', o); $('app').classList.toggle('tafelauf', o); zeige(); };
let zylVon = '', felder = [];
function zylinder() { // Kerzen als Tasten, dahinter das bewegte Bild
  const n = e.zyl.n, links = e.seite.filter(Boolean).length, reihen = n > 6 || links ? (links ? [zahlen(n).filter(j => e.seite[j]), zahlen(n).filter(j => !e.seite[j])] : [zahlen(n).slice(0, n >> 1), zahlen(n).slice(n >> 1)]) : [zahlen(n)], neu = S.motor + reihen.join('/'); if (neu === zylVon) return; zylVon = neu;
  const k = $('kerzen'); k.querySelectorAll('button').forEach(b => b.remove()); const sp = Math.max(...reihen.map(r => r.length)); k.style.setProperty('--sp', sp); k.classList.toggle('viele', sp > 6); reihen.forEach((r, z) => r.forEach((j, i) => { const b = document.createElement('button'); b.dataset.n = j + 1; b.textContent = j + 1; b.style.setProperty('--a', `${z + 1} / ${i + 1}`); b.style.setProperty('--s', `${2*z + (i >> 2) + 1} / ${i % 4 + 1}`); b.setAttribute('aria-label', 'Zündkerze Zylinder ' + (j + 1)); k.append(b); })); felder = [...k.querySelectorAll('button')].map(b => [b.dataset.n - 1, b]);
}
function zeige() {
  const D = e.daten, A = e.anlagen[S.anlage], n = $('pruefN'); n.min = Math.ceil(D.leer*1.15/50)*50; n.max = Math.floor(D.rot*.99/50)*50; const skala = Math.ceil(D.rot*1.05/500)*500; $('nBand').style.setProperty('--ab', D.rot/skala*100 + '%'); $('nBand').dataset.skala = skala; zylinder(); $('app').dataset.quelle = S.quelle; $('app').dataset.hand = S.hand && S.quelle === 'bauen' ? 1 : ''; $('auf').textContent = $('auf').getAttribute('aria-expanded') === 'true' ? 'Schließen' : S.quelle === 'bauen' ? 'Teile' : 'Einstellungen';
  $('motorwahl').innerHTML = `<b>${e.name}</b><span>${e.kurz}</span>`; $('app').dataset.motor = S.motor; $('app').dataset.art = e.art;
  zeigen.forEach(f => f()); document.querySelectorAll('#reiter button').forEach(b => b.setAttribute('aria-selected', b.dataset.r === S.reiter)); for (const [k] of REITER) $('b-' + k).hidden = S.reiter !== k;
  for (const [k, , , , , st] of MASSE) { const i = $('i-' + k); if (document.activeElement !== i) i.value = k === 'dreh' ? zahl(S[k]) + '°' : zahl(S[k], Math.abs(S[k]) >= 100 ? 1 : 2) + ' m'; }
  for (const [k, t] of regler) { const el = $(k); if (+el.value !== S[k]) el.value = S[k]; el.closest('label').querySelector('output').textContent = t(S[k]); } $('x').checked = !!S.x;
  $('typText').textContent = TYP[S.typ]; $('raumText').textContent = RAUM[S.raum]; $('pegelR').hidden = !!S.auto; $('pegelText').textContent = S.typ === 3 ? S.auto ? 'Leerlauf bleibt leise, Vollgas laut. Spitzen sieht der Regler kommen und nimmt sie sanft zurück.' : 'Fester Pegel. Was darüber geht, wird sanft leiser gemacht statt abgeschnitten.' : S.auto ? 'Der Pegel wird wie von einem Tontechniker nachgeführt. Die Kapsel selbst kann trotzdem überfordert werden.' : 'Alles über diesem Pegel wird abgeschnitten. Niedriger stellen übersteuert, höher stellen macht leiser.';
  if (klang.last) { const last = Math.round(klang.anteil()*100), name = ['Sparsam', 'Sparsam', 'Normal', 'Normal bis fein', 'Fein', 'Sehr fein', 'Maximum'][klang.nummer()], zellen = klang.rohre ? klang.rohre.filter((_, i) => i & 1).reduce((a, b) => a + b, 0) : 0; $('feinText').textContent = `${S.fein < 0 ? 'Gewählt: ' + name + '. ' : ''}${(klang.stufe()[0]*48000).toLocaleString('de-DE')} Rechenschritte pro Sekunde${zellen ? ' in ' + zellen.toLocaleString('de-DE') + ' Rohrzellen' : ''}, geschätzt ${last} % eines Rechenkerns.${last > 75 ? ' Das wird knacken.' : ''}`; } else $('feinText').textContent = 'Nach dem Motorstart wird gemessen, wie fein dieses Gerät rechnen kann. Je feiner, desto schärfer das Reißen in den Höhen.';
  $('anlageText').textContent = A.text; $('faecherText').textContent = e.kruemmer[Math.min(S.faecher, e.kruemmer.length - 1)][1]; $('faecherK').hidden = !!A.einzel || e.kruemmer.length < 2; $('katK').hidden = !!A.einzel || A.art === 5 || S.anlage > 4; $('klappeK').hidden = S.anlage !== 0 || !e.klappe; $('wolleK').hidden = !!A.einzel || A.art === 5 || S.anlage === 3 || S.anlage === 5; $('xK').hidden = !e.zeigX?.includes(S.anlage) || !P.zwei;
  if (S.quelle === 'bauen') { bank.zeige(); $('soloText').textContent = S.solo ? S.solo > 9 ? 'Das Mikrofon ist ganz nah dran. Gib Gas, das Teil arbeitet nur in Fahrt.' : 'Das Mikrofon ist ganz nah dran.' : ''; $('soloText').hidden = !S.solo; { const a = anders(); $('ablegen').hidden = !a || !!S.meine[S.motor]; $('serie').hidden = !a && vorher?.id !== S.motor; $('serie').textContent = a ? 'Zurück auf Serie' : 'Umbau wiederholen'; } $('loeschen').hidden = !S.meine[S.motor]; $('loeschen').textContent = sicher ? 'Wirklich wegwerfen?' : 'Aus der Garage werfen'; }
  document.querySelectorAll('#kerzen button').forEach(b => b.setAttribute('aria-pressed', !(S.kerzen >> (b.dataset.n - 1) & 1)));
  $('kurbelText').textContent = (e.folgen[S.kurbel] || e.folgen[0]).text; $('gaenge').hidden = S.modus !== 1; $('pruefR').hidden = S.modus !== 2 || !!S.orgel;
  $('rundK').hidden = !kurs(); $('fahrer').hidden = S.bahn !== 1; $('sprint').hidden = S.bahn !== 2; $('sprint').disabled = !!lauf; tafel();
  $('orgelAus').hidden = !S.orgel; $('lieder').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', orgel.lied === +b.dataset.i));
  { const o = original(); $('original').hidden = $('oWahl').hidden = !o; datei.waehle(o ? szenen()[S.szene] || szenen()[0] : null); if (o) { if ($('oWagen').dataset.motor !== S.motor) { $('oWagen').dataset.motor = S.motor; $('oWagen').innerHTML = umriss(e.wagen); } $('szenen').hidden = szenen().length < 2; $('start').setAttribute('aria-pressed', datei.laeuft); $('start').firstElementChild.textContent = datei.laeuft ? 'Anhalten' : 'Abspielen'; $('stand').textContent = datei.fehler || (datei.laedt ? 'Lädt …' : zahl(datei.dauer) + ' Sekunden'); $('stand').dataset.o = 1; return; } if ($('stand').dataset.o) { delete $('stand').dataset.o; $('stand').textContent = 'Ton an, am besten mit Kopfhörern'; } }
  $('start').setAttribute('aria-pressed', !!S.an); $('start').firstElementChild.textContent = S.an ? 'Motor abstellen' : 'Motor starten'; if (laeuft) $('stand').textContent = S.an ? S.orgel ? 'Der Motor spielt' : S.modus === 1 ? kurs() === 1 && S.fahrer ? 'Er dreht seine Runden' : 'Automatik fährt mit dem Gaspedal' : 'Läuft' : 'Zündung aus';
}
const TAKTE = ['Ansaugen', 'Verdichten', 'Verbrennen', 'Ausstoßen'];
function brandText() { // was im vordersten Zylinder gerade los ist
  const o = $('brandText'), an = S.quelle === 'bauen' && werk?.fokus === 'brand' && werk.M; if (o.hidden === !!an) o.hidden = !an; if (!an) return; const j = werk.schau?.[0] ?? 0, T = werk.leben.takt?.[j]; let t = 'Motor starten, dann siehst du die Verbrennung.';
  if (info && T && info[0] > 100) { if (S.zeit < 1 || info[0] < 1600) { const x = ((werk.theta - werk.M.phi[j] + 360) % 720 + 720) % 720, i = Math.min(143, Math.floor(x/5))*6, k = Math.floor(x/180); let zuendet = k !== 2; for (let a = 434; a < 864 && !zuendet; a += 6) zuendet = T[a] > .05; t = `Zylinder ${j + 1}: ${zuendet ? TAKTE[k] : 'Ausdehnen ohne Zündung'}, ${zahl(T[i], T[i] < 10 ? 1 : 0)} bar, ${zahl(Math.round((T[i + 1] - 273)/10)*10)} °C`; } else { let p = 0, h = 0; for (let i = 0; i < 864; i += 6) { p = Math.max(p, T[i]); h = Math.max(h, T[i + 1]); } t = `Zylinder ${j + 1}: Spitze ${zahl(p)} bar und ${zahl(Math.round((h - 273)/10)*10)} °C`; } } if (o.textContent !== t) o.textContent = t; }
function bildlauf(t) {
  const dt = Math.min(.1, (t - letzte)/1000); letzte = t; if (original()) { datei.zeichne(); requestAnimationFrame(bildlauf); return; } if (S.quelle === 'bauen') { werkstattAuf(); if (werk) { if (modellAlt) modell(); werk.zeichne(dt, laeuft ? info : null, S); } if (kurveAlt && !bank.uhr && !S.hand) { kurveAb ||= t; if (t - kurveAb > 260) { kurveAb = 0; messen(); } } if (info && S.an) bank.marke(info[0]); } else bild.zeichne(dt); if (S.quelle === 'bauen' && S.gruppe === 'zuend' && (bildlauf.n & 1 || S.zeit < 1)) zylinderBild($('zyl'), felder, info, e, P, S, bild.f);
  bildlauf.n = (bildlauf.n + 1) % 6; if (!bildlauf.n) { service.bild(t); brandText(); if (!(bildlauf.m = (bildlauf.m + 1) % 4)) tipps.takt(); }
  if (info && bildlauf.n % 3 === 0) { const I = info; $('n').firstElementChild.textContent = zahl(Math.round(I[0]/10)*10); $('nBand').firstElementChild.style.transform = `scaleX(${klemm(I[0]/$('nBand').dataset.skala, 0, 1)})`; $('v').textContent = S.modus === 1 ? zahl(I[3]*3.6) + ' km/h, Gang ' + I[2] : ''; $('moment').textContent = I[0] > 100 ? zahl(I[4]) + ' Nm' : ''; $('lade').textContent = S.aufl && I[0] > 100 ? zahl(Math.max(0, I[43] - 1.013), 1) + ' bar' : '';
    if (S.an && !lauf && S.modus === 1 && I[50] > .5) $('stand').textContent = 'Startrampe scharf: Bremse loslassen!'; else if ($('stand').textContent.startsWith('Startrampe')) zeige();
    $('db').firstElementChild.textContent = I[32] > 15 ? zahl(I[32]) : '–'; $('dbBand').firstElementChild.style.transform = `scaleX(${klemm((I[33] - 40)/110, 0, 1)})`; $('uKap').classList.toggle('an', I[34] > .3); $('uDig').classList.toggle('an', I[35] > .3); }
  $('ueb').hidden = $('dbBand').lastElementChild.hidden = S.typ === 3; $('dbBand').lastElementChild.style.left = klemm((Math.min(GRENZE[S.typ], S.auto ? 999 : S.pegel) - 40)/110*100, 0, 99) + '%';
  const d = bild.naechstes().d, st = info?.[37] > 2 ? `, im Abgasstrahl mit ${zahl(info[37])} m/s` : '', inn = info?.[36] > .5 ? ', im Innenraum' : ''; const text = `${zahl(d, d > 20 ? 0 : 2)} m bis zum nächsten Endrohr, ${zahl(S.mz, 2)} m hoch${inn}${st}`; if ($('lage').textContent !== text) $('lage').textContent = text;
  requestAnimationFrame(bildlauf);
}
bildlauf.n = bildlauf.m = 0; new MutationObserver(() => { bild.farben(); werk?.farben(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { bild.farben(); werk?.farben(); });
lade().catch(() => {}); zeige(); requestAnimationFrame(bildlauf);
