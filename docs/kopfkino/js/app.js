// Kopfkino: verbindet AirPods (über Sensor Logger) mit dem Mannequin-Kopf.
import { Buehne } from './buehne.js'; import { Sinne } from './sinne.js'; import { Funk, APP } from './funk.js'; import { Mund, TAKT } from './mund.js'; import { Probe } from './probe.js'; import { Klang } from './klang.js'; import { Raum } from './raum.js'; import { Regie } from './regie.js'; import { Erleben } from './erleben.js'; import { Hand } from './hand.js';
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, $ = (i) => document.getElementById(i), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const n in a) n in e && n !== 'href' ? (e[n] = a[n]) : e.setAttribute(n, a[n]); e.append(...k.filter(Boolean)); return e; };
const merk = { get(k, d) { try { return JSON.parse(localStorage.getItem('kopfkino.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kopfkino.' + k, JSON.stringify(v)); } catch {} } };
const ua = navigator.userAgent, IPHONE = /iPhone|iPod/.test(ua), IPAD = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

let selbst = false, frisch = false, zt, quelle = '', letzte = -1e9, tLetzt = 0, gain = merk.get('gain', 1), offen = true, war = false;
const mund = new Mund(merk.get('mund', null)), B = new Buehne($('buehne'));
const R = new Raum(), K = new Klang({ ton: (s) => setTimeout(() => { B.pg = 1; }, s * 1000), fang: () => { B.F.welle(B.po.x, B.po.z, 2.4, { v: 60 }); funk.tap(); } }, R); B.klang = K; B.on = { splitter: (k) => { K.splitter(k); funk.tap(k > .6 ? 'hard' : 'small'); }, heil: () => K.heil() };
const S = new Sinne({ ja: () => { B.zeig('ja'); K.ja(); St.melde('ja'); }, nein: () => { B.zeig('nein'); K.nein(); St.melde('nein'); }, hm: () => { B.zeig('hm', 1.3); K.hm(); }, sprung: () => { B.zeig('schreck', .3); K.sprung(); }, landung: (k) => { K.landung(k); if (k > .62 && !S.schr.an) B.platzen(ss(.6, 1, k)); else { B.zeig('freude', .5); B.F.welle(0, 0, 1.5 + 3 * k, { v: 60, b: 5 }); } },
  tock: () => { B.zeig('autsch', .18); K.tock(); const s = (S.side === 'right') === B.spiegel ? 1 : -1; B.treffer([7.5 * s, 1, .5], .8); }, schritt: ({ k }) => { B.schrittWelle(k); K.takt(S.schr.T); }, schlag: (k) => { B.schrittWelle(k * .8); K.takt(S.takt.T); } });
B.spiegel = merk.get('spiegel', true); $('spiegel').checked = B.spiegel; $('gain').value = gain;

// Die Welten hören auf Kopf, Mund und Puls
let mundAuf = 0; const St = new Regie({ R, S, B, K, merk, funk: { tap: (k) => funk.tap(k) }, M: () => mundAuf, on: { szene: () => { K.spielt = true; knoepfe(); }, ende: (ganz) => { K.spielt = false; knoepfe(); if (ganz) Er.zeigNachwort(); } } });
/** Jeder Messwert, egal ob von den AirPods oder aus dem Beispiel */
function wert(d) { const dt = (d.t - tLetzt) / 1000; tLetzt = d.t; S.nimm(d); mund.take(d.a, d.r, d.t, d.side); if (dt > 0 && dt < .5) B.stoss(S, dt); letzte = performance.now(); if (K.an || St.an || Er.test) R.kopf(S, quelle === 'pods', [(B.spiegel ? 1 : -1) * B.p.x / 100, B.p.z / 100, B.p.y / 100]); }
function neuStart(leise) { B.verb = true; if (!leise) B.platzen(1); S.neu(); S.zentriere(); mund.reset(); tLetzt = 0; letzte = -1e9; }

// ---------- Verbindung
const HIER = IPHONE || IPAD, TEXT = { laden: 'Einen Moment …', bereit: HIER ? 'Bereit.' : 'Bereit für dein iPhone.', kommt: 'Sensor Logger gefunden, verbinde …', da: 'Sensor Logger ist verbunden. Setz die AirPods ein und erlaube dort „Bewegung & Fitness“.', an: 'AirPods verbunden.', netz: 'Kein Internet. Ich versuche es gleich noch mal.', alt: 'Dieser Browser kann sich nicht direkt verbinden. Nimm Safari oder Chrome.' };
const funk = new Funk({
  feed: (d) => { if (quelle !== 'pods') { probe.stop(); hand.stop(); quelle = 'pods'; neuStart(); bereit(); } wert(d); },
  code: weg,
  // Auf demselben Gerät schaut man beim Verbinden in die andere App: geradeaus gilt erst, wenn man wieder hier ist
  zurueck() { if (!selbst) return; clearTimeout(zt); if (frisch) zt = setTimeout(() => { if (quelle === 'pods') { frisch = false; S.zentriere(); } }, 900); setTimeout(() => { if (['bereit', 'kommt'].includes(funk.s)) $('stand').textContent = 'Noch nicht verbunden. Tippe noch mal auf den Knopf und warte in Sensor Logger kurz, bis die Verbindung steht.'; }, 6000); },
  state: (s) => { $('stand').textContent = TEXT[s]; $('stand').dataset.s = s; if (s === 'an') { if (war) melde('Wieder da!', 1500); war = true; zeigTafel(false); wach(); if (Er.geschickt) { Er.geschickt = false; if (!St.an) $('hoeren').showModal(); } } else if (war && s === 'da') melde(selbst ? 'Es kommen keine Werte mehr. Stecken die AirPods im Ohr? Sonst öffne kurz Sensor Logger und komm zurück.' : 'Es kommen keine Werte mehr. Stecken die AirPods im Ohr und ist Sensor Logger noch offen?', 9000); else if (war && s === 'bereit') { melde(selbst ? 'Verbindung getrennt. Tippe noch mal auf „In Sensor Logger öffnen“.' : 'Verbindung getrennt. Scanne den Code noch mal.', 6000); if (quelle === 'pods') zeigTafel(true); } if (s === 'bereit' || s === 'laden') weg(); },
});
function weg() {
  const box = $('weg'); if (!funk.M) return; const cv = el('canvas', { width: 630, height: 630, role: 'img' }); cv.setAttribute('aria-label', 'QR-Code für Sensor Logger'); funk.qr(cv, '#1d1f21'); const p = (t, c) => el('p', { textContent: t, className: c || '' }), li = (...k) => el('li', {}, ...k), a = (t, h, c) => el('a', { className: 'knopf ' + (c || ''), href: h, textContent: t });
  const laden = (t) => li(p(t), a('App Store öffnen', APP)), code = [p('Scanne diesen Code mit der iPhone-Kamera und tippe auf den Link.'), cv];
  if (!HIER) return box.replaceChildren(el('ol', {}, laden('Lade die kostenlose App „Sensor Logger“ auf das iPhone, mit dem deine AirPods verbunden sind.'), li(...code), li(p('Lass Sensor Logger laufen und schau kurz geradeaus. Fertig.'))));
  const auf = a('In Sensor Logger öffnen', funk.link, 'haupt'); auf.onclick = () => { selbst = frisch = true; }; const zwei = el('details', { open: box.querySelector('details')?.open || false }, el('summary', { textContent: 'AirPods hängen an einem anderen Gerät?' }), ...(IPHONE ? [p('Dann öffne diese Seite dort oder schick dir den Link.'), el('button', { type: 'button', textContent: 'Link teilen', onclick: teile })] : code));
  box.replaceChildren(el('ol', {}, laden('Lade die kostenlose App „Sensor Logger“.'), li(p('AirPods einsetzen, hier tippen und in Sensor Logger kurz warten, bis die Verbindung steht.'), auf), li(p('Komm hierher zurück und schau geradeaus. Sensor Logger läuft im Hintergrund weiter.'))), zwei);
}
async function teile() { const url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ title: 'Kopfkino', url }); else { await navigator.clipboard.writeText(url); melde('Link kopiert.', 2000); } } catch (e) { if (e?.name !== 'AbortError') melde(url, 9000); } }

