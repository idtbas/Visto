// Zeichnerei ohne Oberflaeche: Der kleine Server von „Eiga fuer Claude“ oeffnet diese Seite unsichtbar und vergibt Auftraege (Bild zeichnen, Bogen zusammenstellen, Ton schreiben).
import * as THREE from '../three.module.min.js';
import { Werk } from './werk.js';
import { leseNovelle } from './novelle.js';
import { Bildner } from './novelle-bild.js';
import { tonDateien, alsBlob } from './novelle-ui.js';
import { klarFarbe } from './novelle-spieler.js';
import { LOKAL, api } from './ablage.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms)), J = (o) => JSON.stringify(o), neuCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, SANS = '"Zen Kaku Gothic New","Yu Gothic","Segoe UI",sans-serif';
const alsJpg = (c, g) => new Promise((r) => c.toBlob(r, 'image/jpeg', g)), alsArt = (c, a, g = .93) => new Promise((r) => c.toBlob(r, a, g));
let W = null, bn = null, stand = '', N = null, cv = null;

function start() { const c = document.getElementById('gl') || document.body.appendChild(document.createElement('canvas')), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; W = new Werk(r); bn = new Bildner({ werk: W, o: { leinwand: c } }); const g = r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); }
async function holeBild(id, key) { const r = await api(`bild/${encodeURIComponent(id)}/${key}`); if (!r.ok) throw Error('Bild fehlt'); return createImageBitmap(await r.blob()); }
const umbruch = (g, s, b, n) => { const L = []; let z = ''; for (const w of s.split(/\s+/)) { const t = z ? z + ' ' + w : w; if (g.measureText(t).width > b && z) { L.push(z); z = w; if (L.length === n) break; } else z = t; } if (L.length < n) L.push(z); else L[n - 1] = L[n - 1].replace(/.{2}$/, '') + ' …'; return L; };

