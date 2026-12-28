// Als App vom Home-Bildschirm: Name, Symbol und Startbild je nach Anwendung, dazu die Anleitung.
const at = (u) => window.KARADA?.files?.[u] || u, $q = (s) => document.head.querySelector(s);
export const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;

/** App-Modus am iPad: iPadOS 26 legt im Fenster eigene Knoepfe oben links ueber die Seite und meldet den Rand mitunter mit 0. Deshalb hier selbst Platz lassen. */
function raender() {
  const lang = Math.max(screen.width, screen.height), kurz = Math.min(screen.width, screen.height), w = innerWidth, h = innerHeight, tippt = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
  const nah = (a, b) => Math.abs(a - b) < 6, breit = nah(w, lang) || nah(w, kurz), voll = nah(w, lang) ? kurz : lang, fenster = !breit || (!tippt && h < voll - 60), H = document.documentElement.classList;
  H.add('app-ipad'); if (breit && tippt && H.contains('app-fenster')) return; H.toggle('app-fenster', fenster);
}
if (alsApp() && kurzIPad()) { raender(); addEventListener('resize', raender); addEventListener('orientationchange', () => setTimeout(raender, 300)); }
function kurzIPad() { return /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }

const ANW = { karada: { name: 'Karada', titel: 'Karada: Anime-Körper formen', farbe: '#5cc3e6', bg: '#5cc3e6', tx: '#fff', hash: '' }, eiga: { name: 'Eiga', titel: 'Eiga Filmstudio', farbe: '#0e0d13', bg: '#0e0d13', tx: '#f4f2ee', hash: '#eiga' } };
const setz = (tag, sel, attr, wert, mehr = {}) => { let e = $q(sel); if (!e) { e = document.createElement(tag); for (const k in mehr) e.setAttribute(k, mehr[k]); document.head.append(e); } e.setAttribute(attr, wert); };

/** Startbild in der genauen Groesse des Geraets, hoch und quer */
async function startbilder(a) {
  const W = Math.min(screen.width, screen.height), H = Math.max(screen.width, screen.height), d = window.devicePixelRatio || 1; document.head.querySelectorAll('link[rel=apple-touch-startup-image]').forEach((e) => e.remove()); const im = new Image(); im.src = at('img/symbol_' + a + '.png'); try { await im.decode(); } catch { return; } const A = ANW[a];
  for (const quer of [false, true]) { const w = quer ? H : W, h = quer ? W : H, c = document.createElement('canvas'); c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'); g.scale(d, d); g.fillStyle = A.bg; g.fillRect(0, 0, w, h); const s = 112, x = w / 2 - s / 2, y = h / 2 - s * .8; g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, s, s, 26) : g.rect(x, y, s, s); g.clip(); g.drawImage(im, x, y, s, s); g.restore(); g.fillStyle = A.tx; g.font = '400 34px "Dela Gothic One",system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(A.name, w / 2, y + s + 52); const l = document.createElement('link'); l.rel = 'apple-touch-startup-image'; l.media = `(device-width: ${W}px) and (device-height: ${H}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: ${quer ? 'landscape' : 'portrait'})`; l.href = c.toDataURL('image/png'); document.head.append(l); c.width = c.height = 0; }
}
let jetzt = '';
/** Seite tritt als diese Anwendung auf; adresse: Hash mitfuehren (nur auf der eigenen Seite) */
export function anwendung(a, adresse) {
  if (jetzt === a) return; jetzt = a; const A = ANW[a]; document.title = A.titel; setz('meta', 'meta[name=theme-color]', 'content', A.farbe, { name: 'theme-color' }); setz('meta', 'meta[name=apple-mobile-web-app-title]', 'content', A.name, { name: 'apple-mobile-web-app-title' }); setz('link', 'link[rel=apple-touch-icon]', 'href', at('img/symbol_' + a + '.png'), { rel: 'apple-touch-icon', sizes: '180x180' }); setz('link', 'link[rel=icon]', 'href', at('img/symbol_' + a + '.png'), { rel: 'icon', type: 'image/png' });
  if (adresse) try { if (a === 'eiga' || location.hash === '#eiga') history.replaceState(null, '', location.pathname + location.search + A.hash); } catch { /* im Rahmen nicht erlaubt */ } if (adresse && !alsApp() && navigator.maxTouchPoints > 0) setTimeout(() => jetzt === a && startbilder(a).catch(() => {}), 1200);
}
