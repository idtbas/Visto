import { Klang, lade } from './klang.js';
import { Bild, endrohr } from './bild.js';
const $ = id => document.getElementById(id), zahl = (x, n = 0) => (+x).toFixed(n).replace('.', ',').replace('-', '−'), klemm = (x, a, b) => Math.min(b, Math.max(a, x));
// Einstellungen, die zu einem Motor gehören: 0 der V8, 1 der Diesel aus dem A6
const SERIE = [{ kurbel: 0, klappe: 0, wolle: .10, kruemmer: 1, knall: .35, kat: 1, x: 0, anlage: 0, faecher: 0, weite: 1, kerzen: 0, ausfall: 0, grenze: 8250, hart: 0, vor: 0, klima: 0, luft: 0, brennen: 0, pruefN: 3500 }, { kurbel: 0, klappe: 0, wolle: .10, kruemmer: 1, knall: 0, kat: 1, x: 0, anlage: 0, faecher: 0, weite: 1, kerzen: 0, ausfall: 0, grenze: 4700, hart: 0, vor: 0, klima: 0, luft: 0, brennen: 0, pruefN: 2000 }];
const BEREICH = [{ grenze: [2500, 8600], pruefN: [900, 8200], skala: 9000, rot: 8250 }, { grenze: [2000, 4700], pruefN: [850, 4600], skala: 5400, rot: 4700 }];
const KERNW = { gas: 0, bremse: 0, an: 0, modus: 0, gang: 0, ort: 0, raum: 0, zeit: 1, wirbel: 3, mx: -4.3, my: .4, mz: 1.15, dreh: 0, typ: 0, auto: 1, pegel: 125, strasse: 0, ...SERIE[0] };
let alt = {}; try { alt = JSON.parse(localStorage.getItem('achtzylinder')) || {}; } catch {}
const hot = await Promise.race([new Promise(f => window.claude?.hot?.ready ? window.claude.hot.ready(f) : f(window.claude?.hot?.data)), new Promise(f => setTimeout(f, 1200))]) || {};
const FASSUNG = 4, gilt = x => x?.fassung === FASSUNG ? x : {}; // ältere gemerkte Einstellungen passen nicht zum neuen Kern
const S = Object.assign({ ...KERNW, motor: 0, je: SERIE.map(q => ({ ...q })), zoom: 'wagen', reiter: 'mikro', fein: -1 }, gilt(alt), gilt(hot.S), { fassung: FASSUNG }, { gas: 0, bremse: 0, an: 0, zeit: 1 });
const merke = () => { try { localStorage.setItem('achtzylinder', JSON.stringify(S)); } catch {} }; window.claude?.hot?.snapshot?.(() => ({ S }));
const klang = new Klang(Object.fromEntries(Object.keys(KERNW).map(k => [k, S[k]])), S.motor), bild = new Bild($('bild'), S); klang.fein = S.fein; window.__v8 = { S, klang, bild };
function setze(neu) { Object.assign(S, neu); klang.setze(Object.fromEntries(Object.entries(neu).filter(([k]) => k in KERNW))); bild.neu = true; zeige(); merke(); }

// ---------- Auswahlen ----------
const QUER = [[-15, 15], [-9.3, 9.3], [-4.4, 4.4], [-12, 6.8]];
const amRohr = (vor, neben) => { const { ort: o, nach: n } = endrohr(S); return { mx: +(o[0] + n[0]*vor - Math.abs(n[1])*neben).toFixed(2), my: +(o[1] + n[1]*vor + Math.abs(n[0])*neben).toFixed(2), mz: +Math.max(.08, o[2] + n[2]*vor + neben*.4).toFixed(2), dreh: 0 }; };
const je = (v8, tdi) => () => S.motor ? tdi : v8;
const PLAETZE = [
  ['Hinter dem Wagen', je({ mx: -4.3, my: .4, mz: 1.15, dreh: 0 }, { mx: -4.5, my: .4, mz: 1.15, dreh: 0 }), 'wagen'], ['Neben dem Endrohr', () => amRohr(.10, .17), 'nah'], ['Im Abgasstrahl', () => amRohr(.43, 0), 'nah'], ['Fahrersitz', { mx: .2, my: .35, mz: 1.1, dreh: 0 }, 'wagen'],
  ['Über dem Motor', je({ mx: 1.35, my: .1, mz: 1.15, dreh: 0 }, { mx: 1.78, my: .1, mz: 1.2, dreh: 0 }), 'wagen'], ['An der Ansaugung', je({ mx: 2.45, my: .62, mz: .60, dreh: 180 }, { mx: 2.62, my: -.40, mz: .64, dreh: 180 }), 'nah'], ['Neben dem Wagen', { mx: -.5, my: 3.2, mz: 1.6, dreh: -90 }, 'wagen'], ['Am Straßenrand', { mx: 0, my: -4, mz: 1.6, dreh: 90, strasse: 1, modus: 1 }, 'weit'] ];
