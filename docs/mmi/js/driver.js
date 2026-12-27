// Fahrer- und Verkehrsmodell: haelt den Wagen auf echten Strassen, faehrt vorausschauend wie ein Mensch,
// kennt Ampeln, Vorfahrt, Kreisverkehre und einen Vordermann. Reine Rechnung ohne Anzeige.
import { at, smoothBearing, angDiff, dist, move, cumulate, bearing } from './geo.js';
import { smooth } from './roads.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const hash = p => { const s = Math.sin(Math.round(p[0] * 2e4) * 12.9898 + Math.round(p[1] * 2e4) * 78.233) * 43758.5453; return s - Math.floor(s); };
const STEP = 3, LEN = 4.7;
// Gleitendes Mittel ueber den Weg: stetige Kruemmung, wie man ein Lenkrad auf- und zudreht
const glide = (c, cum, m, w) => { let x = 0, y = 0; for (let i = -3; i <= 3; i++) { const p = at(c, cum, m + i * w / 3).p; x += p[0]; y += p[1]; } return [x / 7, y / 7]; };
let rs = 7; const rnd = () => (rs = (rs * 1664525 + 1013904223) >>> 0) / 2 ** 32;

export function createDriver(net, { clock = () => Date.now() / 1000, jam = () => null } = {}) {
  const D = { w: 6.5, path: null, m: 0, J: [], lead: null, road: null, tl: null, wait: false, off: 0, want: 0, busy: false, failed: 0, rel: false };
  let win = null, t = 0, jT = 0, eT = 0, brakeOn = false, spawnT = 6, aCmd = 0, leftAt = 0;

  // ---------- Wege ----------
  function setPath(p, m) { D.path = p; D.m = m; win = null; D.J = []; jT = 0; brakeOn = false; }
  D.route = (g, limitAt, m) => { if (D.path?.id === g.id) return; setPath({ id: g.id, kind: 'route', c: g.c, cum: g.cum, len: g.len, lim: limitAt, stops: g.stops || [] }, m); D.left = false; };
  // Knotenfolge -> glatte Linie; am Ende einer Sackgasse wird gewendet
  function build(start, ids, ways, ut) {
    const raw = [start], ix = [0]; for (let i = 1; i < ids.length; i++) { const p = net.coord(ids[i]); if (i > 1 || dist(raw[0], p) > .5) raw.push(p); ix[i] = raw.length - 1; if (ut.has(ids[i] + ':' + ids[i + 1]) && ids[i - 1] === ids[i + 1]) { const b = bearing(net.coord(ids[i - 1]), p), r = 4.4, c = move(p, b - 90, r); for (let a = 30; a <= 180; a += 30) raw.push(move(c, b + 90 - a, r)); } }
    if (raw.length < 2) return null; const { c, map } = smooth(raw, true), cum = cumulate(c), im = ids.map((_, i) => cum[map[ix[i]]]); im[0] = 0; const lims = []; for (let i = 1; i < ids.length; i++) { const v = net.limit(ways[i - 1], ids[i]); const l = lims.at(-1); if (!l || l[1] !== v) lims.push([im[i - 1], v, ways[i - 1].k, ways[i - 1].ramp]); }
    // sehr kurze Limitwechsel weglassen
    for (let i = 1; i < lims.length - 1; i++) if (lims[i + 1][0] - lims[i][0] < 140 && lims[i - 1][1] === lims[i + 1][1]) { lims.splice(i, 2); i--; }
    return { id: 'f' + Math.round(rnd() * 1e9), kind: 'free', c, cum, len: cum.at(-1), ids, ways, im, ut, lim: m => { let v = lims[0]?.[1] ?? 50; for (const l of lims) { if (l[0] > m) break; v = l[1]; } return v; } };
  }
  D.free = async (pos, head, wide) => {
    if (D.busy) return false; D.busy = true;
    try { await net.ensure(pos, 500); let s = net.snap(pos, head, 45) || net.snap(pos, head, 400); if (!s && wide) { await net.ensure(pos, 2200); s = net.snap(pos, head, 2200); } if (!s) { D.failed = t + 15; return false; } const A = net.coord(s.a), B = net.coord(s.b), f = [A[0] + (B[0] - A[0]) * s.t, A[1] + (B[1] - A[1]) * s.t]; const w = net.walk(s.a, s.b, s.w, 900, 0); const p = build(f, w.ids, w.ways, new Set()); if (!p) { D.failed = t + 5; return false; } setPath(p, 0); return true; } catch { D.failed = t + 15; return false; } finally { D.busy = false; }
  };
  // Weg hinter Kante i neu waehlen, Zurueckliegendes kuerzen
  function regrow(i, len, want, minTurn = 0) {
    const P = D.path, u = new Set(P.ut); let a = P.ids[i - 1], b = P.ids[i], w = P.ways[i - 1]; let ids = P.ids.slice(0, i - 1), ways = P.ways.slice(0, i - 1);
    let r = net.walk(a, b, w, len, want, minTurn); if (want && !r.turned) return false;
    ids = [...ids, ...r.ids]; ways = [...ways, ...r.ways]; const end = r.jn.at(-1);
    if (end?.t === 'end' && net.has(net.coord(end.n)) && r.len < len) { const n = ids.at(-1), p = ids.at(-2); u.add(n + ':' + p); const q = net.walk(n, p, ways.at(-1), 500, 0); ids = [...ids, ...q.ids.slice(1)]; ways = [...ways, ...q.ways]; }
    let s = 0; while (s < i - 1 && P.im[s + 1] < D.m - 160) s++; const start = s ? net.coord(P.ids[s]) : P.c[0]; const pos = at(P.c, P.cum, D.m).p; const n = build(start, ids.slice(s), ways.slice(s), u); if (!n) return false;
    let m = Math.max(0, D.m - P.im[s]), bd = 1e9, bm = m; for (let q = Math.max(0, m - 14); q <= m + 14; q += .25) { const d = dist(at(n.c, n.cum, q).p, pos); if (d < bd) { bd = d; bm = q; } } const jo = D.J, dm = bm - D.m; const L = D.lead; setPath(n, bm); D.J = jo.map(j => ({ ...j, m: j.m + dm })); if (L) L.m += dm; return true;
  }
  /** Abbiegewunsch: -1 links, 1 rechts, 0 keiner. Liefert true, wenn eine passende Strasse gefunden wurde. */
  D.turn = (want, v) => {
    const P = D.path; if (!P || D.want === want) return D.want === want; const min = D.m + 4 + v * .7;
    if (P.kind === 'route') { if (!want) return false; const j = D.J.find(x => x.m > min && x.m < D.m + Math.max(28, v * 3.2)); if (!j || !(want < 0 ? j.l : j.r) || (want < 0 ? j.ang < -28 : j.ang > 28)) return false; const arm = net.inArm(j.n, bearing(at(P.c, P.cum, j.m - 12).p, j.p)); const w = net.walk(arm.a, j.n, arm.w, 700, want); if (!w.turned || w.turned > dist(net.coord(arm.a), net.coord(j.n)) + 5) return false; const from = at(P.c, P.cum, Math.max(0, Math.min(D.m, j.m - 20) - 1)).p; const n = build(from, w.ids, w.ways, new Set()); if (!n) return false; const pos = at(P.c, P.cum, D.m).p; let bm = 0, bd = 1e9; for (let q = 0; q < 60; q += .25) { const d = dist(at(n.c, n.cum, q).p, pos); if (d < bd) { bd = d; bm = q; } } const dm = bm - D.m; if (D.lead) D.lead = null; setPath(n, bm); D.J = []; leftAt = j.m + dm; D.left = true; D.want = want; return true; }
    let i = P.im.findIndex(x => x > min); if (i < 1) return false; if (want) { if (!regrow(i, 700, want)) return false; } else regrow(i, 700, 0); D.want = want; return true;
  };

  // ---------- Vorfahrt und Ampeln ----------
  const memo = new Map();
  function rule(j, i, all) {
    if (j.ring) return j.ow && all[i - 1]?.ring ? null : { t: 'yield', slow: 4.2 }; const k = j.ramp ? 5.5 : j.k; if (j.kx === 0 || (j.k <= 1 && !j.ramp)) return null; const h = hash(j.p), town = net.roadAt(j.p, 0)?.town;
    if (k <= 4 && j.kx <= 4 && (town || k <= 2 && j.kx <= 2) && h < (j.kx <= 3 || k <= 3 ? .82 : .5)) return { t: 'light', cyc: 46 + h * 34, on: k < j.kx ? .56 : k > j.kx ? .36 : .46, off: h * 977 };
    if (k > j.kx) return h < .3 ? { t: 'stop' } : { t: 'yield', slow: 3 }; if (k === 5 && j.kx === 5 && j.r && Math.abs(j.ang) < 50) return { t: 'rvl' }; if (j.ang < -45 && k <= 5) return { t: 'left' }; return null;
  }
  const phase = (r, now) => { const x = (now + r.off) % r.cyc, g = r.on * r.cyc; return x < g ? { s: 'g', left: g - x } : x < g + 3 ? { s: 'y', left: g + 3 - x } : x < r.cyc - 1.2 ? { s: 'r', left: r.cyc - x } : { s: 'ry', left: r.cyc - x }; };
  function scan() {
    const P = D.path; const raw = net.junctions(P.c, P.cum, Math.max(0, D.m - 25), Math.min(P.len, D.m + 750)), out = [];
    for (const j of raw) { const l = out.at(-1); if (l && j.m - l.m < (l.kx <= 3 || j.kx <= 3 ? 42 : 20) && !(j.ring && !l.ring) && Math.abs(l.ang) < 50) { l.kx = Math.min(l.kx, j.kx); l.l ||= j.l; l.r ||= j.r; if (Math.abs(j.ang) > Math.abs(l.ang)) l.ang = j.ang; continue; } out.push(j); }
    out.forEach((j, i) => { let s = memo.get(j.n); if (!s) { s = { r: rule(j, i, out), st: {} }; memo.set(j.n, s); } if (!s.r || s.ang !== Math.sign(Math.round(j.ang / 45))) { s.ang = Math.sign(Math.round(j.ang / 45)); s.r = rule(j, i, out); } j.s = s; j.line = j.m - (j.kx <= 3 ? 13 : j.kx <= 4 ? 10 : 7); });
    D.J = out; if (memo.size > 900) memo.clear();
  }

  // ---------- Geschwindigkeitsprofil im Vorausblick ----------
  function profile(v, ay) {
    const P = D.path, H = clamp(v * v / 1.1 + 260, 320, 1500), m0 = Math.max(0, D.m - 12), n = Math.ceil(Math.min(H, P.len - m0) / STEP) + 1; const vc = new Float32Array(n), vl = new Float32Array(n), ks = new Float32Array(n); 
    const hd = []; for (let i = -1; i <= n; i++) hd.push(smoothBearing(P.c, P.cum, m0 + i * STEP, D.w));
    for (let i = 0; i < n; i++) { const d = angDiff(hd[i], hd[i + 2]) * RAD / (2 * STEP); ks[i] = d; const m = m0 + i * STEP, L = P.lim(m), j = jam(P, m); const R = 1 / Math.max(1e-5, Math.abs(d)); vc[i] = Math.max(2, Math.sqrt(ay * Math.min(1, .35 + R / 14) * R)); vl[i] = Math.min(L ? L / 3.6 : 99, j ? j / 3.6 : 99); }
    for (let i = 1; i < n - 1; i++) ks[i] = (ks[i - 1] + ks[i] * 2 + ks[i + 1]) / 4; win = { m0, n, vc, vl, ks, at: t };
  }
  const sample = (a, m) => { const x = clamp((m - win.m0) / STEP, 0, win.n - 1), i = Math.floor(x), f = x - i; return a[i] + (a[Math.min(win.n - 1, i + 1)] - a[i]) * f; };
  D.curve = m => (win ? sample(win.ks, m) : 0);

  /** Beschleunigungswunsch eines Fahrers an Position m. f = Tempofaktor, who = Schluessel fuer Wartezustand */
  function want(m, v, f, frei, amax, who, dt, set) {
    const lim0 = q => { const l = win.vl[q]; return Math.min(set ?? (l > 90 ? frei : l * f), win.vc[q]); }; const i0 = clamp(Math.floor((m - win.m0) / STEP), 0, win.n - 1), far = v * v / 1.0 + 40; let need = 0, tgt = lim0(i0);
    for (let q = i0 + 1; q < win.n; q++) { const s = win.m0 + q * STEP - m; if (s > far) break; const T = lim0(q); if (T < v) need = Math.min(need, (T * T - v * v) / (2 * Math.max(1.5, s))); }
    let hold = false; const now = clock(), stopAt = s => { need = Math.min(need, -v * v / (2 * Math.max(.45, s - .5))); if (s < 2.6 && v < 1.2) hold = true; };
    const P = D.path; if (P.kind === 'route') { stopAt(P.len - m); if (P.len - m > 2.6) hold = false; }
    if (set == null) for (const j of D.J) { const s = j.line - m, r = j.s?.r; if (!r || s < -1.5) continue; if (s > far + 30) break; if (D.blind && r.t === 'light') continue;
      if (r.t === 'light') { const p = phase(r, now); if (p.s === 'r' || p.s === 'ry' || p.s === 'y' && v * v / (2 * 3.2) < s) { stopAt(s); if (who === 'e') j.s.go = now + .5 + rnd() * .8; } else if (who === 'e' && j.s.go > now && v < .5) hold = true; continue; }
      const st = (j.s.st[who] ||= {}); if (st.ok > now) { if (r.slow) need = Math.min(need, v > r.slow ? (r.slow ** 2 - v * v) / (2 * Math.max(1.5, s)) : 0); continue; }
      if (r.t === 'rvl') { if (v > 6.1) need = Math.min(need, (6.1 ** 2 - v * v) / (2 * Math.max(1.5, s))); if (s < 12 && st.ok == null) { if (rnd() < .82) st.ok = now + 25; else st.w = .8 + rnd() * 1.8; } if (st.w == null) continue; }
      if (r.t === 'left' && s < 25 && st.ok == null && st.w == null && rnd() < .55) { st.ok = now + 25; continue; } if (r.t === 'yield' && s < 16 && st.ok == null && st.w == null) { if (rnd() < .55) { st.ok = now + 25; continue; } st.w = .5 + rnd() * 2.6; }
      stopAt(s); if (v < .35 && s < 4) { st.w ??= r.t === 'stop' ? 1.2 + rnd() * 2.2 : .6 + rnd() * 2.4; st.w -= dt; if (st.w <= 0) { st.ok = now + 25; st.w = null; hold = false; } } }
    let a; if (v < tgt) a = amax * (1 - (v / Math.max(.5, tgt)) ** 4); else a = -Math.min(.8, (v - tgt) * .45); return { a, need, hold, tgt };
  }
  const idm = (v, vl, gap, T, a, b) => { const s = 2.6 + Math.max(0, v * T + v * (v - vl) / (2 * Math.sqrt(a * b))); return -a * (s / Math.max(.4, gap)) ** 2; };

  // ---------- Vordermann ----------
  function traffic(dt, v) {
    const L = D.lead, P = D.path; if (!L) { spawnT -= dt * (v > 2 ? 1 : .3); if (spawnT < 0 && win) { spawnT = 9 + rnd() * 26; const k = D.road?.k ?? 5; if (k <= 4 || rnd() < .45) { const m = D.m + 70 + v * (2.5 + rnd() * 2.5); if (m < Math.min(P.len - 60, win.m0 + win.n * STEP - 40)) D.lead = { m, v: Math.max(3, Math.min(sample(win.vl, m) > 90 ? 33 : sample(win.vl, m), sample(win.vc, m)) * .85), a: 0, f: .9 + rnd() * .13, fr: 27 + rnd() * 10, x: 0, seen: new Set() }; } } return; }
    if (L.out) { L.x += L.out * dt * (1.2 + L.v * .12); L.v = Math.max(3, L.v - dt * .6); L.m += L.v * dt; if (Math.abs(L.x) > 5) D.lead = null; return; }
    if (L.m > win.m0 + win.n * STEP - 6) { D.lead = null; return; }
    const w = want(L.m, L.v, L.f, L.fr, 1.9 * Math.exp(-L.v / 30), 'l', dt); let a = Math.min(w.a, w.need < -.9 ? w.need : w.need < -.35 ? -.3 : 9); if (w.hold) a = Math.min(a, -2); L.a += clamp(a - L.a, -5 * dt, 2 * dt); L.v = Math.max(0, L.v + L.a * dt); if (L.v < .08 && a < .05) L.v = L.a = 0; L.m += L.v * dt;
    for (const j of D.J) if (!L.seen.has(j.n) && L.m > j.m - 7 && L.m < j.m + 6) { L.seen.add(j.n); const h = rnd(); if (h < .3 && (j.r || j.l) && !j.ring) { L.out = j.r && (h < .2 || !j.l) ? 1 : -1; } else if (Math.abs(j.ang) > 40 && h < .6) L.out = j.ang < 0 ? 1 : -1; }
    const gap = L.m - D.m - LEN; if (gap > 240 || gap < -3) D.lead = null; else if (D.road?.k === 0 && L.m - D.m < 200 && rnd() < dt * .012) L.out = 1;
  }

  /** Zyklische Pflege: Weg verlaengern, Kacheln laden, Kreuzungen suchen */
  function maintain(v) {
    const P = D.path; if (t - eT > 1.1 && !D.busy) {
      eT = t; const ahead = at(P.c, P.cum, Math.min(P.len, D.m + 300 + v * 12)).p; D.busy = true;
      net.ensure(ahead, 420).then(async ok => { if (ok && D.path === P && P.kind === 'free' && P.len - D.m < Math.max(520, v * 28)) { await net.ensure(P.c.at(-1), 350); if (D.path === P) regrow(P.ids.length - 1, 800, D.auto && rnd() < .55 ? (rnd() < .5 ? -1 : 1) : 0, 150) || regrow(P.ids.length - 1, 800, 0); } }).catch(() => {}).finally(() => { D.busy = false; });
      const pose = at(P.c, P.cum, D.m); D.road = net.roadAt(pose.p, smoothBearing(P.c, P.cum, D.m, 6)) || D.road;
    }
    if (t - jT > 1.5 || !D.J.length && t - jT > .5) { jT = t; scan(); }
  }

  /** Ein Rechenschritt. o: {auto, thrF (Fahrprofil), ay, dist (ACC-Abstand 1..5), acc (gesetztes Tempo in m/s oder null), warp} -> gewuenschte Laengsbeschleunigung */
  D.think = (dt, v, o) => {
    t += dt; const P = D.path; if (!P) return null; D.auto = o.auto; maintain(v); if (!win || t - win.at > .3 || D.m > win.m0 + 60) profile(v, o.ay || 2.1); D.blind = o.lights === false; if (o.traffic !== false) traffic(dt, v); else D.lead = null; tlInfo();
    if (!o.auto && o.acc == null) return null;
    const f = 1.015 + .022 * Math.sin(t * .11) + .012 * Math.sin(t * .37 + 1), frei = (o.frei || 37) + 1.4 * Math.sin(t * .07), amax = Math.max(.35, 2.25 * o.thrF * Math.exp(-v / 27)) * (D.road?.ramp && v > 12 ? 1.5 : 1); const w = want(D.m, v, f, frei, o.acc == null ? amax : amax * .9, 'e', dt, o.acc ?? undefined); let a = w.a;
    if (w.need < -1.05) brakeOn = true; else if (w.need > -.45) brakeOn = false; if (brakeOn) a = Math.min(a, w.need * (v > 3 ? 1.04 : 1)); else if (w.need < -.32) a = Math.min(a, -.28 - v * .006);
    D.gap = 999; const L = D.lead; if (L && !(Math.abs(L.x) > 1.6)) { const gap = L.m - D.m - LEN; D.gap = gap; const T = o.acc != null ? .7 + o.dist * .32 : 1.35; a = Math.min(a, a > 0 ? amax * (1 - (v / Math.max(1, w.tgt)) ** 4) + idm(v, L.v, gap, T, Math.max(1.1, amax), 1.7) : Math.max(a, 0) + idm(v, L.v, gap, T, 1.4, 1.7)); if (gap < 3.4 && L.v < .3 && v < .6) w.hold = true; }
    if (w.hold && v < 1.3) a = Math.min(a, -Math.max(.5, v * 1.3)); a = clamp(a, -7.5, 4); const ju = v < 2 ? 1.6 : 2.2, jd = a < -3 ? 14 : a < -1 ? 4.2 : 2.6; if (v < .05 && a > 0 && aCmd < 0) aCmd = 0; aCmd += clamp(a - aCmd, -jd * dt, (aCmd < -.2 ? 4.5 : ju) * dt); if (v < .9 && aCmd < 0 && !w.hold) aCmd = Math.max(aCmd, -v * 1.5 - .15); D.hold = w.hold && v < .1; return aCmd;
  };
  D.reset = () => { aCmd = 0; brakeOn = false; };
  // Naechste Ampel fuer die Anzeige
  function tlInfo() { const now = clock(), j = D.J.find(x => x.s?.r?.t === 'light' && x.line > D.m - 2 && x.line < D.m + 420); if (!j) { D.tl = null; return; } const r = j.s.r, p = phase(r, now), s = j.line - D.m; let adv = null; if (s > 60) { const lim = Math.min(D.path.lim(D.m) || 100, 100); for (let q = lim; q >= 25; q -= 5) { if (phase(r, now + s / (q / 3.6)).s === 'g') { adv = q; break; } } } D.tl = { s: p.s, left: p.left, m: Math.max(0, s), adv, p: j.p, n: j.n }; }
  D.lights = () => D.J.filter(j => j.s?.r?.t === 'light' && j.m > D.m - 15).slice(0, 6).map(j => ({ p: at(D.path.c, D.path.cum, j.line).p, s: phase(j.s.r, clock()).s }));

  /** Strecke zuruecklegen und Pose liefern */
  D.advance = (ds, dt, v) => {
    const P = D.path; if (!P) return null; D.m = clamp(D.m + ds, 0, P.len); const L = P.lim(D.m); D.w += clamp((!L || L >= 80 ? 14 : 6.5) - D.w, -2 * dt, 2 * dt); const h = smoothBearing(P.c, P.cum, D.m, D.w); let j = null; for (const x of D.J) if (D.m > x.m + 7 && !x.done && Math.abs(x.ang) > 28) { x.done = true; j = x; } if (j) D.passed = Math.sign(j.ang); if (j && D.want && Math.sign(j.ang) === D.want) { D.want = 0; D.turned = true; } if (D.left && D.m > leftAt + 35) { D.left = false; D.offRoute = true; }
    return { p: glide(P.c, P.cum, D.m, D.w), h, k: D.curve(D.m + 1.5 + v * .25), end: P.len - D.m < .5 };
  };
  /** Naechstes echtes Abbiegen: fuer Blinker */
  D.next = () => D.J.find(j => j.m > D.m - 6 && Math.abs(j.ang) > 32 && !(j.ring && j.ow));
  return D;
}
