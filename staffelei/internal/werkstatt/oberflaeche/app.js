import { $, el, bild, zeichen, zustand, rufe, werkzeug, melde, malerFarbe, rgb, tafel, zahl, klemme } from "./gemeinsam.js";
import { setzeBild, starte, zeitraffer, rastere, einpassen, zoome, sicht } from "./buehne.js";
import { waehle, tasten, tippt, gewaehlt, hebeStelleAuf, zeigeOptionen, breiter } from "./handwerk.js";

const kreuz = '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>';
let gespraech = [];
let anhang = null; // { url, blob, name, neu }
const stand = () => zustand.stand;
const bemalt = () => stand()?.bild?.ebenen.some(e => e.striche > 0);

// ---- Verbindung zur App ----
const strom = new EventSource("/api/ereignisse");
strom.addEventListener("stand", e => nimmStand(JSON.parse(e.data)));
strom.addEventListener("gespraech", e => { gespraech = JSON.parse(e.data); zeigeGespraech(true); });
strom.addEventListener("eintrag", e => {
  const n = JSON.parse(e.data), i = gespraech.findIndex(x => x.id === n.id);
  if (i < 0) gespraech.push(n); else gespraech[i] = n;
  zeigeGespraech();
});
strom.addEventListener("raster", e => rastere(JSON.parse(e.data)));

function nimmStand(s) {
  zustand.stand = s;
  if (setzeBild(s)) {
    zustand.wahl = null;
    hebeStelleAuf();
    waehle("hand");
    if (!s.bild) ladeZuletzt();
  }
  const b = s.bild;
  if (b && zustand.wahl && !b.ebenen.some(e => e.id === zustand.wahl)) zustand.wahl = null;
  $("leer").hidden = !!b;
  for (const i of ["werkzeuge", "leiste", "ebenen"]) $(i).hidden = !b;
  zeigeVerbindung();
  zeigeTeam();
  zeigeKnoepfe();
  if (b) zeigeEbenen(b);
}

// ---- Verbindung zu Claude ----
let gezeigteLage = "";
function zeigeVerbindung() {
  const c = stand().claude, v = $("verbindung");
  const lage = c.lage + c.konto + c.eintrag + c.desktop + c.desktopT;
  if (lage === gezeigteLage) return;
  gezeigteLage = lage;
  const karte = ["fehlt", "installiert", "abgemeldet", "meldetan"].includes(c.lage);
  v.className = karte ? "karte" : "";
  v.replaceChildren();
  const abo = { pro: "Pro", max: "Max", team: "Team", enterprise: "Enterprise" }[c.konto];
  switch (c.lage) {
    case "prueft":
      v.append("Suche Claude …");
      break;
    case "bereit":
    case "malt":
      v.style.setProperty("--punkt", "#2f9a5f");
      v.append("Mit Claude verbunden" + (abo ? " (" + abo + ")" : ""));
      break;
    case "fehlt":
      v.append(el("p", {}, "Zum Malen braucht Staffelei Claude Code, das Programm von Anthropic, mit dem Claude deinen PC erreicht."),
        el("button", { class: "voll", onclick: () => rufe("/api/claude/installieren") }, "Claude einrichten"),
        el("p", { class: "klein" }, "Öffnet das offizielle Installationsfenster und danach die Anmeldung. Du brauchst ein Claude-Konto mit Pro, Max, Team oder Enterprise."));
      break;
    case "installiert":
      v.append(el("p", {}, "Die Installation läuft im anderen Fenster. Das dauert meist ein bis zwei Minuten."), el("button", { onclick: () => rufe("/api/claude/pruefen") }, "Erneut prüfen"));
      break;
    case "abgemeldet":
      v.append(el("p", {}, "Fast geschafft: Melde dich einmal mit deinem Claude-Konto an."),
        el("button", { class: "voll", onclick: () => rufe("/api/claude/anmelden") }, "Bei Claude anmelden"),
        el("p", { class: "klein" }, "Die Anmeldung öffnet sich im Browser und läuft über Anthropic. Staffelei sieht dein Passwort nicht."));
      break;
    case "meldetan":
      v.append(el("p", {}, "Bestätige die Anmeldung im Browser, hier geht es dann von selbst weiter."),
        el("div", { class: "reihe" }, el("button", { onclick: () => rufe("/api/claude/pruefen") }, "Erneut prüfen")));
  }
}

