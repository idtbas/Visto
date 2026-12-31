// Die Bühne: Leinwand live, Pinsel der Maler, Zoom, Vergleich, Zeitraffer.
import { $, zustand, malerFarbe, rgb, klemme, rufe, melde, zahl } from "./gemeinsam.js";

const leinwand = $("bild"), lk = leinwand.getContext("2d");
const drueber = $("drueber"), dk = drueber.getContext("2d");
const halter = $("halter"), original = $("original"), teiler = $("teiler");
export const sicht = { x: 0, y: 0, s: 1, w: 0, h: 0, passt: true };
let sitzung = 0, version = 0, weckLive = null, holer = null;
const pinsel = new Map();
const blenden = new Map();
export const zeichner = []; // Werkzeuge malen hier Vorschauen: f(kontext, jetzt)
export const beobachter = []; // nach neuen Kacheln
let teilung = null; // 0..1, wenn verglichen wird
let film = null;

export function setzeBild(stand) {
  const b = stand.bild;
  if (stand.sitzung === sitzung) return false;
  sitzung = stand.sitzung;
  version = 0;
  pinsel.clear();
  blenden.clear();
  leinwand.width = sicht.w = b?.w ?? 0;
  leinwand.height = sicht.h = b?.h ?? 0;
  halter.style.width = sicht.w + "px";
  halter.style.height = sicht.h + "px";
  halter.hidden = !b;
  lk.fillStyle = "#fff";
  lk.fillRect(0, 0, sicht.w, sicht.h);
  original.hidden = true;
  vergleiche(false);
  $("pin").hidden = !b?.vorlage;
  if (b?.vorlage) {
    original.src = $("pin").firstElementChild.src = "/api/vorlage?" + sitzung;
    $("pin").firstElementChild.onload = () => sicht.passt && einpassen();
  }
  einpassen();
  holer?.abort();
  weckLive?.();
  return true;
}

// ---- Übertragung ----
async function live() {
  for (;;) {
    if (!sicht.w) await new Promise(r => (weckLive = r));
    const meine = sitzung;
    try {
      holer = new AbortController();
      const a = await fetch(`/api/bild?sitzung=${meine}&seit=${version}`, { signal: holer.signal });
      if (!a.ok) throw 0;
      const p = await a.arrayBuffer();
      if (meine !== sitzung) continue;
      const n = new DataView(p).getUint32(0, true);
      const kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(p, 4, n)));
      let o = 4 + n;
      const jetzt = performance.now();
      for (const [x, y, w, h, sanft] of kopf.kacheln) {
        const d = new ImageData(new Uint8ClampedArray(p, o, w * h * 4), w, h);
        o += w * h * 4;
        const k = x + "," + y;
        if (sanft) {
          const c = new OffscreenCanvas(w, h);
          c.getContext("2d").putImageData(d, 0, 0);
          blenden.set(k, { c, d, x, y, t: jetzt, vorher: jetzt });
        } else {
          blenden.delete(k);
          lk.putImageData(d, x, y);
        }
      }
      version = kopf.version;
      for (const q of kopf.pinsel ?? []) {
        let z = pinsel.get(q.nr);
        if (!z) pinsel.set(q.nr, (z = { x: q.x, y: q.y, weg: [], zuletzt: 0, sicht: 0, farbe: q.farbe, neigung: 0 }));
        if (q.spur?.length) {
          z.weg = q.spur;
          z.zuletzt = jetzt;
          z.farbe = q.farbe;
          z.r = q.r;
        }
      }
      $("offen").textContent = kopf.film ? "Zeitraffer läuft" : kopf.offen > 1500 ? zahl(kopf.offen) + " Striche unterwegs" : "";
      if (film && !kopf.film && film.lief) film.ende();
      if (film && kopf.film) film.lief = true;
      beobachter.forEach(f => f());
    } catch (e) {
      if (meine === sitzung && e?.name !== "AbortError") await new Promise(r => setTimeout(r, 500));
    }
  }
}

