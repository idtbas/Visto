// Die Wahl „3D in 2D“ im Film-Studio: Zeichenart als Karte, darunter Takt, Strich, Pinsel und Hand.
import { ARTEN, TAKTE, zeichenart } from './zeichner.js';
import { blatt, abschnitt, wahl, regler, hinweis } from '../eiga/teile.js';
import { el } from '../controls.js';

const at = (u) => window.KARADA?.files?.[u] || u;
const pz = (v) => Math.round(v * 100) + ' %';
export const zeichenName = (z) => { const a = zeichenart(z); return a ? a.l : '3D'; };
/** app: Studio. Oeffnet das Blatt; gilt fuer den ganzen Film oder nur fuer die offene Szene */
export function zeichenBlatt(app) {
  const F = app.film, sz = app.sz; let nur = sz.zeichnung !== undefined; const o = () => (nur ? sz : F), hol = () => { const z = o().zeichnung; return z && z !== 'aus' ? (typeof z === 'string' ? { art: z } : z) : null; }, neu = (leicht = true) => { app.neu('', { leicht }); app.zeichenKnopf?.(); };
  const setz = (q) => { const a = hol(); o().zeichnung = q === null ? (nur ? 'aus' : null) : { ...(a || {}), ...q }; neu(); };
  const karten = el('div', { class: 'e-gi drei', role: 'radiogroup', 'aria-label': 'Zeichenart' }), fein = el('div', { class: 'e-zfein' });
  const male = () => {
    const a = hol(); karten.replaceChildren(...[['aus', { l: '3D', s: 'Räumlich, mit Licht und Tiefe' }], ...Object.entries(ARTEN)].map(([k, q]) => el('button', { type: 'button', class: 'e-ka', role: 'radio', 'aria-checked': (a?.art || 'aus') === k, title: q.s, onclick: () => { setz(k === 'aus' ? null : { art: k, takt: undefined }); male(); } }, el('img', { src: at('img/a_' + k + '.webp'), alt: '', loading: 'lazy' }), el('span', { text: q.l }))));
    fein.replaceChildren(...(a ? [abschnitt('Neue Zeichnung', wahl(Object.entries(TAKTE).map(([k, t]) => [+k, t]), () => hol()?.takt || ARTEN[hol()?.art]?.takt || 2, (v) => setz({ takt: v }))), regler('Strichstärke', .4, 2, .05, () => hol()?.strich ?? 1, (v, e) => { setz({ strich: v }); void e; }, pz, 1), regler('Pinsel der Kulisse', 0, 2, .05, () => hol()?.pinsel ?? 1, (v) => setz({ pinsel: v }), pz, 1), regler('Unruhe der Hand', 0, 2.5, .05, () => hol()?.hand ?? 1, (v) => setz({ hand: v }), pz, 1)] : [el('p', { class: 'e-p', text: 'Wähle eine Zeichenart: Aus der 3D-Szene wird ein gezeichneter Film. Kamera, Figuren und Schnitt bleiben, wie sie sind.' })]));
  }; male();
  const b = blatt('3D in 2D', el('div', {}, wahl([[false, 'Ganzer Film'], [true, 'Nur diese Szene']], () => nur, (v) => { if (v === nur) return; if (v) sz.zeichnung = F.zeichnung ? (typeof F.zeichnung === 'string' ? F.zeichnung : { ...F.zeichnung }) : 'aus'; else delete sz.zeichnung; nur = v; neu(); male(); if (!v) hinweis('Die Szene folgt wieder dem ganzen Film'); }), karten, fein), { cls: 'e-zblatt' }); return b;
}