// ---- Gespräch ----
const liste = $("verlauf");
function zeigeGespraech(ganz) {
  const unten = ganz || liste.scrollHeight - liste.scrollTop - liste.clientHeight < 60;
  const maler = new Map((stand()?.bild?.maler ?? []).map(m => [m.name, m.nr]));
  const neu = [];
  let gruppe = null;
  for (const e of gespraech) {
    if (e.art === "schritt") {
      if (!gruppe) neu.push((gruppe = { art: "schritte", id: "s" + e.id, l: [] }));
      gruppe.l.push(e);
    } else {
      gruppe = null;
      if (e.text || e.offen) neu.push(e);
    }
  }
  const alt = new Map([...liste.children].map(k => [k.dataset.id, k]));
  let vorher = null;
  for (const e of neu) {
    let k = alt.get(String(e.id));
    alt.delete(String(e.id));
    if (!k) k = el("li", { class: e.art });
    k.dataset.id = e.id;
    if (e.art === "schritte") zeigeSchritte(k, e.l, maler);
    else if (k.textContent !== e.text) k.textContent = e.text;
    const soll = vorher ? vorher.nextSibling : liste.firstChild;
    if (soll !== k) liste.insertBefore(k, soll);
    vorher = k;
  }
  alt.forEach(k => k.remove());
  if (!neu.length && stand()?.bild) liste.append(el("li", { class: "leise", "data-id": "leise" }, stand().bild.vorlage
    ? "Dein Bild liegt bereit. Schreib dazu, was Claude tun soll, oder drück einfach auf „Nachmalen“."
    : "Eine leere Leinwand. Schreib Claude, was darauf entstehen soll, oder nimm selbst den Pinsel."));
  if (unten) liste.scrollTop = liste.scrollHeight;
}
const auf = new Set();
function zeigeSchritte(k, l, maler) {
  const zeigen = auf.has(k.dataset.id) ? l : l.slice(-6);
  const marke = zeigen.map(e => e.id + e.text + e.offen + maler.get(e.maler)).join() + l.length;
  if (k.dataset.marke === marke) return;
  k.dataset.marke = marke;
  k.replaceChildren();
  if (l.length > zeigen.length) k.append(el("button", { onclick: () => { auf.add(k.dataset.id); k.dataset.marke = ""; zeigeSchritte(k, l, maler); } }, `${l.length - zeigen.length} frühere Schritte`));
  for (const e of zeigen) {
    const z = el("div", { class: e.offen ? "offen" : "" }, el("span", {}, el("b", {}, e.maler || "Claude"), " " + e.text));
    if (maler.has(e.maler)) z.style.setProperty("--f", rgb(malerFarbe(maler.get(e.maler))));
    k.append(z);
  }
}

// ---- Palette und Team ----
const tupfer = $("tupfer");
for (let i = 0; i < 16; i++) {
  const t = el("i");
  t.style.setProperty("--f", rgb(tafel[i]));
  tupfer.append(t);
}
let gewuenscht = 0;
function zeigePalette(n, malend = 0) {
  [...tupfer.children].forEach((t, i) => { t.className = (i < Math.max(n, malend) ? "an" : "") + (i < malend ? " malt" : ""); });
  tupfer.setAttribute("aria-valuenow", n);
  $("malerzahl").textContent = n === 1 ? "1 Maler" : n + " Maler";
}
function setzeMaler(n) {
  gewuenscht = klemme(n, 1, 16);
  zeigePalette(gewuenscht);
}
const malerBei = e => { const r = tupfer.getBoundingClientRect(); return Math.ceil(klemme((e.clientX - r.left) / r.width, 0.01, 1) * 16); };
tupfer.onpointerdown = e => { tupfer.setPointerCapture(e.pointerId); setzeMaler(malerBei(e)); };
tupfer.onpointermove = e => tupfer.hasPointerCapture(e.pointerId) && setzeMaler(malerBei(e));
const merkeMaler = async () => { if (gewuenscht) await rufe("/api/einstellungen", { maler: gewuenscht }); gewuenscht = 0; };
tupfer.onpointerup = merkeMaler;
tupfer.onkeydown = e => {
  const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (d) { e.preventDefault(); setzeMaler(stand().einstellungen.maler + d); merkeMaler(); }
};

