// Flüssigkeiten in ihren Behältern: Pegel nach echtem Volumen, die Oberfläche kippt und schwappt mit der Fahrt
import * as D from '../lib/three.module.min.js';
const kl = (x, a, b) => Math.min(b, Math.max(a, x));
export const FARBE = { benzin: ['#e8c860', '#f3dc8a'], oel: ['#b87410', '#d99a24'], altoel: ['#2a1a0c', '#3d2712'], wasser: ['#d8527e', '#f08cae'] }; // Kühlmittel ist rosa eingefärbt, damit man Lecks findet
export class Fluessig {
  // schnitt(z): [x0, x1, y0, y1] des Behälters in Höhe z, rund: Querschnitt ist ein Kreis; geo: Innenraum als Körper
  constructor(eltern, { schnitt, z0, z1, geo, art, rund, voll = 1, g, n }) {
    this.schnitt = schnitt; this.z0 = z0; this.z1 = z1; const N = 48, V = [0]; for (let i = 0; i < N; i++) { const [a, b, c, d] = schnitt(z0 + (z1 - z0)*(i + .5)/N); V.push(V[i] + (b - a)*(d - c)*(rund ? Math.PI/4 : 1)); } this.V = V.map(v => v/V[N]*(1/voll)); this.N = N; this.liter = V[N]*(z1 - z0)/N*1e3*voll; // voll: welcher Teil des Behälters bei „voll“ gefüllt ist
    this.ebene = new D.Plane(new D.Vector3(0, 0, -1), 0); const [f, o] = FARBE[art]; this.m = new D.MeshStandardMaterial({ color: f, metalness: 0, roughness: .12, transparent: true, opacity: art === 'benzin' ? .46 : art === 'oel' ? .74 : .55, side: D.DoubleSide, forceSinglePass: true, clippingPlanes: [this.ebene], depthWrite: false, envMapIntensity: .8 }); this.mo = new D.MeshStandardMaterial({ color: o, metalness: .15, roughness: .04, transparent: true, opacity: art === 'oel' ? .93 : .74, side: D.DoubleSide, forceSinglePass: true, envMapIntensity: 1.5 });
    const k = this.k = new D.Mesh(geo, this.m); k.renderOrder = 1; k.userData.geist = 1; if (g) k.userData.g = g; if (n) k.userData.n = n; eltern.add(k); this.sp = new D.Group(); eltern.add(this.sp); const s = this.s = new D.Mesh(rund ? new D.CircleGeometry(.5, 40) : new D.PlaneGeometry(1, 1), this.mo); s.renderOrder = 2; s.userData.geist = 1; if (n) s.userData.n = n; this.sp.add(s); this.eltern = eltern; this.kipp = [0, 0]; this.v = [0, 0]; this.f = -1; this.alt = -1;
  }
  hoehe(f) { f = kl(f, 0, this.V[this.N]); let i = 0; while (i < this.N - 1 && this.V[i + 1] < f) i++; const d = this.V[i + 1] - this.V[i] || 1; return this.z0 + (this.z1 - this.z0)*(i + kl((f - this.V[i])/d, 0, 1))/this.N; }
  setze(f, dt, ax = 0, ay = 0, zittern = 0) { if (this.aus) { this.k.visible = this.s.visible = false; return false; } // f: Füllung 0 bis 1 (mehr ist überfüllt), ax, ay: Beschleunigung im Rahmen des Behälters in m/s²
    this.f = this.f < 0 ? f : this.f + (f - this.f)*Math.min(1, dt*8); const h = this.hoehe(this.f), da = this.f > .002; this.k.visible = this.s.visible = da; if (!da) return false; for (let i = 0; i < 2; i++) { const z = kl((i ? ay : ax)/9.81, -.45, .45)*.6; this.v[i] += ((z - this.kipp[i])*90 - this.v[i]*5)*Math.min(dt, .03); this.kipp[i] += this.v[i]*Math.min(dt, .03); }
    const [kx, ky] = this.kipp, [x0, x1, y0, y1] = this.schnitt(h - 1e-4), t = performance.now()*.001, zx = zittern*Math.sin(t*41)*.004, zy = zittern*Math.sin(t*53 + 1)*.004; this.sp.position.set((x0 + x1)/2, (y0 + y1)/2, h); this.sp.rotation.set(-(ky + zy), kx + zx, 0, 'XYZ'); this.s.scale.set((x1 - x0)*.985, (y1 - y0)*.985, 1);
    this.eltern.updateWorldMatrix(true, false); this.sp.updateMatrixWorld(); this.ebene.normal.set(0, 0, -1).transformDirection(this.sp.matrixWorld); const p = this.p ??= new D.Vector3(); p.setFromMatrixPosition(this.sp.matrixWorld); this.ebene.constant = -this.ebene.normal.dot(p); const neu = Math.abs(this.alt - this.f) > 1e-4 || Math.abs(this.v[0]) + Math.abs(this.v[1]) > .002; this.alt = this.f; return neu;
  }
  weg() { this.m.dispose(); this.mo.dispose(); }
}