// ---------- Oberfläche
let mt; function melde(t, ms = 3000) { clearTimeout(mt); $('melde').textContent = t; if (ms) mt = setTimeout(() => ($('melde').textContent = ''), ms); }
function platz() { const t = $('tafel').getBoundingClientRect(), quer = innerWidth > 760 && innerWidth > innerHeight; B.rand = offen ? { l: quer ? t.width + 20 : 0, u: quer ? 0 : t.height } : { l: 0, u: 0 }; }
function zeigTafel(an) { offen = an; $('tafel').classList.toggle('weg', !an); $('leiste').hidden = an || !quelle; $('zu').hidden = !quelle; platz(); rege(); }
function bereit() { $('leiste').hidden = offen; knoepfe(); $('zu').hidden = false; }
let rt; function rege() { $('leiste').classList.remove('ruht'); clearTimeout(rt); rt = setTimeout(() => $('leiste').classList.add('ruht'), 5000); }
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, rege, { passive: true });
function geradeaus() { S.zentriere(); funk.tap(); melde('Hier ist jetzt geradeaus.', 1500); }
$('mitte').onclick = geradeaus; $('zu').onclick = () => zeigTafel(false); $('mehr').onclick = () => { $('probe2').hidden = funk.s === 'an'; $('info').showModal(); }; $('neuverb').onclick = () => { $('info').close(); zeigTafel(true); };
$('spiegel').onchange = () => { B.spiegel = $('spiegel').checked; merk.set('spiegel', B.spiegel); };
$('gain').oninput = () => { gain = +$('gain').value; merk.set('gain', gain); }; $('info').addEventListener('click', (e) => { if (e.target === $('info') || e.target.closest('[data-zu]')) $('info').close(); });
// Kopfkino oder freie Musik. Beides startet nur auf Tippen
function knoepfe() { const an = K.an || St.an; $('klang').textContent = an ? 'Stopp' : 'Kopfkino'; $('klang').classList.toggle('haupt', !an); $('weiter').hidden = !St.an || St.i >= (St.plan?.length || 0) - 1; $('mix').hidden = !an; $('lern').hidden = quelle !== 'pods' || an; $('mitte').hidden = quelle !== 'pods'; $('mehr').hidden = St.an; $('leiste').classList.toggle('spielt', St.an); }
const geht = async (f) => { try { await f(); return true; } catch (e) { console.error(e); melde(e.message === 'alt' ? 'Dieser Browser kann hier keinen Raumklang erzeugen. Aktualisiere iOS oder nimm Safari oder Chrome.' : 'Der Klang konnte nicht geladen werden. Prüfe dein Internet und versuche es noch mal.', 6000); return false; } };
async function musik() { $('hoeren').close(); const l = K.vor(); l.catch(() => {}); await St.ende(); melde('Lade den Klang …', 0); if (await geht(() => l.then(() => K.start()))) melde('Die leuchtende Perle klingt genau dort, wo sie schwebt. Schau sie an, um sie zu fangen.', 7000); knoepfe(); }
async function los(rezept) {
  $('hoeren').close(); K.stop(); await St.ende(); melde('Lade die Aufnahmen …', 0); const l = K.vor(); if (!(await geht(async () => { await l; Er.stimmen(); await St.hol(rezept.welt === 'nacht' ? 'friseur' : rezept.welt); }))) return knoepfe(); K.weiche(false);
  if (quelle !== 'pods' && quelle !== 'hand') { probe.stop(); quelle = 'hand'; neuStart(true); hand.start(); bereit(); } if (offen) zeigTafel(false); K.spielt = true; wach(); melde(quelle === 'pods' ? 'Augen zu. Nicken heißt Ja, Kopfschütteln heißt Nein.' : 'Ohne AirPods drehst du den Kopf mit dem Finger. Rauf und runter heißt Ja, hin und her heißt Nein.', 7000); const p = St.spiele(rezept); knoepfe(); p.then(() => { if (St.fehler) { St.fehler = null; melde('Eine Aufnahme konnte nicht geladen werden. Prüfe dein Internet und versuche es noch mal.', 6000); } knoepfe(); });
}
const Er = new Erleben({ merk, R, K, St, melde, los });
$('klang').onclick = () => { if (K.an || St.an) { K.stop(); St.ende(); knoepfe(); } else $('hoeren').showModal(); }; $('weiter').onclick = () => St.weiter(); $('hoer2').onclick = () => $('hoeren').showModal(); $('musik').onclick = musik; for (const d of ['hoeren', 'regler', 'nach']) $(d).addEventListener('click', (e) => { if (e.target === $(d) || e.target.closest('[data-zu]')) $(d).close(); });
const hand = new Hand({ wert, spiegel: () => B.spiegel }); $('buehne').addEventListener('pointerdown', (e) => { K.weck(); if (hand.runter(e)) $('buehne').setPointerCapture?.(e.pointerId); else B.finger(e.clientX, e.clientY); });
$('buehne').addEventListener('pointermove', (e) => hand.zieht(e)); $('buehne').addEventListener('pointerup', (e) => { if (hand.hoch(e)) B.finger(e.clientX, e.clientY); }); $('buehne').addEventListener('pointercancel', (e) => hand.hoch(e)); addEventListener('keydown', (e) => { if (!e.target.closest('input, dialog') && hand.taste(e.key)) e.preventDefault(); });
$('hell').checked = merk.get('hell', false); B.immerHell = $('hell').checked; $('hell').onchange = () => { B.immerHell = $('hell').checked; merk.set('hell', B.immerHell); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) (K.an || St.an) && K.ac?.resume?.().catch(() => {}); else if (quelle === 'probe' || St.an) K.ac?.suspend?.(); });
addEventListener('keydown', (e) => { if (!e.target.closest('button, input, a, dialog') && (e.key === ' ' || e.key === 'g') && quelle === 'pods') { e.preventDefault(); geradeaus(); } });
let sperre; async function wach() { try { if (!sperre || sperre.released) sperre = await navigator.wakeLock?.request('screen'); } catch {} } document.addEventListener('visibilitychange', () => !document.hidden && quelle && wach());

