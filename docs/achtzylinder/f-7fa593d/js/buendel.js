// Sammelt alle Netze eines Werkstoffs in einem Zeichenaufruf. Die einzelnen Netze bleiben im Szenenbaum und führen Bewegung, Sichtbarkeit und Antippen;
// gezeichnet wird nur das Bündel. So kosten hunderte Teile den Browser kaum mehr als ein paar Dutzend
import * as D from '../lib/three.module.min.js';
const EBENE = 1; // Ebene der Einzelnetze: für den Tippstrahl da, für die Kamera nicht
const gleich = new WeakMap();
function form(g) { // jedes Netz im Bündel braucht dieselben Felder: Ort, Normale, Textur und Reihenfolge
  let r = gleich.get(g); if (r) return r; const p = g.attributes.position, n = p.count, voll = g.index && g.attributes.normal && g.attributes.uv && g.attributes.bearb && Object.keys(g.attributes).length === 4; if (voll && !g.groups.length) r = g; else { r = new D.BufferGeometry(); r.setAttribute('position', p); if (!g.attributes.normal) g.computeVertexNormals(); r.setAttribute('normal', g.attributes.normal); r.setAttribute('uv', g.attributes.uv || new D.BufferAttribute(new Float32Array(2*n), 2)); r.setAttribute('bearb', g.attributes.bearb || new D.BufferAttribute(new Float32Array(n), 1)); if (g.index) r.setIndex(g.index); else { const i = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); for (let k = 0; k < n; k++) i[k] = k; r.setIndex(new D.BufferAttribute(i, 1)); } } gleich.set(g, r); return r; }
export class Buendel {
  constructor(szene) { this.szene = szene; this.b = []; this.zweit = new Map(); }
  weg() { for (const q of this.b) { q.m.removeFromParent(); q.m.dispose(); } this.b = []; }
  // Schlüssel: was denselben Werkstoff hat und ihn auch gemeinsam wechselt (Gehäuse werden zu Glas)
  static schluessel(o) { const u = o.userData; return u.huelle ? 'h ' + u.huelle + (u.fest ? ' fest' : '') : o.material.uuid; }
  baue(welt) {
    this.weg(); const m = new Map(); this.welt = welt; welt.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh || o.userData.geist || Array.isArray(o.material)) { this.eigen(o); return; } const k = Buendel.schluessel(o); if (!m.has(k)) m.set(k, []); m.get(k).push(o); });
    for (const [k, l] of m) this.neu(k, l); }
  // Ein Werkstoff, der im Bündel steckt, bekommt für alles andere einen Zwilling: Sonst baut der Zeichner in jedem Bild das Programm um
  eigen(o) { const a = o.material; if (!a?.isMeshStandardMaterial || a.userData.zwilling || !a.name || o.userData.geist) return; let z = this.zweit.get(a); if (!z) { this.zweit.set(a, z = a.clone()); z.userData.zwilling = 1; } o.material = z; }
  neu(k, l) { let v = 0, i = 0; const G = new Map(); for (const o of l) for (const w of [o.geometry, o.userData.gl]) { const g = w && form(w); if (g) if (!G.has(g)) { G.set(g, 0); v += g.attributes.position.count; i += g.index.count; } } const m = new D.BatchedMesh(l.length, v, i, l[0].material); m.sortObjects = false; m.frustumCulled = false; m.raycast = () => {}; m.userData.geist = 1; m.matrixAutoUpdate = false; for (const g of G.keys()) G.set(g, m.addGeometry(g));
    const q = { k, m, l, s: new Uint8Array(l.length).fill(1), alt: new Float32Array(16*l.length).fill(9e9) }; q.zwei = []; l.forEach((o, j) => { m.addInstance(G.get(form(o.geometry))); o.layers.set(EBENE); if (o.userData.gl) q.zwei.push([j, G.get(form(o.geometry)), G.get(form(o.userData.gl))]); }); this.szene.add(m); this.b.push(q); this.stoff(q); }
  stoff(q) { const o = q.l[0]; q.m.material = o.material; q.m.castShadow = o.castShadow; q.m.receiveShadow = o.receiveShadow && !o.material.transparent; /* auf Glas sieht man keinen Schatten, die 16 Proben je Bildpunkt spart es */ q.m.renderOrder = o.renderOrder; q.m.sortObjects = o.material.transparent; for (const [j, a, b] of q.zwei) q.m.setGeometryIdAt(j, this.glas ? b : a); }
  stoffe() { for (const q of this.b) this.stoff(q); }
  // Vor jedem Bild: Was sich bewegt hat oder anders sichtbar ist, wandert ins Bündel. Liefert, ob sich etwas getan hat
  folge() { let neu = false; const nr = this.runde = (this.runde || 0) + 1, sicht = o => { if (o === this.welt || !o) return !o || o.visible; const u = o.userData; if (u.sr !== nr) { u.sr = nr; u.sv = o.visible && !u.fort && sicht(o.parent); } return u.sv; }; // sr, sv: Merkzettel, damit jeder Ast nur einmal geprüft wird
    for (const { m, l, s, alt } of this.b) { let da = 0; for (let j = 0; j < l.length; j++) { const o = l[j], w = o.userData.vs, v = o.userData.hv === 0 ? 0 : w !== undefined ? w : sicht(o) ? 1 : 0; if (v !== s[j]) { s[j] = v; m.setVisibleAt(j, !!v); neu = true; } if (!v) continue; da = 1; const e = o.matrixWorld.elements, a = 16*j; let x = false; for (let k = 0; k < 16; k++) if (e[k] !== alt[a + k]) { const f = Math.fround(e[k]); if (f !== alt[a + k]) { alt[a + k] = f; x = true; } } if (x) { m.setMatrixAt(j, o.matrixWorld); neu = true; } } m.visible = !!da; }
    return neu; }
}
export { EBENE };
