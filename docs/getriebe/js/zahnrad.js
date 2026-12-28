// Geometrie: schrägverzahnte Evolventenräder und Drehkörper um die x-Achse (Maße in mm)
import * as THREE from '../vendor/three.module.min.js';
const AL = 20*Math.PI/180, inv = a => Math.tan(a) - a, INV0 = inv(AL);

// halber Zahnwinkel eines außenverzahnten Rades am Radius r
function halb(z, m, r) { const rp = z*m/2, rb = rp*Math.cos(AL); return Math.PI/(2*z) + INV0 - (r > rb ? inv(Math.acos(rb/r)) : 0) - .02*m/rp; }

// Umriss als Folge von [Radius, Winkel, Normalenwinkel]; harte Kanten stehen doppelt
function umriss(z, m, innen) {
  const rp = z*m/2, kopf = innen ? rp - .92*m : rp + m, fuss = innen ? rp + 1.25*m : rp - 1.25*m, n = 5, P = [], tau = 2*Math.PI/z;
  const w = r => innen ? tau/2 - halb(z, m, r) : halb(z, m, r);
  for (let i = 0; i < z; i++) {
    const c = i*tau, fl = [];
    for (let k = 0; k <= n; k++) { const r = fuss + (kopf - fuss)*k/n; fl.push([r, w(r)]); }
    const nor = (k, s) => { const a = fl[Math.max(0, k-1)], b = fl[Math.min(n, k+1)], dr = b[0]-a[0], dt = (b[1]-a[1])*fl[k][0]; return s*Math.atan2(dr, -dt*1)*1; };
    const aussen = innen ? Math.PI : 0;
    // linke Flanke (Winkel −), Kopf, rechte Flanke (+), Zahngrund
    const seite = s => { for (let q = 0; q <= n; q++) { const k = s < 0 ? q : n - q, [r, h] = fl[k], a = fl[Math.max(0,k-1)], b = fl[Math.min(n,k+1)], dr = b[0]-a[0], dt = s*(b[1]-a[1])*r;
      // Tangente (dr, dt) → Normale nach außen vom Zahnfleisch weg
      let nr = -dt, nt = dr; const l = Math.hypot(nr, nt)||1; nr/=l; nt/=l; if (nt*s < 0) { nr=-nr; nt=-nt; } P.push([r, c + s*h, nr, nt]); } };
    seite(-1);
    P.push([kopf, c - fl[n][1], innen ? -1 : 1, 0]); P.push([kopf, c + fl[n][1], innen ? -1 : 1, 0]);
    seite(1);
    P.push([fuss, c + fl[0][1], innen ? -1 : 1, 0]); P.push([fuss, c + tau - fl[0][1], innen ? -1 : 1, 0]);
  }
  return P;
}
/** o: {z, m, b, beta (Schrägung mit Vorzeichen, rad), innen, bohr (Radius Bohrung bzw. Außenradius), xs} */
export function zahnrad(o) {
  const { z, m, b, beta = 0, innen = false, bohr, xs = 6 } = o, P = umriss(z, m, innen), n = P.length, rp = z*m/2, pos = [], nor = [], idx = [], tief = [], dreh = b*Math.tan(beta)/rp;
  const v = (x, r, a, nr, nt, nx) => { const c = Math.cos(a), s = Math.sin(a), l = Math.hypot(nr, nt, nx)||1; pos.push(x, r*c, r*s); nor.push(nx/l, (nr*c - nt*s)/l, (nr*s + nt*c)/l); const h = (innen ? rp - r : r - rp)/m; tief.push(nx > .5 || nx < -.5 ? 1 : Math.min(1, Math.max(.32, .74 + .3*h))); return pos.length/3 - 1; };
  for (let j = 0; j <= xs; j++) { const u = j/xs, x = (u - .5)*b; for (const [r, a, nr, nt] of P) v(x, r, a + dreh*(u - .5), nr, nt, -nt*Math.tan(beta)*r/rp); }
  for (let j = 0; j < xs; j++) for (let i = 0; i < n; i++) { const i2 = (i+1) % n, a = j*n+i, c = j*n+i2, d = a+n, e = c+n; innen ? idx.push(a, d, c, c, d, e) : idx.push(a, c, d, c, e, d); }
  // Stirnflächen
  for (const [u, s] of [[0,-1],[1,1]]) {
    const x = (u - .5)*b, st = pos.length/3; for (const [r, a] of P) { const w = a + dreh*(u - .5); v(x, r, w, 0, 0, s); v(x, bohr, w, 0, 0, s); }
    for (let i = 0; i < n; i++) { const i2 = (i+1) % n, a = st+2*i, c = st+2*i2; (s > 0) === innen ? idx.push(a, a+1, c, c, a+1, c+1) : idx.push(a, c, a+1, c, c+1, a+1); }
  }
  // Bohrung bzw. Außenmantel
  const seg = 96, st = pos.length/3, sg = innen ? 1 : -1;
  for (let i = 0; i <= seg; i++) { const a = i/seg*2*Math.PI; v(-b/2, bohr, a, sg, 0, 0); v(b/2, bohr, a, sg, 0, 0); }
  for (let i = 0; i < seg; i++) { const a = st+2*i; sg < 0 ? idx.push(a, a+1, a+2, a+2, a+1, a+3) : idx.push(a, a+2, a+1, a+2, a+3, a+1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tief', new THREE.Float32BufferAttribute(tief, 1)); g.setIndex(idx);
  return g;
}

/** Drehkörper aus geschlossenem Profil [[x,r,welle?],…]. welle: Riffelung (mm) mit n Zähnen, wie bei gezogenen Lamellenträgern */
export function drehkoerper(teile, seg = 144) {
  const pos = [], nor = [], idx = [], loch = [], uv = [];
  for (const t of teile) {
    const p = t.p, m = p.length; let fl = 0; for (let i = 0; i < m; i++) { const a = p[i], b = p[(i+1)%m]; fl += a[0]*b[1] - b[0]*a[1]; }
    const dir = fl > 0 ? 1 : -1, zr = t.n || 0, L = t.loch || [0,0,0], sg = zr ? zr*8 : (t.seg || seg);
    const rad = (q, a) => { if (!q[2]) return q[1]; const u = (a*zr/(2*Math.PI)) % 1, h = u < .5 ? 1 : -1, k = Math.min(1, Math.min(Math.abs(u - (u < .25 ? 0 : u < .75 ? .5 : 1)))/.07); return q[1] + q[2]*h*k; };
    for (let i = 0; i < m; i++) {
      const A = p[i], B = p[(i+1)%m], dx = B[0]-A[0], dr = B[1]-A[1], l = Math.hypot(dx, dr); if (l < 1e-6) continue;
      const nx = dir*dr/l, nr = -dir*dx/l, st = pos.length/3, wellig = A[2] || B[2], glattA = t.glatt;
      let nA = [nx, nr], nB = [nx, nr];
      if (glattA) { // runde Schalen: Normalen über benachbarte Kanten mitteln
        const avg = (a, b, c) => { const e = [b[0]-a[0], b[1]-a[1]], f = [c[0]-b[0], c[1]-b[1]], le = Math.hypot(...e)||1, lf = Math.hypot(...f)||1; const c1 = (e[0]*f[0]+e[1]*f[1])/(le*lf); if (c1 < .82) return null; const q = [dir*(e[1]/le+f[1]/lf), -dir*(e[0]/le+f[0]/lf)], lq = Math.hypot(...q); return [q[0]/lq, q[1]/lq]; };
        nA = avg(p[(i-1+m)%m], A, B) || nA; nB = avg(A, B, p[(i+2)%m]) || nB;
      }
      for (let j = 0; j <= sg; j++) {
        const a = j/sg*2*Math.PI, c = Math.cos(a), s = Math.sin(a);
        for (const [Q, N] of [[A, nA],[B, nB]]) {
          const r = rad(Q, a); let nt = 0; if (wellig) { const h = .5*Math.PI/sg; nt = -(rad(Q, a+h) - rad(Q, a-h))/(2*h*r)*Math.sign(N[1]||1)*Math.abs(N[1]); }
          const ln = Math.hypot(N[0], N[1], nt); pos.push(Q[0], r*c, r*s); nor.push(N[0]/ln, (N[1]*c - nt*s)/ln, (N[1]*s + nt*c)/ln); loch.push(...L); uv.push(j/sg, (Q === A ? 0 : l)/40);
        }
      }
      for (let j = 0; j < sg; j++) { const a = st + 2*j; dir > 0 ? idx.push(a, a+1, a+2, a+2, a+1, a+3) : idx.push(a, a+2, a+1, a+2, a+3, a+1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('loch', new THREE.Float32BufferAttribute(loch, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Schnittfläche zu einem Profil, in der Ebene z = 0 (wird später um x gedreht) */
export function schnitt(teile, farbe) {
  const pos = [], idx = [], f = [];
  for (const t of teile) {
    const v = t.p.map(q => new THREE.Vector2(q[0], q[1])), tri = THREE.ShapeUtils.triangulateShape(THREE.ShapeUtils.isClockWise(v) ? v.reverse() : v, []), st = pos.length/3;
    for (const q of v) { pos.push(q.x, q.y, 0); f.push(t.f ?? farbe); } for (const d of tri) idx.push(st+d[0], st+d[1], st+d[2]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('farbe', new THREE.Float32BufferAttribute(f, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function verbinde(gs) { // gleiche Attribute zusammenlegen
  const n = Object.keys(gs[0].attributes), g = new THREE.BufferGeometry(); let o = 0; const idx = [];
  for (const a of n) { const s = gs[0].attributes[a].itemSize, arr = new Float32Array(gs.reduce((x, q) => x + q.attributes[a].array.length, 0)); let k = 0; for (const q of gs) { arr.set(q.attributes[a].array, k); k += q.attributes[a].array.length; } g.setAttribute(a, new THREE.BufferAttribute(arr, s)); }
  for (const q of gs) { for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; } g.setIndex(idx); return g;
}