const wahl = (id, namen, werte, tun, ist) => { const e = $(id); e.innerHTML = namen.map((n, i) => `<button data-i="${i}">${n}</button>`).join(''); e.onclick = ev => { const b = ev.target.closest('button'); if (b) tun(werte[b.dataset.i]); }; return () => e.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', ist(werte[i]))); };
const einfach = (id, k, namen, werte, extra) => wahl(id, namen, werte, v => setze({ [k]: v, ...extra?.(v) }), v => S[k] === v);
const gleich = p => Object.entries(p).every(([k, v]) => k === 'modus' || Math.abs(S[k] - v) < .005) && S.strasse === (p.strasse || 0);
const amEnde = (v, e) => { const nah = [1, 2].find(i => gleich(PLAETZE[i][1]())), alt = S.anlage; if (nah) { S.anlage = v; Object.assign(e, PLAETZE[nah][1]()); S.anlage = alt; } return e; }; // steht das Mikrofon am Endrohr, wandert es mit
const zeigen = [
  einfach('zoom', 'zoom', ['Nah', 'Wagen', 'Weit'], ['nah', 'wagen', 'weit']),
  wahl('plaetze', PLAETZE.map(p => p[0]), PLAETZE, ([, p, z]) => { if (typeof p === 'function') p = p(); const neu = { strasse: 0, ...p, ...(p.strasse && S.raum === 2 ? { my: -3 } : p.strasse && S.raum === 3 ? { raum: 0 } : {}) }; klang.springe(neu, p.strasse && !S.strasse ? [[6, -45], [2, 14], [4, S.motor ? 3 : 2]] : []); setze({ zoom: z, ...neu }); }, p => gleich(typeof p[1] === 'function' ? p[1]() : p[1])),
  einfach('typ', 'typ', ['Kunstkopf', 'Studiomikrofone', 'Handy'], [0, 1, 2]), einfach('auto', 'auto', ['Automatisch', 'Von Hand'], [1, 0]),
  einfach('anlage', 'anlage', ['Serie', 'Sport', 'Rennen', 'Offene Rohre', 'Sidepipes', 'Offene Krümmer', 'Einzelrohre'], [0, 1, 2, 3, 4, 5, 6], v => amEnde(v, { kat: [1, 2, 0, 0, 0, 0, 0][v], faecher: [0, 0, 1, 0, 1, 1, 0][v] })),
  einfach('anlageD', 'anlage', ['Serie', 'Ohne Dämpfer', 'Ohne Filter', 'Hinter dem Lader offen'], [0, 1, 2, 3], v => amEnde(v, {})), einfach('vor', 'vor', ['Nach Kennfeld', 'Zwei', 'Eine', 'Keine'], [0, 1, 2, 3]),
  wahl('motorwahl', ['V8', 'A6 3.0 TDI'], [0, 1], v => tausche(v), v => S.motor === v),
  einfach('faecher', 'faecher', ['4-2-1', '4-1', 'Über Kreuz'], [0, 1, 2]), einfach('kat', 'kat', ['Serie', 'Sport', 'Ohne'], [1, 2, 0]), einfach('hart', 'hart', ['Weich', 'Hart mit Knall'], [0, 1]),
  einfach('kurbel', 'kurbel', ['Kreuz (90°)', 'Flach (180°)'], [0, 1]), einfach('klappe', 'klappe', ['Nach Kennfeld', 'Auf', 'Zu'], [0, 1, 2]),
  einfach('raum', 'raum', ['Freies Feld', 'Häuserschlucht', 'Tunnel', 'Tiefgarage'], [0, 1, 2, 3], v => ({ my: klemm(S.my, ...QUER[v]), mx: v === 3 ? Math.max(S.mx, -7.8) : S.mx, mz: v === 3 ? Math.min(S.mz, 2.5) : S.mz })),
  einfach('zeit', 'zeit', ['Echtzeit', '1/10', '1/50', '1/200'], [1, .1, .02, .005]),
  wahl('fein', ['Automatisch', 'Normal', 'Fein', 'Sehr fein', 'Maximum'], [-1, 2, 4, 5, 6], v => { if (v === S.fein) return; S.fein = klang.fein = v; if (laeuft) klang.knoten(); setze({}); }, v => S.fein === v),
  wahl('modus', ['Stand', 'Fahren', 'Prüfstand'], [0, 1, 2], v => setze({ modus: v, gang: 0, ...(v !== 1 && S.strasse ? { strasse: 0 } : {}) }), v => S.modus === v),
  einfach('gaenge', 'gang', ['Auto', '1', '2', '3', '4', '5', '6'], [0, 1, 2, 3, 4, 5, 6]) ];
const regler = [['weite', v => zahl(v*(S.motor ? 63 : 62)) + ' mm'], ['ausfall', v => zahl(v*100) + ' %'], ['grenze', v => zahl(v) + '/min'], ['wolle', v => zahl(v/.6*100) + ' %'], ['kruemmer', v => zahl(v*100) + ' %'], ['knall', v => zahl(v*100) + ' %'], ['pegel', v => zahl(v) + ' dB'], ['pruefN', v => zahl(v) + '/min']];
for (const [k, t] of regler) { const e = $(k), bau = k === 'wolle' || k === 'kruemmer' || k === 'weite'; e.addEventListener('input', () => { if (bau) e.closest('label').querySelector('output').textContent = t(+e.value); else setze({ [k]: +e.value }); }); if (bau) e.addEventListener('change', () => setze({ [k]: +e.value })); }
for (const k of ['x', 'klima', 'luft', 'brennen']) $(k).addEventListener('change', e => setze({ [k]: e.target.checked ? 1 : 0 }));
const zylinder = () => { $('kerzen').innerHTML = (S.motor ? [4, 5, 6, 1, 2, 3] : [5, 6, 7, 8, 1, 2, 3, 4]).map(n => `<button data-n="${n}" aria-label="${S.motor ? 'Injektor' : 'Zündkerze'} Zylinder ${n}">${n}</button>`).join(''); }; zylinder(); $('kerzen').onclick = e => { const n = +e.target.dataset.n; if (n) setze({ kerzen: S.kerzen ^ (1 << (n - 1)) }); };
$('serie').onclick = () => setze({ ...SERIE[S.motor] });
async function tausche(m) { // anderer Motor samt Wagen; jeder behält seine Einstellungen
  if (m === S.motor) return; const platz = PLAETZE.findIndex(p => gleich(typeof p[1] === 'function' ? p[1]() : p[1]));
  S.je[S.motor] = Object.fromEntries(Object.keys(SERIE[0]).map(k => [k, S[k]])); S.motor = m; Object.assign(S, SERIE[m], S.je[m], { gang: 0 }); if (platz >= 0 && !S.strasse) { const p = PLAETZE[platz][1]; Object.assign(S, typeof p === 'function' ? p() : p); }
  tritt('gas', 0); tritt('bremse', 0); info = null; klang.rohre = null; bild.flamme = [0, 0]; bild.baue(S.anlage, S.faecher); zylinder(); zeige(); merke();
  try { await klang.wechsel(m, Object.fromEntries(Object.keys(KERNW).map(k => [k, S[k]]))); } catch (e) { $('stand').textContent = 'Der Motor ließ sich nicht laden: ' + e.message; return; } if (S.motor === m) zeige();
} $('kalt').onclick = async () => { if (!laeuft) await starten(); klang.direkt([[1, 0], [3, 1]]); setze({ an: 1, modus: 0 }); };

// ---------- Maße des Mikrofons ----------
const MASSE = [['mx', 'Längs', 'hinten − / vorn +', -30, 30, .01], ['my', 'Quer', 'rechts − / links +', -15, 15, .01], ['mz', 'Höhe', 'über dem Boden', .05, 6, .01], ['dreh', 'Blickrichtung', '0° nach vorn, 90° links', -180, 180, 5]];
$('masse').innerHTML = MASSE.map(([k, n, h]) => `<div class="mass"><label for="i-${k}">${n}<small>${h}</small></label><button data-k="${k}" data-r="-1" aria-label="${n} kleiner">−</button><input id="i-${k}" inputmode="decimal" autocomplete="off"><button data-k="${k}" data-r="1" aria-label="${n} größer">+</button></div>`).join('');
const grenzeM = (k, v) => { const [, , , a, b] = MASSE.find(m => m[0] === k); if (k === 'dreh') return ((v + 180) % 360 + 360) % 360 - 180; return k === 'my' ? klemm(v, ...QUER[S.raum]) : S.raum === 3 && k === 'mx' ? klemm(v, -7.8, b) : S.raum === 3 && k === 'mz' ? klemm(v, a, 2.5) : klemm(v, a, b); };
const mikro = p => { const q = {}; for (const k in p) q[k] = grenzeM(k, p[k]); setze(q); };
for (const [k, , , , , st] of MASSE) { const i = $('i-' + k); i.addEventListener('change', () => { const v = parseFloat(i.value.replace(',', '.').replace('−', '-')); if (isFinite(v)) mikro({ [k]: v }); i.blur(); zeige(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
  document.querySelectorAll(`#masse button[data-k=${k}]`).forEach(b => { let t; const tu = () => mikro({ [k]: S[k] + b.dataset.r*st }), halt = () => { clearTimeout(t); t = null; }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); tu(); let n = 0; const w = () => { tu(); t = setTimeout(w, ++n > 12 ? 30 : 90); }; t = setTimeout(w, 380); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, halt); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tu(); } }); }); }

