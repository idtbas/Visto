// Kopfkino: verbindet AirPods (über Sensor Logger) mit dem Mannequin-Kopf.
import { Buehne } from './buehne.js'; import { Sinne } from './sinne.js'; import { Funk, APP } from './funk.js'; import { Mund, TAKT } from './mund.js'; import { Probe } from './probe.js';
const $ = (i) => document.getElementById(i), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const n in a) n in e && n !== 'href' ? (e[n] = a[n]) : e.setAttribute(n, a[n]); e.append(...k.filter(Boolean)); return e; };
const merk = { get(k, d) { try { return JSON.parse(localStorage.getItem('kopfkino.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kopfkino.' + k, JSON.stringify(v)); } catch {} } };
const ua = navigator.userAgent, IPHONE = /iPhone|iPod/.test(ua), IPAD = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

let selbst = false, frisch = false, zt, quelle = '', letzte = -1e9, tLetzt = 0, gain = merk.get('gain', 1), offen = true, war = false;
const mund = new Mund(merk.get('mund', null)), B = new Buehne($('buehne'));
const S = new Sinne({ ja: () => B.zeig('ja'), nein: () => B.zeig('nein'), hm: () => B.zeig('hm', 1.3), sprung: () => B.zeig('schreck', .3), landung: () => B.zeig('freude', .5), tock: () => B.zeig('autsch', .18) });
B.spiegel = merk.get('spiegel', true); $('spiegel').setAttribute('aria-pressed', B.spiegel); $('gain').value = gain;

/** Jeder Messwert, egal ob von den AirPods oder aus dem Beispiel */
function wert(d) { const dt = (d.t - tLetzt) / 1000; tLetzt = d.t; S.nimm(d); mund.take(d.a, d.r, d.t, d.side); if (dt > 0 && dt < .5) B.stoss(S, dt); letzte = performance.now(); }
function neuStart() { S.neu(); S.zentriere(); mund.reset(); tLetzt = 0; letzte = -1e9; }

// ---------- Verbindung
const HIER = IPHONE || IPAD, TEXT = { laden: 'Einen Moment …', bereit: HIER ? 'Bereit.' : 'Bereit für dein iPhone.', kommt: 'Sensor Logger gefunden, verbinde …', da: 'Sensor Logger ist verbunden. Setz die AirPods ein und erlaube dort „Bewegung & Fitness“.', an: 'AirPods verbunden.', netz: 'Kein Internet. Ich versuche es gleich noch mal.', alt: 'Dieser Browser kann sich nicht direkt verbinden. Nimm Safari oder Chrome.' };
const funk = new Funk({
  feed: (d) => { if (quelle !== 'pods') { probe.stop(); quelle = 'pods'; neuStart(); bereit(); } wert(d); },
  code: weg,
  // Auf demselben Gerät schaut man beim Verbinden in die andere App: geradeaus gilt erst, wenn man wieder hier ist
  zurueck() { if (!selbst) return; clearTimeout(zt); if (frisch) zt = setTimeout(() => { if (quelle === 'pods') { frisch = false; S.zentriere(); } }, 900); setTimeout(() => { if (['bereit', 'kommt'].includes(funk.s)) $('stand').textContent = 'Noch nicht verbunden. Tippe noch mal auf den Knopf und warte in Sensor Logger kurz, bis die Verbindung steht.'; }, 6000); },
  state: (s) => { $('stand').textContent = TEXT[s]; $('stand').dataset.s = s; if (s === 'an') { if (war) melde('Wieder da!', 1500); war = true; zeigTafel(false); wach(); } else if (war && s === 'da') melde(selbst ? 'Es kommen keine Werte mehr. Stecken die AirPods im Ohr? Sonst öffne kurz Sensor Logger und komm zurück.' : 'Es kommen keine Werte mehr. Stecken die AirPods im Ohr und ist Sensor Logger noch offen?', 9000); else if (war && s === 'bereit') { melde(selbst ? 'Verbindung getrennt. Tippe noch mal auf „In Sensor Logger öffnen“.' : 'Verbindung getrennt. Scanne den Code noch mal.', 6000); if (quelle === 'pods') zeigTafel(true); } if (s === 'bereit' || s === 'laden') weg(); },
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
function bereit() { $('leiste').hidden = offen; $('lern').hidden = $('mitte').hidden = quelle !== 'pods'; $('zu').hidden = false; }
let rt; function rege() { $('leiste').classList.remove('ruht'); clearTimeout(rt); rt = setTimeout(() => $('leiste').classList.add('ruht'), 5000); }
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, rege, { passive: true });
function geradeaus() { S.zentriere(); funk.tap(); melde('Hier ist jetzt geradeaus.', 1500); }
$('mitte').onclick = geradeaus; $('zu').onclick = () => zeigTafel(false); $('mehr').onclick = () => { $('probe2').hidden = funk.s === 'an'; $('info').showModal(); }; $('neuverb').onclick = () => { $('info').close(); zeigTafel(true); };
$('spiegel').onclick = () => { B.spiegel = !B.spiegel; $('spiegel').setAttribute('aria-pressed', B.spiegel); merk.set('spiegel', B.spiegel); };
$('gain').oninput = () => { gain = +$('gain').value; merk.set('gain', gain); }; $('info').addEventListener('click', (e) => { if (e.target === $('info') || e.target.closest('[data-zu]')) $('info').close(); });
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
async function beispiel() { $('info').open && $('info').close(); try { await probe.lade(); } catch { return melde('Das Beispiel konnte nicht geladen werden.', 4000); } quelle = 'probe'; neuStart(); bereit(); zeigTafel(false); probe.start(); wach(); }
$('probe').onclick = $('probe2').onclick = beispiel;

// ---------- Bild
let vor = 0; function bild(t) { requestAnimationFrame(bild); const dt = Math.min(.05, (t - vor) / 1000 || .016); vor = t; if (quelle === 'probe') probe.bild(t); const an = !quelle || performance.now() - letzte < 1500, M = mund.step(dt, gain); M.kau = mund.kau * mund.act; if (S.schr.lauf > .5) for (const k in M) if (k !== 'kau') M[k] *= .3; B.schritt(dt, S, M, an); }
new ResizeObserver(() => { B.groesse(); platz(); }).observe(document.body); new ResizeObserver(platz).observe($('tafel'));
funk.open(); try { await B.lade((p) => { if (funk.s === 'laden') return; $('buehne').style.opacity = .2 + p * .8; }); $('buehne').style.opacity = 1; platz(); requestAnimationFrame(bild); document.documentElement.dataset.fertig = 1; } catch (e) { console.error(e); melde(/WebGL/i.test(e.message) ? 'Dieser Browser kann kein 3D anzeigen.' : 'Der Kopf konnte nicht geladen werden. Lade die Seite bitte neu.', 0); }
if (new URLSearchParams(location.search).has('test')) window.kk = { S, B, mund, funk, probe, wert };
