// Aus der gelesenen Geschichte werden fertige Pakete: fuer den Spieler, als einzelne HTML-Datei, als Bilderordner und fuer Ren'Py. Kein 3D, laeuft auch in Node.
import { atmoVon } from './ton.js';
import { hash } from './sprache.js';
import { koerper } from './novelle.js';

/** Zaehlt hoch, sobald der Bildmacher anders zeichnet: dann gelten alte Bilder nicht mehr */
export const BILDSTAND = globalThis.EIGA_PRO || globalThis.EIGA_HUELLE ? 'p1' : 5; /* Windows-Fassung: andere Modelle, eigener Bildvorrat */
const h64 = (s) => (Math.floor(hash(s) * 4294967296)).toString(36) + (Math.floor(hash(s + '#') * 4294967296)).toString(36);
/** Schluessel eines Bildes aus allem, was man darauf sieht. Gleicher Schluessel = gleiches Bild */
export function bildSchluessel(N, q, breite = 1600) { const { neu, F, ...b } = q.B, wer = b.R.map((r) => r.w); void neu; return h64(JSON.stringify([BILDSTAND, breite, N.meta.fmt, q.titel ? N.meta.akz : '', b, q.ab, q.kam, q.fx, q.titel, q.w, q.stil, q.T[0] || '', Math.round(q.hs * 1e6), N.cast.filter((c) => wer.includes(c.id)).map((c) => [c.id, koerper(c, F?.[c.id]).p, q.titel ? c.name : '']), N.cast.some((c) => c.leer === 'ich')])); }
/** Liste der verschiedenen Bilder: [{ n, q, key }] */
export const bilderVon = (N, breite) => N.P.filter((q) => q.k === 'bild' && !q.gleich).map((q) => ({ n: q.n, q, key: bildSchluessel(N, q, breite) }));

const sfx = (L) => (L || []).map(([n]) => n);
/** kompakte Fassung fuer den Spieler */
export function packe(N) {
  let at = null, ort = ''; const P = N.P.map((q) => {
    if (q.k === 'marke') { at = null; return { k: 'marke', s: q.s, t: q.t || undefined }; } if (q.k === 'wahl') return { k: 'wahl', s: q.s, L: q.L.map(({ s, zu, wenn, setz }) => ({ s, zu, wenn, setz })) }; if (q.k === 'geh') return { k: 'geh', zu: q.zu, wenn: q.wenn, setz: q.setz }; if (q.k === 'setz') return { k: 'setz', S: q.S }; if (q.k === 'ende') return { k: 'ende', s: q.s, u: q.u || undefined };
    const o = { k: 'bild', n: q.n, s: q.s, T: q.T }; if (q.w) o.w = q.w; if (q.wer) o.wer = q.wer; if (q.name) o.name = q.name; if (q.stil) o.stil = q.stil; if (q.musik) o.musik = q.musik; if (q.leise) o.leise = 1; if (q.ton) o.ton = q.ton; const f = sfx(q.fx).filter((x) => /wackeln|welle|schlagbild|blitzlicht|schock|linien/.test(x)); if (f.length && !q.gleich) o.fx = f;
    if (q.B) { const a = q.atmo ? (q.atmo === 'aus' ? [] : q.atmo === 'auto' ? atmoVon(q.B) : [[q.atmo, .6]]) : atmoVon(q.B), k = JSON.stringify(a), O = q.B.set + q.B.zeit; if (q.atmo === 'auto' || !q.atmo) { if (k !== at || O !== ort) { if (k !== at) o.at = a; at = k; } } else { o.at = a; at = O + k; } if (O !== ort || q.B.neu) o.neu = 1; ort = O; } return o;
  });
  const b1 = P.find((q) => q.k === 'bild'), logo = N.P.find((q) => q.titel?.n === 'logo'); void logo; const figuren = {}; for (const c of N.cast) { figuren[c.id] = { name: c.name, farbe: c.c, st: c.leer === 'ich' ? { a: 'stumm' } : c.st }; Object.values(c.formen || {}).forEach((f, i) => { figuren[c.id + '_' + i] = { name: f.nm ? f.name : c.name, farbe: f.c, st: f.st }; }); }
  /* Startbild: das erste Bild ohne eingezeichneten Titel, moeglichst ein ganzer Ort oder die Hauptfigur */ const c = N.P.filter((q) => q.k === 'bild' && !q.gleich && !q.titel).slice(0, 14), cover = (c.find((q) => /zweier|gruppe/.test(q.kam?.e)) || c.find((q) => /totale|halbtotal|ort/.test(q.kam?.e)) || c[0] || b1)?.n; const m = P.find((q) => q.musik && q.musik !== 'aus');
  return { v: 1, titel: N.meta.titel, unter: N.meta.unter, autor: N.meta.autor, akz: N.meta.akz, fmt: N.meta.fmt, id: h64(N.meta.titel + '|' + N.meta.autor), figuren, P, marken: N.marken, enden: [...new Set(N.enden)], nb: N.n, cover, start: { musik: m?.musik, at: b1?.at } };
}
const txt = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Eine einzige HTML-Datei zum Weitergeben. bilder: Map n -> data-Adresse; spieler: fertiger Programmtext */
export function alsHtml(pk, bilder, spieler) {
  const T = [`<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${txt(pk.titel)}</title><meta name="theme-color" content="#0c0a11"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><style>html,body{margin:0;height:100%;background:#0c0a11;overflow:hidden}#nv{position:fixed;inset:0}</style></head><body><div id="nv"></div>\n<script type="application/json" id="nv-pk">${JSON.stringify(pk).replace(/</g, '\\u003c')}</script>\n`]; for (const [n, u] of bilder) T.push(`<script type="text/plain" data-b="${n}">${u}</script>\n`); T.push(`<script>${spieler.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script></body></html>\n`); return T;
}

