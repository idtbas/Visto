// Das Windows-Programm von innen: Bildstufe zur Grafikkarte, Einstellungen, Verbindung zu Claude und Befehle, die Claude ans offene Studio schickt.
import { STUFEN, GUETE, setGuete } from './guete.js';
import { FEIN } from './fein.js';
import { el, knopf, blatt, abschnitt, wahl, schalter, hinweis } from '../eiga/teile.js';

const PC = window.EIGA_PC || null, ruf = (...a) => (PC ? PC.ruf(...a) : Promise.resolve(null)); export const imProgramm = !!PC;
/** Karte und Programm-Einstellungen, einmal beim Start geholt */
export const STAND = { karte: '', software: false, einst: {}, auto: 'schoen' };
/** Welche Bildstufe passt zu dieser Grafikkarte? */
export function stufeFuer(k) {
  k = String(k || ''); if (/swiftshader|llvmpipe|basic render|software/i.test(k)) return 'fluessig';
  if (/RTX\s*(20[678]0|30[6-9]0|40[5-9]0|50[5-9]0|\d{4}\s*Ada|A[2-6]\d{3}|PRO)|TITAN/i.test(k) || /RX\s*(6[6-9]\d\d|7[6-9]\d\d|90\d\d)/i.test(k) || /Arc.*(A7[57]0|B5[78]0)/i.test(k)) return 'ultra';
  if (/Intel/i.test(k) && !/Arc/i.test(k) || /Radeon(\(TM\))?\s*(Vega.*)?Graphics/i.test(k) || /\bMX\s?\d{3}\b/i.test(k)) return 'fluessig'; return 'schoen';
}
export const kartenName = (s) => { const m = /ANGLE \([^,]*,\s*(.+?)(?:\s*\(0x|\s+Direct3D|\s+OpenGL|,|\)$)/i.exec(s || ''); return (m ? m[1] : s || '').replace(/\((R|TM)\)/gi, '').trim(); };
/** Name der Karte, so wie WebGL sie sieht: das ist die, die wirklich zeichnet */
function webgl() { try { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; } }
const nimm = (n) => { const g = setGuete(n); FEIN.stufe = Math.max(1, g.fein); document.documentElement.dataset.stufe = g.stufe; };
/** vor dem Aufbau der Buehne */
export async function vorbereiten(karte = '') { const [k, e] = await Promise.all([ruf('karte').catch(() => null), ruf('einst').catch(() => null)]); STAND.karte = karte || webgl() || k?.name || ''; STAND.software = /swiftshader|llvmpipe|basic render/i.test(STAND.karte); STAND.einst = e || {}; STAND.auto = stufeFuer(STAND.karte); const w = new URLSearchParams(location.search).get('stufe') || STAND.einst.stufe; nimm(STUFEN[w] ? w : STAND.auto); try { const n = sessionStorage.getItem('eiga.sanft'); if (n) { sessionStorage.removeItem('eiga.sanft'); setTimeout(() => hinweis(`Die Grafikkarte war überlastet. Eiga zeichnet jetzt mit „${STUFEN[n]?.l}“`), 2500); } } catch { /* egal */ } }
/** Gibt der Treiber auf (Speicher voll, zu lange gerechnet), geht es eine Stufe sanfter weiter statt mit einem grauen Bild */
export function wache(cv, app) { cv?.addEventListener('webglcontextlost', () => { const L = Object.keys(STUFEN), i = L.indexOf(GUETE.stufe), n = L[Math.max(0, i - 1)]; setTimeout(async () => { if (i > 0) { STAND.einst.stufe = n; await ruf('einst', { stufe: n }).catch(() => {}); try { sessionStorage.setItem('eiga.sanft', n); } catch { /* egal */ } } await app()?.sichere?.(); location.reload(); }, 900); }); }

// ---------- Einstellungen
export function einstBlatt(app) {
  const E = STAND.einst, setz = (o) => { Object.assign(E, o); return ruf('einst', o); }, neuL = async () => { await app?.sichere?.(); location.reload(); }; let neu = false, start = false; const beim = el('p', { class: 'e-p leise', hidden: true });
  const st = el('div', { class: 'p-stufen', role: 'radiogroup', 'aria-label': 'Bildstufe' }), male = () => st.replaceChildren(...[['auto', { l: 'Automatisch', s: 'Passt zu deiner Karte: ' + STUFEN[STAND.auto].l }], ...Object.entries(STUFEN)].map(([k, q]) => el('button', { type: 'button', role: 'radio', 'aria-checked': (E.stufe || 'auto') === k, onclick: () => { if ((E.stufe || 'auto') === k) return; setz({ stufe: k }); neu = true; beim.hidden = false; beim.textContent = 'Die neue Bildstufe gilt, sobald du dieses Blatt schließt. Dein Film bleibt offen.'; male(); } }, el('b', { text: q.l }), el('span', { text: q.s })))); male();
  const cl = el('div', { class: 'p-claude' }), zustand = (t, an) => el('span', { class: 'p-punkt' + (an ? ' an' : ''), text: t }), claude = async () => {
    cl.replaceChildren(el('p', { class: 'e-p leise', text: 'Ich schaue nach, ob Claude da ist …' })); const s = await ruf('claude', 'stand').catch(() => null); if (!s) return cl.replaceChildren(el('p', { class: 'e-p', text: 'Diese Verbindung gibt es nur im Windows-Programm.' })); const mach = async (was, b) => { b.disabled = true; const r = await ruf('claude', was).catch((e) => ({ ok: false, text: String(e.message || e) })); b.disabled = false; hinweis(r?.text || 'Fertig'); claude(); };
    const Z = (l, da, an, was, fehlt) => { const b = da ? knopf(an ? 'Neu verbinden' : 'Verbinden', '', () => mach(was, b), an ? '' : 'haupt') : null; return el('div', { class: 'p-zeile' }, el('div', {}, el('b', { text: l }), zustand(an ? 'Verbunden' : da ? 'Noch nicht verbunden' : fehlt, an)), b); };
    cl.replaceChildren(Z('Claude-App', s.app, s.appVerbunden, 'app', 'Auf diesem PC nicht gefunden'), Z('Claude Code', s.code, s.codeVerbunden, 'code', 'Auf diesem PC nicht gefunden'), el('div', { class: 'p-zeile' }, el('div', {}, el('b', { text: 'Andere Programme' }), el('span', { text: 'Der Eintrag für jede MCP-App, zum Einfügen' })), (() => { const b = knopf('Kopieren', '', () => mach('kopiere', b)); return b; })()));
  }; claude();
  const takt = wahl([['bild', 'Wie der Bildschirm'], ['frei', 'So schnell es geht']], () => E.takt || 'bild', (v) => { setz({ takt: v }); start = true; beim.hidden = false; beim.textContent = 'Der Bildtakt gilt nach einem Neustart von Eiga.'; });
  const b = blatt('Einstellungen', el('div', { class: 'p-einst' }, abschnitt('Bildstufe', st, el('p', { class: 'e-p leise', text: STAND.karte ? 'Deine Grafikkarte: ' + kartenName(STAND.karte) + (STAND.software ? '. Das ist nur eine Notlösung ohne Grafikkarte, bitte prüfe den Treiber.' : '') : 'Grafikkarte nicht erkannt' }), beim), abschnitt('Claude', cl), abschnitt('Fenster', takt, schalter('Vollbild (F11)', () => !!document.fullscreenElement || !!E.voll, () => { E.voll = !E.voll; ruf('voll'); })), abschnitt('Ordner', el('div', { class: 'p-zeile' }, el('div', {}, el('b', { text: 'Filme' }), el('span', { text: PC?.info?.filme || '' })), knopf('Öffnen', 'ordner', () => ruf('ordner', 'filme'))), el('div', { class: 'p-zeile' }, el('div', {}, el('b', { text: 'Geschichten' }), el('span', { text: PC?.info?.ordner || '' })), knopf('Öffnen', 'ordner', () => ruf('ordner', 'geschichten')))), el('p', { class: 'e-p leise', text: 'Eiga Atelier ' + (PC?.info?.version || '') })), { cls: 'p-blatt', zu: () => { if (start) ruf('neustart'); else if (neu) neuL(); } }); return b;
}

// ---------- Claude steuert das offene Studio
/** app liefert das Studio, sobald es steht */
export function horche(app) {
  if (!PC) return; const J = (o) => (o === undefined ? {} : JSON.parse(JSON.stringify(o)));
  PC.hoere(async (d) => {
    if (d.art === 'gesichert') return hinweis(d.ok ? `Gesichert: ${d.name}` : 'Sichern hat nicht geklappt'); if (d.art === 'voll') { STAND.einst.voll = d.an; return; } if (d.art === 'oeffne') { location.hash = '#novelle=' + encodeURIComponent(d.id); return location.reload(); }
    if (d.art !== 'befehl') return; try { const { BEFEHLE } = await import('./befehle.js'), f = BEFEHLE[d.d?.tu]; if (!f) throw Error('Unbekannter Befehl: ' + d.d?.tu); const a = await app(), da = () => document.getElementById('app')?.classList.contains('go'); if (!da() && d.d.tu === 'stand') return PC.antworte(d.nr, { ansicht: 'laden' }); while (!da()) await new Promise((r) => setTimeout(r, 200)); /* erst wenn alles geladen ist */ PC.antworte(d.nr, J(await f(a, d.d))); } catch (e) { PC.antworte(d.nr, { fehler: String(e?.message || e) }); }
  });
}
export { GUETE };
