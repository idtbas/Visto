// Übersetzt einen Motor samt Auspuff in den Bauplan für den Rechenkern (kern/motor.c) und liefert dieselben Rohre für die Zeichnung.
// Maße in Metern, Ursprung in Fahrzeugmitte am Boden, x nach vorn, y nach links, z nach oben
export const KOPF = ('nz bohr hub pleuel verd de ne le da na la halbE halbA e0 e1 e2 e3 a0 a1 a2 n1 n2 n3 n4 J reib leer rot gaenge g1 g2 g3 g4 g5 g6 g7 ia rad masse luft kupp kn0 knb haft drossel einzel plV kaV anlM anlN brenn ' +
  'zischV zischD blech mech mode kabMotor offen kabine kettO kettA duesen blR0 blR1 klR0 klR1 rohrL schn1 schn2 lad1 lad2 tu0 tu1 tu2 tu3 ta0 ta1 ta2 ta3 aufl tuV llV tuA rv jl nT kompV kompO achsV achsH glatt').split(' ');
const KASTEN = KOPF.length, ORT = KASTEN + 6, ZYL = 112, ROHRE = ZYL + 80;
export const laenge = w => w.reduce((s, p, i) => i ? s + Math.hypot(...p.map((v, k) => v - w[i-1][k])) : 0, 0);

export class Bau {
  constructor() { this.abgas = []; this.saugrohre = []; this.knoten = []; this.muend = []; this.kr = []; this.sr = []; this.blech = [null, null]; this.klappen = [null, null]; this.turbine = []; this.strang = []; this.paare = []; }
  // Abgasrohr entlang des Wegs w; L überschreibt die Länge, wolle: [Tiefe, Widerstand, Masse, Anteil], d: gezeichneter Durchmesser
  rohr(w, d0, d1, T, o = {}) { const r = { w, L: laenge(w), d0, d1, T, luft: 0, wirbel: [], ...o }; r.d ??= Math.max(d0, d1); this.abgas.push(r); return r; }
  saug(L, d0, d1, T, luft = 1, wirbel = []) { const r = { L, d0, d1, T, luft, wirbel }; this.saugrohre.push(r); return r; }
  verbinde(...enden) { this.knoten.push(enden); }
  // Stücke nacheinander verbinden; jedes ohne Kat bekommt Verwirbelung
  kette(stuecke, vorn = null) { stuecke.forEach((r, k) => { const vor = k ? stuecke[k-1] : vorn; if (vor) this.verbinde([vor, 1], [r, 0]); if (!r.kat && !r.wirbel.length) { r.wirbel.push([k || vorn ? .5 : .3, k || vorn ? .055 : .10]); if (r.L > .8) r.wirbel.push([.8, .055]); } }); return stuecke; }
  mund(rohr, seite, ende = 1) { this.muend.push([rohr, ende, seite]); }
  // Krümmer: gruppen je Strang, geschachtelt: [[0,2],[1,3]] heißt erst paarweise, dann zusammen
  kruemmer(strang, gruppe, ziel, sekundaer) {
    const enden = gruppe.map((g, i) => { if (!Array.isArray(g)) return [this.kr[g], 1]; const s = sekundaer(strang, i, g); s.wirbel.push([.15, .08]); this.verbinde(...g.map(k => [this.kr[k], 1]), [s, 0]); if (!s.nach) return [s, 1]; this.verbinde([s, 1], [s.nach, 0]); this.paare.push([s, s.nach]); return [s.nach, 1]; }); // nach: Rohr hinter einem eigenen Lader je Gruppe
    this.verbinde(...enden, [ziel, 0]);
  }
  zahlen(kopf, zyl, orte) {
    const alle = [...this.abgas, ...this.saugrohre], nr = r => r ? alle.indexOf(r) : -1, P = new Float32Array(4096);
    const k = { ...kopf, nz: zyl.length, blR0: nr(this.blech[0]), blR1: nr(this.blech[1]), klR0: nr(this.klappen[0]), klR1: nr(this.klappen[1]), rohrL: nr(this.rohrL), schn1: nr(this.schn[0]), schn2: nr(this.schn[1]), lad1: nr(this.lad1), lad2: nr(this.lad2),
      ...Object.fromEntries([0, 1, 2, 3].flatMap(t => [['tu' + t, nr(this.turbine[t]?.[0])], ['ta' + t, nr(this.turbine[t]?.[1])]])), achsV: orte.achsen[0], achsH: orte.achsen[1] };
    KOPF.forEach((n, i) => { if (!Number.isFinite(k[n])) throw new Error('Bauplan ohne ' + n); P[i] = k[n]; });
    P.set(orte.kasten, KASTEN); orte.quellen.forEach((q, i) => q.forEach((v, a) => { P[ORT + 4*a + i] = v; })); orte.strahl.forEach((q, b) => P.set(q, ORT + 12 + 3*b));
    zyl.forEach((z, j) => P.set([z.phi, z.strang, z.gut, nr(this.kr[j]), nr(this.sr[j])], ZYL + 5*j));
    let i = ROHRE; P[i++] = alle.length; for (const r of alle) { const w = r.wolle || [0, 0, 0, 0], [a = [0, 0], b = [0, 0]] = r.wirbel; P.set([r.L, r.d0, r.d1, r.luft, r.T, r.kat || 0, ...w, ...a, ...b], i); i += 14; }
    P[i++] = this.knoten.length; for (const e of this.knoten) { P[i++] = e.length; for (const [r, n] of e) { P[i++] = nr(r); P[i++] = n; } }
    P[i++] = this.muend.length; for (const [r, n, s] of this.muend) { P[i++] = nr(r); P[i++] = n; P[i++] = s; }
    if (i > 4096 || alle.length > 72 || this.muend.length > 20) throw new Error('Bauplan zu groß'); return P.slice(0, i);
  }
}
const GUT = [1.006, .991, 1.012, .997, .988, 1.009, 1.001, .995, 1.004, .992, 1.010, .998, 1.007, .994, 1.003, .990]; // Streuung der Einspritzdüsen
const DAEMPFUNG = [1, 1.3, 2.0, 3.2, 2.6, 4.5, 6]; // wie viel Ventilzischen eine Anlage übrig lässt: Serie, Sport, Rennen, offen, Sidepipes, Krümmer, Einzelrohre
const GLATT = [1, .85, .7, .45, .6, .4, .4]; // wie stark der Endtopf steile Druckstöße verschmiert, gleiche Reihenfolge
export const wolle = (b, tiefe, wider, anteil) => anteil > .02 ? [tiefe, wider, .035, Math.min(1, anteil)] : null;