// ---------- Ren'Py
const py = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%').replace(/\[/g, '[[').replace(/\{(?![\p{L}\d_]+\})/gu, '{{').replace(/\{([\p{L}\d_]+)\}/gu, (_, k) => `[${vn(k)}]`).replace(/\*([^*]+)\*/g, '{i}$1{/i}'), vn = (k) => 'v_' + k.toLowerCase().normalize('NFKD').replace(/[^a-z0-9_]/g, '_'), ln = (k) => 'k_' + k.toLowerCase().normalize('NFKD').replace(/[^a-z0-9_]/g, '_'), nr = (n) => String(n).padStart(3, '0');
/** script.rpy. End: Dateiendung der Bilder */
export function alsRenpy(pk, end = 'webp') {
  const L = [`# ${pk.titel}`, `# Erstellt mit Eiga. Dieser Ordner gehört in ein neues Ren'Py-Projekt, siehe LIESMICH.txt`, ''], V = new Set(), M = new Set(), G = new Set(), bed = (w) => `${vn(w[0])} ${w[1]} ${w[2]}`, tu = (S, e) => (S || []).map(([k, o, z]) => { V.add(k); return `${e}$ ${vn(k)} ${o === '=' ? '=' : o + '='} ${z}`; }); const R = []; const I = '    '; let erst = true, letzt = 0, musik = ''; const wer = {};
  for (const [id, f] of Object.entries(pk.figuren)) wer[id] = 'c_' + id.replace(/[^a-z0-9]/gi, '_'); const sag = (q, s, i) => { const f = q.wer && wer[q.wer], t = q.stil === 'gedanke' ? `{i}${py(s)}{/i}` : q.stil === 'ruf' ? `{b}${py(s)}{/b}` : q.stil === 'fluestern' ? `{size=-6}${py(s)}{/size}` : py(s); return `${i}${f ? f + ' ' : q.name ? `"${py(q.name)}" ` : ''}"${t}"`; };
  for (const q of pk.P) {
    if (q.k === 'marke') { R.push('', `label ${ln(q.s)}:`); if (q.t) R.push(`${I}# Kapitel: ${q.t}`); letzt = 0; continue; } if (erst && q.k !== 'marke') { /* alles vor der ersten Marke */ } erst = false;
    if (q.k === 'bild') { if (q.musik && q.musik !== musik) { musik = q.musik; if (musik === 'aus') R.push(`${I}stop music fadeout 1.5`); else { M.add(musik); R.push(`${I}play music "audio/${musik}.wav" fadein 1.0 fadeout 1.5${q.leise ? ' volume 0.45' : ''}`); } } for (const t of q.ton || []) { G.add(t); R.push(`${I}play sound "audio/ton_${t}.wav"`); } if (q.n !== letzt) { R.push(`${I}scene bild_${nr(q.n)} with ${q.neu ? 'fade' : 'dissolve'}`); if (q.fx?.some((f) => /wackeln|welle|schlagbild/.test(f))) R.push(`${I}with hpunch`); letzt = q.n; } if (!q.s) R.push(`${I}pause`); for (const s of q.T || []) if (s) R.push(sag(q, s, I)); }
    else if (q.k === 'wahl') { R.push(`${I}menu:`); if (q.s) R.push(`${I}${I}"${py(q.s)}"`); for (const l of q.L) { if (l.wenn) V.add(l.wenn[0]); R.push(`${I}${I}"${py(l.s)}"${l.wenn ? ` if ${bed(l.wenn)}` : ''}:`, ...tu(l.setz, I + I + I), `${I}${I}${I}jump ${ln(l.zu)}`); } }
    else if (q.k === 'geh') { if (q.wenn) { V.add(q.wenn[0]); R.push(`${I}if ${bed(q.wenn)}:`, ...tu(q.setz, I + I), `${I}${I}jump ${ln(q.zu)}`); } else R.push(...tu(q.setz, I), `${I}jump ${ln(q.zu)}`); }
    else if (q.k === 'setz') R.push(...tu(q.S, I)); else if (q.k === 'ende') R.push(`${I}scene black with fade`, `${I}centered "{size=+18}${py(q.s)}{/size}${q.u ? `\\n\\n${py(q.u)}` : ''}"`, `${I}return`);
  }
  for (const [id, f] of Object.entries(pk.figuren)) L.push(`define ${wer[id]} = Character("${py(f.name)}", color="${f.farbe || '#ffffff'}")`); L.push(''); for (const v of [...V].sort()) L.push(`default ${vn(v)} = 0`); for (let n = 1; n <= pk.nb; n++) L.push(`image bild_${nr(n)} = Transform("bilder/bild_${nr(n)}.${end}", xysize=(config.screen_width, config.screen_height), fit="cover")`); L.push('', 'label start:', `${I}pass`); L.push(...R); L.push(`${I}return`, ''); return { text: L.join('\n'), musik: [...M], ton: [...G] };
}
export const RENPY_LIES = (pk) => `${pk.titel}\n\nSo kommt die Geschichte in Ren'Py (kostenlos, renpy.org):\n\n1. Ren'Py öffnen und "Neues Projekt erstellen" wählen. Auflösung: 1920 x 1080.\n2. Im neuen Projekt den Ordner "game" öffnen.\n3. Alles aus dem Ordner "game" dieser ZIP-Datei dort hineinkopieren und script.rpy ersetzen.\n4. Projekt starten.\n\nBilder: game/bilder, Musik und Geräusche: game/audio\n`;
/** 16-Bit-WAV aus Kanaelen */
export function wav(K, sr = 44100) { const n = K[0].length, c = K.length, b = new ArrayBuffer(44 + n * c * 2), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); v.setUint32(4, 36 + n * c * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true); v.setUint32(24, sr, true); v.setUint32(28, sr * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * c * 2, true); let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, K[k][i])) * 32767, true); return b; }