// ---- Pinsel ----
function malePinsel(k, p, x, y, m, name, aktiv) {
  const f = p.f;
  k.save();
  k.globalAlpha = p.sicht;
  k.translate(x, y);
  k.scale(m, m);
  k.save();
  k.rotate(0.62 + p.neigung);
  // weicher Schatten auf der Leinwand
  k.save();
  k.translate(5, 3);
  k.rotate(0.13);
  k.fillStyle = "#0000002b";
  k.beginPath();
  k.roundRect(-2.6, -64, 5.2, 52, 3);
  k.fill();
  k.restore();
  // Borsten mit der Farbe, die gerade gemalt wird
  k.fillStyle = rgb(p.farbe);
  k.strokeStyle = "#0006";
  k.lineWidth = 0.8;
  k.beginPath();
  k.moveTo(0, 0.5);
  k.bezierCurveTo(-4.8, -5, -4.4, -11, -3.4, -15);
  k.lineTo(3.4, -15);
  k.bezierCurveTo(4.4, -11, 4.8, -5, 0, 0.5);
  k.fill();
  k.stroke();
  // Zwinge
  k.fillStyle = "#d9dad8";
  k.fillRect(-3.5, -23, 7, 8.5);
  k.strokeRect(-3.5, -23, 7, 8.5);
  k.fillStyle = "#9b9d9a";
  k.fillRect(-3.5, -20, 7, 1.3);
  // Stiel in der Farbe des Malers
  k.fillStyle = rgb(f);
  k.beginPath();
  k.moveTo(-3.3, -23);
  k.bezierCurveTo(-5, -34, -2.6, -52, -1.5, -72);
  k.quadraticCurveTo(0, -76, 1.5, -72);
  k.bezierCurveTo(2.6, -52, 5, -34, 3.3, -23);
  k.closePath();
  k.fill();
  k.stroke();
  k.restore();
  // Schild am Stielende
  if (name) {
    k.font = '600 12.5px "Barlow Schmal", "Bahnschrift", sans-serif';
    const b = k.measureText(name).width + 13;
    const sx = Math.sin(0.62 + p.neigung) * 74, sy = -Math.cos(0.62 + p.neigung) * 74;
    k.fillStyle = rgb(f);
    k.beginPath();
    k.roundRect(sx - 5, sy - 15, b, 19, 4);
    k.fill();
    k.fillStyle = 0.3 * f[0] + 0.59 * f[1] + 0.11 * f[2] > 132 ? "#1b1c1c" : "#fff";
    k.fillText(name, sx + 1.5, sy - 1.2);
  }
  k.restore();
}

function bewegePinsel(jetzt, dt) {
  const maler = zustand.stand?.bild?.maler ?? [], agenten = zustand.stand?.claude?.agenten ?? [];
  for (const [nr, p] of pinsel) {
    p.f = malerFarbe(nr);
    p.name = maler.find(m => m.nr === nr)?.name ?? "";
    const imDienst = agenten.some(a => a.malt && a.name === p.name) || maler.some(m => m.nr === nr && m.malt > 0);
    const aktiv = jetzt - p.zuletzt < 900;
    const soll = aktiv ? 1 : imDienst ? 0.8 : 0;
    p.sicht += (soll - p.sicht) * Math.min(1, dt * 5);
    const z = p.weg.length > 1 && jetzt - p.zuletzt < 40 ? p.weg[p.weg.length >> 1] : p.weg[p.weg.length - 1];
    if (z) {
      const a = 1 - Math.exp(-dt / 0.085), vx = z[0] - p.x;
      p.x += vx * a;
      p.y += (z[1] - p.y) * a;
      p.neigung += (klemme((vx * sicht.s) / 260, -0.4, 0.4) - p.neigung) * Math.min(1, dt * 6);
    }
  }
}

// ---- Takt ----
let vorher = performance.now();
function takt(jetzt) {
  const dt = Math.min(0.1, (jetzt - vorher) / 1000);
  vorher = jetzt;
  for (const [k, b] of blenden) {
    const t = (jetzt - b.t) / 320;
    if (t >= 1) {
      lk.putImageData(b.d, b.x, b.y);
      blenden.delete(k);
    } else {
      lk.globalAlpha = klemme((jetzt - b.vorher) / Math.max(16, b.t + 320 - b.vorher), 0, 1);
      lk.drawImage(b.c, b.x, b.y);
      lk.globalAlpha = 1;
      b.vorher = jetzt;
    }
  }
  bewegePinsel(jetzt, dt);
  const d = devicePixelRatio || 1, bw = drueber.clientWidth, bh = drueber.clientHeight;
  if (drueber.width !== Math.round(bw * d) || drueber.height !== Math.round(bh * d)) {
    drueber.width = Math.round(bw * d);
    drueber.height = Math.round(bh * d);
  }
  dk.setTransform(d, 0, 0, d, 0, 0);
  dk.clearRect(0, 0, bw, bh);
  if (sicht.w) {
    for (const f of zeichner) f(dk, jetzt);
    for (const p of pinsel.values()) if (p.sicht > 0.02) malePinsel(dk, p, sicht.x + p.x * sicht.s, sicht.y + p.y * sicht.s, 1, p.name);
  }
  film?.bild();
  requestAnimationFrame(takt);
}

