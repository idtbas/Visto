// Bühne: heller, leerer Raum, Licht, Kamera. Setzt die Bewegung der AirPods in Bewegung des Kopfes um.
import * as T from './three.js'; import { Kopf, studio, cl, ss, mix, FUSS } from './figur.js'; import { qv, qi } from './sinne.js';
const Q = T.Quaternion, V3 = T.Vector3, EINS = new Q();
export class Buehne {
  constructor(cv) {
    const r = (this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02; r.setClearColor(0, 0); const s = (this.s = new T.Scene()); s.environment = studio(r); s.environmentIntensity = .72;
    const k = (this.licht = new T.DirectionalLight('#ffffff', 2.1)); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, near: 1, far: 150 }); k.shadow.radius = 5; k.shadow.bias = -.0005; k.shadow.normalBias = .1; k.position.set(20, 40, 34); s.add(k, k.target); const f = new T.DirectionalLight('#ffffff', .9); f.position.set(-30, 14, 18); const h = new T.DirectionalLight('#ffffff', 1.5); h.position.set(-14, 18, -34); s.add(f, h);
    this.cam = new T.PerspectiveCamera(20, 1, 5, 600); this.K = new Kopf(); this.fig = new T.Group(); this.fig.add(this.K.g); s.add(this.fig);
    // Boden fängt nur Schatten
    const b = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: .26 })); b.rotation.x = -Math.PI / 2; b.receiveShadow = true; s.add(b); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), G = g.createRadialGradient(128, 128, 30, 128, 128, 126); G.addColorStop(0, 'rgba(0,0,0,.85)'); G.addColorStop(.45, 'rgba(0,0,0,.34)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(0, 0, 256, 256); this.fleck = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); this.fleck.rotation.x = -Math.PI / 2; this.fleck.position.y = .02; this.fleck.renderOrder = -1; s.add(this.fleck);
    this.p = new V3(); this.v = new V3(); this.min = 0; this.lieg = 0; this.kh = 0; this.B = new Q(); this.H = new Q(); this.qt = new Q(); this.da = 1; this.kam = { el: .05, y: 13, x: 0, d: 0 }; this.rand = { u: 0, l: 0 }; this.spiegel = true; this.t = 0; this.lidZ = 3; this.lid = 0; this.aus = {}; this.mimik = {}; this.schwank = 0;
  }
  async lade(on) { await this.K.lade('./daten/', on); this.K.m = {}; this.groesse(); }
  groesse() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** Sensorachsen (rechts, vorn, oben) in Bildachsen; im Spiegel sind rechts und links getauscht */
  bild3(v) { return new V3(this.spiegel ? v[0] : -v[0], v[2], v[1]); }
  bildQ(q) { return this.spiegel ? new Q(-q[0], -q[2], -q[1], q[3]) : new Q(-q[0], q[2], q[1], q[3]); }
  /** Messwert: Beschleunigung zu Weg aufsummieren. Lange Wege kann der Sensor nicht wissen, darum läuft alles sanft zurück. */
  stoss(S, dt) { const a = qv([0, 0, -Math.sin((S.mitte || 0) / 2), Math.cos((S.mitte || 0) / 2)], S.aw), b = this.bild3(a), tot = (x) => Math.sign(x) * Math.max(0, Math.abs(x) - .006); for (const c of ['x', 'y', 'z']) this.v[c] += tot(b[c]) * 981 * dt; this.zuletzt = dt; }

  schritt(dt, S, M, an) {
    this.t += dt; const e = (k) => 1 - Math.exp(-dt * k), K = this.K, dreh = S.bild(dt), q = this.bildQ(dreh);
    // Weg
    const hart = S.flug.da ? 1 : mix(.5, 1, ss(.04, .14, S.schr.kraft)); this.v.multiplyScalar(Math.exp(-dt * 3.4)); this.p.addScaledVector(this.v, dt * hart); this.p.multiplyScalar(Math.exp(-dt * 2.6)); this.p.x = cl(this.p.x, -9, 9); this.p.z = cl(this.p.z, -9, 9); this.p.y = cl(this.p.y, -30, 34); this.min = Math.min(this.p.y, this.min * Math.exp(-dt * 1.6)); const hoch = Math.max(0, this.p.y - this.min);
    // Lage: liegt man, legt sich der ganze Kopf hin
    const l = S.lage === 'auf' ? 0 : 1; this.lieg += (l - this.lieg) * e(l ? 2.6 : 4); const oben = this.bild3(qv(qi(dreh), [0, 0, 1])).normalize(); this.qt.setFromUnitVectors(oben, new V3(0, 1, 0)); this.B.copy(EINS).slerp(this.qt, ss(0, 1, this.lieg)); this.H.copy(q).slerp(this.qt, ss(0, 1, this.lieg));
    // Schwindel: der Kopf eiert noch nach
    this.schwank += (S.schwindel * (S.seit < 1 ? 1 : 0) - this.schwank) * e(2); if (this.schwank > .01) this.H.premultiply(new Q().setFromEuler(new T.Euler(Math.sin(this.t * 2.9) * .09 * this.schwank, 0, Math.cos(this.t * 2.9) * .11 * this.schwank)));
    const rel = this.B.clone().invert().multiply(this.H); K.dreh(rel); K.g.quaternion.copy(this.B); const tief = K.tief(this.B, rel); K.g.position.set(0, -tief, 0); this.fig.position.set(this.p.x * (1 - this.lieg), hoch, this.p.z * (1 - this.lieg));
    // Schatten direkt unter dem Kopf
    const br = mix(21, 27, this.lieg) * (1 + hoch * .02); this.fleck.scale.set(br, br, 1); const mi = new V3(0, 0, 0).applyQuaternion(this.B); this.fleck.position.x = this.fig.position.x + mi.x; this.fleck.position.z = this.fig.position.z - 1.5 + mi.z * .4; this.fleck.material.opacity = .62 * Math.exp(-hoch * .16);
    this.da += ((an ? 1 : 0) - this.da) * e(an ? 5 : 3.5); K.podsDa(cl(this.da * 1.03 - .015)); this.gesicht(dt, S, M, an); K.bild(); this.kamera(dt, S, hoch); this.r.render(this.s, this.cam);
  }

  /** Mund aus dem Kiefer, Mimik aus Gesten */
  zeig(n, dauer = 1.1) { this.mimik = { n, t: 0, d: dauer }; }
  gesicht(dt, S, M, an) {
    const m = this.K.m, e = (k) => 1 - Math.exp(-dt * k), z = {}, add = (o, w = 1) => { for (const k in o) z[k] = (z[k] || 0) + o[k] * w; }, zwei = (n, v) => ({ [n + '_L']: v, [n + '_R']: v });
    const A = M.MTH_A || 0, E = M.MTH_E || 0, I = M.MTH_I || 0, O = M.MTH_O || 0, U = M.MTH_U || 0; add({ jawOpen: A * .62 + E * .3 + I * .13 + O * .36 + U * .13, mouthFunnel: O * .62 + U * .28, mouthPucker: U * .85 + O * .12, ...zwei('mouthStretch', E * .4 + I * .45), ...zwei('mouthSmile', E * .16 + I * .22), ...zwei('mouthLowerDown', A * .2 + E * .28), ...zwei('mouthUpperUp', A * .1 + E * .16) });
    // Kauen: Lippen zu, Kiefer mahlt leicht seitlich
    const kau = this.kau = (this.kau || 0) + ((M.kau || 0) - (this.kau || 0)) * e(5); if (kau > .02) { const j = z.jawOpen || 0; this.kw = (this.kw || 0) + dt * 5; z.jawOpen = mix(j, j * .8, kau); z.mouthClose = j * .62 * kau; add(zwei('mouthPress', .25 * kau)); z.jawLeft = Math.max(0, Math.sin(this.kw)) * .35 * kau * cl(j * 5); z.jawRight = Math.max(0, -Math.sin(this.kw)) * .35 * kau * cl(j * 5); add(zwei('cheekPuff', .16 * kau)); }
    const g = this.mimik; if (g.n) { g.t += dt; const w = ss(0, .16, g.t) * (1 - ss(g.d, g.d + .5, g.t)); if (g.t > g.d + .5) g.n = ''; else add({ ja: { ...zwei('mouthSmile', .55), ...zwei('cheekSquint', .4), ...zwei('browOuterUp', .3), ...zwei('browInnerUp', .3) }, nein: { ...zwei('browDown', .75), ...zwei('mouthFrown', .55), ...zwei('mouthPress', .4), mouthShrugLower: .35 }, hm: { browOuterUp_L: .8, browInnerUp_L: .5, browDown_R: .5, mouthLeft: .35, mouthPucker: .25 }, schreck: { ...zwei('eyeWide', .8), ...zwei('browInnerUp', .7), ...zwei('browOuterUp', .7), mouthFunnel: .3, jawOpen: .14 }, autsch: { ...zwei('eyeBlink', .9), ...zwei('eyeSquint', .7), ...zwei('browDown', .5), ...zwei('mouthStretch', .35) }, freude: { ...zwei('mouthSmile', .75), ...zwei('cheekSquint', .5) } }[g.n] || {}, w); }
    if (S.takt.an) add({ ...zwei('mouthSmile', .5), ...zwei('cheekSquint', .3), ...zwei('browOuterUp', .25) }); if (S.schr.lauf > .1) add({ jawOpen: .12 * S.schr.lauf, ...zwei('browInnerUp', .2 * S.schr.lauf) }); if (this.schwank > .05) add({ ...zwei('eyeBlink', .4 * this.schwank), ...zwei('browInnerUp', .5 * this.schwank), mouthLeft: Math.max(0, Math.sin(this.t * 2)) * .3 * this.schwank, mouthRight: Math.max(0, -Math.sin(this.t * 2)) * .3 * this.schwank });
    // Lider: blinzeln; wer liegt und still ist, schläft ein
    this.lidZ -= dt; if (this.lidZ < 0) this.lidZ = 2.2 + Math.random() * 4.5; const bl = this.lidZ < .2 ? Math.sin(cl(this.lidZ / .2) * Math.PI) : 0, muede = this.lieg > .6 && S.still > 5 ? 1 : 0; this.lid += (muede - this.lid) * e(muede ? .9 : 6); const lid = Math.max(bl, this.lid); z.eyeBlink_L = Math.max(z.eyeBlink_L || 0, lid); z.eyeBlink_R = Math.max(z.eyeBlink_R || 0, lid); if (!an) add(zwei('browInnerUp', .12));
    const schnell = new Set(['jawOpen', 'mouthClose', 'eyeBlink_L', 'eyeBlink_R', 'mouthFunnel', 'mouthPucker', 'jawLeft', 'jawRight']); for (const k in this.K.morph) { const v = cl(z[k] || 0, 0, 1.1); m[k] = (m[k] || 0) + (v - (m[k] || 0)) * e(schnell.has(k) ? 45 : 16); if (m[k] < 1e-3 && !v) m[k] = 0; }
    // Herzschlag am Hals: zwei kurze Stöße
    const s = an ? S.herz.schlag(S.seit) : -1; this.hz = (this.hz || 0) + ((s >= 0 ? 1 : 0) - (this.hz || 0)) * e(1.6); const T0 = S.herz.T || 1, sek = s * T0, stoss = (a, b) => Math.exp(-(((sek - a) / b) ** 2)); this.puls = s >= 0 ? stoss(.06, .055) + .55 * stoss(.3, .07) + stoss(T0 + .06, .055) : 0; this.K.u.uPuls.value += (this.puls * this.hz * .85 - this.K.u.uPuls.value) * e(40);
  }

  kamera(dt, S, hoch) {
    const k = this.kam, e = (n) => 1 - Math.exp(-dt * n), flach = S.lage === 'ruecken' || S.lage === 'bauch', el = flach ? 1.02 : .07; k.el += (el - k.el) * e(1.8); const yz = mix(13.6, flach ? 8 : 9, ss(0, 1, this.lieg)); k.y += (yz + Math.min(hoch, 26) * .35 - k.y) * e(3); k.x += (this.fig.position.x * .3 - k.x) * e(3);
    // Platz: Kopf passt immer ganz ins freie Bild (ohne Tafel unten oder rechts)
    const fw = Math.max(80, this.w - this.rand.l), fh = Math.max(80, this.h - this.rand.u), f = Math.tan(this.cam.fov * Math.PI / 360), need = Math.max(38 / 2 / f * (this.h / fh), 27 / 2 / f * (this.h / fw)); k.d = k.d ? k.d + (need - k.d) * e(4) : need; const d = k.d; this.cam.position.set(k.x, k.y + Math.sin(k.el) * d, Math.cos(k.el) * d); this.cam.lookAt(k.x, k.y, 0); k.ol = (k.ol ?? this.rand.l) + (this.rand.l - (k.ol ?? this.rand.l)) * e(5); k.ou = (k.ou ?? this.rand.u) + (this.rand.u - (k.ou ?? this.rand.u)) * e(5); this.cam.setViewOffset(this.w, this.h, k.ol / 2, k.ou / 2, this.w, this.h);
  }
}