function zeigeTeam() {
  const s = stand(), maler = s.bild?.maler ?? [], agenten = s.claude.agenten;
  const zeilen = new Map();
  for (const a of agenten) zeilen.set(a.name, { name: a.name, malt: a.malt, striche: 0 });
  for (const m of maler) {
    if (m.name === "Du" && !m.malt && !m.striche) continue;
    const z = zeilen.get(m.name) ?? { name: m.name, malt: false };
    zeilen.set(m.name, { ...z, nr: m.nr, malt: z.malt || m.malt > 0, striche: m.striche });
  }
  const l = [...zeilen.values()].filter(z => z.malt || z.striche);
  $("team").replaceChildren(...l.map(z => {
    const d = el("div", { class: z.malt ? "malt" : "", title: z.name }, el("span", {}, z.name), el("em", {}, z.striche ? zahl(z.striche) : ""));
    if (z.nr != null) d.style.setProperty("--f", rgb(malerFarbe(z.nr)));
    else d.style.setProperty("--f", "#b4b5b1");
    return d;
  }));
  if (!gewuenscht) zeigePalette(s.einstellungen.maler, l.filter(z => z.malt).length);
}

function zeigeKnoepfe() {
  const s = stand(), c = s.claude, malt = c.lage === "malt", b = s.bild;
  $("stopp").hidden = !malt && !(b?.maler ?? []).some(m => m.malt > 0);
  const leer = !$("text").value.trim();
  $("los").textContent = leer && b?.vorlage && !bemalt() && !malt ? "Nachmalen" : malt ? "Dazu sagen" : "Senden";
  $("los").disabled = !(c.lage === "bereit" || malt) || (leer && !(b?.vorlage && !bemalt() && !malt) && !(anhang?.neu)) || (leer && !b && !anhang);
  $("text").placeholder = !b ? "Bild hier einfügen und schreiben, was Claude damit machen soll" : !bemalt() ? (b.vorlage ? "Was soll Claude tun? Leer lassen heißt: 1:1 nachmalen" : "Was soll auf die Leinwand?")
    : "Was soll sich ändern? Zum Beispiel: Haare kupferrot, Hintergrund unscharf";
  if (b) {
    $("zurueck").disabled = b.stelle <= 0;
    $("vor").disabled = b.stelle >= b.verlauf.length - 1;
    $("zurueck").title = b.stelle > 0 ? "Rückgängig: " + b.verlauf[b.stelle].titel + " (Strg+Z)" : "";
    $("vor").title = b.stelle < b.verlauf.length - 1 ? "Wiederholen: " + b.verlauf[b.stelle + 1].titel + " (Strg+Y)" : "";
    $("vergleich").disabled = !b.vorlage;
    $("raffer").disabled = !bemalt();
    $("sichern").disabled = !bemalt();
    if (document.activeElement !== $("tempo")) $("tempo").value = Math.log10(s.einstellungen.tempo);
  }
}

// ---- Eingabe ----
const text = $("text");
text.oninput = () => { text.style.height = "auto"; text.style.height = text.scrollHeight + "px"; zeigeKnoepfe(); };
text.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$("los").disabled) $("eingabe").requestSubmit(); } };