// e: Motor aus motoren.js, S: Einstellungen. Ergebnis: Zahlen für den Kern, Rohre für das Bild, Orte der Mündungen
export function plane(e, S) {
  const b = new Bau(), z = e.zyl, n = z.n, V = Math.PI/4*z.bohr**2*z.hub*n, anl = e.anlagen[S.anlage] ? S.anlage : 0, A = e.anlagen[anl], aufl = A.einzel && S.aufl === 2 ? 0 : S.aufl || 0, // Einzelrohre führen an der Turbine vorbei
    folge = e.folgen[S.kurbel] || e.folgen[0];
  const F = { kl: 1, dk: 1, gut: 1, tu: 1, ...e.fein }, o = { anl, kl: (S.kruemmer < .3 ? 1 : S.kruemmer)*F.kl, w: S.weite < .5 ? 1 : S.weite, wo: S.wolle, ka: S.kat, x: S.x, fae: A.einzel ? 9 : Math.min(S.faecher, e.kruemmer.length - 1), turbo: aufl === 2, e };
  const ort = e.auspuff(b, o), s = e.saug, d = e.daten; for (const r of b.kr) { r.d0 *= F.dk; r.d1 *= F.dk; }
  if (aufl === 2) (b.paare.length ? b.paare : b.strang).forEach((k, i) => { b.turbine[i] = [k[0], k[1]]; b.knoten = b.knoten.filter(q => !(q.length === 2 && q[0][0] === k[0] && q[1][0] === k[1])); });
  for (let k = 0; k < n; k++) b.sr.push(b.saug(s.rohr[0], s.rohr[1], s.rohr[2], 315, 2));
  const flussS = V*d.rot/(2.48e-3*7000), nE = Math.max(1, b.turbine.filter(Boolean).length), nT = n < 4 ? 1 : nE, f1 = flussS/nT, fE = nE > nT ? .85*f1 : f1; // unter vier Zylindern ein Lader mit getrennten Eingängen (Twinscroll): Jeder muss den ganzen Stoß eines Zylinders schlucken
  if (aufl === 2) { const q = Math.sqrt(flussS); b.rohrL = b.saug(.42, .072*q, .066*q, 300, 1, [[.8, .05]]); b.lad1 = b.saug(.62, .048*q, .054*q, 330, 1, [[.4, .04]]); b.lad2 = b.saug(.55, .058*q, .064*q, 312, 1, [[.6, .04]]); }
  else b.rohrL = b.saug(...s.haupt, 300, 1, [[.8, .05]]);
  b.schn = s.schnorchel.map(q => b.saug(...q, 296, 1, [[.5, .06]])); b.schn.forEach(q => b.mund(q, 2, 0));
  const lg = laenge2(b, ort) + b.kr[0].L, art = A.art ?? anl, zD = DAEMPFUNG[art]*(art < 3 || art === 4 ? Math.exp(-3.2*o.wo) : 1)*(o.ka === 1 ? 1 : o.ka === 2 ? 1.25 : 1.5)*(aufl === 2 ? .35 : 1);
  const kopf = { ...d, ...z, ...e.ventile, gaenge: e.gaenge.length, luft: d.cw, plV: aufl ? Math.max(s.plV, V*1.3) : s.plV, kaV: s.kaV, einzel: s.einzel ? 1 : 0, drossel: s.drossel, zischV: Math.min(lg/560, .0104), zischD: zD, blech: art === 0 ? .7 : 1, glatt: GLATT[art]*(d.glatt ?? 1),
    aufl, tuV: 6e-4*fE, llV: aufl === 1 ? .0022*V/4.2e-3 : .0052*Math.max(.5, flussS), tuA: 5.4e-4*fE*F.tu, rv: .0275*Math.sqrt(f1), jl: 2.4e-5*f1**2.2*nT/nE, nT, kompV: 0, kompO: 13.6 };
  ['e', 'a', 'n'].forEach(k => (e.ventile[k.toUpperCase() + 'w'] || []).forEach((v, i) => { kopf[k + (k === 'n' ? i + 1 : i)] = v; })); for (let i = 0; i < 7; i++) kopf['g' + (i + 1)] = e.gaenge[Math.min(i, e.gaenge.length - 1)];
  const zyl = Array.from({ length: n }, (_, j) => ({ phi: folge.phi[j], gut: GUT[j]*F.gut, strang: Math.max(0, b.strang.findIndex((_, i) => o.gruppen?.[i]?.flat(3).includes(j))) }));
  if (A.einzel) zyl.forEach((q, j) => { q.strang = e.seite[j]; });
  const [r, l = r] = ort.muendung, [sr, sl = sr] = ort.strahl;
  return { plan: b.zahlen(kopf, zyl, { kasten: e.wagen.kasten, quellen: [r, l, s.ort, e.block], strahl: [sr, sl], achsen: e.wagen.achsen }), rohre: b.abgas.map(q => ({ w: q.w, d: q.d, l: q.l ?? true })), ort: [r, l], strahl: [sr, sl], phi: zyl.map(q => q.phi), hub: z.hub, V, zwei: b.strang.filter(Boolean).length > 1 };
}
const laenge2 = (b, ort) => ort.lg ?? (b.strang[0] ? b.strang[0].reduce((s, r) => s + r.L, 0) : 0);
