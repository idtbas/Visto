// Eintrittspunkt der einzelnen HTML-Datei: liest das Paket aus der Seite und startet den Spieler.
import { Spieler } from './novelle-spieler.js';
const pk = JSON.parse(document.getElementById('nv-pk').textContent), fertig = new Map();
const bild = (n) => { let u = fertig.get(n); if (!u) { const s = document.querySelector(`script[data-b="${n}"]`); if (!s) return null; const d = s.textContent, i = d.indexOf(','), t = d.slice(5, d.indexOf(';')), b = atob(d.slice(i + 1)), a = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); u = URL.createObjectURL(new Blob([a], { type: t })); fertig.set(n, u); s.remove(); } return u; };
window.novelle = new Spieler(document.getElementById('nv'), pk, { bild });