async function pixel(blob, grenze) { // dreht nach EXIF und entpackt jedes Format, das der Browser kennt
  const b = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const m = Math.min(1, grenze / Math.max(b.width, b.height));
  const c = new OffscreenCanvas(Math.max(1, Math.round(b.width * m)), Math.max(1, Math.round(b.height * m)));
  const k = c.getContext("2d", { willReadFrequently: true });
  k.imageSmoothingQuality = "high";
  k.drawImage(b, 0, 0, c.width, c.height);
  return { c, k };
}
async function neuesBild(blob, name) {
  let p;
  try {
    p = await pixel(blob, 6000);
  } catch {
    melde("Dieses Bildformat kann ich nicht öffnen. JPG, PNG, WebP, AVIF, GIF und BMP gehen; HEIC vom iPhone bitte vorher umwandeln.", { fehler: true });
    return false;
  }
  const { c, k } = p, d = k.getImageData(0, 0, c.width, c.height).data;
  return (await rufe(`/api/neu?w=${c.width}&h=${c.height}&titel=${encodeURIComponent(name || "Bild")}`, null, d)) !== null;
}
async function nimmDatei(f) {
  if (!f) return;
  if (!f.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|gif|bmp|jfif)$/i.test(f.name ?? "")) return melde("Das ist kein Bild.", { fehler: true });
  const name = f.name && !/^image\.\w+$/.test(f.name) ? f.name : "Eingefügtes Bild";
  if (bemalt()) {
    anhang = { url: URL.createObjectURL(f), blob: f, name, neu: true };
    zeigeAnhang();
  } else if (await neuesBild(f, name)) anhang = null;
  text.focus();
}
function zeigeAnhang() {
  const a = $("anhang");
  a.replaceChildren();
  if (anhang) a.append(el("div", { class: "zettel" }, el("img", { src: anhang.url, alt: "" }),
    el("select", { "aria-label": "Wofür ist das Bild?", onchange: e => { anhang.neu = e.target.value === "neu"; zeigeKnoepfe(); } },
      el("option", { value: "neu", selected: anhang.neu }, "Neues Bild nachmalen"), el("option", { value: "dazu", selected: !anhang.neu }, "Claude nur zeigen")),
    zeichen("Entfernen", kreuz, () => { anhang = null; zeigeAnhang(); })));
  if (zustand.bereich) a.append(el("div", { class: "zettel" }, "Markierte Stelle", zeichen("Entfernen", kreuz, hebeStelleAuf)));
  if (gewaehlt()) a.append(el("div", { class: "zettel" }, "Ebene „" + gewaehlt().name + "“", zeichen("Entfernen", kreuz, () => waehleEbene(null))));
  if (stand()) zeigeKnoepfe();
}
addEventListener("anhang", zeigeAnhang);

$("eingabe").onsubmit = async e => {
  e.preventDefault();
  if ($("los").disabled) return;
  // Ohne Bild und ohne Leinwand: Claude malt frei nach der Beschreibung.
  if (!stand().bild && !anhang?.neu && !(await rufe("/api/leer", { w: 1600, h: 1200 }))) return;
  const t = text.value.trim(), daten = { text: t, bereich: zustand.bereich, ebene: gewaehlt()?.name ?? "" };
  if (anhang?.neu) {
    if (!(await neuesBild(anhang.blob, anhang.name))) return;
    daten.bereich = null;
    daten.ebene = "";
  } else if (anhang) {
    const { c } = await pixel(anhang.blob, 1400);
    const b = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.88 })).arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    daten.bilder = [btoa(s)];
  }
  anhang = null;
  text.value = "";
  text.style.height = "";
  if ((await rufe("/api/auftrag", daten)) === null) { text.value = t; }
  hebeStelleAuf();
  zeigeAnhang();
};
$("stopp").onclick = () => rufe("/api/anhalten");
const aussuchen = () => $("datei").click();
$("knopfBild").onclick = $("knopfNeu").onclick = $("leerBild").onclick = aussuchen;
$("datei").onchange = e => { nimmDatei(e.target.files[0]); e.target.value = ""; };
addEventListener("paste", e => {
  const f = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith("image/"));
  if (f) { e.preventDefault(); nimmDatei(f); }
});
let ueber = 0;
addEventListener("dragenter", e => { if (e.dataTransfer?.types.includes("Files")) { ueber++; $("fallen").hidden = false; } });
addEventListener("dragleave", () => { if (--ueber <= 0) { ueber = 0; $("fallen").hidden = true; } });
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); ueber = 0; $("fallen").hidden = true; nimmDatei(e.dataTransfer.files[0]); });

