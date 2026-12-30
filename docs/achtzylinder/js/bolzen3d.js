// Jede Schraube ist ein eigenes Teil mit Kopf, Scheibe und Schaft. Gleiche Schrauben teilen sich den Körper, das Bündel zeichnet sie in einem Zug
import * as D from '../lib/three.module.min.js';
import * as G from './geo.js';
const PI = Math.PI, OBEN = new D.Vector3(1, 0, 0), KOERPER = new Map();
function koerper(s, l) { const k = s.toFixed(4) + '/' + l.toFixed(3); let g = KOERPER.get(k); if (!g) { g = G.verschmelze([G.zyl(s*.56, s*.62, 6).translate(s*.31, 0, 0), G.zyl(s*.80, s*.16, 14).translate(s*.06, 0, 0), G.zyl(s*.36, l, 10).translate(-l/2, 0, 0)]); g.userData.bleibt = 1; KOERPER.set(k, g); } return g; }
// liste: [Ort, Richtung des Kopfes, Schlüsselmaß]; u: { eltern, n, g, weg, haelt: welches Teil sie festhalten, lang, nm: Drehmoment in Newtonmeter }
export function bolzen(liste, stoff, u) {
  return liste.map(([p, d, s = .010]) => { const l = u.lang || s*2.4, o = new D.Mesh(koerper(s, l), stoff); o.position.set(...p); o.quaternion.setFromUnitVectors(OBEN, new D.Vector3(...d).normalize()); Object.assign(o.userData, { n: u.n, bolzen: { s, l, haelt: u.haelt, nm: u.nm || Math.round(2.2*(s*1e3*.62)**2.3/10)*1 } }); if (u.g) o.userData.g = u.g; if (u.weg) o.userData.weg = u.weg; if (u.j !== undefined) o.userData.j = u.j; u.eltern.add(o); return o; });
}
const alle = (w, n) => { const r = []; w.traverse(o => { if (o.isMesh && o.userData.n === n) r.push(o); }); return r; };
const kasten = o => { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
// Schrauben an den Ecken einer Seite des Teils; achse 0 bis 2, seite ±1
function ecken(o, S, n, achse, seite, s, u, ein = .14) { if (!o) return; const k = kasten(o), a = k.min.toArray(), b = k.max.toArray(), [q, r] = [0, 1, 2].filter(i => i !== achse), L = [], m = (i, t) => a[i] + (b[i] - a[i])*t; const orte = n === 2 ? [[ein, .5], [1 - ein, .5]] : n === 1 ? [[.5, .5]] : [[ein, ein], [1 - ein, ein], [1 - ein, 1 - ein], [ein, 1 - ein]]; for (const [x, y] of orte) { const p = [0, 0, 0], d = [0, 0, 0]; p[achse] = seite > 0 ? b[achse] : a[achse]; p[q] = m(q, x); p[r] = m(r, y); d[achse] = seite; L.push([p, d, s]); } bolzen(L, S, { eltern: o, ...u }); }
// Alles, was beim Bau der Baugruppen noch keine eigenen Schrauben hat
export function mehrBolzen(M, e, P, mot, welt, S3, b) {
  const { fs, B, rZ, rL, R, bS, skala: k, bike } = M, T = M.T, gold = S3.gold, dunkel = S3.dunkel, stahl = S3.stahl;
  // Krümmer: zwei Muttern je Flansch
  for (const o of alle(welt, 'Krümmerflansch')) { const j = o.userData.j, d = kasten(o), h = (d.max.x - d.min.x)/2, w = (d.max.z - d.min.z)/2, s = M.seite[j] ?? 1; bolzen([-1, 1].map(i => bike ? [[Math.sign(-1)*0 + .006, 0, i*w*1.12], [1, 0, 0], .009] : [[i*h*1.12, s*.005, 0], [0, s, 0], .010*Math.max(.8, k)]), S3.kupfer, { eltern: o, n: 'Krümmermuttern', g: 'auspuff', haelt: 'Krümmerrohr', j, lang: .022, nm: 25 }); }
  // Pleuel: zwei Dehnschrauben von unten durch den Lagerdeckel
  alle(mot, 'Pleuel').forEach(o => { const u = kasten(o), y = Math.min(rZ*1.38, (u.max.y - u.min.y)/2*.82); bolzen([-1, 1].map(i => [[0, i*y, -rZ*.95], [0, 0, -1], Math.max(.007, rZ*.40)]), dunkel, { eltern: o, n: 'Pleuelschrauben', g: 'kurbel', haelt: 'Pleuel', lang: rZ*1.9, nm: Math.round(28 + 6000*rZ*rZ*20) }); });
  // Schwungrad, Riemenscheibe
  { const sw = alle(mot, 'Schwungrad')[0], rs = alle(mot, 'Riemenscheibe mit Schwingungsdämpfer')[0]; if (sw) bolzen(Array.from({ length: 8 }, (_, i) => { const a = i/8*2*PI; return [[M.xSchw_ + fs*bS*.5, Math.sin(a)*rL*1.42, Math.cos(a)*rL*1.42], [fs, 0, 0], .011*Math.max(.7, k)]; }), dunkel, { eltern: sw, n: 'Schwungradschrauben', haelt: 'Schwungrad', lang: .024, nm: 60 }); if (rs) bolzen([[[M.xR - fs*.015, 0, 0], [-fs, 0, 0], .024*Math.max(.7, k)]], dunkel, { eltern: rs, n: 'Zentralschraube', haelt: 'Riemenscheibe mit Schwingungsdämpfer', lang: .05, nm: 200 }); }
  for (const o of alle(mot, 'Nockenwellenrad')) bolzen([[[-fs*.007, 0, 0], [-fs, 0, 0], .012*Math.max(.7, k)]], dunkel, { eltern: o, n: 'Schraube des Nockenwellenrads', g: 'kopf', haelt: 'Nockenwellenrad', lang: .025, nm: 65 });
  // Zündspulen: eine kleine Schraube
  for (const o of alle(mot, 'Zündspule')) bolzen([[[.011, 0, .114], [0, 0, 1], .0055]], gold, { eltern: o, n: 'Schraube der Zündspule', g: 'zuend', haelt: 'Zündspule', j: o.parent.userData.j, lang: .016, nm: 8 });
  // Ansaugrohr und Drosselklappenstutzen
  if (b.saugFlansch) for (const f of b.saugFlansch) bolzen([-1, 1].map(i => [[f.p[0] + i*f.r*1.75, f.p[1] + f.d[1]*.006, f.p[2] + f.d[2]*.006], [0, f.d[1], f.d[2]], .0085*Math.max(.75, k)]), gold, { eltern: f.eltern, n: 'Schrauben der Ansaugbrücke', haelt: 'Ansaugbrücke', j: f.j, lang: .022, nm: 20 });
  for (const o of alle(mot, 'Drosselklappenstutzen')) { const u = kasten(o), r = (u.max.y - u.min.y)/2; bolzen([0, 1, 2, 3].map(i => [[-fs*.019, Math.sin(i*PI/2 + .785)*r*1.02, Math.cos(i*PI/2 + .785)*r*1.02], [-fs, 0, 0], .0075]), gold, { eltern: o, n: 'Schrauben des Drosselklappenstutzens', haelt: 'Drosselklappenstutzen', lang: .040, nm: 10 }); }
  // Lichtmaschine: zwei lange Schrauben in den Augen
  { const o = alle(mot, 'Lichtmaschine').find(o => kasten(o).max.x - kasten(o).min.x > .03); if (o) { const u = kasten(o), r = u.max.z*1.10; bolzen([[0, r], [0, -r]].map(([y, z]) => [[-fs*.030*k, y, z], [-fs, 0, 0], .012*Math.max(.7, k)]), gold, { eltern: o, n: 'Schrauben der Lichtmaschine', haelt: 'Lichtmaschine', lang: .070*k, nm: 45 }); } }
  // Getriebe an den Block
  { const o = alle(mot, 'Kupplungsglocke')[0]; if (o) bolzen(Array.from({ length: 8 }, (_, i) => { const a = i/8*2*PI + .39, r = M.R + .013; return [[fs*.0125, Math.sin(a)*r, Math.cos(a)*r + (o.userData.dz || 0)], [fs, 0, 0], .0125*Math.max(.75, k)]; }), gold, { eltern: o, n: 'Getriebeschrauben', haelt: 'Kupplungsglocke', lang: .034, nm: 60 }); const q = alle(mot, 'Getriebegehäuse')[0]; if (q) ecken(q, gold, 4, 1, 1, .010, { n: 'Getriebeschrauben', haelt: 'Getriebegehäuse', lang: .03, nm: 25 }, .10); }
  { const o = alle(mot, 'Kupplungskorb')[0]; if (o && !bike) { const u = kasten(o), r = u.max.z*.90, x = fs > 0 ? u.max.x : u.min.x; bolzen(Array.from({ length: 6 }, (_, i) => { const a = i/6*2*PI; return [[x, Math.sin(a)*r, Math.cos(a)*r], [fs, 0, 0], .009]; }), dunkel, { eltern: o, n: 'Kupplungsschrauben', haelt: 'Kupplungskorb', lang: .02, nm: 25 }); } }
  for (const o of alle(mot, 'Motorhalter')) ecken(o, gold, 4, 2, 1, .012, { n: 'Schrauben der Motorhalter', haelt: 'Motorhalter', lang: .03, nm: 45 }, .12);
  { const o = alle(mot, 'Thermostatgehäuse')[0]; if (o) { const u = kasten(o), r = u.max.z*.86; bolzen([-1, 1].map(i => [[-fs*.012, i*r, 0], [-fs, 0, 0], .008*Math.max(.75, k)]), gold, { eltern: o, n: 'Thermostatschrauben', haelt: 'Thermostatgehäuse', lang: .022, nm: 10 }); } }
  for (const o of alle(mot, 'Klopfsensor')) { const p = o.userData.mitte; if (p) bolzen([[p.p, p.d, .010]], gold, { eltern: o, n: 'Schraube des Klopfsensors', g: 'strom', haelt: 'Klopfsensor', lang: .028, nm: 20 }); }
  ecken(alle(welt, 'Motorsteuergerät')[0], gold, 4, 2, 1, .006, { n: 'Schrauben des Steuergeräts', haelt: 'Motorsteuergerät', lang: .02, nm: 5 }, .06);
  // Räder und Bremsen
  for (const o of alle(welt, 'Radlager')) { const n = bike ? 1 : 5, u = kasten(o), x = u.max.x, r = .056; o.userData.nabe = 1; if (n === 1) bolzen([[[x, 0, 0], [1, 0, 0], .024]], stahl, { eltern: o, n: 'Radmuttern', g: 'rad', haelt: 'Felge', lang: .05, nm: 100 }); }
  for (const o of alle(welt, 'Bremssattel')) { const u = kasten(o), z = u.max.z > -u.min.z ? u.min.z : u.min.z; bolzen([.22, .78].map(t => [[u.min.x - .002, u.min.y + (u.max.y - u.min.y)*t, z + (u.max.z - z)*.18], [-1, 0, 0], .012]), dunkel, { eltern: o, n: 'Bremssattelschrauben', g: 'bremse', haelt: 'Bremssattel', lang: .03, nm: 110 }); }
  // Lader
  for (const o of alle(mot, 'Lagergehäuse').concat(alle(mot, 'Kompressorgehäuse'), alle(mot, 'Übersetzungsgetriebe'))) ecken(o, gold, 4, 2, -1, .010, { n: 'Laderschrauben', haelt: o.userData.n, lang: .025, nm: 25 }, .2);
}
