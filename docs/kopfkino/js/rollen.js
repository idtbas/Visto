// Kleines Rechenzeug und die Nummern der Schallquellen, die sich alle Szenen teilen
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, GR = Math.PI / 180, diff = (a, b) => ((((a - b + 540) % 360) + 360) % 360) - 180;
export const ST = 12, FU = 13, A = 14, B2 = 15, C2 = 16, D2 = 17, E2 = 18, F2 = 19, TR = 20, UM = 24; // Quellen: Stimme, Schritte, sechs Rollen, vier für Kurzes, acht für Schleifen