// ---- Ebenen ----
function waehleEbene(id) {
  zustand.wahl = id;
  gezeigteAuswahl = null;
  if (stand().bild) zeigeEbenen(stand().bild);
  zeigeAnhang();
  zeigeOptionen();
}
const auge = '<path d="M2.5 10S5 5 10 5s7.5 5 7.5 5-2.5 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>', zu = '<path d="M3 8.5c1.5 2.3 4 3.7 7 3.7s5.5-1.4 7-3.7M6 11.5 4.7 14M10 12.2V15M14 11.5l1.3 2.5"/>';
const zuletztBild = new Map(); // Ebene → wofür das Vorschaubild steht
function zeigeEbenen(b) {
  if (document.activeElement !== $("titel")) $("titel").value = b.titel;
  const l = $("liste"), alt = new Map([...l.children].map(k => [+k.dataset.id, k]));
  let vorher = null;
  for (const e of [...b.ebenen].reverse()) {
    let k = alt.get(e.id);
    alt.delete(e.id);
    if (!k) {
      k = el("li", { role: "option", tabIndex: 0 }, el("span", { class: "muster" }, el("img", { alt: "" })), el("span", {}, el("b"), el("small")), zeichen("Zeigen oder ausblenden", auge, v => {
        v.stopPropagation();
        const x = stand().bild.ebenen.find(y => y.id === e.id);
        werkzeug("bearbeiten", { aktion: "setzen", ebene: x.name, sichtbar: !x.sichtbar });
      }));
      k.dataset.id = e.id;
      k.onclick = () => waehleEbene(zustand.wahl === e.id ? null : e.id);
      k.onkeydown = v => { if (v.key === "Enter" || v.key === " ") { v.preventDefault(); k.onclick(); } };
    }
    k.className = e.sichtbar ? "" : "aus";
    k.setAttribute("aria-selected", zustand.wahl === e.id);
    k.children[1].children[0].textContent = e.name;
    k.children[1].children[1].textContent = e.striche ? zahl(e.striche) + " Striche" : "noch leer";
    const knopf = k.children[2], z = e.sichtbar ? auge : zu;
    if (knopf.dataset.z !== z) { knopf.dataset.z = z; knopf.replaceChildren(bild(z)); }
    const marke = [stand().sitzung, e.striche, b.stelle, e.w, e.h].join();
    const v = zuletztBild.get(e.id);
    if (v?.marke !== marke && Date.now() - (v?.t ?? 0) > 900) {
      zuletztBild.set(e.id, { marke, t: Date.now() });
      k.querySelector("img").src = `/api/ebene/${e.id}?seite=88${e.art === "frei" ? "&sicht" : ""}&m=${encodeURIComponent(marke)}`;
    }
    const soll = vorher ? vorher.nextSibling : l.firstChild;
    if (soll !== k) l.insertBefore(k, soll);
    vorher = k;
  }
  alt.forEach(k => k.remove());
  zeigeAuswahl();
}
setInterval(() => stand()?.bild && zeigeEbenen(stand().bild), 1000);

