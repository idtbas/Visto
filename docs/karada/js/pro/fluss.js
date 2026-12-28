// Ablauf einer fliessenden Verwandlung an einem Darsteller (nur Windows-Programm). Aus „von a nach b, Anteil s“ wird zu jedem Zeitpunkt derselbe Zustand, auch wenn man rueckwaerts durch den Film faehrt.
// Reihenfolge: erst Koerper, Gesicht und Haare. Traegt die neue Form andere Kleidung, wandert danach eine Lichtkante den Koerper hinauf: darunter sitzt schon das Neue, darueber noch das Alte.
import * as THREE from '../three.module.min.js';
import { Morph } from './morph.js';
import { fliess } from '../wandel.js';
import { TOPS } from '../wear.js';
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TRACHT = ['top', 'bottom', 'waistw', 'over', 'shoes', 'gh', 'gf', 'gb', 'gt', 'gw', 'gwp', 'patT', 'patB', 'cTop', 'cTop2', 'cBottom', 'cBottom2', 'cWaist', 'cWaist2', 'cOver', 'cOver2', 'cShoe', 'cGh', 'cGh2', 'cGf', 'cGf2', 'cGb', 'cGb2', 'cGt', 'cGt2', 'cGw', 'cGw2', 'cPatT', 'cPatB', 'patW', 'cPatW', 'cTie', 'rockL', 'weit'], ZUBEHOER = /^(gh|gf|gb|gt|gw|gwp|cG.*)$/;
/** Arten der Verwandlung. welle: wo sie beginnt; breit: wie lange ein einzelner Punkt braucht; kleid: ab welchem Anteil die Kleidung wechselt; schub: ruckweise im Herzschlag */
export const ARTEN = {
  magisch: { l: 'Magisch', s: 'Ein Lichtband läuft von den Fingerspitzen über den Körper', welle: 'haende', breit: .60, haar: [.22, 1], kleid: .78 },
  genetisch: { l: 'Genetisch', s: 'In Schüben mit dem Herzschlag, von innen nach außen', welle: 'folge', breit: .42, haar: [.34, 1], kleid: .84, schub: 1 },
  spiegel: { l: 'Spiegel', s: 'Zuerst das Spiegelbild, dann das Gesicht, dann der Rest', welle: 'kopf', breit: .60, haar: [.06, .80], kleid: .80 },
  schlaf: { l: 'Über Nacht', s: 'Ruhig und gleichmäßig, im Schlaf', welle: 'gleich', breit: .9, haar: [.10, 1], kleid: .9 },
  tausch: { l: 'Körpertausch', s: 'Zwei Menschen werden gleichzeitig zum jeweils anderen, jeder in seiner eigenen Kleidung', welle: 'herz', breit: .60, haar: [.10, .95], kleid: .85, ab: .26, paar: 1 },
  seelen: { l: 'Seelentausch', s: 'Die Körper bleiben, zwei Lichter wechseln die Seiten: Jeder wacht im Körper des anderen auf', welle: 'herz', breit: .60, haar: [0, 1], kleid: 1, paar: 1, nurlicht: 1 },
};
export const artVon = (k) => (ARTEN[k] ? k : 'magisch');
/** Verlauf ueber die Zeit: magisch gleitet, genetisch kommt in Schueben (Vorstoss, kurzes Nachgeben, Pause) */
export const SCHUB = [0, .16, .34, .52, .71, .88]; const HUB = [.09, .16, .22, .24, .18, .11];
export function verlauf(art, u) { u = cl(u); if (ARTEN[art]?.ab) u = cl((u - ARTEN[art].ab) / (1 - ARTEN[art].ab)); if (!ARTEN[art]?.schub) return ss(0, 1, u) * .55 + u * .45; let v = 0; for (let i = 0; i < SCHUB.length; i++) { const x = (u - SCHUB[i]) / .15; if (x <= 0) continue; const e = 1 - Math.exp(-4.6 * Math.min(1, x)) * Math.cos(Math.min(1, x) * 5.2); v += HUB[i] * (x >= 1 ? 1 : e / (1 - Math.exp(-4.6) * Math.cos(5.2))); } return cl(v); }
/** Staerke des Herzschlags zur Zeit u: fuer Zittern, Licht und Ton */
export const puls = (u) => { let v = 0; for (const a of SCHUB) { const x = u - a; if (x > -.012 && x < .16) v = Math.max(v, x < 0 ? 1 + x / .012 : Math.exp(-x * 26) + .55 * Math.exp(-((x - .055) ** 2) * 5200)); } return cl(v); };
export const gleicheTracht = (a, b) => ['top', 'bottom', 'waistw', 'over', 'shoes', 'cTop', 'cBottom'].every((k) => (a[k] ?? '') === (b[k] ?? '')) || (a.top === 'ohne' || !TOPS[a.top]) && b.base === 'f' && b.top === 'shirt' && ['bottom', 'waistw', 'over', 'shoes', 'cBottom'].every((k) => (a[k] ?? '') === (b[k] ?? ''));

