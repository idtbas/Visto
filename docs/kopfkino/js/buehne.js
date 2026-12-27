// Bühne: heller, leerer Raum, Licht, Kamera. Setzt die Bewegung der AirPods in Bewegung des Kopfes um.
import * as T from './three.js'; import { Kopf, studio, cl, ss, mix, FUSS } from './figur.js'; import { qv, qi } from './sinne.js'; import { Feld } from './feld.js';
const tF = new T.Color(), Q = T.Quaternion, V3 = T.Vector3, EINS = new Q();
/** Licht je Welt: Hauptlicht und Kante (Farbe, Stärke), Grundhelligkeit, Tönung des Raums, Tempo. Der Kopf bleibt grau, nur das Licht auf ihm ändert sich */
const LICHT = { null: ['#ffffff', 1, '#ffffff', 1, 1, [1, 1, 1], 1.6], salon: ['#ffe6c4', .95, '#ffc48a', .9, .9, [1.5, 1.2, .9], 1.5], nacht: ['#b9c8e6', .3, '#9db8f0', .9, .5, [.6, .85, 1.5], 1.4], haus: ['#ffdcb0', .5, '#ffcf9a', .45, .5, [1.2, .95, .75], 5], dunkel: ['#a9b6cc', .05, '#93a6c8', .42, .2, [.3, .36, .5], 14], aus: ['#ffffff', .02, '#ffffff', .05, .05, [.12, .12, .13], 9], see: ['#f2f7ff', 1.05, '#d8e8ff', 1, 1.2, [1.6, 2.1, 2.6], 2.4], boot: ['#ffd9a0', .42, '#7fc7b8', .7, .5, [.5, 1, .95], 2.4], tief: ['#6fa0d8', .13, '#4f8fe0', .62, .3, [.2, .6, 1.5], 1.8], alarm: ['#ff9a86', .3, '#ff4a35', 1.1, .4, [1.8, .5, .4], 6], morgen: ['#ffe9cc', .95, '#ffd6a0', 1.15, 1.1, [2.6, 2, 1.5], .5], saal: ['#fff0d8', .9, '#ffdba6', 1.2, .8, [1.7, 1.3, 1], .7] };
export class Buehne {
  constructor(cv) {
    const r = (this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02; r.setClearColor(0, 1); const s = (this.s = new T.Scene()); s.environment = studio(r); s.environmentIntensity = .72;
    const k = (this.licht = new T.DirectionalLight('#ffffff', 2.1)); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, near: 1, far: 150 }); k.shadow.radius = 5; k.shadow.bias = -.0005; k.shadow.normalBias = .1; k.position.set(20, 40, 34); s.add(k, k.target); const f = new T.DirectionalLight('#ffffff', .9); f.position.set(-30, 14, 18); const h = new T.DirectionalLight('#ffffff', 1.5); h.position.set(-14, 18, -34); s.add(f, h);
    this.cam = new T.PerspectiveCamera(20, 1, 5, 600); this.K = new Kopf(); this.fig = new T.Group(); this.fig.add(this.K.g); s.add(this.fig);
    this.fuell = f; this.kante = h; const F = (this.F = new Feld()); s.add(F.h, F.netz); this.dunkel = 0; this.immerHell = false; this.L = { hell: 0 };
    // Licht im Inneren, sichtbar durch die Risse, und die Perle, die den Klang trägt
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), G = g.createRadialGradient(64, 64, 2, 64, 64, 64); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.22, 'rgba(255,252,244,.62)'); G.addColorStop(.55, 'rgba(255,248,236,.16)'); G.addColorStop(1, 'rgba(255,246,232,0)'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); const tx = new T.CanvasTexture(c), glanz = () => new T.Sprite(new T.SpriteMaterial({ map: tx, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
    this.kern = glanz(); this.kern.position.set(0, 2.6, -.5); this.kern.scale.setScalar(34); this.K.kopf.add(this.kern); this.kernL = new T.PointLight('#fff6ea', 0, 70, 1.4); this.kernL.position.copy(this.kern.position); this.K.kopf.add(this.kernL);
    this.perle = new T.Group(); this.perle.add(new T.Mesh(new T.SphereGeometry(.95, 32, 24), new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff8ee', emissiveIntensity: .9, roughness: .3 })), glanz()); this.perle.children[1].scale.setScalar(9); this.perle.visible = false; s.add(this.perle); this.pk2 = Array.from({ length: 14 }, () => { const g = new T.Group(); g.add(new T.Mesh(this.perle.children[0].geometry, this.perle.children[0].material), glanz()); g.visible = false; g.userData = { k: 0, p: new V3(), i: -1 }; s.add(g); return g; }); this.blz = 0; this.pk = 0; this.pg = 0; this.po = new V3(-10, 16, 11); this.voll = 0;
    this.p = new V3(); this.v = new V3(); this.min = 0; this.lieg = 0; this.kh = 0; this.B = new Q(); this.H = new Q(); this.qt = new Q(); this.da = 1; this.kam = { el: .17, y: 13, x: 0, d: 0 }; this.rand = { u: 0, l: 0 }; this.spiegel = true; this.t = 0; this.lidZ = 3; this.lid = 0; this.aus = {}; this.mimik = {}; this.schwank = 0;
  }
  async lade(on) { await this.K.lade('./daten/', on); this.K.m = {}; this.groesse(); this.sch = this.K.scherben; this.r.compile(this.s, this.cam); }
  /** zu langsam? Dann weniger Bildpunkte und kleinerer Schatten */
  sparen(k) { this.dpr = [2, 1.5, 1.2, 1][k]; if (k === 2) { const s = this.licht.shadow; s.mapSize.set(1024, 1024); s.map?.dispose(); s.map = null; } this.groesse(); }
  groesse() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.dpr || 2); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.w = w; this.h = h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.F.h.material.uniforms.uA.value = w / h; }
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
    this.porzellan(dt, S, an, q); this.raum(dt, S, an, hoch, dreh);
    this.da += ((an ? 1 : 0) - this.da) * e(an ? 5 : 3.5); K.podsDa(cl(this.da * 1.03 - .015)); this.gesicht(dt, S, M, an); K.bild(); this.kamera(dt, S, hoch); this.r.render(this.s, this.cam);
  }

  // ---------- Porzellan: zu wild geschüttelt oder hart gelandet, und der Kopf geht in Scherben
  platzen(k = 1) { if (!this.sch) return; this.sch.platzen(k); this.F.welle(this.fig.position.x, this.fig.position.z, 2 + 3 * k, { v: 62, b: 5, ab: .9 }); this.ruhe = this.t + 2.2; this.on?.splitter(k); }
  /** Treffer an einer Stelle, in Kopfachsen */
  treffer(p, k = 1) { this.sch.stoss(p, 95 * k, 5.2, .85); this.F.welle(this.fig.position.x, this.fig.position.z, 1.3 * k); this.on?.splitter(.3 * k); }
  /** Finger auf dem Bild: getroffene Stelle am Kopf, sonst eine Welle am Boden */
  finger(x, y) { const c = new T.Raycaster(); c.setFromCamera(new T.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); const m = new V3(0, 3, 0).applyMatrix4(this.K.kopf.matrixWorld), h = c.ray.intersectSphere(new T.Sphere(m, 10.5), new V3()); if (h) { this.K.kopf.worldToLocal(h); this.treffer([h.x, h.y, h.z], 1); return true; } const o = c.ray.origin, d = c.ray.direction, t = -o.y / d.y; if (t > 0 && t < 400) this.F.welle(o.x + d.x * t, o.z + d.z * t, 2.2); return false; }
  porzellan(dt, S, an, q) {
    const w = this.bild3(S.r).multiplyScalar(this.spiegel ? -1 : 1), W = w.length(), qi2 = this.H.clone().invert(), a = this.bild3(qv([0, 0, -Math.sin((S.mitte || 0) / 2), Math.cos((S.mitte || 0) / 2)], S.aw)).applyQuaternion(qi2).multiplyScalar(981), aktiv = an && this.verb && S.seit < .4; this.wucht = Math.max(0, (this.wucht || 0) + (aktiv ? Math.max(-3, W - 5.3) : -3) * dt); if (this.wucht > .13 && this.t > (this.ruhe || 0)) { this.wucht = 0; this.platzen(1); }
    const zu = this.sch.schritt(dt, aktiv ? [w.x, w.y, w.z] : [0, 0, 0], aktiv ? [a.x, a.y, a.z] : [0, 0, 0], this.verb && !an); if (zu && this.warAuf) { this.warAuf = false; this.on?.heil(); this.F.welle(0, 0, 1.1, { v: 30 }); } if (this.sch.offen > 1.2) this.warAuf = true;
    const auf = ss(.1, 4, this.sch.offen); this.L.auf = (this.L.auf || 0) + (auf - (this.L.auf || 0)) * (1 - Math.exp(-dt * 9)); const L = this.L.auf; this.K.u.uKern.value = L * 1.5; this.kern.material.opacity = L * mix(.3, .7, this.dunkel); this.kern.scale.setScalar(26 + 16 * L); this.kernL.intensity = L * 170; this.F.u.uKern.value = L * .55;
  }

  // ---------- Raum: Stifte, Licht, Perle
  raum(dt, S, an, hoch, dreh) {
    const e = (k) => 1 - Math.exp(-dt * k), F = this.F, u = F.u, live = this.verb && an, z = this.immerHell || !this.verb ? 0 : an ? .9 : 1; this.dunkel += (z - this.dunkel) * e(z > this.dunkel ? 1.6 : 1); const d = this.dunkel; F.bild(dt, d); const m = this.mo ??= { l: new T.Color('#fff'), k: new T.Color('#fff'), h: new T.Color(1, 1, 1), a: 1, b: 1, e: 1, x: 0 }, Z = LICHT[this.immerHell ? null : this.stimme] || LICHT.null, u7 = e(Z[6]); m.l.lerp(tF.set(Z[0]), u7); m.k.lerp(tF.set(Z[2]), u7); m.h.lerp(tF.setRGB(...Z[5]), u7); m.a += (Z[1] - m.a) * u7; m.b += (Z[3] - m.b) * u7; m.e += (Z[4] - m.e) * u7; m.x += ((this.schwarz || 0) - m.x) * e(12); const x = 1 - .55 * m.x, puls = this.stimme === 'alarm' ? .65 + .35 * Math.sin(this.t * 4.6) : 1; u.uHor.value.multiply(m.h).multiplyScalar(x); F.h.material.uniforms.uO.value.multiply(m.h).multiplyScalar(x); this.licht.color.copy(m.l); this.fuell.color.copy(m.l); this.kante.color.copy(m.k);
    this.licht.intensity = mix(2.1, 1.75, d) * m.a * x; this.fuell.intensity = mix(.9, .3, d) * m.a * x; this.blz *= Math.exp(-dt * 7); const bz = this.blz * (.6 + .4 * Math.sin(this.t * 90)); this.kante.intensity = mix(1.5, 3.4, d) * m.b * puls * (1 - .3 * m.x) + bz * 14; this.s.environmentIntensity = mix(.72, .2, d) * m.e * x + bz * 1.6;
    const geh = live && S.schr.an ? cl(.35 + S.schr.kraft * 2.2) : 0; u.uGeh.value += (geh - u.uGeh.value) * e(geh ? 1.4 : .9); u.uWeg.value += dt * u.uGeh.value * (S.schr.an ? mix(26, 62, S.schr.lauf || 0) : 14); u.uKissen.value = ss(0, 1, this.lieg); u.uFuss.value.copy(this.fig.position);
    const b = this.bild3(qv(dreh, [0, 1, 0])), l = Math.hypot(b.x, b.z) || 1; u.uBlick.value.set(b.x / l, b.z / l, live ? (1 - this.lieg) * d * cl(l * 1.4 - .3) : 0);
    // Puls: rote Ringe laufen vom Hals nach außen
    const s = live && this.hz > .4 ? S.herz.schlag(S.seit) : -1; if (s >= 0 && s < (this.sv ?? 1)) F.welle(this.fig.position.x, this.fig.position.z, 1.5, { rot: 1, v: 30, b: 3.6, ab: .8 }); this.sv = s >= 0 ? s : 1;
    // Perle
    const k = this.klang, pan = k?.an && live && this.lieg < .4; this.pk += ((pan ? 1 : 0) - this.pk) * e(4); this.pg *= Math.exp(-dt * 5); if (k) { const o = this.bild3([Math.sin(k.az) * Math.cos(k.el), Math.cos(k.az) * Math.cos(k.el), Math.sin(k.el)]).multiplyScalar(16.5); o.y += 15 + Math.sin(this.t * 1.3) * .5; this.po.lerp(o, e(7)); } this.perle.visible = this.pk > .01; this.perle.position.copy(this.po); this.perle.children[0].scale.setScalar(this.pk * (1 + this.pg * .45)); this.perle.children[1].material.opacity = this.pk * (.3 + .55 * this.pg + .35 * (k?.nah || 0)) * mix(.5, 1, d); this.perle.children[1].scale.setScalar(8 + 7 * this.pg); u.uPerle.value.set(this.po.x, this.po.y, this.po.z, this.pk * (.45 + .8 * this.pg)); this.voll += ((k?.an || k?.spielt ? 1 : 0) - this.voll) * e(2);
  }
  /** Kopfkino: jede klingende Quelle wird ein Licht. L: [Nummer, az, el, r, Pegel] in Grad und Metern */
  punkte(L, dt) {
    const e = (k) => 1 - Math.exp(-dt * k), G = this.pk2; for (const g of G) g.userData.soll = 0;
    for (const [i, az, el, r, p] of L) { let g = G.find((x) => x.userData.i === i) || G.find((x) => x.userData.i < 0); if (!g) continue; const u = g.userData, a = az * Math.PI / 180, b = Math.max(-.5, el * Math.PI / 180), d = 13.4 + 6.2 * cl((r - .12) / 2.2), o = this.bild3([Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)]).multiplyScalar(d); o.y += 13.5; if (u.i < 0) { u.i = i; u.p.copy(o); u.k = 0; } u.p.lerp(o, e(14)); u.soll = cl(p * (r < .3 ? 7 : 9) * Math.max(.35, 1 / (1 + r * .3)) * (i === 12 ? 2.2 : 1), i === 12 && p > .001 ? .4 : .12, 1); }
    let m = 0, best = null; for (const g of G) { const u = g.userData; u.k += (u.soll - u.k) * e(u.soll > u.k ? 16 : 5); if (u.k < .012 && !u.soll) { u.i = -1; g.visible = false; continue; } g.visible = true; g.position.copy(u.p); g.children[0].scale.setScalar(.3 + .75 * u.k); g.children[1].material.opacity = .15 + .75 * u.k; g.children[1].scale.setScalar(4 + 8 * u.k); if (u.k > m) { m = u.k; best = u.p; } } if (best) this.F.u.uPerle.value.set(best.x, best.y, best.z, m * .9);
  }
  /** Lichtstimmung einer Welt, null = normal */
  stimmung(n) { this.stimme = n; }
  dunkelheit(k) { this.schwarz = k; }
  blitz(k = 1) { this.blz = Math.max(this.blz, k); }
  /** Regentropfen am Boden */
  tropfen(az, r) { const o = this.bild3([Math.sin(az * Math.PI / 180), Math.cos(az * Math.PI / 180), 0]).multiplyScalar(10 + r * 7); this.F.welle(o.x, o.z, .9, { v: 22, b: 2.2, ab: 2.6 }); }
  /** Treffer rechts (+) oder links (-) vom Menschen aus gesehen */
  stelle(p, k) { this.treffer([this.spiegel ? p[0] : -p[0], p[1], p[2]], k); }
  get tiefe() { return this.p.y; }
  schrittWelle(k) { this.F.welle(this.fig.position.x, this.fig.position.z, .8 + 1.7 * k, { v: 54, b: 4 }); }
  silbe(k) { const b = this.F.u.uBlick.value, x = b.x, y = b.y; this.F.welle(x * 5, y * 5, .7 + 1.5 * k, { v: 40, b: 2.8, ab: 1, zu: [x, y] }); }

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
    const k = this.kam, e = (n) => 1 - Math.exp(-dt * n), flach = S.lage === 'ruecken' || S.lage === 'bauch', el = flach ? 1.02 : .17; k.el += (el - k.el) * e(1.8); const yz = mix(13.6, flach ? 8 : 9, ss(0, 1, this.lieg)); k.y += (yz + Math.min(hoch, 26) * .35 - k.y) * e(3); k.x += (this.fig.position.x * .3 - k.x) * e(3);
    // Platz: Kopf passt immer ganz ins freie Bild (ohne Tafel unten oder rechts)
    const fw = Math.max(80, this.w - this.rand.l), fh = Math.max(80, this.h - this.rand.u), f = Math.tan(this.cam.fov * Math.PI / 360), need = Math.max(38 / 2 / f * (this.h / fh), mix(27, 34, this.voll) / 2 / f * (this.h / fw)); k.d = k.d ? k.d + (need - k.d) * e(4) : need; const d = k.d; this.cam.position.set(k.x, k.y + Math.sin(k.el) * d, Math.cos(k.el) * d); this.cam.lookAt(k.x, k.y, 0); k.ol = (k.ol ?? this.rand.l) + (this.rand.l - (k.ol ?? this.rand.l)) * e(5); k.ou = (k.ou ?? this.rand.u) + (this.rand.u - (k.ou ?? this.rand.u)) * e(5); this.cam.setViewOffset(this.w, this.h, k.ol / 2, k.ou / 2, this.w, this.h); this.F.u.uFern.value.set(34, 92); const hy = new V3(0, 0, -90).project(this.cam), my = this.kern.getWorldPosition(new V3()).project(this.cam), H = this.F.h.material.uniforms; H.uY.value = hy.y / 2 + .5; H.uM.value.set(my.x / 2 + .5, my.y / 2 + .5);
  }
}