let gezeigteAuswahl = null;
function zeigeAuswahl() {
  const e = gewaehlt(), a = $("auswahl");
  a.hidden = !e;
  if (!e) { gezeigteAuswahl = null; return; }
  const l = stand().bild.ebenen, stelle = l.indexOf(e), marke = [e.id, e.name, e.hatZiel, stelle, l.length].join();
  if (marke === gezeigteAuswahl) return;
  gezeigteAuswahl = marke;
  const tu = (aktion, daten = {}) => werkzeug("bearbeiten", { aktion, ebene: e.name, ...daten });
  const f = { drehen: 0, saettigung: 0, helligkeit: 0, kontrast: 0 };
  const regler = (k, name, min, max) => [el("span", {}, name), el("input", { type: "range", min, max, step: 1, value: 0, "aria-label": name, "data-k": k, oninput: v => (f[k] = +v.target.value), ondblclick: v => (v.target.value = f[k] = 0) })];
  const farbe = el("input", { type: "color", value: "#b5552f", "aria-label": "Neue Grundfarbe" });
  a.replaceChildren();
  if (e.hatZiel) a.append(el("h2", {}, "Farbe"),
    el("div", { class: "regler" }, ...regler("drehen", "Farbton", -180, 180), ...regler("saettigung", "Sättigung", -100, 100), ...regler("helligkeit", "Helligkeit", -50, 50), ...regler("kontrast", "Kontrast", -60, 60)),
    el("div", { class: "reihe" }, el("button", { class: "voll", onclick: async () => {
      await tu("umfaerben", { drehen: f.drehen, saettigung: 1 + f.saettigung / 100, helligkeit: f.helligkeit / 100, kontrast: 1 + f.kontrast / 100 });
      a.querySelectorAll("input[data-k]").forEach(i => (i.value = f[i.dataset.k] = 0));
    } }, "Umfärben"), el("span", { class: "luft" }), el("button", { title: "Färbt in die gewählte Farbe, Licht und Schatten bleiben", onclick: () => tu("umfaerben", { farbe: farbe.value }) }, "In Farbe"), farbe));
  a.append(el("h2", {}, "Ebene"),
    el("div", { class: "regler" }, el("span", {}, "Deckkraft"), el("input", { type: "range", min: 0, max: 1, step: 0.01, value: e.deckkraft, "aria-label": "Deckkraft", onchange: v => tu("setzen", { deckkraft: +v.target.value }) })),
    el("div", { class: "reihe" },
      zeichen("Weiter nach vorn", '<path d="M10 16V4M5 9l5-5 5 5"/>', () => tu("setzen", { stelle: stelle + 1 }), { disabled: stelle === 0 || stelle === l.length - 1 }),
      zeichen("Weiter nach hinten", '<path d="M10 4v12M5 11l5 5 5-5"/>', () => tu("setzen", { stelle: stelle - 1 }), { disabled: stelle <= 1 }),
      zeichen("Spiegeln", '<path d="M10 3v14" stroke-dasharray="2 2"/><path d="M7.5 6v8L3 14zM12.5 6v8l4.5 0z"/>', () => tu("bewegen", { spiegeln: true }), { disabled: stelle === 0 }),
      el("button", { onclick: () => tu("verdoppeln") }, "Verdoppeln"),
      e.hatZiel ? el("button", { onclick: () => tu("weichzeichnen", { radius: 9 }) }, "Weichzeichnen") : null,
      stelle > 0 && e.hatZiel ? el("button", { title: "Löscht die Ebene und malt den Hintergrund dahinter weiter", onclick: () => tu("entfernen") }, "Entfernen und auffüllen") : null,
      stelle > 0 ? el("button", { onclick: () => tu("loeschen") }, "Löschen") : null));
}
$("titel").onchange = e => rufe("/api/titel", { titel: e.target.value });
$("titel").onkeydown = e => e.key === "Enter" && e.target.blur();