export class Fluss {
  constructor(d) { this.d = d; this.f = d.f; this.M = null; this.key = ''; this.alt = null; }
  get an() { return !!this.M; }
  /** a und b: fertige Figurenwerte; s: Anteil 0 bis 1 ueber die ganze Dauer. id: Kennung des Paars. false = Koerper oder Frisur noch nicht geladen */
  stelle(a, b, s, art, id, schnitt) {
    const f = this.f, A = ARTEN[artVon(art)]; if (!f.ready) return false; if (!this.M || this.key !== id) { this.raus(); if (f.base !== a.base || f.hairName !== a.hair || this.d.key !== JSON.stringify(a)) if (!this.d.wird(a)) return false; const M = Morph.neu(f, a, b, schnitt); if (!M) return false; this.M = M; this.key = id; f.mo = M; this.a = a; this.b = b; this.gleich = gleicheTracht(a, b); }
    const M = this.M, k = this.gleich ? s : cl(s / A.kleid), g = this.gleich ? 0 : cl((s - A.kleid) / (1 - A.kleid)), h = ss(0, 1, cl((k - A.haar[0]) / (A.haar[1] - A.haar[0]))) * .5 + cl((k - A.haar[0]) / (A.haar[1] - A.haar[0])) * .5; this.s = s; this.k = k; this.g = g;
    M.setze(f, k, A.welle, A.breit); M.haare(f, h); let p = fliess(a, b, M.g, M.sK, h); f.mo = M;
    if (g > 0) { if (!this.alt) { this.M.passt = false; f.p = p; f.apply(p, false); this.merke(); } const mitte = g > .55; p = { ...p }; for (const q of TRACHT) if (q in b && (mitte || !ZUBEHOER.test(q))) p[q] = b[q]; M.passt = true; M.kl = {}; this.kante(g); } else if (this.alt) this.vergiss();
    f.p = p; f.apply(p, false); this.d.key = ''; this.d.fxq = null; this.d.rotB = f.m.face.uniforms.uBlush.value; this.d.seg = this.d.seg; return true;
  }
  /** Abdruck der alten Kleidung: gleiche Knochen, eigene Farben */
  merke() {
    const f = this.f, u = f.U, front = { value: new THREE.Vector4(0, -1, 1, 0) }, mat = new Map(), M = [], stoff = new Set([...['skin', 'top', 'bottom', 'belt', 'scarf', 'collar', 'neck', 'waist', 'shoe', 'kt', 'kb'].flatMap((k) => [f.m[k], f.o[k]])]), kopie = (m) => { let n = mat.get(m); if (n) return n; const w = { ...m.uniforms }; for (const k in w) if (w[k] !== u[k] || /^(uTopOn|uTA|uTB|uBotOn|uBA|uShoe|uNeck|uRand|uNA)$/.test(k)) { const v = w[k].value; w[k] = { value: Array.isArray(v) ? v.map((x) => x?.clone?.() ?? x) : v?.isTexture ? v : v?.clone?.() ?? v }; } w.uFront = front; n = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: { ...m.defines }, side: m.side, uniforms: w, extensions: { ...m.extensions }, transparent: m.transparent, depthWrite: m.depthWrite }); mat.set(m, n); return n; };
    for (const m of f.meshes) if (m.visible && stoff.has(m.material)) { const haut = m.material === f.m.skin || m.material === f.o.skin; let g; if (haut) { /* Haut: dieselben Punkte, aber verdeckt wird, was unter der alten Kleidung liegt */ g = new THREE.BufferGeometry(); for (const k in m.geometry.attributes) g.setAttribute(k, m.geometry.attributes[k]); g.setIndex(m.geometry.index); } else g = m.geometry.clone(); const n = new THREE.SkinnedMesh(g, kopie(m.material)); n.frustumCulled = false; n.renderOrder = m.renderOrder; n.bind(f.skel, new THREE.Matrix4()); n.layers.mask = m.layers.mask; n.userData = { ...m.userData, alt: 1 }; f.root.add(n); M.push(n); }
    for (const c of Object.values(f.phys.sheets)) for (const m of c.m) if (m.isMesh) { const n = new THREE.Mesh(m.geometry.clone(), kopie(m.material)); n.frustumCulled = false; n.renderOrder = m.renderOrder; n.layers.mask = m.layers.mask; n.userData = { ...m.userData, alt: 1 }; n.matrixAutoUpdate = m.matrixAutoUpdate; n.position.copy(m.position); n.quaternion.copy(m.quaternion); n.scale.copy(m.scale); m.parent?.add(n); M.push(n); }
    this.alt = { M, front, mat: [...mat.values()] };
  }
  /** Hoehe der Lichtkante: von den Schuhen bis ueber die Schultern */
  kante(g) { const f = this.f, y0 = this.d.g.getWorldPosition(V0).y + f.root.position.y, y = y0 + f.height * (-.03 + .95 * ss(0, 1, g)), z = Math.min(1, g * 8, (1 - g) * 8); f.U.uFront.value.set(y, 1, z, 0); this.alt.front.value.set(y, -1, z, 0); this.hoehe = y; }
  vergiss() { if (!this.alt) return; for (const m of this.alt.M) { m.removeFromParent(); m.geometry.dispose(); } for (const m of this.alt.mat) m.dispose(); this.alt = null; this.f.U.uFront.value.set(0, 0, 0, 0); if (this.M) { this.M.passt = false; this.M.kl = {}; } }
  /** Verwandlung verlassen. neu: die neue Frisur bleibt (Ende), sonst die alte */
  raus(neu) { if (!this.M) return; this.vergiss(); this.M.ende(this.f, neu); this.f.mo = null; this.M = null; this.key = ''; this.d.key = ''; this.f.bodyKey = ''; }
  /** Endzustand mit eigener Kleidung: jetzt erst das echte Netz der neuen Figur. Haar und Haltung laufen weiter */
  fertig(b) { if (this.M) { const an = !!this.M.h2, H = this.f.hair; this.raus(true); if (!this.d.wird(b)) return false; if (an && this.f.hair === H) { H.fresh = false; } return true; } return this.d.wird(b); }
}
const V0 = new THREE.Vector3();