// ---- Zoom ----
const flaeche = () => $("buehne").getBoundingClientRect();
export function lege() {
  halter.style.transform = `translate(${sicht.x}px,${sicht.y}px) scale(${sicht.s})`;
  halter.classList.toggle("nah", sicht.s * devicePixelRatio >= 3);
  $("zoom").textContent = Math.round(sicht.s * 100) + " %";
  if (teilung !== null) legeTeiler();
}
export function einpassen() {
  if (!sicht.w) return;
  const f = flaeche(), karte = getComputedStyle($("ebenen")).position === "fixed", l = 74, r = karte ? 16 : 40, o = karte ? 72 : 30, u = 78;
  sicht.s = Math.min((f.width - l - r) / sicht.w, (f.height - o - u) / sicht.h, 2);
  const b = sicht.w * sicht.s, h = sicht.h * sicht.s;
  sicht.x = l + (f.width - l - r - b) / 2;
  sicht.y = o + (f.height - o - u - h) / 2;
  // Das angepinnte Foto soll das Bild nicht verdecken: erst ausweichen, dann
  // kleiner werden.
  const pin = $("pin");
  pin.classList.remove("klein");
  if (!pin.hidden) {
    const frei = f.width - 32 - (pin.offsetWidth || 162);
    if (sicht.y < 240 && sicht.x + b > frei) sicht.x = Math.max(l, frei - b);
    pin.classList.toggle("klein", sicht.y < 240 && sicht.x + b > frei + 4);
  }
  sicht.passt = true;
  lege();
}
export function zoome(faktor, px, py) {
  const f = flaeche();
  px ??= f.width / 2;
  py ??= f.height / 2;
  const s = klemme(sicht.s * faktor, 0.04, 24);
  sicht.x = px - ((px - sicht.x) * s) / sicht.s;
  sicht.y = py - ((py - sicht.y) * s) / sicht.s;
  sicht.s = s;
  sicht.passt = false;
  lege();
}
export function schiebe(dx, dy) {
  sicht.x += dx;
  sicht.y += dy;
  sicht.passt = false;
  lege();
}
export const zuBild = (px, py) => [(px - sicht.x) / sicht.s, (py - sicht.y) / sicht.s];
new ResizeObserver(() => sicht.passt && einpassen()).observe($("buehne"));
$("zoom").onclick = einpassen;
$("groesser").onclick = () => zoome(1.4);
$("kleiner").onclick = () => zoome(1 / 1.4);
$("buehne").addEventListener("wheel", e => {
  if (!sicht.w || e.target.closest("#optionen,#stelle")) return;
  e.preventDefault();
  const f = flaeche();
  zoome(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - f.left, e.clientY - f.top);
}, { passive: false });

// ---- Vergleich ----
function legeTeiler() {
  const f = flaeche(), l = Math.max(0, sicht.x), r = Math.min(f.width, sicht.x + sicht.w * sicht.s);
  const x = klemme(sicht.x + teilung * sicht.w * sicht.s, l, Math.max(l, r));
  teiler.style.left = x + "px";
  original.style.clipPath = `inset(0 ${(1 - (x - sicht.x) / (sicht.w * sicht.s)) * 100}% 0 0)`;
  teiler.setAttribute("aria-valuenow", Math.round(teilung * 100));
}
export function vergleiche(an) {
  teilung = an ? 0.5 : null;
  teiler.hidden = original.hidden = !an;
  original.style.clipPath = "";
  $("vergleich").setAttribute("aria-pressed", an);
  if (an) legeTeiler();
}
$("vergleich").onclick = () => vergleiche(teilung === null);
teiler.onpointerdown = e => { teiler.setPointerCapture(e.pointerId); };
teiler.onpointermove = e => {
  if (!teiler.hasPointerCapture(e.pointerId)) return;
  teilung = klemme((e.clientX - flaeche().left - sicht.x) / (sicht.w * sicht.s), 0, 1);
  legeTeiler();
};
teiler.onkeydown = e => {
  const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key];
  if (d) { teilung = klemme(teilung + d, 0, 1); legeTeiler(); e.preventDefault(); }
};
const pin = $("pin");
pin.onpointerdown = e => { pin.setPointerCapture(e.pointerId); original.hidden = false; original.style.clipPath = ""; };
pin.onpointerup = pin.onpointercancel = () => { original.hidden = teilung === null; if (teilung !== null) legeTeiler(); };