// ---------- Mikrofon ziehen ----------
const cv = $('bild'); let zug = null;
cv.addEventListener('pointerdown', e => { if (zug) return; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, oben = y < bild.hO, [gx, gy] = bild.griff(), mx = bild.X(S.mx), my = oben ? bild.Y(S.my) : bild.ZY(S.mz), r = Math.max(30, bild.s*.1);
  const art = oben && Math.hypot(x - gx, y - gy) < 24 ? 'dreh' : 'weg', am = Math.hypot(x - mx, y - my) < r; zug = { id: e.pointerId, art, oben, dx: am ? mx - x : 0, dy: am ? my - y : 0 }; cv.setPointerCapture(e.pointerId); bild.zieht = true; ziehe(x, y); });
function ziehe(x, y) { if (zug.art === 'dreh') { mikro({ dreh: Math.round(Math.atan2(bild.Y(S.my) - y, x - bild.X(S.mx))*180/Math.PI) }); return; } x += zug.dx; y += zug.dy; const [a, b] = zug.oben ? bild.vonOben(x, y) : bild.vonSeite(x, y); mikro(zug.oben ? { mx: a, my: b } : { mx: a, mz: b }); }
cv.addEventListener('pointermove', e => { if (zug?.id !== e.pointerId) return; const b = cv.getBoundingClientRect(); ziehe(e.clientX - b.left, e.clientY - b.top); });
for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, e => { if (zug?.id === e.pointerId) { zug = null; bild.zieht = false; bild.neu = true; } });
cv.addEventListener('keydown', e => { const s = e.altKey ? .01 : .1, r = { ArrowLeft: { mx: S.mx - s }, ArrowRight: { mx: S.mx + s }, ArrowUp: e.shiftKey ? { mz: S.mz + s } : { my: S.my + s }, ArrowDown: e.shiftKey ? { mz: S.mz - s } : { my: S.my - s } }[e.key]; if (r) { e.preventDefault(); mikro(r); } });

