// Leitungen am heißen Krümmer: Erst riecht und qualmt es, dann ist die Isolierung durch.
// Serienleitungen liegen dort, wo das Werk sie hingelegt hat, und bleiben heil. Gefährdet ist nur, was jemand selbst verlegt oder abgezogen hat
import { G as Ton } from './geraeusch.js';
const ZELLE = .026, STUFEN = [1, .93, .84, .72, .6, .48], AB = 430, zelle = (x, y, z) => Math.round(x/ZELLE)*73856093 ^ Math.round(y/ZELLE)*19349663 ^ Math.round(z/ZELLE)*83492791;

export class Hitze {
  constructor(B) { this.B = B; this.t = 0; this.wo = new Map(); }
  neu() { this.raster = null; }
  // Raster aus den Oberflächen der heißen Rohre: Zelle → wie heiß und von welchem Teil
  bauRaster() {
    const { B } = this, w = B.w, R = this.raster = new Map(), S = w.S3.heiss; w.welt.traverse(o => { const st = o.isMesh && !o.isInstancedMesh ? S.indexOf(o.material) : -1; if (st < 0 || !o.userData.teil) return; const P = o.geometry.attributes.position, m = o.matrixWorld.elements, u = B.T.get(o.userData.teil); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = zelle(m[0]*x + m[4]*y + m[8]*z + m[12], m[1]*x + m[5]*y + m[9]*z + m[13], m[2]*x + m[6]*y + m[10]*z + m[14]); if ((R.get(k)?.f || 0) < STUFEN[st]) R.set(k, { f: STUFEN[st], u }); } }); }
  selbstVerlegt(l) { return l.eigen || l.pins.size || l.st.some((s, i) => !s.fest && s.an !== l.e[i].an); }
  heissAn(x, y, z) { let b = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = this.raster.get(zelle(x + i*ZELLE, y + j*ZELLE, z + k*ZELLE)); if (q && q.f > b && !(q.u && this.B.liegt(q.u))) b = q.f; } return b; }
  bild(dt, I) { const { B, wo } = this, w = B.w, T = I ? I[117] : 293; if (B.S.zerlegt || w.zer > .02) return;
    if ((this.t += dt) > .3) { const d = this.t; this.t = 0; for (const l of w.leit.l.values()) { if (l.aus || l.durch || l.werkzeug) { wo.delete(l); continue; } if (T < AB && !l.hitze) continue; let best = 0, p = null; if (T >= AB && this.selbstVerlegt(l)) { if (!this.raster) this.bauRaster(); for (let i = 0; i <= l.n; i++) { const f = this.heissAn(l.x[3*i], l.x[3*i + 1], l.x[3*i + 2]); if (f > best) { best = f; p = i; } } } const warm = 293 + (T - 293)*best - AB, alt = l.hitze || 0; l.hitze = warm > 0 ? alt + d*warm/1100 : Math.max(0, alt - d*.12); if (warm > 0) wo.set(l, { i: p, q: Math.min(1, l.hitze*1.6) }); else wo.delete(l); if (alt < .06 && l.hitze >= .06) B.A.sage('Hier schmort etwas', l.na + ' liegt am heißen Krümmer. Zieh es weg.'); if (l.hitze >= 1) this.durch(l); } }
    for (const [l, q] of wo) { if (l.hitze < .05 || Math.random() > dt*(8 + 26*q.q)) continue; const k = 3*q.i, z = a => (Math.random() - .5)*a; w.leben.neueWolke?.([l.x[k], l.x[k + 1], l.x[k + 2] + l.r], [z(.08), z(.08), .22 + Math.random()*.22], .010 + .012*q.q, [.62, .64, .66], .16 + .34*q.q, 1.4 + Math.random(), 0, 4.5); } }
  durch(l) { const { B } = this; l.hitze = 0; this.wo.delete(l); (B.Z.durch ??= {})[l.id] = 1; Ton.funken(); B.A.sage(l.na + ' ist durchgeschmort', 'Tippe die Leitung an und nimm eine neue.'); B.nach(); }
}