// ---- Zeitraffer und Video ----
export async function zeitraffer(sekunden, alsVideo) {
  if (film) return;
  if (!alsVideo) return rufe("/api/zeitraffer", { sekunden });
  // Aufgenommen wird eine eigene Leinwand: Bild samt Pinseln, ohne Bedienelemente.
  const m = Math.min(1, 1920 / Math.max(sicht.w, sicht.h));
  const c = document.createElement("canvas");
  c.width = Math.round((sicht.w * m) / 2) * 2;
  c.height = Math.round((sicht.h * m) / 2) * 2;
  const k = c.getContext("2d", { alpha: false });
  const typ = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
  const male = () => {
    k.drawImage(leinwand, 0, 0, c.width, c.height);
    const g = c.height / 900;
    for (const p of pinsel.values()) if (p.sicht > 0.02) malePinsel(k, p, p.x * m, p.y * m, g, p.name);
  };
  male();
  const r = new MediaRecorder(c.captureStream(30), { mimeType: typ, videoBitsPerSecond: 14e6 });
  const teile = [];
  r.ondataavailable = e => e.data.size && teile.push(e.data);
  const fertig = new Promise(f => (r.onstop = f));
  film = { bild: male, lief: false, ende() { this.ende = () => {}; setTimeout(() => { film = null; r.stop(); }, 2500); } };
  $("raffer").disabled = true;
  if (!(await rufe("/api/zeitraffer", { sekunden }))) film.ende();
  r.start(1000);
  await fertig;
  $("raffer").disabled = false;
  const a = await rufe("/api/film", null, new Blob(teile, { type: typ.split(";")[0] }));
  if (a) melde("Video gesichert: " + a.pfad.split(/[\\/]/).pop(), { knopf: "Ordner öffnen", tu: () => rufe("/api/ordner") });
}

// ---- Entwürfe rendern ----
export async function rastere({ id, svg, w, h }) {
  const antwort = `/api/raster/${id}?w=${w}&h=${h}`;
  try {
    svg = svg.slice(svg.indexOf("<svg"));
    const kopf = svg.slice(0, svg.indexOf(">"));
    if (!/\sxmlns=/.test(kopf)) svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    if (/xlink:/.test(svg) && !/xmlns:xlink=/.test(kopf)) svg = svg.replace("<svg", '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
    const d = new DOMParser().parseFromString(svg, "image/svg+xml");
    const f = d.querySelector("parsererror");
    if (f) throw new Error("Das SVG ist fehlerhaft: " + f.textContent.replace(/\s+/g, " ").slice(0, 240));
    const s = d.documentElement;
    if (!s.getAttribute("viewBox")) s.setAttribute("viewBox", `0 0 ${w} ${h}`);
    s.setAttribute("width", w);
    s.setAttribute("height", h);
    const i = new Image();
    i.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(d)], { type: "image/svg+xml" }));
    await new Promise((gut, schlecht) => { i.onload = gut; i.onerror = () => schlecht(new Error("Das SVG lässt sich nicht zeichnen")); });
    const c = new OffscreenCanvas(w, h), k = c.getContext("2d", { willReadFrequently: true });
    k.drawImage(i, 0, 0, w, h);
    URL.revokeObjectURL(i.src);
    await fetch(antwort, { method: "POST", body: k.getImageData(0, 0, w, h).data });
  } catch (e) {
    await fetch(antwort + "&fehler=" + encodeURIComponent(e.message), { method: "POST" });
  }
}

export function starte() {
  live();
  requestAnimationFrame(takt);
}