// ---------- Pedale ----------
for (const k of ['gas', 'bremse']) { const e = $(k); let id = null; const auf = y => { const b = e.getBoundingClientRect(); tritt(k, klemm((b.bottom - y)/b.height*1.12, .04, 1)); };
  e.addEventListener('pointerdown', ev => { id = ev.pointerId; e.setPointerCapture(id); auf(ev.clientY); }); e.addEventListener('pointermove', ev => { if (ev.pointerId === id) auf(ev.clientY); });
  for (const x of ['pointerup', 'pointercancel']) e.addEventListener(x, ev => { if (ev.pointerId !== id) return; id = null; if (!(k === 'gas' && $('halten').checked)) tritt(k, 0); }); }
function tritt(k, v) { S[k] = v; klang.setze({ [k]: v }); $(k).firstElementChild.style.transform = `scaleY(${v})`; }
$('halten').onchange = e => { if (!e.target.checked) tritt('gas', 0); };
const taste = { ' ': 'gas', w: 'gas', s: 'bremse' }; for (const [art, v] of [['keydown', 1], ['keyup', 0]]) addEventListener(art, e => { const k = taste[e.key]; if (!k || e.repeat || /INPUT/.test(e.target.tagName) || (e.key === ' ' && e.target.tagName === 'BUTTON' && !e.target.classList.contains('pedal'))) return; e.preventDefault(); tritt(k, v); });

