// Eigene Werkzeuge: Pinsel, Radierer, Ziehen, Markieren, Ebene bewegen.
import { $, el, zustand, werkzeug, zeichen, klemme, rufe, melde } from "./gemeinsam.js";
import { sicht, zeichner, zuBild, schiebe, beobachter, einpassen } from "./buehne.js";

const buehne = $("buehne"), drueber = $("drueber");
const w = { art: "hand", farbe: "#c8452f", breite: 14, weich: 0.3, deckung: 1, radius: 90 };
let zug = null; // laufende Handbewegung
let wartend = []; // eigene Striche, die noch nicht auf der Leinwand sind
let lage = null; // Vorschau beim Bewegen einer Ebene

const arten = [
  ["hand", "Ansehen und verschieben (H)", '<path d="M10 3v14M3 10h14M10 3 7.8 5.2M10 3l2.2 2.2M10 17l-2.2-2.2M10 17l2.2-2.2M3 10l2.2-2.2M3 10l2.2 2.2M17 10l-2.2-2.2M17 10l-2.2 2.2"/>'],
  ["stelle", "Stelle markieren (M)", '<path d="M10 4c4 0 7 2 7 5s-3 5-7 5c-1.5 0-3-.3-4-.8M6 13.2C4.2 12.3 3 10.8 3 9c0-3 3-5 7-5M6 13.2c1.6.8 1.5 3-.5 3.8" stroke-dasharray="2.6 2"/>'],
  ["pinsel", "Selbst malen (P)", '<path d="M16.5 3.5 9 11M9 11c-1.8-.6-3.5.3-4 2-.3 1.2-.8 2-1.7 2.7 2.8 1 6.7.5 7.2-2.2.2-1.1-.4-2.1-1.5-2.5z"/>'],
  ["radierer", "Radieren (E)", '<path d="m11.5 4 5 5-6.5 6.5H7L3.5 12zM7.5 8l5 5M7 15.5h9.5"/>'],
  ["ziehen", "Farbe ziehen und Formen ändern (Z)", '<circle cx="7" cy="12" r="4"/><path d="m10 9 6-5M16 4h-3.5M16 4v3.5"/>'],
  ["bewegen", "Ausgewählte Ebene bewegen (B)", '<path d="M4.5 4.5h11v11h-11z" stroke-dasharray="2.5 2"/><path d="M3 3h3v3H3zM14 3h3v3h-3zM3 14h3v3H3zM14 14h3v3h-3z"/>'],
];
for (const [art, titel, pfad] of arten) $("werkzeuge").append(zeichen(titel, pfad, () => waehle(art), { value: art }));

export function waehle(art) {
  w.art = art;
  zug = null;
  if (art !== "stelle") hebeStelleAuf();
  for (const b of $("werkzeuge").children) b.setAttribute("aria-pressed", b.value === art);
  drueber.style.cursor = { hand: "grab", stelle: "crosshair", bewegen: "move" }[art] ?? "none";
  zeigeOptionen();
}

const ebenen = () => zustand.stand?.bild?.ebenen ?? [];
export const gewaehlt = () => ebenen().find(e => e.id === zustand.wahl);
const freieEbene = () => (gewaehlt()?.art === "frei" ? gewaehlt().name : "Meine Striche");
const radierEbene = () => gewaehlt()?.name ?? (ebenen().some(e => e.name === "Meine Striche") ? "Meine Striche" : null);

function regler(text, feld, min, max, schritt, zeige = v => Math.round(v)) {
  const o = el("output", {}, zeige(w[feld]));
  return el("label", {}, text, el("input", { type: "range", min, max, step: schritt, value: w[feld], oninput: e => { w[feld] = +e.target.value; o.textContent = zeige(w[feld]); } }), o);
}
const prozent = v => Math.round(v * 100);

export function zeigeOptionen() {
  const o = $("optionen");
  o.replaceChildren();
  if (w.art === "pinsel") {
    o.append(el("label", {}, "Farbe", el("input", { type: "color", value: w.farbe, id: "farbfeld", title: "Alt+Klick aufs Bild nimmt eine Farbe auf", oninput: e => (w.farbe = e.target.value) })),
      regler("Breite", "breite", 1, 160, 1), regler("Weich", "weich", 0, 1, 0.01, prozent), regler("Deckkraft", "deckung", 0.05, 1, 0.01, prozent));
  } else if (w.art === "radierer") {
    const e = radierEbene();
    if (e) o.append(el("span", {}, "Radiert auf „" + e + "“"), regler("Breite", "breite", 1, 160, 1), regler("Weich", "weich", 0, 1, 0.01, prozent));
    else o.append(el("span", {}, "Wähle rechts die Ebene, auf der radiert werden soll."));
  } else if (w.art === "ziehen") {
    const e = gewaehlt();
    o.append(el("span", {}, e ? "Zieht nur „" + e.name + "“" : "Zieht alle Ebenen"), regler("Größe", "radius", 15, 500, 1));
  } else if (w.art === "bewegen") {
    const e = gewaehlt();
    o.append(el("span", {}, e ? "„" + e.name + "“ ziehen, an der Ecke vergrößern, am Punkt drehen" : "Wähle rechts eine Ebene zum Bewegen."));
  }
  o.hidden = !o.children.length || !zustand.stand?.bild;
}

