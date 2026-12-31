// Kleine Helfer und der gemeinsame Zustand.
export const $ = id => document.getElementById(id);
export const zustand = { stand: null, wahl: null, bereich: null };

export function el(name, eig = {}, ...kinder) {
  const e = document.createElement(name);
  for (const [k, v] of Object.entries(eig)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k in e && k !== "list") e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kinder.filter(k => k != null));
  return e;
}

export function bild(pfad) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 20 20");
  s.innerHTML = pfad;
  return s;
}

export function zeichen(titel, pfad, onclick, eig = {}) {
  const b = el("button", { type: "button", class: "zeichen", title: titel, onclick, ...eig }, bild(pfad));
  b.setAttribute("aria-label", titel);
  return b;
}

export function melde(text, { fehler = false, knopf, tu } = {}) {
  const d = el("div", { class: fehler ? "fehler" : "" }, el("span", {}, text));
  if (knopf) d.append(el("button", { onclick: () => { d.remove(); tu(); } }, knopf));
  $("meldungen").append(d);
  while ($("meldungen").children.length > 3) $("meldungen").firstChild.remove();
  setTimeout(() => d.remove(), fehler ? 9000 : 6000);
}

// rufe schickt einen Befehl an die App; Fehler erscheinen als Meldung.
export async function rufe(pfad, daten = {}, roh) {
  try {
    const a = await fetch(pfad, { method: "POST", headers: roh ? {} : { "Content-Type": "application/json" }, body: roh ?? JSON.stringify(daten) });
    const j = await a.json().catch(() => ({ fehler: "Die App antwortet nicht" }));
    if (!a.ok) throw new Error(j.fehler || "Das hat nicht geklappt");
    return j;
  } catch (e) {
    melde(e instanceof TypeError ? "Die App antwortet nicht mehr. Bitte neu starten." : e.message, { fehler: true });
    return null;
  }
}
export const werkzeug = (name, daten) => rufe("/api/werkzeug/" + name, { maler: "Du", ...daten });

export const rgb = f => `rgb(${f[0]},${f[1]},${f[2]})`;
export function malerFarbe(nr) {
  const t = zustand.stand?.bild?.tafel ?? tafel;
  return t[nr % t.length];
}
export const tafel = [[255, 92, 70], [64, 156, 255], [255, 196, 40], [52, 199, 120], [200, 110, 255], [255, 130, 190], [40, 205, 210], [255, 150, 50],
  [150, 210, 60], [130, 130, 255], [230, 70, 130], [90, 220, 170], [210, 170, 110], [110, 190, 255], [240, 240, 120], [190, 150, 230]];
export const zahl = n => n.toLocaleString("de-DE");
export const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
