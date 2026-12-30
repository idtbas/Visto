// Was es zu einem Teil an Ausführungen gibt. Jede ist eine Handvoll Werte aus dem Baukasten; ohne Wert gilt die Serie.
// w: Serienwerte dieses Motors, e: der Motor. Eintrag: [Name, Beschreibung, Werte, Werte in den Einstellungen]
import * as E from './stromnamen.js';
const rd = (x, s = 1) => +(Math.round(x/s)*s).toFixed(3), z = (x, n = 0) => (+x).toFixed(n).replace('.', ',');
const GANG = () => [['Schräg verzahnt', 'Leise, die Zähne greifen nacheinander.', {}], ['Gerade verzahnt', 'Hält mehr aus und heult wie im Rennwagen.', { verz: 1 }]];
const SAUG = w => [['Serie', `${z(w.rohrL)} mm lang.`, {}], ['Lange Rohre', 'Mehr Kraft von unten.', { rohrL: rd(w.rohrL*1.35, 5) }], ['Kurze Rohre', 'Mehr Leistung ganz oben.', { rohrL: rd(w.rohrL*.65, 5) }], ['Großer Sammler', 'Hält Luft für hohe Drehzahlen bereit.', { plen: rd(w.plen*1.8, .1) }]], EINZEL = [['Eine Klappe für alle', 'Ein Sammler, eine Drosselklappe.', { einzel: 0 }], ['Einzelklappen', 'Hängen sofort am Gas und schnorcheln laut.', { einzel: 1 }]];
const FILTER = [['Filterkasten', 'Leise und sauber.', { filter: 0 }], ['Offener Filter', 'Faucht bei jedem Gasstoß.', { filter: 1 }], ['Nackte Trichter', 'Kein Filter, volle Lautstärke.', { filter: 2 }]];
export const AUSF = {
  ...E.AUSF,
  'Motorblock': () => [['Aluminium', 'Leicht, klingt hell.', { guss: 0 }], ['Grauguss', 'Schwer und ruhig, schluckt Schwingungen.', { guss: 1 }]],
  'Laufbuchse': w => [['Serie', `Bohrung ${z(w.bohr, 1)} mm.`, {}], ['Aufgebohrt', `${z(w.bohr + 1.5, 1)} mm, etwas mehr Hubraum.`, { bohr: rd(w.bohr + 1.5, .5) }], ['Weit aufgebohrt', `${z(w.bohr + 4, 1)} mm, dünne Wände.`, { bohr: rd(w.bohr + 4, .5) }], ['Enger', `${z(w.bohr - 4, 1)} mm.`, { bohr: rd(w.bohr - 4, .5) }]],
  'Kurbelwelle': w => [['Serie', `Hub ${z(w.hub, 1)} mm.`, {}], ['Kurzhub', 'Dreht freudig hoch, weniger Drehmoment.', { hub: rd(w.hub*.86, .5) }], ['Langhub', 'Mehr Hubraum und Kraft von unten.', { hub: rd(w.hub*1.12, .5) }], ...(w.n === 8 && w.form === 1 ? w.kroepfN === 2 ? [['Kreuzwelle', 'Das Blubbern der großen V8.', { kroepf: 4 }]] : [['Flachwelle', 'Dreht schneller, kreischt statt zu blubbern.', { kroepf: 2 }]] : [])],
  'Pleuel': w => [['Serie', `${z(w.pleuel)} mm lang.`, {}], ['Lang', 'Weniger Seitenkraft auf den Kolben, ruhiger.', { pleuel: rd(w.pleuel*1.08) }], ['Kurz', 'Reißt den Kolben schneller vom oberen Totpunkt weg.', { pleuel: rd(w.pleuel*.94) }]],
  'Kolben': w => [['Serie', `Verdichtung ${z(w.verd, 1)} : 1, ${z(w.kolben)} g.`, {}], ['Mit Mulde', 'Weniger Verdichtung, verträgt viel Ladedruck.', { verd: rd(Math.max(6.5, w.verd - 2), .1) }], ['Hochverdichtet', 'Mehr Druck, härterer Schlag, braucht guten Sprit.', { verd: rd(Math.min(16, w.verd + 1.6), .1) }], ['Rennkolben', 'Ein Drittel leichter, hoch verdichtet.', { kolben: rd(w.kolben*.68, 10), verd: rd(Math.min(16.5, w.verd + 2.2), .1) }]],
  'Kolbenringe': w => [['Serie', 'Zwei Dichtringe, ein Ölring.', {}], ['Schmal', 'Weniger Reibung.', { reib: rd(w.reib*.85, 5) }], ['Stramm', 'Dichten gut, reiben mehr.', { reib: rd(w.reib*1.25, 5) }]],
  'Schwungrad': w => [['Serie', 'Ruhiger Leerlauf.', {}], ['Erleichtert', 'Springt schneller hoch.', { schwung: rd(w.schwung*.6, .001) }], ['Renngewicht', 'Hängt gierig am Gas und schüttelt im Leerlauf.', { schwung: rd(w.schwung*.32, .001) }], ['Schwer', 'Läuft wie ein Dampfer.', { schwung: rd(w.schwung*1.7, .001) }]],
  'Zylinderkopf': w => [['Serie', `${w.ne + w.na} Ventile je Zylinder.`, {}], ...[[1, 1, 'Zweiventiler', 'Einfach und robust.'], [2, 1, 'Dreiventiler', 'Zwei hinein, eines hinaus.'], [2, 2, 'Vierventiler', 'Atmet frei bis oben hin.'], [3, 2, 'Fünfventiler', 'Aufwendig, dreht sehr hoch.']].filter(k => k[0] !== w.ne || k[1] !== w.na).map(([ne, na, n, t]) => [n, t, { ne, na }])],
  'Einlassventil': w => [['Serie', `${z(w.de, 1)} mm.`, {}], ['Größer', 'Mehr Luft bei hoher Drehzahl.', { de: rd(w.de*1.07, .2) }], ['Kleiner', 'Mehr Tempo in der Luft, zieht unten besser.', { de: rd(w.de*.90, .2) }]],
  'Auslassventil': w => [['Serie', `${z(w.da, 1)} mm.`, {}], ['Größer', 'Lässt das Abgas schneller hinaus.', { da: rd(w.da*1.08, .2) }], ['Kleiner', 'Bleibt kühler.', { da: rd(w.da*.90, .2) }]],
  'Ventilfeder': w => [['Serie', `Hält bis ${z(w.feder)}/min.`, {}], ['Doppelfeder', `Hält bis ${z(w.feder*1.18)}/min.`, { feder: rd(w.feder*1.18, 100) }], ['Rennfeder', `Hält bis ${z(w.feder*1.4)}/min.`, { feder: rd(Math.min(22000, w.feder*1.4), 100) }], ['Müde Feder', 'Lässt die Ventile früh flattern.', { feder: rd(w.feder*.78, 100) }]],
  'Nockenwelle': w => [['Serie', `${z(w.dauE)}° offen, ${z(w.le, 1)} mm Hub.`, {}], ['Zahm', 'Ruhiger Leerlauf, Kraft von unten.', { dauE: rd(w.dauE - 18, 2), dauA: rd(w.dauA - 18, 2), le: rd(w.le*.93, .1), la: rd(w.la*.93, .1) }], ['Sport', 'Wacher über der Mitte.', { dauE: rd(w.dauE + 20, 2), dauA: rd(w.dauA + 18, 2), le: rd(w.le*1.06, .1), la: rd(w.la*1.06, .1) }], ['Rennnocken', 'Schüttelt im Leerlauf, brüllt oben.', { dauE: rd(Math.min(340, w.dauE + 46), 2), dauA: rd(Math.min(336, w.dauA + 42), 2), le: rd(w.le*1.14, .1), la: rd(w.la*1.14, .1) }]],
  'Nockenwellenrad': () => [['Serie', 'Steuerzeiten nach Vorschrift.', {}], ['Verstellt auf früh', 'Einlass 8° früher: mehr Überschneidung.', { spreizE: -8 }], ['Verstellt auf spät', 'Einlass 8° später: Kraft weiter oben.', { spreizE: 8 }]],
  'Steuerkette': () => [['Kette', 'Hält ein Motorleben, rasselt leise.', { steuer: 0 }], ['Zahnriemen', 'Fast lautlos.', { steuer: 1 }], ['Stirnräder', 'Heulen wie im Rennmotor.', { steuer: 2 }]],
  'Ansaugbrücke': w => [...SAUG(w), EINZEL[1]], 'Ansaugstutzen': () => EINZEL, 'Airbox': () => EINZEL,
  'Drosselklappenstutzen': w => [['Serie', `${z(w.drossel)} mm.`, {}], ['Größer', `${z(w.drossel*1.15)} mm.`, { drossel: rd(w.drossel*1.15) }], ['Riesig', `${z(w.drossel*1.35)} mm, wie eine Schublade.`, { drossel: rd(w.drossel*1.35) }], ['Klein', `${z(w.drossel*.8)} mm, drosselt oben.`, { drossel: rd(w.drossel*.8) }]],
  'Luftfilterkasten': () => FILTER, 'Luftfilter': () => FILTER, 'Ansaugschlauch': () => FILTER,
  'Einspritzdüse': () => [['Ins Saugrohr', 'Sanft und leise.', { direkt: 0 }], ['Direkt in den Zylinder', 'Tickert und klopft später.', { direkt: 1 }]],
  'Verdichterrad': w => [['Serie', `${z(w.lRad)} mm.`, {}], ['Klein', 'Spricht sofort an.', { lRad: rd(w.lRad*.84) }], ['Groß', 'Kommt später, dann heftig.', { lRad: rd(w.lRad*1.2) }], ['Riesig', 'Lange nichts, dann alles.', { lRad: rd(w.lRad*1.45) }], ['Mehr Schaufeln', 'Höheres Pfeifen.', { lSchauf: Math.min(12, w.lSchauf + 4) }]],
  'Turbinenschnecke': w => [['Serie', `A/R ${z(w.lAR, 2)}.`, {}], ['Eng', 'Früher Druck, oben zugeschnürt.', { lAR: rd(w.lAR*.68, .05) }], ['Weit', 'Atmet oben frei.', { lAR: rd(w.lAR*1.4, .05) }]],
  'Laderwelle': () => [['Gleitlager', 'Schwimmt auf Öl.', { lLager: 0 }], ['Kugellager', 'Läuft leichter an.', { lLager: 1 }], ['Kugellager und Titanrad', 'Dreht am schnellsten hoch.', { lLager: 1, lRadM: 1 }]],
  'Druckdose des Wastegates': () => [['In den Auspuff', 'Leise.', { wg: 0 }], ['Ins Freie', 'Brüllt, sobald der Druck steht.', { wg: 1 }]],
  'Ladeluftkühler': w => [['Serie', 'Kühlt die verdichtete Luft.', {}], ['Größer', 'Kühlere Luft, mehr Kraft.', { llk: rd(w.llk*1.6, 5) }], ['Klein', 'Füllt sich schnell, wird warm.', { llk: rd(w.llk*.6, 5) }]],
  'Kupplungslamellen': w => [['Serie', `Halten ${z(w.kuppM)} Nm.`, {}], ['Verstärkt', `Halten ${z(w.kuppM*1.5)} Nm.`, { kuppM: rd(w.kuppM*1.5, 10) }], ['Sinter, trocken', 'Klappern beim Auskuppeln, halten alles.', { kuppl: 1, kuppM: rd(w.kuppM*2, 10) }]],
  'Felge': () => [['Serie', '', {}], ['Fünfspeiche', 'Aluminium.', { speichen: 5, felge: 1 }], ['Kreuzspeiche', 'Der Klassiker.', { speichen: 20, felge: 1 }], ['Zehnspeiche', 'Magnesium, sehr leicht.', { speichen: 10, felge: 2 }], ['Turbine', 'Carbon, am leichtesten.', { speichen: 24, felge: 3 }], ['Stahlscheibe', 'Schwer und unverwüstlich.', { speichen: 0, felge: 0 }]],
  'Reifen': () => [['Straße', 'Leise und haltbar.', { reifen: 0 }], ['Sport', 'Mehr Haftung.', { reifen: 1 }], ['Semislick', 'Kaum Profil.', { reifen: 2 }], ['Slick', 'Kein Profil, klebt.', { reifen: 3 }], ['Winter', 'Lamellen, weich.', { reifen: 4 }], ['Gelände', 'Grobe Stollen, laut.', { reifen: 5 }]],
  'Bremsscheibe': w => [['Serie', `${z(w.brD)} mm.`, {}], ['Gelocht', 'Summt beim Bremsen.', { brArt: 2 }], ['Geschlitzt', 'Fegt den Belag sauber.', { brArt: 3 }], ['Carbon-Keramik', 'Leicht, quietscht hoch.', { brArt: 4 }], ['Größer', `${z(w.brD*1.12)} mm.`, { brD: rd(Math.min(440, w.brD*1.12), 5) }]],
  'Bremssattel': () => [['Serienbelag', '', { brBel: 0 }], ['Sportbelag', 'Beißt früher.', { brBel: 1 }], ['Rennbelag', 'Quietscht kalt erbärmlich.', { brBel: 2 }]],
  'Krümmerrohr': (w, e) => e.kruemmer.map((k, i) => [k[0], k[1] || '', {}, { faecher: i }]),
  'Schalldämpfer': (w, e) => e.anlagen.map((a, i) => [a.name, '', {}, { anlage: i, kat: a.kat }])
};
AUSF['Zahnriemen'] = AUSF['Stirnrad'] = AUSF['Steuerkette']; AUSF['Endrohr'] = AUSF['Schalldämpfer'];
export const ausf = (n, w, e) => (AUSF[n] || (/^\d+\. Gang/.test(n) ? GANG : null))?.(w, e) || null;
export const schluessel = L => [...new Set(L.flatMap(a => Object.keys(a[2])))];
// Was sich zusätzlich an den Motor schrauben lässt: [Name, Beschreibung, wann, Wert]
export const DAZU = [
  ...E.DAZU, ...[
  ['Turbolader', 'Vom Abgas getrieben.', (w, S) => S.aufl !== 2, ['aufl', 2]], ['Schraubenkompressor', 'Druck ab Leerlauf, jault.', (w, S) => S.aufl !== 1 || w.roots, ['aufl', 1, { roots: 0 }]], ['Roots-Gebläse', 'Das Jaulen alter Dragster.', (w, S) => S.aufl !== 1 || !w.roots, ['aufl', 1, { roots: 1 }]], ['Radiallader', 'Vom Riemen getrieben, Druck wächst mit der Drehzahl.', (w, S) => S.aufl !== 3, ['aufl', 3]],
  ['Ohne Lader', 'Er saugt wieder frei.', (w, S) => S.aufl, ['aufl', 0]], ['Ausgleichswellen', 'Nehmen dem Motor das Brummen.', w => !w.ausgl, ['ausgl', 1]]
  ].map(([n, t, f, k]) => [n, t, (w, S) => w.eArt === undefined && f(w, S), k])
];
// Meterware: Leitungen von der Rolle. schl: Schlauchweiten dieses Motors
export const ROLLE = (schl, k, strom) => strom ? E.ROLLE(schl) : [
  { n: 'Batteriekabel, rot', typ: ['pol', 'oese'], r: .0068*k, farbe: '#b3151d', L: 2, f: { art: 'anlk' }, steif: .4 }, { n: 'Massekabel, schwarz', typ: ['pol', 'oese'], r: .0062*k, farbe: '#1b1d1f', L: 1.4, f: { art: 'masse' }, steif: .4 }, { n: 'Kabel mit zwei Ösen', typ: ['oese', 'oese'], r: .0042, farbe: '#b3151d', L: 1.1, f: { art: 'ladung' }, steif: .35 }, { n: 'Benzinleitung', typ: ['ben', 'ben'], r: .0052, farbe: '#202224', L: 3.2, f: { art: 'benzin' }, steif: .55 },
  ...schl.map(s => ({ n: `Schlauch, ${Math.round(s*2000)} mm`, typ: ['schlauch', 'schlauch'], s: [s, s], r: s, farbe: '#1a1b1c', L: s > .012 ? 1.1 : .9, f: { art: 'schlauch' }, steif: .8 }))
];