// ---- Markierte Stelle ----
export function hebeStelleAuf() {
  zustand.bereich = null;
  $("stelle")?.remove();
  dispatchEvent(new Event("anhang"));
}
function stelleMenue(x, y) {
  $("stelle")?.remove();
  const tu = async (name, daten) => { const b = zustand.bereich; hebeStelleAuf(); await werkzeug(name, { bereich: b, ...daten }); };
  const m = el("div", { id: "stelle" },
    el("button", { class: "voll", onclick: () => { $("stelle").remove(); $("text").focus(); } }, "Claude dazu etwas sagen"),
    zustand.stand.bild.vorlage ? el("button", { onclick: () => { const b = zustand.bereich; hebeStelleAuf(); werkzeug("malen", { auftraege: [{ bereich: b, detail: 10 }] }); } }, "Feiner malen") : null,
    el("button", { onclick: () => tu("bearbeiten", { aktion: "retuschieren", ebene: gewaehlt()?.name ?? "" }) }, "Verschwinden lassen"),
    zeichen("Markierung aufheben", '<path d="m5 5 10 10M15 5 5 15"/>', hebeStelleAuf));
  buehne.append(m);
  const f = buehne.getBoundingClientRect();
  m.style.left = klemme(x - m.offsetWidth / 2, 66, f.width - m.offsetWidth - 10) + "px";
  m.style.top = klemme(y, 10, f.height - m.offsetHeight - 70) + "px";
  zustand.bereichOrt = null;
}

function vereinfache(p, max) { // gleichmäßig ausdünnen
  if (p.length <= max) return p;
  return Array.from({ length: max }, (_, i) => p[Math.round((i * (p.length - 1)) / (max - 1))]);
}
const runde = p => p.map(([x, y]) => [Math.round(x), Math.round(y)]);

// ---- Bewegen: Rahmen mit Griffen ----
// Der Rahmen liegt eng um das, was auf der Ebene zu sehen ist. Der Server
// dreht und skaliert um dieselbe Mitte.
let teil = null;
async function holeTeil(e, marke) {
  teil = { marke };
  const a = await fetch(`/api/ebene/${e.id}?seite=700&sicht&t=${Date.now()}`);
  if (!a.ok) return;
  const [x, y, b, h] = a.headers.get("X-Rahmen").split(",").map(Number), bild = await createImageBitmap(await a.blob());
  if (teil.marke === marke) teil = { marke, x, y, w: b, h, bild };
}
function rahmen() {
  const g = gewaehlt();
  if (!g) return null;
  const marke = [g.id, g.striche, g.x, g.y, g.w, g.h, zustand.stand.bild.verlauf?.length, zustand.stand.bild.stelle].join();
  if (teil?.marke !== marke && !zug) holeTeil(g, marke);
  if (!teil?.bild) return null;
  const e = { ...teil, id: g.id };
  const l = lage ?? { dx: 0, dy: 0, faktor: 1, grad: 0 };
  const mx = e.x + e.w / 2 + l.dx, my = e.y + e.h / 2 + l.dy, a = (l.grad * Math.PI) / 180;
  const ecke = (u, v) => {
    const x = (u * e.w * l.faktor) / 2, y = (v * e.h * l.faktor) / 2;
    return [sicht.x + (mx + x * Math.cos(a) - y * Math.sin(a)) * sicht.s, sicht.y + (my + x * Math.sin(a) + y * Math.cos(a)) * sicht.s];
  };
  const oben = ecke(0, -1), n = 30;
  return { e, a, m: [sicht.x + mx * sicht.s, sicht.y + my * sicht.s], ecken: [ecke(-1, -1), ecke(1, -1), ecke(1, 1), ecke(-1, 1)], dreh: [oben[0] + Math.sin(a) * n, oben[1] - Math.cos(a) * n], oben };
}

// ---- Zeiger ----
const ort = e => { const f = buehne.getBoundingClientRect(); return [e.clientX - f.left, e.clientY - f.top]; };
let zeiger = null, leertaste = false;
addEventListener("keydown", e => { if (e.code === "Space" && !tippt(e)) { leertaste = true; e.preventDefault(); } });
addEventListener("keyup", e => { if (e.code === "Space") leertaste = false; });
export const tippt = e => e.target.closest?.("input:not([type=range]),textarea,select,dialog") != null;