// ---- Leiste ----
const zurueck = n => rufe("/api/zurueck", { n });
$("zurueck").onclick = () => zurueck(1);
$("vor").onclick = () => zurueck(-1);
$("tempo").onchange = e => rufe("/api/einstellungen", { tempo: 10 ** +e.target.value });
$("ebenenAuf").onclick = () => $("ebenenAuf").setAttribute("aria-expanded", $("ebenen").classList.toggle("offen"));
$("sichern").onclick = async () => {
  const a = await rufe("/api/exportieren");
  if (a) melde("Gesichert: " + a.pfad.split(/[\\/]/).pop(), { knopf: "Ordner öffnen", tu: () => rufe("/api/ordner") });
};
$("raffer").onclick = () => dialog("Zeitraffer", d => {
  const laenge = el("input", { type: "range", min: 4, max: 60, value: 14, "aria-label": "Länge" }), o = el("output", {}, "14 Sekunden");
  laenge.oninput = () => (o.textContent = laenge.value + " Sekunden");
  d.append(el("p", {}, "Dein Bild entsteht noch einmal vor deinen Augen, vom ersten groben Strich bis zum letzten Glanzpunkt."),
    el("div", { class: "reihe" }, laenge, o),
    el("div", { class: "ende" }, el("button", { onclick: () => { schliesse(); zeitraffer(+laenge.value, true); } }, "Als Video sichern"), el("button", { class: "voll", onclick: () => { schliesse(); zeitraffer(+laenge.value); } }, "Abspielen")));
});