// ---------- Mund anlernen: viermal auf und zu, daraus lernt die Seite, wie der Kiefer den AirPod kippt
$('lern').onclick = async () => {
  const all = TAKT.vor + TAKT.n * (TAKT.auf + TAKT.zu), ring = $('uebung').firstElementChild; let was; $('leiste').hidden = true; $('uebung').hidden = false; $('halt').focus();
  const r = await mund.learn((auf, t, s) => { ring.style.setProperty('--p', 1 - s / all); if (auf !== was) { was = auf; $('ansage').textContent = t; ring.classList.toggle('auf', !!auf); funk.tap(auf ? 'medium' : 'small'); } }, () => S.side); $('uebung').hidden = true; $('leiste').hidden = false; $('lern').focus(); rege();
  if (r?.ok) { merk.set('mund', mund.fit); $('lern').textContent = 'Mund neu anlernen'; melde('Gelernt! Mach den Mund auf und lass ihn offen.', 5000); } else if (!mund.halt) melde(r ? 'Das war zu undeutlich. AirPods fest ins Ohr, Kopf ruhig halten und den Mund richtig weit öffnen.' : 'Es kamen zu wenige Werte an. Ist Sensor Logger noch offen?', 7000);
}; $('halt').onclick = () => { mund.halt = true; }; if (mund.use('left')) $('lern').textContent = 'Mund neu anlernen';

