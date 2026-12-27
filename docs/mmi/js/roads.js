// Echtes Strassennetz aus den Vektorkacheln (OpenStreetMap ueber OpenFreeMap): damit faehrt der Wagen auch ohne Ziel auf Strassen.
import { dist, bearing, angDiff, at } from './geo.js';
const Z = 14, N = 2 ** Z, E = 4096, W = N * E;
const DRIVE = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5, service: 7 };
export const toG = ([lo, la]) => { const s = Math.sin(la * Math.PI / 180); return [(lo / 360 + .5) * W, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * W]; };
export const toLL = (x, y) => [(x / W - .5) * 360, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / W))) * 180 / Math.PI];

// ---------- Vektorkachel lesen (Protobuf, nur das Noetige) ----------
function reader(b, p = 0, end = b.length) {
  const v = () => { let r = 0, m = 1, c; do { c = b[p++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; };
  return { get p() { return p; }, set p(x) { p = x; }, more: () => p < end, v, sub() { const n = v(), s = p; p += n; return [s, p]; }, skip(t) { if (t === 0) v(); else if (t === 1) p += 8; else if (t === 2) { const n = v(); p += n; } else p += 4; }, str(s, e) { return new TextDecoder().decode(b.subarray(s, e)); } };
}
function value(b, s, e) { const r = reader(b, s, e); let o; while (r.more()) { const k = r.v(), f = k >> 3; if (f === 1) o = r.str(...r.sub()); else if (f === 4 || f === 5) o = r.v(); else if (f === 6) { const n = r.v(); o = n % 2 ? -(n + 1) / 2 : n / 2; } else if (f === 7) o = !!r.v(); else { r.skip(k & 7); o ??= 1; } } return o; }
export function parseTile(b, want) { const g = parseGen(b, want); let q; do q = g.next(); while (!q.done); return q.value; }
export function* parseGen(b, want) {
  const out = {}, r = reader(b);
  while (r.more()) {
    const k = r.v(); if (k >> 3 !== 3) { r.skip(k & 7); continue; } const [s, e] = r.sub(), l = reader(b, s, e); let name = '', ext = E; const fs = [], keys = [], vals = [];
    while (l.more()) { const q = l.v(), f = q >> 3; if (f === 1) { name = l.str(...l.sub()); if (!want.includes(name)) break; } else if (f === 2) fs.push(l.sub()); else if (f === 3) keys.push(l.str(...l.sub())); else if (f === 4) vals.push(value(b, ...l.sub())); else if (f === 5) ext = l.v(); else l.skip(q & 7); }
    if (!want.includes(name)) continue;
    const list = out[name] = []; let nr = 0; for (const [a, z] of fs) { if (!(++nr % 24)) yield; list.push((() => {
      const f = reader(b, a, z), p = {}, lines = []; let type = 0;
      while (f.more()) { const q = f.v(); if (q >> 3 === 3) type = f.v(); else f.skip(q & 7); }
      const g = reader(b, a, z); let x = 0, y = 0, cur;
      while (g.more()) {
        const q = g.v(), n = q >> 3;
        if (n === 2) { const [s2, e2] = g.sub(), t = reader(b, s2, e2); while (t.more()) { const kk = keys[t.v()]; p[kk] = vals[t.v()]; } }
        else if (n === 4) { const [s2, e2] = g.sub(), t = reader(b, s2, e2); while (t.more()) { const c = t.v(), id = c & 7; let cnt = c >> 3; if (id === 7) { cur?.length && cur.push([...cur[0]]); continue; } while (cnt--) { const dx = t.v(), dy = t.v(); x += dx % 2 ? -(dx + 1) / 2 : dx / 2; y += dy % 2 ? -(dy + 1) / 2 : dy / 2; if (id === 1) lines.push(cur = []); cur.push([x * E / ext, y * E / ext]); } } }
        else g.skip(q & 7);
      }
      return { p, type, lines };
    })()); }
  }
  return out;
}
// Linie auf die Kachel zuschneiden, damit sich Nachbarkacheln nicht ueberlappen
export function clip(l) {
  const out = []; let cur = null;
  for (let i = 0; i < l.length - 1; i++) {
    const a = l[i], b = l[i + 1]; let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]]; let ok = true;
    for (const [p, q] of [[-d[0], a[0]], [d[0], E - a[0]], [-d[1], a[1]], [d[1], E - a[1]]]) { if (p === 0) { if (q < 0) ok = false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (!ok || t0 > t1) { cur = null; continue; } const P = t => [a[0] + d[0] * t, a[1] + d[1] * t]; if (!cur || t0 > 0) out.push(cur = [P(t0)]); cur.push(P(t1)); if (t1 < 1) cur = null;
  }
  return out.filter(c => c.length > 1);
}

// ---------- Netz ----------
export function createNet(fetchTile) {
  const tiles = new Map(), loaded = new Set(), nodes = [], hash = new Map(), segGrid = new Map(), town = []; const C = 128, key = (x, y) => Math.round(x) * 7e8 + Math.round(y);
  const near = (x, y, r = 1.6) => { let best = -1, bd = r * r; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const n = hash.get(key(x + i, y + j)); if (n != null) { const d = (nodes[n].x - x) ** 2 + (nodes[n].y - y) ** 2; if (d <= bd) { bd = d; best = n; } } } return best; };
  const node = (x, y, r) => { let n = near(x, y, r); if (n < 0) { n = nodes.length; nodes.push({ x, y, e: [] }); hash.set(key(x, y), n); } return n; };
  const link = (a, b, w) => { if (a === b || nodes[a].e.some(e => e.to === b)) return; nodes[a].e.push({ to: b, w, f: 1 }); nodes[b].e.push({ to: a, w, f: -1 }); };
  const unlink = (a, b) => { nodes[a].e = nodes[a].e.filter(e => e.to !== b); nodes[b].e = nodes[b].e.filter(e => e.to !== a); };
  const cells = (a, b, fn) => { const x0 = Math.floor(Math.min(a.x, b.x) / C), x1 = Math.floor(Math.max(a.x, b.x) / C), y0 = Math.floor(Math.min(a.y, b.y) / C), y1 = Math.floor(Math.max(a.y, b.y) / C); for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) fn(i * 1e6 + j); };
  function build(tx, ty, T) {
    const ox = tx * E, oy = ty * E, segs = [], names = [];
    for (const f of T.landuse || []) if (/residential|commercial|industrial|retail|school|hospital/.test(f.p.class)) for (const l of f.lines) town.push(l.map(q => [q[0] + ox, q[1] + oy]));
    for (const f of T.transportation_name || []) for (const l of f.lines) names.push({ n: f.p['name:de'] || f.p.name || '', r: f.p.ref || '', l });
    for (const f of T.transportation || []) {
      const c = f.p.class; if (!(c in DRIVE) || f.type !== 2 || /driveway|parking_aisle|drive-through/.test(f.p.service || '') || f.p.access === 'no') continue;
      for (const l of f.lines) for (const q of clip(l)) { const w = { c, k: DRIVE[c], ow: +f.p.oneway || 0, ramp: !!f.p.ramp, br: f.p.brunnel === 'bridge' || f.p.brunnel === 'tunnel' ? f.p.brunnel : '', ly: +f.p.layer || 0, n: '', r: '' }; let p = -1; const mid = q[q.length >> 1]; nameOf(w, mid, names); for (const v of q) { const n = node(v[0] + ox, v[1] + oy); if (p >= 0 && n !== p) { link(p, n, w); segs.push([p, n, w]); } p = n; } }
    }
    // Kreuzungen ohne gemeinsamen Stuetzpunkt nachtragen (gleiche Ebene) und lose Enden anschliessen
    for (const s of segs) cells(nodes[s[0]], nodes[s[1]], k => { (segGrid.get(k) || segGrid.set(k, []).get(k)).push(s); });
    const done = new Set(); for (const s of segs) { const [a, b, w] = s, A = nodes[a], B = nodes[b], hits = []; cells(A, B, k => { for (const o of segGrid.get(k)) { if (o === s || o.dead || s.dead) continue; const [c, d, w2] = o; if (c === a || c === b || d === a || d === b || w2.ly !== w.ly || w2.br !== w.br) continue; const C1 = nodes[c], D1 = nodes[d]; const rx = B.x - A.x, ry = B.y - A.y, sx = D1.x - C1.x, sy = D1.y - C1.y, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-6) continue; const t = ((C1.x - A.x) * sy - (C1.y - A.y) * sx) / den, u = ((C1.x - A.x) * ry - (C1.y - A.y) * rx) / den; const eT = 1.8 / Math.hypot(rx, ry), eU = 1.8 / Math.hypot(sx, sy); if (t > -eT && t < 1 + eT && u > -eU && u < 1 + eU) hits.push([t, o, A.x + rx * t, A.y + ry * t]); } });
      const uniq = hits.filter(h => { const k = h[1]; if (done.has(k) && k.dead) return false; return true; }); if (!uniq.length) continue; uniq.sort((p, q) => p[0] - q[0]); const chain = [a]; for (const h of uniq) { const n = node(h[2], h[3], 1.9); const [c, d, w2] = h[1]; if (n !== c && n !== d && !h[1].dead) { unlink(c, d); link(c, n, w2); link(n, d, w2); h[1].dead = true; for (const q of [[c, n, w2], [n, d, w2]]) cells(nodes[q[0]], nodes[q[1]], k => { (segGrid.get(k) || segGrid.set(k, []).get(k)).push(q); }); } if (n !== chain.at(-1) && n !== b) chain.push(n); }
      if (chain.length > 1) { unlink(a, b); s.dead = true; chain.push(b); for (let i = 1; i < chain.length; i++) { link(chain[i - 1], chain[i], w); const q = [chain[i - 1], chain[i], w]; cells(nodes[q[0]], nodes[q[1]], k => { (segGrid.get(k) || segGrid.set(k, []).get(k)).push(q); }); } } }
  }
  function nameOf(w, m, names) { let bd = 900; for (const o of names) for (let i = 0; i < o.l.length - 1; i++) { const a = o.l[i], b = o.l[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = (a[0] + dx * t - m[0]) ** 2 + (a[1] + dy * t - m[1]) ** 2; if (d < bd) { bd = d; w.n = o.n; w.r = o.r; if (d < 1) return; } } if (bd > 30) { w.n = ''; w.r = ''; } }
  async function ensure(pos, r = 700) {
    const [x, y] = toG(pos), rr = r / (dist(toLL(x, y), toLL(x + 1000, y)) / 1000), jobs = [];
    for (let i = Math.floor((x - rr) / E); i <= Math.floor((x + rr) / E); i++) for (let j = Math.floor((y - rr) / E); j <= Math.floor((y + rr) / E); j++) { const k = i + '/' + j; if (!tiles.has(k)) tiles.set(k, fetchTile(Z, i, j).then(b => { build(i, j, parseTile(new Uint8Array(b), ['transportation', 'transportation_name', 'landuse'])); townMemo.clear(); rings.clear(); loaded.add(k); }).catch(() => { setTimeout(() => tiles.delete(k), 20000); })); jobs.push(tiles.get(k)); }
    await Promise.all(jobs); return nodes.length > 0;
  }
  const inside = (x, y) => { for (const p of town) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  // Ortslage aus dem Umfeld, damit kurze Luecken zwischen Wohngebieten nicht als Landstrasse gelten
  const townMemo = new Map(); const inTown = (x, y) => { const k = Math.round(x / 60) * 1e7 + Math.round(y / 60); let v = townMemo.get(k); if (v == null) { let n = inside(x, y) ? 3 : 0; for (let i = 0; i < 18 && n < 6; i++) { const a = i * Math.PI / 9, r = [220, 520, 900][i % 3]; if (inside(x + Math.cos(a) * r, y + Math.sin(a) * r)) n++; } townMemo.set(k, v = n >= 6); } return v; };
  const limit = (w, x, y) => { if (w.c === 'motorway') return w.ramp ? 60 : 130; if (w.c === 'trunk') return w.ramp ? 60 : inTown(x, y) ? 70 : 100; if (w.c === 'service') return 20; const t = inTown(x, y); return w.c === 'minor' ? t ? 30 : 70 : t ? 50 : 100; };
  // Naechste Strasse zu einem Punkt, passend zur Fahrtrichtung
  function snap(pos, head, max = 60) {
    const [x, y] = toG(pos), u = dist(toLL(x, y), toLL(x + 1000, y)) / 1000; let best = null, bs = 1e9; const R = Math.ceil(max / u / C);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const s of segGrid.get((Math.floor(x / C) + i) * 1e6 + Math.floor(y / C) + j) || []) { if (s.dead) continue; const A = nodes[s[0]], B = nodes[s[1]], dx = B.x - A.x, dy = B.y - A.y, t = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(A.x + dx * t - x, A.y + dy * t - y) * u; if (d > max) continue; const b = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, f = Math.abs(angDiff(b, head)), w = s[2]; let fwd = f <= 90; if (w.ow === 1) fwd = true; if (w.ow === -1) fwd = false; const sc = d + (fwd ? f : 180 - f) * .12 + (w.k > 5 ? 14 : 0); if (sc < bs) { bs = sc; best = { a: fwd ? s[0] : s[1], b: fwd ? s[1] : s[0], w, d, t: fwd ? t : 1 - t }; } }
    return best;
  }
  const allowed = e => !(e.w.ow === 1 && e.f < 0) && !(e.w.ow === -1 && e.f > 0);
  const probe = (a, e, m = 26) => { const u = unit(nodes[a]); let p = a, n = e.to, L = 0; for (let i = 0; i < 12; i++) { L += Math.hypot(nodes[n].x - nodes[p].x, nodes[n].y - nodes[p].y) * u; if (L >= m) break; const nx = nodes[n].e.filter(q => q.to !== p); if (nx.length !== 1) break; p = n; n = nx[0].to; } return { n, L }; };
  const unit = n => dist(toLL(n.x, n.y), toLL(n.x + 1000, n.y)) / 1000; const brg = (a, b) => (Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI + 360) % 360;
  const dead = (a, e) => { let p = a, n = e.to, L = 0; const u = unit(nodes[a]); for (let i = 0; i < 40 && L < 220; i++) { L += Math.hypot(nodes[n].x - nodes[p].x, nodes[n].y - nodes[p].y) * u; const nx = nodes[n].e.filter(q => q.to !== p && allowed(q)); if (!nx.length) return true; if (nx.length > 1) return false; p = n; n = nx[0].to; } return false; };
  /** Alle Moeglichkeiten an einem Knoten: Winkel relativ zur Fahrtrichtung, links negativ. */
  function options(prev, n, inB) { return nodes[n].e.filter(e => e.to !== prev && allowed(e)).map(e => { const q = probe(n, e); return { e, ang: angDiff(inB, brg(nodes[n], nodes[q.n])) }; }).filter(o => Math.abs(o.ang) < 160); }
  // Kreisverkehr: Einbahnring, dem man links herum folgt, bis man wieder am Anfang ist
  const rings = new Map(); function ring(n) {
    if (rings.has(n)) return rings.get(n); let res = null; const u = unit(nodes[n]);
    for (const e0 of nodes[n].e) { if (!e0.w.ow || !allowed(e0) || res) continue; const ids = [n]; let p = n, e = e0, L = 0; for (let i = 0; i < 60; i++) { L += Math.hypot(nodes[e.to].x - nodes[p].x, nodes[e.to].y - nodes[p].y) * u; if (e.to === n) { if (L > 25) res = { ids, w: e0.w }; break; } if (L > 260) break; ids.push(e.to); const inB = brg(nodes[p], nodes[e.to]), op = options(p, e.to, inB).filter(o => o.e.w.ow).sort((a, b) => a.ang - b.ang); if (!op.length || op[0].ang > 25) break; p = e.to; e = op[0].e; } }
    if (res) { let sum = 0; const q = res.ids; for (let i = 0; i < q.length; i++) sum += angDiff(brg(nodes[q[i]], nodes[q[(i + 1) % q.length]]), brg(nodes[q[(i + 1) % q.length]], nodes[q[(i + 2) % q.length]])); if (Math.abs(sum + 360) > 40) res = null; }
    rings.set(n, res); return res;
  }
  // Ausfahrt waehlen, deren Richtung zum Wunsch passt; liefert die Knoten bis zur ersten Kante nach dem Ring
  function through(n, inB, want) { const R = ring(n), set = new Set(R.ids), aim = inB + (want < 0 ? -90 : want > 0 ? 90 : 0); let best = null; R.ids.forEach((id, i) => { for (const e of nodes[id].e) { if (set.has(e.to) || !allowed(e) || i === 0) continue; const b = brg(nodes[id], nodes[probe(id, e, 20).n]), s = Math.abs(angDiff(aim, b)) + Math.max(0, e.w.k - 5) * 25 + (dead(id, e) ? 70 : 0); if (!best || s < best.s) best = { s, i, e, turned: Math.abs(angDiff(inB, b)) > 40 }; } }); return best && { ids: [...R.ids.slice(1, best.i + 1), best.e.to], w: R.w, e: best.e, turned: best.turned }; }
  function pick(opts, w, want, n) {
    const D = o => Math.abs(o.ang) + Math.max(0, o.e.w.k - w.k) * 9 + (o.e.w.k > 5 && w.k <= 5 ? 60 : 0) + (o.e.w.ramp && !w.ramp ? 30 : 0) + (dead(n, o.e) ? 90 : 0) + (w.n && o.e.w.n === w.n ? -14 : 0);
    if (want) { const s = opts.filter(o => (want < 0 ? o.ang < -22 : o.ang > 22) && Math.abs(o.ang) < 128); const slip = opts.filter(o => want > 0 && o.e.w.ramp && !w.ramp && o.ang > 2); const c = slip.length ? slip : s; if (c.length) return { o: c.sort((a, b) => Math.abs(Math.abs(a.ang) - 75) - Math.abs(Math.abs(b.ang) - 75) + (dead(n, a.e) ? 40 : 0) - (dead(n, b.e) ? 40 : 0))[0], turned: true }; }
    return { o: [...opts].sort((a, b) => D(a) - D(b))[0], turned: false };
  }
  /** Weg voraus: ab Kante a->b rund `len` Meter weit; want: -1 links, 1 rechts, 0 dem Verlauf folgen */
  function walk(a, b, w, len, want = 0, minTurn = 0) {
    const ids = [a, b], ways = [w], jn = []; let L = 0, wp = w; const u = unit(nodes[a]); let turned = false; L = Math.hypot(nodes[b].x - nodes[a].x, nodes[b].y - nodes[a].y) * u;
    for (let i = 0; i < 900 && L < len; i++) {
      const p = ids.at(-2), n = ids.at(-1); let back = ids.length - 1, d = 0; while (back > 0 && d < 16) { d += Math.hypot(nodes[ids[back]].x - nodes[ids[back - 1]].x, nodes[ids[back]].y - nodes[ids[back - 1]].y) * u; back--; } const inB = brg(nodes[ids[back]], nodes[n]); const op = options(p, n, inB); if (!op.length) { const uT = nodes[n].e.find(e => e.to === p); if (!uT || jn.at(-1)?.t === 'end') break; jn.push({ m: L, i: ids.length - 1, t: 'end', n }); break; }
      if (!wp.ow || !ring(p)) { const R = ring(n) && through(n, inB, !turned && L >= minTurn ? want : 0); if (R) { jn.push({ m: L, i: ids.length - 1, t: 'round', n }); if (want && L >= minTurn) turned ||= L; for (const id of R.ids) { L += Math.hypot(nodes[id].x - nodes[ids.at(-1)].x, nodes[id].y - nodes[ids.at(-1)].y) * u; ids.push(id); ways.push(id === R.ids.at(-1) ? R.e.w : R.w); } wp = R.e.w; continue; } }
      let o = op[0]; if (op.length > 1) { const r = pick(op, wp, !turned && L >= minTurn ? want : 0, n); o = r.o; if (r.turned) turned = L; const others = op.filter(q => q !== o); jn.push({ m: L, i: ids.length - 1, t: 'x', n, ang: o.ang, deg: nodes[n].e.length, k: wp.k, kx: Math.min(...others.map(q => q.e.w.k)), k2: o.e.w.k, l: others.some(q => q.ang < -22) || o.ang < -22, r: others.some(q => q.ang > 22) || o.ang > 22, turn: r.turned }); }
      else if (nodes[n].e.length > 2 && Math.abs(o.ang) > 20) jn.push({ m: L, i: ids.length - 1, t: 'x', n, ang: o.ang, deg: nodes[n].e.length, k: wp.k, kx: Math.min(...nodes[n].e.map(q => q.w.k)), k2: o.e.w.k });
      wp = o.e.w; ids.push(o.e.to); ways.push(wp); L += Math.hypot(nodes[o.e.to].x - nodes[n].x, nodes[o.e.to].y - nodes[n].y) * u;
    }
    return { ids, ways, jn, len: L, turned };
  }
  /** Kreuzungen entlang einer Linie zwischen zwei Streckenmetern: eigener und querender Strassenrang, Arme links/rechts. */
  function junctions(c, cum, m0, m1) {
    const seen = new Set(), out = [];
    for (let m = m0; m <= m1; m += 9) { const q = at(c, cum, m), [x, y] = toG(q.p), gx = Math.floor(x / C), gy = Math.floor(y / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of segGrid.get((gx + i) * 1e6 + gy + j) || []) if (!s.dead) for (const n of [s[0], s[1]]) if (!seen.has(n) && nodes[n].e.length > 2 && (nodes[n].x - x) ** 2 + (nodes[n].y - y) ** 2 < 900) { seen.add(n); const r = junction(n, c, cum, m); if (r) out.push(r); } }
    return out.sort((a, b) => a.m - b.m);
  }
  function junction(n, c, cum, m) {
    const p = toLL(nodes[n].x, nodes[n].y); let bm = m, bd = 1e9; for (let q = m - 24; q <= m + 24; q += 1.5) { const d = dist(at(c, cum, q).p, p); if (d < bd) { bd = d; bm = q; } } if (bd > 6.5) return null;
    const A = at(c, cum, bm - 15).p, B = at(c, cum, bm + 15).p, bi = bearing(A, p), bo = bearing(p, B); let own = null, og = 99, l = false, r = false, kx = 9, nx = null; const arms = [];
    for (const e of nodes[n].e) { const q = probe(n, e, 15), b = brg(nodes[n], nodes[q.n]), back = Math.abs(angDiff(b, bi + 180)), fw = Math.abs(angDiff(b, bo)); if (back < og && back < 40) { og = back; own = e.w; } arms.push({ e, b, back, fw }); }
    if (!own) return null; for (const a of arms) { if (a.back < 28 || a.fw < 28) continue; const rel = angDiff(bi, a.b); if (a.e.w.k > 5 && own.k <= 5) continue; if (rel < 0) l = true; else r = true; if (a.e.w.k < kx) { kx = a.e.w.k; nx = a.e.w; } }
    return nx ? { m: bm, n, ow: !!own.ow, ring: !!ring(n), k: own.k, kx, l, r, ang: angDiff(bi, bo), ramp: own.ramp, p } : null;
  }
  /** Strassenklasse unter einem Punkt */
  function roadAt(pos, head) { const s = snap(pos, head, 14); return s && { k: s.w.k, c: s.w.c, ow: !!s.w.ow, ramp: s.w.ramp, br: s.w.br, name: s.w.n, ref: s.w.r, town: inTown(nodes[s.b].x, nodes[s.b].y), lim: limit(s.w, nodes[s.b].x, nodes[s.b].y) }; }
  /** Alle Strassenstuecke mit Mittelpunkt im Rechteck: [Knoten, Knoten, Weg] */
  function segs(x0, y0, x1, y1) { const S = new Set(); for (let i = Math.floor(x0 / C) - 1; i <= Math.floor(x1 / C) + 1; i++) for (let j = Math.floor(y0 / C) - 1; j <= Math.floor(y1 / C) + 1; j++) for (const s of segGrid.get(i * 1e6 + j) || []) { if (s.dead) continue; const a = nodes[s[0]], b = nodes[s[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (mx >= x0 && mx < x1 && my >= y0 && my < y1) S.add(s); } return [...S]; }
  const coord = i => toLL(nodes[i].x, nodes[i].y);
  const has = p => { const [x, y] = toG(p); return [[-9, -9], [9, -9], [-9, 9], [9, 9]].every(([i, j]) => loaded.has(Math.floor((x + i) / E) + '/' + Math.floor((y + j) / E))); }; const inArm = (n, b) => nodes[n].e.map(e => ({ a: e.to, w: e.w, d: Math.abs(angDiff(brg(nodes[n], nodes[probe(n, e, 15).n]), b + 180)) })).sort((x, y) => x.d - y.d)[0];
  return { ensure, has, segs, inTown, inArm, snap, walk, coord, junctions, roadAt, limit: (w, i) => limit(w, nodes[i].x, nodes[i].y), nodes, stats: () => ({ nodes: nodes.length, tiles: tiles.size, town: town.length, loose: nodes.filter(n => n.e.length === 1).length, x3: nodes.filter(n => n.e.length > 2).length }) };
}
let tpl; const raw = new Map();
/** Vektorkachel holen; die letzten bleiben im Speicher, weil Fahrlogik und 3D-Welt dieselben brauchen */
export function fetchTile(z, x, y) { const k = `${z}/${x}/${y}`; let p = raw.get(k); if (!p) { p = load(z, x, y); raw.set(k, p); p.catch(() => raw.delete(k)); if (raw.size > 14) raw.delete(raw.keys().next().value); } return p; }
async function load(z, x, y) { tpl ||= fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(j => j.tiles[0]).catch(e => { tpl = null; throw e; }); const u = (await tpl).replace('{z}', z).replace('{x}', x).replace('{y}', y); const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }

// ---------- Linien glaetten: Ecken werden zu befahrbaren Boegen ----------
export function smooth(c, keep) {
  if (c.length < 3) return keep ? { c, map: c.map((_, i) => i) } : c; const o = [c[0]], map = [0]; 
  for (let i = 1; i < c.length - 1; i++) {
    const a = o.at(-1), b = c[i], d = c[i + 1], l2 = dist(b, d), l1 = dist(a, b); map[i] = o.length; if (l1 < .3) continue; const th = Math.abs(angDiff(bearing(a, b), bearing(b, d)));
    if (th < 1.5 || th > 172 || l2 < .5) { o.push(b); continue; }
    const r = th > 50 ? 9.5 : th > 18 ? 28 : 160, t = Math.min(r * Math.tan(th * Math.PI / 360), l1 * .9, l2 * .45), P = [b[0] + (a[0] - b[0]) * t / l1, b[1] + (a[1] - b[1]) * t / l1], Q = [b[0] + (d[0] - b[0]) * t / l2, b[1] + (d[1] - b[1]) * t / l2], n = Math.max(2, Math.min(9, Math.round(th / 11)));
    for (let k = 0; k <= n; k++) { const u = k / n, v = 1 - u; o.push([v * v * P[0] + 2 * u * v * b[0] + u * u * Q[0], v * v * P[1] + 2 * u * v * b[1] + u * u * Q[1]]); if (k === n >> 1) map[i] = o.length - 1; }
  }
  o.push(c.at(-1)); map[c.length - 1] = o.length - 1; return keep ? { c: o, map } : o;
}
