// Alle Kennwerte in SI-Einheiten. Woher ein Wert stammt, steht dahinter:
//   [V] veröffentlicht (Quelle in README.md)   [R] daraus gerechnet   [A] eigene Auslegung/Annahme

// Knoten: jede Welle, die sich eigenständig drehen kann
export const K = { MOT:0, TUR:1, LEIT:2, AN:3, AB:4, S12:5, R1:6, C1R4:7, R2S3:8, C3:9, R3S4:10, DV:11, DH:12, RV:13, RH:14 };
export const NK = 15;

// Kraftschlüssige Glieder (können haften oder gleiten)
export const F = { A:0, B:1, C:2, D:3, E:4, WK:5, FREI:6, PARK:7, BV:8, BH:9, SPERRE:10 };
export const NF = 11;

export const WELLEN = [
  { k:K.AN,   id:'an',   name:'Antriebswelle, Träger 2' },
  { k:K.S12,  id:'s12',  name:'Sonnen 1 und 2' },
  { k:K.R1,   id:'r1',   name:'Hohlrad 1' },
  { k:K.C1R4, id:'c1r4', name:'Träger 1, Hohlrad 4' },
  { k:K.R2S3, id:'r2s3', name:'Hohlrad 2, Sonne 3' },
  { k:K.C3,   id:'c3',   name:'Träger 3' },
  { k:K.R3S4, id:'r3s4', name:'Hohlrad 3, Sonne 4' },
  { k:K.AB,   id:'ab',   name:'Träger 4, Abtrieb' },
];

// Radsätze. Zähnezahlen Sonne/Hohlrad: Schema des 8HP [V], Planeten folgen daraus [R].
// Modul, Breite und Planetenzahl sind Auslegung [A]; die Montagebedingung (S+R)/N ist ganzzahlig.
export const SATZ = [
  { nr:1, S:48, R:96,  N:4, m:1.70e-3, b:.022, ks:K.S12,  kr:K.R1,   kc:K.C1R4 },
  { nr:2, S:48, R:96,  N:4, m:1.70e-3, b:.024, ks:K.S12,  kr:K.R2S3, kc:K.AN   },
  { nr:3, S:69, R:111, N:4, m:1.40e-3, b:.024, ks:K.R2S3, kr:K.R3S4, kc:K.C3   },
  { nr:4, S:28, R:104, N:4, m:1.60e-3, b:.030, ks:K.R3S4, kr:K.C1R4, kc:K.AB   },
].map(s => ({ ...s, P:(s.R - s.S) / 2, rs:s.S*s.m/2, rr:s.R*s.m/2, a:(s.S + s.R)*s.m/4 }));

// Schaltlogik: welche drei Glieder je Gang geschlossen sind [V]
export const GANG = {
  '-1':['A','B','D'], 0:['A','B'],
  1:['A','B','C'], 2:['A','B','E'], 3:['B','C','E'], 4:['B','D','E'],
  5:['B','C','D'], 6:['C','D','E'], 7:['A','C','D'], 8:['A','D','E'],
};
export const I_SOLL = { '-1':-3.317, 1:4.714, 2:3.143, 3:2.106, 4:1.667, 5:1.285, 6:1.000, 7:.839, 8:.667 }; // [V] zum Vergleich

// Lamellenpakete [A]: z Reibflächen, mittlerer Radius r, Kolbenfläche Ak, Lüftspiel hub, Federkraft beim Anlegen
export const PAKET = {
  A:{ z:10, r:.074, ri:.062, ra:.086, Ak:.0092, hub:1.9e-3, F0:900,  k:2.2e5, mSt:1.05 },
  B:{ z:10, r:.103, ri:.094, ra:.112, Ak:.0105, hub:1.7e-3, F0:950,  k:2.4e5, mSt:1.10 },
  C:{ z:12, r:.068, ri:.054, ra:.082, Ak:.0088, hub:2.1e-3, F0:900,  k:2.1e5, mSt:1.15 },
  D:{ z:12, r:.074, ri:.060, ra:.089, Ak:.0092, hub:2.1e-3, F0:900,  k:2.1e5, mSt:1.25 },
  E:{ z:10, r:.068, ri:.054, ra:.082, Ak:.0086, hub:1.9e-3, F0:880,  k:2.1e5, mSt:.95  },
  WK:{ z:4, r:.098, ri:.088, ra:.110, Ak:.0200, hub:1.0e-3, F0:400,  k:1.0e5, mSt:1.10 },
};

// Drehmomentwandler: Hrovat/Tobler-Modell, Parametersatz einer Pkw-Baugröße [V],
// geometrisch auf etwa 265 mm hochskaliert [R], Trägheiten [A]
export const WANDLER = {
  skala:1.24, rho0:840, Lf:.2594, A:.0107, Rp:.0991, Rt:.0735, Rs:.0665,
  ap:16.21, at:-53.14, as:55.62, ap1:-40.7, at1:59.19, as1:60.36,
  Cp:1.011, Ct:1.8, Cs:.773, f:.197, Jp:.125, Jt:.045, Js:.008,
  // Turbinen-Torsionsdämpfer, zweistufig [A]
  k1:1450, k2:3400, knick:.17, d:7, reib:7,
};

// Trägheiten der Getriebewellen ohne Planeten, aus der Geometrie des 3D-Modells geschätzt [A]
export const J = {
  mot:.165, tur:.012, an:.0065, ab:.0085, s12:.0060, r1:.0075, c1r4:.0310, r2s3:.0125, c3:.0180, r3s4:.0165,
  dv:.05, dh:.06, rv:2.5, rh:2.5,
};

// Motor: V6-Turbo 3.0 l, 260 kW / 500 Nm, Bohrung, Hub, Verdichtung [V]; Pleuel, Massen, Reibung [A]
export const MOTOR = {
  B:.0845, H:.089, eps:11.2, l:.155, z:6, mosz:.52,
  voll:[[600,190],[800,250],[1000,340],[1200,440],[1370,500],[4500,500],[5000,491],[5400,460],[6400,388],[6800,340],[7200,250]],
  nLeer:680, nMax:6800,
};

// Fahrzeug: Limousine mit Allrad [V: Testgewicht, cw, Stirnfläche, Radstand, Reifen, Achsübersetzung], sonst [A]
export const AUTO = {
  m:1750, cwA:.29*2.20, rho:1.204, r:.3205, iA:2.848, L:2.825, h:.54, vorn:.55,
  cr0:.0098, cr2:1.6e-7, kv:9200, kh:11500, dv:120, dh:150, tV:.40, relax:.45,
  Bmax:6900, bv:.66, zusatzrot:0,
};

export const TEMP = { oel:80, umg:20 };