// ---------- Beispiel ohne AirPods
const probe = new Probe({ wert, text: (t) => melde(t, 0), ende: () => melde('') });
async function beispiel() { hand.stop(); await St.ende(); $('info').open && $('info').close(); try { await probe.lade(); } catch { return melde('Das Beispiel konnte nicht geladen werden.', 4000); } quelle = 'probe'; neuStart(); bereit(); zeigTafel(false); probe.start(); wach(); }
$('probe').onclick = $('probe2').onclick = beispiel;

// ---------- Bild
let stumm = 0, hinweis = false, vor = 0, sk = 0, last = 16, stufe = 0, pruef = 5000, war30 = 0, dk = false; /* zu langsam: schrittweise sparen; hilft es nicht (Stromsparmodus mit 30 Bildern), zurück zu voll */ function bild(t) { requestAnimationFrame(bild); const roh = t - vor, dt = Math.min(.05, roh / 1000 || .016); vor = t; if (roh < 200) last += (roh - last) * .02; if (t > pruef) { pruef = t + 3000; if (war30 && last > war30 * .85) { B.sparen(0); stufe = 9; } war30 = 0; if (last > 26 && stufe < 3) { war30 = last; B.sparen(++stufe); } const du = B.dunkel > .5; if (du !== dk) { dk = du; document.querySelector('meta[name=theme-color]').content = document.body.style.backgroundColor = du ? '#101112' : '#e4e6e7'; } } if (quelle === 'probe') probe.bild(t); hand.bild(t); if ((K.an || St.an) && K.ac && !document.hidden) { stumm = K.ac.state === 'running' ? 0 : stumm + dt; if (stumm > 1.2 && !hinweis) { hinweis = true; melde('Der Klang macht Pause. Tippe auf den Kopf, dann geht er weiter.', 0); } else if (!stumm && hinweis) { hinweis = false; melde(''); } } const an = !quelle || performance.now() - letzte < 1500, M = mund.step(dt, gain); M.kau = mund.kau * mund.act; if (S.schr.lauf > .5) for (const k in M) if (k !== 'kau') M[k] *= .3; if (mund.syl.k !== sk) { sk = mund.syl.k; if (mund.act > .5 && an) B.silbe(Math.min(1, mund.open + .2)); } mundAuf = Math.max(M.MTH_A || 0, M.MTH_E || 0, M.MTH_O || 0) * (1 - .85 * (M.kau || 0)); St.bild(); B.punkte(St.an ? R.da.filter(([i]) => R.art[i] !== 3 && i > 11 && (B.stimme !== 'dunkel' || i === 12)) : K.an ? R.da.filter(([i]) => i !== 0 && i !== 3 && i < 10) : [], dt); B.schritt(dt, S, M, an); K.bild(dt, S, M, an && quelle); }
new ResizeObserver(() => { B.groesse(); platz(); }).observe(document.body); new ResizeObserver(platz).observe($('tafel'));
funk.open(); try { await B.lade((p) => { if (funk.s === 'laden') return; $('buehne').style.opacity = .2 + p * .8; }); $('buehne').style.opacity = 1; platz(); requestAnimationFrame(bild); document.documentElement.dataset.fertig = 1 } catch (e) { console.error(e); melde(/WebGL/i.test(e.message) ? 'Dieser Browser kann kein 3D anzeigen.' : 'Der Kopf konnte nicht geladen werden. Lade die Seite bitte neu.', 0); }
if (new URLSearchParams(location.search).has('test')) window.kk = { Er, los, K, R, St, S, B, mund, funk, probe, hand, wert };