// ---------- Start ----------
let laeuft = false, info = null, letzte = 0;
async function starten() { if (laeuft) return; $('stand').textContent = 'Rohre werden gefüllt …'; try { await klang.an(); laeuft = true; } catch (e) { $('stand').textContent = 'Der Ton ließ sich nicht starten: ' + e.message; throw e; } }
$('start').onclick = async () => { const an = S.an ? 0 : 1; try { await starten(); } catch { return; } setze({ an }); };
klang.beiFehler = t => { $('stand').textContent = t + ' Bitte die Seite neu laden.'; };
klang.beiRohren = (a, f) => bild.baue(a, f); klang.beiStufe = () => zeige(); klang.beiKnacken = () => { $('stand').textContent = 'Zu viel für dieses Gerät, bitte eine kleinere Rechenstufe wählen'; };
klang.beiBild = d => { info = d.info; bild.auto = info[16]; bild.flamme = [info[38], info[39]]; if (klang.rohre) bild.wellen(d, klang.rohre, S.zeit < 1); };
document.addEventListener('visibilitychange', () => { if (laeuft) { if (document.hidden) { tritt('gas', 0); klang.schlafen(true); } else klang.schlafen(false); } });

// ---------- Anzeige ----------
const GRENZE = [135, 138, 122], TYP = ['Für AirPods und Kopfhörer: Der Schall trifft auf zwei Ohren, vermessen an einem echten Kunstkopf. Auf dem iPad im Kontrollzentrum „3D-Audio“ ausschalten, sonst wird der Raum doppelt berechnet.', 'Zwei Kondensatormikrofone, gut für Lautsprecher. Die Kapseln halten bis 138 dB durch.', 'Kleine Kapsel, dünner Klang. Macht bei 122 dB dicht und regelt die Lautstärke kräftig nach.'];
const ANLAGE = ['Vier Katalysatoren, Mittel- und Enddämpfer, Klappen in den Endrohren.', 'Sportkats, Dämpfer mit geradem Durchgang, 66 mm.', 'Ohne Kats, 72 mm, nur ein kurzer Dämpfer am Ende.', 'Gerade Rohre bis zum Heck, nichts dämpft.', 'Kurz und seitlich vor den Hinterrädern heraus, schlanker Dämpfer im Schweller.', 'Direkt hinter dem Krümmer ist Schluss, der Schall kommt unter dem Wagen hervor.', 'Jeder Zylinder bläst durch ein eigenes Rohr seitlich ins Freie.'];
const ANLAGE_D = ['Oxidationskat, Partikelfilter, ein Mitteltopf, zwei Endtöpfe. So leise fährt er ab Werk.', 'Kat und Filter bleiben, dahinter gerade Rohre bis zum Heck.', 'Ohne Kat und Filter, gerade Rohre. Nur der Lader dämpft noch.', 'Direkt hinter der Turbine ist Schluss: Lader, Zischen und Zündstöße im Freien.'];
const VOR = ['Kalt und im Leerlauf zwei kleine Einspritzungen vorweg, mit steigender Last eine, bei Volllast keine.', 'Immer zwei. So weich verbrennt er sonst nur im Leerlauf.', 'Immer eine kleine Einspritzung vorweg.', 'Alles auf einmal wie bei alten Direkteinspritzern: Der Kraftstoff sammelt sich und zündet schlagartig, der Motor nagelt.'];
const FAECHER = ['Paarweise zusammengeführt, ungleich lange Rohre.', 'Alle vier Rohre einer Seite treffen sich in einem Punkt.', 'Rohre kreuzen zur anderen Seite, wie beim Ford GT40. Jeder Sammler bekommt gleichmäßige Stöße, der V8 singt.'];
const RAUM = ['Der Boden wirft Schall zurück. Hauswände und Waldrand stehen weit weg, man hört sie nach einem Knall.', 'Hauswände 9,5 m links und rechts.', 'Betonröhre mit Wänden 4,6 m neben dem Wagen und langem Nachhall.', 'Betondecke in 2,70 m Höhe, Wände hinten und links. Der Schall steht im Raum.'];
$('reiter').innerHTML = [['mikro', 'Mikrofon'], ['auspuff', 'Auspuff'], ['motor', 'Motor'], ['ort', 'Umgebung']].map(([k, n]) => `<button role="tab" data-r="${k}" aria-controls="b-${k}">${n}</button>`).join(''); $('reiter').onclick = e => { const r = e.target.dataset.r; if (r) { S.reiter = r; zeige(); merke(); } };
$('auf').onclick = () => { const o = $('tafel').classList.toggle('offen'); $('auf').setAttribute('aria-expanded', o); $('auf').textContent = o ? 'Schließen' : 'Einstellungen'; };
function zeige() {
  $('app').dataset.motor = S.motor; const B = BEREICH[S.motor]; for (const k of ['grenze', 'pruefN']) { $(k).min = B[k][0]; $(k).max = B[k][1]; } $('nBand').style.setProperty('--ab', B.rot/B.skala*100 + '%');
  zeigen.forEach(f => f()); document.querySelectorAll('#reiter button').forEach(b => b.setAttribute('aria-selected', b.dataset.r === S.reiter)); for (const k of ['mikro', 'auspuff', 'motor', 'ort']) $('b-' + k).hidden = S.reiter !== k;
  for (const [k, , , , , st] of MASSE) { const i = $('i-' + k); if (document.activeElement !== i) i.value = k === 'dreh' ? zahl(S[k]) + '°' : zahl(S[k], 2) + ' m'; }
  for (const [k, t] of regler) { const e = $(k); if (+e.value !== S[k]) e.value = S[k]; e.closest('label').querySelector('output').textContent = t(S[k]); } for (const k of ['x', 'klima', 'luft', 'brennen']) $(k).checked = !!S[k];
  $('typText').textContent = TYP[S.typ]; $('raumText').textContent = RAUM[S.raum]; $('pegelR').hidden = !!S.auto; $('pegelText').textContent = S.auto ? 'Der Pegel wird wie von einem Tontechniker nachgeführt. Die Kapsel selbst kann trotzdem überfordert werden.' : 'Alles über diesem Pegel wird abgeschnitten. Niedriger stellen übersteuert, höher stellen macht leiser.';
  if (klang.last) { const last = Math.round(klang.anteil()*100), name = ['Sparsam', 'Sparsam', 'Normal', 'Normal bis fein', 'Fein', 'Sehr fein', 'Maximum'][klang.nummer()], zellen = klang.rohre ? klang.rohre.filter((_, i) => i & 1).reduce((a, b) => a + b, 0) : 0; $('feinText').textContent = `${S.fein < 0 ? 'Gewählt: ' + name + '. ' : ''}${(klang.stufe()[0]*48000).toLocaleString('de-DE')} Rechenschritte pro Sekunde${zellen ? ' in ' + zellen.toLocaleString('de-DE') + ' Rohrzellen' : ''}, geschätzt ${last} % eines Rechenkerns.${last > 75 ? ' Das wird knacken.' : ''}`; } else $('feinText').textContent = 'Nach dem Motorstart wird gemessen, wie fein dieses Gerät rechnen kann. Je feiner, desto schärfer das Reißen in den Höhen.';
  $('anlageText').textContent = (S.motor ? ANLAGE_D : ANLAGE)[S.anlage]; $('vorText').textContent = VOR[S.vor]; $('faecherText').textContent = FAECHER[S.faecher]; $('faecherK').hidden = S.anlage === 6; $('katK').hidden = S.anlage > 4; $('klappeK').hidden = S.anlage !== 0; $('wolleK').hidden = S.motor ? S.anlage > 0 : S.anlage === 3 || S.anlage > 4; $('xK').hidden = S.anlage > 3;
  $('hartText').textContent = S.hart ? 'Nur der Funke fällt aus. Das Gemisch explodiert im Auspuff, auch beim Hochschalten.' : 'Die Einspritzung setzt aus, es knallt nicht.'; document.querySelectorAll('#kerzen button').forEach(b => b.setAttribute('aria-pressed', !(S.kerzen >> (b.dataset.n - 1) & 1)));
  $('kurbelText').textContent = S.kurbel ? 'Beide Bänke zünden streng abwechselnd: heller, gleichmäßiger Schrei.' : 'Jede Bank zündet ungleichmäßig, daraus entsteht das Blubbern.'; $('gaenge').hidden = S.modus !== 1; $('pruefR').hidden = S.modus !== 2;
  $('start').setAttribute('aria-pressed', !!S.an); $('start').firstElementChild.textContent = S.an ? 'Motor abstellen' : 'Motor starten'; if (laeuft) $('stand').textContent = S.an ? (S.modus === 1 ? 'Automatik fährt mit dem Gaspedal' : 'Läuft') : 'Zündung aus';
}
function bildlauf(t) {
  const dt = Math.min(.1, (t - letzte)/1000); letzte = t; bild.zeichne(dt);
  if (info && !(bildlauf.n = (bildlauf.n + 1) % 3)) { const I = info; $('n').firstElementChild.textContent = zahl(Math.round(I[0]/10)*10); $('nBand').firstElementChild.style.transform = `scaleX(${klemm(I[0]/BEREICH[S.motor].skala, 0, 1)})`; $('v').textContent = S.modus === 1 ? zahl(I[3]*3.6) + ' km/h, Gang ' + I[2] : ''; $('moment').textContent = I[0] > 100 ? zahl(I[4]) + ' Nm' : ''; $('lade').textContent = S.motor && I[0] > 100 ? zahl(Math.max(0, I[43] - 1), 1) + ' bar' : '';
    if (S.motor && S.reiter === 'motor') $('laderText').innerHTML = [['Lader', zahl(Math.round(I[42]/.1)*100).replace(/\B(?=(\d{3})+$)/g, '.') + '/min'], ['Ladedruck', zahl(Math.max(0, I[43] - 1), 2) + ' bar'], ['Einspritzdruck', zahl(Math.round(I[45]/10)*10) + ' bar'], ['Menge je Hub', zahl(I[17], 1) + ' mg'], ['Kühlerlüfter', I[50] > 60 ? zahl(Math.round(I[50]/50)*50) + '/min' : 'steht'], ['Voreinspritzungen', S.vor ? 3 - S.vor : I[18]], ['Abgas vor der Turbine', zahl(Math.round((I[48] - 273)/5)*5) + ' °C']].map(([n, w]) => `<div><dt>${n}</dt><dd>${w}</dd></div>`).join('');
    $('db').firstElementChild.textContent = I[32] > 15 ? zahl(I[32]) : '–'; $('dbBand').firstElementChild.style.transform = `scaleX(${klemm((I[33] - 40)/110, 0, 1)})`; $('uKap').classList.toggle('an', I[34] > .3); $('uDig').classList.toggle('an', I[35] > .3); }
  $('dbBand').lastElementChild.style.left = klemm((Math.min(GRENZE[S.typ], S.auto ? 999 : S.pegel) - 40)/110*100, 0, 99) + '%';
  const d = bild.naechstes(S.strasse ? bild.auto : 0).d, st = info?.[37] > 2 ? `, im Abgasstrahl mit ${zahl(info[37])} m/s` : '', inn = info?.[36] > .5 ? ', im Innenraum' : ''; const text = `${zahl(d, 2)} m bis zum nächsten Endrohr, ${zahl(S.mz, 2)} m hoch${inn}${st}`; if ($('lage').textContent !== text) $('lage').textContent = text;
  requestAnimationFrame(bildlauf);
}
bildlauf.n = 0; new MutationObserver(() => bild.farben()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => bild.farben());
lade(S.motor).catch(() => {}); zeige(); requestAnimationFrame(bildlauf);