// ---- Dialoge ----
const fenster = $("dialog");
const schliesse = () => fenster.close();
fenster.onclick = e => e.target === fenster && schliesse();
function dialog(titel, fuelle, klasse = "") {
  const d = el("div", { class: "innen" }, el("h2", {}, titel));
  fenster.className = klasse;
  fenster.replaceChildren(d);
  fuelle(d);
  if (!fenster.open) fenster.showModal();
}
async function galerie() { return (await fetch("/api/galerie")).json().catch(() => []); }
async function ladeZuletzt() {
  const l = (await galerie()).slice(0, 5);
  $("zuletzt").replaceChildren(...l.map(b => el("button", { title: b.titel, "aria-label": b.titel + " öffnen", onclick: () => rufe(`/api/galerie/${b.kennung}/oeffnen`) }, el("img", { src: "/api/galerie/" + b.kennung, alt: b.titel }))));
}
$("knopfGalerie").onclick = async () => {
  const l = await galerie();
  dialog("Deine Bilder", d => {
    if (!l.length) return d.append(el("p", {}, "Hier sammeln sich deine Bilder von selbst, sobald der erste Strich gemalt ist."));
    const g = el("div", { class: "galerie" });
    for (const b of l) {
      const k = el("div", {}, el("button", { class: "bildchen", "aria-label": b.titel + " öffnen", onclick: async () => { if (await rufe(`/api/galerie/${b.kennung}/oeffnen`)) schliesse(); } }, el("img", { src: `/api/galerie/${b.kennung}?${b.zeit}`, alt: b.titel })));
      let sicher = false;
      const weg = zeichen("Löschen", '<path d="M4 6h12M8 6V4h4v2M5.5 6l.7 10.5h7.6L14.5 6"/>', async () => {
        if (!sicher) { sicher = true; weg.replaceWith(ja); return; }
      });
      const ja = el("button", { style: "height:26px;padding:0 8px;font-size:13px", onclick: async () => { if (await rufe(`/api/galerie/${b.kennung}/loeschen`)) k.remove(); } }, "Wirklich löschen");
      k.append(el("div", { class: "fuss" }, el("span", { title: b.titel }, b.titel), weg));
      g.append(k);
    }
    d.append(g);
  }, "breit");
};
$("leerLeinwand").onclick = () => dialog("Leere Leinwand", d => {
  const formate = [["Quadrat", 1400, 1400], ["Hochformat", 1200, 1600], ["Querformat", 1600, 1200], ["Breitbild", 1600, 900]];
  d.append(el("p", {}, "Ohne Vorlage. Claude malt, was du beschreibst, oder du malst selbst."), el("div", { class: "reihe", style: "flex-wrap:wrap" },
    ...formate.map(([n, w, h]) => el("button", { onclick: async () => { if (await rufe("/api/leer", { w, h })) schliesse(); } }, n))));
});
$("knopfEinst").onclick = () => {
  const s = stand(), e = s.einstellungen, c = s.claude;
  const wahl = (feld, l) => el("div", { class: "wahl" }, ...l.map(([wert, name, text]) => el("label", {}, el("input", { type: "radio", name: feld, checked: e[feld] === wert, onchange: () => rufe("/api/einstellungen", { [feld]: wert }) }), el("span", {}, el("b", {}, name), el("small", {}, text)))));
  dialog("Einstellungen", d => {
    d.append(el("h3", {}, "Wie Claude arbeitet"), wahl("gang", [["flott", "Flott", "Schnell und sparsam. Gut für einfache Motive und zum Ausprobieren."], ["ausgewogen", "Ausgewogen", "Dein übliches Claude-Modell leitet, die Maler arbeiten zügig."], ["gruendlich", "Gründlich", "Das stärkste Opus schaut am genauesten hin. Braucht länger und mehr von deinem Kontingent."]]),
      el("h3", {}, "Größe neuer Leinwände"), wahl("seite", [[1600, "Normal", "Längste Seite 1600 Pixel"], [2200, "Groß", "2200 Pixel, mehr Details, malt länger"], [2800, "Sehr groß", "2800 Pixel, für schnelle PCs"]]),
      el("h3", {}, "Claude Desktop"),
      el("div", { class: "wahl" }, el("label", {}, el("input", { type: "checkbox", checked: e.desktop, onchange: v => rufe("/api/einstellungen", { desktop: v.target.checked }) }),
        el("span", {}, el("b", {}, "Auch in Claude Desktop malen lassen"), el("small", {}, c.desktop ? c.desktopT || (c.eintrag ? "Staffelei ist dort eingetragen. Öffne ein Bild und bitte Claude im Chat, es zu malen." : "Zurzeit nicht eingetragen.") : "Claude Desktop ist auf diesem PC nicht installiert. Für Staffelei brauchst du es nicht.")))));
    if (c.desktop && c.eintrag && s.bild) d.append(el("div", { class: "reihe", style: "margin-top:8px" }, el("button", { onclick: () => { rufe("/api/desktopauftrag", { text: text.value.trim() }); schliesse(); } }, "Auftrag an Claude Desktop geben")));
    d.append(el("h3", {}, "Verbindung"), el("p", {}, c.version ? `Claude Code ${c.version}${c.konto ? ", Konto " + c.konto : ""}` : "Claude Code nicht gefunden"),
      el("div", { class: "reihe" }, el("button", { onclick: () => rufe("/api/claude/pruefen") }, "Verbindung prüfen"), el("button", { onclick: () => rufe("/api/claude/anmelden") }, "Konto wechseln"), el("button", { onclick: () => rufe("/api/ordner") }, "Bilderordner öffnen")),
      el("div", { class: "ende" }, el("span", { class: "luft", style: "color:var(--matt)" }, "Staffelei " + s.version), el("button", { class: "voll", onclick: schliesse }, "Fertig")));
  });
};

// ---- Tasten ----
addEventListener("keydown", e => {
  if (fenster.open) return;
  const strg = e.ctrlKey || e.metaKey, t = e.key.toLowerCase();
  if (strg && t === "n") { e.preventDefault(); return aussuchen(); }
  if (strg && t === "s") { e.preventDefault(); return bemalt() && $("sichern").click(); }
  if (tippt(e)) return;
  if (strg && (t === "y" || (t === "z" && e.shiftKey))) { e.preventDefault(); return $("vor").click(); }
  if (strg && t === "z") { e.preventDefault(); return $("zurueck").click(); }
  if (strg || e.altKey || !stand()?.bild) return;
  if (tasten[t]) waehle(tasten[t]);
  else if (t === "0") einpassen();
  else if (t === "+") zoome(1.4);
  else if (t === "-") zoome(1 / 1.4);
  else if (t === "[") breiter(0.85);
  else if (t === "]") breiter(1.18);
  else if (t === "v") $("vergleich").click();
  else if (t === "escape") { hebeStelleAuf(); waehleEbene(null); }
});
addEventListener("contextmenu", e => { if (!tippt(e)) e.preventDefault(); });

waehle("hand");
starte();
ladeZuletzt();