drueber.onpointerleave = () => (zeiger = null);
drueber.onpointerdown = async e => {
  if (!zustand.stand?.bild) return;
  const p = ort(e), b = zuBild(...p);
  drueber.setPointerCapture(e.pointerId);
  if (e.button === 1 || w.art === "hand" || leertaste) {
    zug = { art: "hand", p };
    drueber.style.cursor = "grabbing";
    return;
  }
  if (e.button !== 0) return;
  if (w.art === "pinsel" && e.altKey) {
    const a = await rufe("/api/werkzeug/ansehen", { punkte: [b] });
    const m = a?.text.match(/(?:Bild )?(#[0-9a-f]{6})\s*$/);
    if (m) { w.farbe = m[1]; zeigeOptionen(); }
    return;
  }
  switch (w.art) {
    case "stelle":
      hebeStelleAuf();
      zug = { art: "stelle", punkte: [b], start: p };
      break;
    case "radierer":
      if (!radierEbene()) return melde("Wähle zuerst rechts eine Ebene.");
    // weiter wie beim Pinsel
    case "pinsel":
      zug = { art: w.art, punkte: [b], farbe: w.farbe, breite: w.breite, weich: w.weich, deckung: w.deckung };
      break;
    case "ziehen":
      zug = { art: "ziehen", von: b, nach: b };
      break;
    case "bewegen": {
      const r = rahmen();
      if (!r) return;
      const nah = q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14;
      const wie = nah(r.dreh) ? "drehen" : r.ecken.some(nah) ? "groesse" : "schieben";
      lage = { dx: 0, dy: 0, faktor: 1, grad: 0 };
      zug = { art: "bewegen", wie, start: p, m: r.m };
    }
  }
};
drueber.onpointermove = e => {
  const p = (zeiger = ort(e));
  if (!zug) return;
  const b = zuBild(...p);
  switch (zug.art) {
    case "hand":
      schiebe(p[0] - zug.p[0], p[1] - zug.p[1]);
      zug.p = p;
      break;
    case "ziehen":
      zug.nach = b;
      break;
    case "bewegen": {
      const [mx, my] = zug.m, [sx, sy] = zug.start;
      if (zug.wie === "schieben") { lage.dx = (p[0] - sx) / sicht.s; lage.dy = (p[1] - sy) / sicht.s; }
      if (zug.wie === "groesse") lage.faktor = klemme(Math.hypot(p[0] - mx, p[1] - my) / Math.max(4, Math.hypot(sx - mx, sy - my)), 0.05, 12);
      if (zug.wie === "drehen") {
        lage.grad = ((Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(sy - my, sx - mx)) * 180) / Math.PI;
        if (e.shiftKey) lage.grad = Math.round(lage.grad / 15) * 15;
      }
      break;
    }
    default:
      for (const c of e.getCoalescedEvents?.() ?? [e]) {
        const q = zuBild(...ort(c)), l = zug.punkte.at(-1);
        if (Math.hypot(q[0] - l[0], q[1] - l[1]) * sicht.s > 1.5) zug.punkte.push(q);
      }
  }
};
drueber.onpointerup = async e => {
  const z = zug, p = ort(e);
  zug = null;
  drueber.style.cursor = { hand: "grab", stelle: "crosshair", bewegen: "move" }[w.art] ?? "none";
  if (!z) return;
  switch (z.art) {
    case "stelle": {
      let q = z.punkte;
      if (q.length < 8) return;
      zustand.bereich = runde(vereinfache(q, 60));
      dispatchEvent(new Event("anhang"));
      const ys = q.map(v => v[1]), xs = q.map(v => v[0]);
      stelleMenue(sicht.x + ((Math.min(...xs) + Math.max(...xs)) / 2) * sicht.s, sicht.y + Math.max(...ys) * sicht.s + 10);
      break;
    }
    case "pinsel":
    case "radierer": {
      wartend.push(z);
      const kopf = z.art === "pinsel" ? z.farbe : "radieren";
      const text = `${kopf} b${z.breite} w${z.weich} d${z.art === "pinsel" ? z.deckung : 1} ` + vereinfache(z.punkte, 400).map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
      await werkzeug("striche", { ebene: z.art === "pinsel" ? freieEbene() : radierEbene(), striche: text });
      setTimeout(() => (wartend = wartend.filter(x => x !== z)), 260);
      break;
    }
    case "ziehen": {
      const dx = z.nach[0] - z.von[0], dy = z.nach[1] - z.von[1];
      if (Math.hypot(dx, dy) < 1) return;
      await werkzeug("bearbeiten", { aktion: "verformen", ebene: gewaehlt()?.name ?? "", zuege: [{ x: z.von[0], y: z.von[1], dx, dy, radius: w.radius }] });
      break;
    }
    case "bewegen": {
      const l = lage, g = gewaehlt();
      if (g && (Math.hypot(l.dx, l.dy) > 0.5 || l.faktor !== 1 || Math.abs(l.grad) > 0.2))
        await werkzeug("bearbeiten", { aktion: "bewegen", ebene: g.name, dx: Math.round(l.dx), dy: Math.round(l.dy), faktor: l.faktor, grad: l.grad });
      setTimeout(() => { if (!zug) lage = null; }, 250);
    }
  }
};
drueber.ondblclick = () => w.art === "hand" && einpassen();

// ---- Vorschau über der Leinwand ----
const zuSchirm = ([x, y]) => [sicht.x + x * sicht.s, sicht.y + y * sicht.s];
function doppellinie(k, f, muster) { // auf hellem und dunklem Grund lesbar
  k.setLineDash([]);
  k.lineWidth = 3;
  k.strokeStyle = "#1b1c1ccc";
  f();
  k.stroke();
  k.setLineDash(muster ?? []);
  k.lineWidth = 1.5;
  k.strokeStyle = "#fff";
  f();
  k.stroke();
  k.setLineDash([]);
}
zeichner.push((k, jetzt) => {
  for (const z of [...wartend, ...(zug?.punkte && zug.art !== "stelle" ? [zug] : [])]) {
    k.save();
    k.lineCap = k.lineJoin = "round";
    k.lineWidth = z.breite * sicht.s;
    k.globalAlpha = z.art === "pinsel" ? z.deckung : 0.4;
    k.strokeStyle = z.art === "pinsel" ? z.farbe : "#fff";
    k.beginPath();
    k.moveTo(...zuSchirm(z.punkte[0]));
    for (const p of z.punkte) k.lineTo(...zuSchirm(p));
    k.lineTo(...zuSchirm(z.punkte.at(-1)));
    k.stroke();
    k.restore();
  }
  const linie = zug?.art === "stelle" ? zug.punkte : zustand.bereich;
  if (linie) {
    k.lineDashOffset = -jetzt / 60;
    doppellinie(k, () => { k.beginPath(); linie.forEach((p, i) => k[i ? "lineTo" : "moveTo"](...zuSchirm(p))); if (zug?.art !== "stelle") k.closePath(); }, [5, 5]);
    k.lineDashOffset = 0;
  }
  if (zug?.art === "ziehen") {
    const a = zuSchirm(zug.von), b = zuSchirm(zug.nach), r = w.radius * sicht.s;
    doppellinie(k, () => { k.beginPath(); k.arc(...a, r, 0, 7); }, [4, 5]);
    doppellinie(k, () => { k.beginPath(); k.moveTo(...a); k.lineTo(...b); });
    doppellinie(k, () => { k.beginPath(); k.arc(...b, 5, 0, 7); });
  }
  if (w.art === "bewegen") {
    const r = rahmen();
    if (r) {
      if (lage) {
        const g = r.e, f = lage.faktor * sicht.s;
        k.save();
        k.translate(...r.m);
        k.rotate(r.a);
        k.globalAlpha = 0.75;
        k.drawImage(r.e.bild, (-g.w * f) / 2, (-g.h * f) / 2, g.w * f, g.h * f);
        k.restore();
      }
      doppellinie(k, () => { k.beginPath(); r.ecken.forEach((p, i) => k[i ? "lineTo" : "moveTo"](...p)); k.closePath(); k.moveTo(...r.oben); k.lineTo(...r.dreh); });
      k.fillStyle = "#fff";
      k.strokeStyle = "#1b1c1c";
      k.lineWidth = 1.5;
      for (const [x, y] of r.ecken) { k.fillRect(x - 5, y - 5, 10, 10); k.strokeRect(x - 5, y - 5, 10, 10); }
      k.beginPath();
      k.arc(...r.dreh, 6, 0, 7);
      k.fill();
      k.stroke();
    }
  }
  if (zeiger && !leertaste && zug?.art !== "ziehen" && ["pinsel", "radierer", "ziehen"].includes(w.art)) {
    const r = Math.max(2, (w.art === "ziehen" ? w.radius : w.breite / 2) * sicht.s);
    doppellinie(k, () => { k.beginPath(); k.arc(...zeiger, r, 0, 7); });
  }
});

export const tasten = { h: "hand", m: "stelle", p: "pinsel", e: "radierer", z: "ziehen", b: "bewegen" };
export function breiter(f) { w.breite = klemme(Math.round(w.breite * f + (f > 1 ? 1 : -1)), 1, 160); w.radius = klemme(Math.round(w.radius * f), 15, 500); zeigeOptionen(); }