const TUN = {
  /** ein Bild zeichnen und ablegen */
  async bild({ id, stand: s, n, key, w }) { if (s !== stand || !N) { const r = await api('fassung/' + s); if (!r.ok) throw Error('Fassung ist weg'); N = leseNovelle(await r.text()); stand = s; } if (bn.N !== N) await bn.bereite(N); const q = N.P.find((x) => x.k === 'bild' && !x.gleich && x.n === n); if (!q) throw Error('Bild ' + n + ' gibt es nicht'); const t = performance.now(), e = await bn.mache(q, { w, cv: (cv ??= document.createElement('canvas')) }), b = await alsBlob(e.bild), r = await api(`bild/${encodeURIComponent(id)}/${key}`, { method: 'PUT', body: b }); if (!r.ok) throw Error('Speichern fehlgeschlagen'); return { hinweise: e.hinweise, ms: Math.round(performance.now() - t), art: b.type }; },
  /** viele Bilder klein nebeneinander, mit Nummer und Text darunter */
  async bogen({ id, L, spalten, breite, zeilen }) {
    const g0 = 10, bw = Math.floor((breite - g0 * (spalten + 1)) / spalten), bh = Math.round(bw * 9 / 16), fs = Math.max(13, Math.round(bw / 23)), lz = Math.round(fs * 1.28), th = zeilen ? Math.round(lz * (zeilen + 1) + fs * .5) : Math.round(lz * 1.2), R = Math.ceil(L.length / spalten), c = neuCv(breite, g0 + R * (bh + th + g0)), g = c.getContext('2d'); g.fillStyle = '#131217'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'alphabetic'; g.imageSmoothingQuality = 'high';
    for (const [i, q] of L.entries()) { const x = g0 + (i % spalten) * (bw + g0), y = g0 + Math.floor(i / spalten) * (bh + th + g0); try { const b = await holeBild(id, q.key), k = Math.min(bw / b.width, bh / b.height); g.fillStyle = '#000'; g.fillRect(x, y, bw, bh); g.drawImage(b, x + (bw - b.width * k) / 2, y + (bh - b.height * k) / 2, b.width * k, b.height * k); b.close(); } catch { g.fillStyle = '#5a2020'; g.fillRect(x, y, bw, bh); } let ty = y + bh + lz; g.font = `700 ${fs}px ${SANS}`; g.fillStyle = '#ffd35c'; g.fillText(q.n, x, ty); const nx = x + g.measureText(q.n + '  ').width; g.fillStyle = q.f ? klarFarbe(q.f, .6) : '#9a97a8'; g.fillText((q.wer || '') + (q.warn ? '  ⚠' : ''), nx, ty); if (zeilen && q.s) { g.font = `500 ${fs}px ${SANS}`; g.fillStyle = '#e9e6ee'; for (const s of umbruch(g, q.s, bw, zeilen)) { ty += lz; g.fillText(s, x, ty); } } }
    return alsJpg(c, .74);
  },
  /** ein Bild gross, auf Wunsch mit Textfeld wie im Spiel */
  async gross({ id, key, breite, s, wer, f }) { const b = await holeBild(id, key), k = breite / b.width, c = neuCv(breite, Math.round(b.height * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); if (s) { const h = c.height, v = g.createLinearGradient(0, h * .66, 0, h); v.addColorStop(0, 'rgba(9,7,14,0)'); v.addColorStop(.35, 'rgba(9,7,14,.74)'); v.addColorStop(1, 'rgba(9,7,14,.94)'); g.fillStyle = v; g.fillRect(0, h * .66, c.width, h * .34); const fs = Math.round(h * .034); g.font = `500 ${fs}px ${SANS}`; const L = umbruch(g, s, c.width * .74, 3); let y = h * .845; if (wer) { g.font = `700 ${fs * .84}px ${SANS}`; g.fillStyle = klarFarbe(f || '#d8d0e6', .55); g.fillText(wer, c.width * .13, y - fs * 1.35); } g.font = `500 ${fs}px ${SANS}`; g.fillStyle = '#f7f3ec'; for (const z of L) { g.fillText(z, c.width * .13, y); y += fs * 1.45; } } return alsJpg(c, .84); },
  async wandle({ id, key, ziel, breite, guete }) { const b = await holeBild(id, key), k = Math.min(1, (breite || b.width) / b.width), c = neuCv(Math.round(b.width * k), Math.round(b.height * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); return alsArt(c, ziel, guete); },
  async ton({ musik, ton }) { const F = await tonDateien({ musik, ton }); if (!F[0]) throw Error('Kein Ton'); return F[0][1]; },
};

/** Zwischenstand langer Auftraege, hoechstens alle 700 ms */
const melde = (nr) => { let z = 0; return (k, s) => { const n = performance.now(); if (n - z < 700) return; z = n; api('stand/' + nr, { method: 'POST', body: J({ k, s }) }).catch(() => {}); }; };
/** Auftraege holen, bis der Server weg ist. Dann schliesst sich das unsichtbare Fenster selbst */
(async () => {
  document.getElementById('load')?.remove(); document.title = 'Eiga Zeichnerei'; let karte = '', f = ''; try { karte = start(); } catch (e) { f = 'Kein WebGL: ' + (e?.message || e); } let weg = 0;
  await api('da', { method: 'POST', body: J({ karte, f }) }).catch(() => {}); if (f) return;
  for (;;) {
    let a; try { const r = await api('auftrag'); if (r.status === 204) { weg = 0; continue; } if (!r.ok) throw 0; a = await r.json(); weg = 0; } catch { if (++weg > 12) { window.close(); setTimeout(() => location.replace('about:blank'), 1500); return; } await pause(1000); continue; }
    let e, art = 'application/json'; try { const f = TUN[a.art] || globalThis.EIGA_TUN?.[a.art]; if (!f) throw Error('Unbekannter Auftrag ' + a.art); e = await f(a, { W, bn, api, leseNovelle, neuCv, alsJpg, umbruch, SANS, klarFarbe, stand: melde(a.nr), frisch: () => { bn.N = null; bn.film = null; stand = ''; N = null; } }); if (e instanceof Blob) art = e.type; else e = J(e ?? {}); } catch (x) { console.error(x); e = J({ fehler: String(x?.message || x) }); }
    for (let i = 0; i < 5; i++) try { await api('fertig/' + a.nr, { method: 'POST', body: e, headers: { 'content-type': art } }); break; } catch { await pause(500); }
  }
})();
