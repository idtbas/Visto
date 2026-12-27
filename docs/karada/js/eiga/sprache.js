// Text -> Silben mit Dauer, Vokal und Betonung. Daraus entstehen Lippenbewegung, Gesten und die gemurmelte Stimme.
const VOK = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', ä: 'e', ö: 'o', ü: 'u', y: 'i', á: 'a', à: 'a', é: 'e', è: 'e', ê: 'e', í: 'i', ó: 'o', ú: 'u', ā: 'a', ē: 'e', ī: 'i', ō: 'o', ū: 'u' };
const KANA = { a: 'あかさたなはまやらわがざだばぱゃぁ', i: 'いきしちにひみりぎじぢびぴぃ', u: 'うくすつぬふむゆるぐずづぶぷゅぅ', e: 'えけせてねへめれげぜでべぺぇ', o: 'おこそとのほもよろをごぞどぼぽょぉ' }, KV = {}; for (const k in KANA) for (const c of KANA[k]) KV[c] = k;
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
const DIPH = { ei: 'ai', ai: 'ai', eu: 'oi', äu: 'oi', au: 'au', ie: 'i', ee: 'e', oo: 'o', aa: 'a', ou: 'u' };
/** L: [{ t, d, v (Vokal), z (Zielvokal beim Doppellaut), l (Lippenschluss davor), a (Betonung 0..1), w (Wortanfang), f (Reibelaut) }], d: Gesamtdauer, P: Satzteile [t0, t1] */
export function silben(text, tempo = 1) {
  const s = String(text || '').toLowerCase().normalize('NFC'), L = [], P = []; let t = .06, i = 0, lip = false, reib = 0, start = true, p0 = t, wort = 0; const N = s.length, K = 1 / tempo;
  const pause = (d) => { if (L.length && t > p0 + .02) P.push([p0, t]); t += d * K; p0 = t; };
  while (i < N) {
    const c = s[i], z = s.slice(i, i + 2);
    let ka = KV[c]; const cc = c.charCodeAt(0); if (!ka && cc >= 0x30a1 && cc <= 0x30f6) ka = KV[String.fromCharCode(cc - 0x60)]; if (!ka && cc >= 0x4e00 && cc <= 0x9fff) { const h = hash(c); for (const q of [h, (h * 7) % 1].slice(0, h > .35 ? 2 : 1)) { L.push({ t, d: .115 * K, v: 'aiuoe'[Math.floor(q * 5)], l: false, a: start ? .8 : .25, w: start, f: 0 }); t += .125 * K; start = false; } i++; continue; }
    if (ka) { const klein = /[ゃゅょャュョ]/.test(c) && L.length; if (klein) L[L.length - 1].v = ka; else { L.push({ t, d: .115 * K, v: ka, l: /[まみむめもばびぶべぼぱぴぷぺぽ]/.test(c), a: start ? .8 : .25, w: start, f: /[さしすせそはひふへほ]/.test(c) ? .04 : 0 }); t += .125 * K; start = false; } i++; continue; }
    if (VOK[c]) { const dp = DIPH[z], v = dp ? dp[0] : VOK[c], zv = dp && dp[1] ? dp[1] : ''; let j = i + (dp ? 2 : 1), co = 0; while (j + co < N && /[bcdfghjklmnpqrstvwxzß]/.test(s[j + co])) co++; const lang = dp || co <= 1 || s[j] === 'h', d = (lang ? .150 : .110) * K; const a = start ? (wort > 3 ? 1 : .45) : .22; L.push({ t, d, v, z: zv, l: lip, a, w: start, f: reib }); t += d; lip = false; reib = 0; start = false; i = j; continue; }
    if (/[bcdfghjklmnpqrstvwxzß]/.test(c)) { if (start || i === 0 || !/[a-zäöüß]/.test(s[i - 1])) { let j = i; while (j < N && /[a-zäöüß]/.test(s[j])) j++; wort = j - i; } if (/[mbpfvw]/.test(c)) lip = true; if (/[sfzßxc]/.test(c)) reib = Math.min(.09, reib + .045); t += (/[ptkscfzß]/.test(c) ? .045 : .032) * K; i++; continue; }
    if (/[\s]/.test(c)) { start = true; t += .03 * K; } else if (/[,;:、–—-]/.test(c)) { pause(.20); start = true; } else if (/[.!?。！？]/.test(c)) { if (/[.!?。！？]/.test(s[i + 1] || '')) t += .10 * K; else pause(.34); start = true; } else if (c === '…') { pause(.45); start = true; } else if (/[0-9]/.test(c)) { for (const v of ['ei', 'e'].slice(0, 2)) { L.push({ t, d: .12 * K, v: v[0], l: false, a: .5, w: start, f: 0 }); t += .13 * K; } start = false; } else if (c === 'ー' && L.length) { L[L.length - 1].d += .1 * K; t += .1 * K; }
    if (start) { let j = i + 1; while (j < N && /[a-zäöüß]/.test(s[j])) j++; wort = j - i - 1; }
    i++;
  }
  if (t > p0 + .02) P.push([p0, t]); return { L, P, d: L.length ? L[L.length - 1].t + L[L.length - 1].d + .22 : Math.min(3, .6 + N * .05), frage: /[?？]\s*$/.test(s), ruf: /[!！]\s*$/.test(s) };
}
const MOR = { a: { MTH_A: .80 }, e: { MTH_E: .72, MTH_A: .12 }, i: { MTH_I: .72 }, o: { MTH_O: .78 }, u: { MTH_U: .80 } }, C5 = ['MTH_A', 'MTH_I', 'MTH_U', 'MTH_E', 'MTH_O'];
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
/** Mundformen zur Zeit t (Sekunden seit Beginn, bei Tempo 1) */
export function lippen(S, t, kraft = 1) {
  const o = {}; if (t < 0 || t > S.d) return o; const L = S.L; let lo = 0, hi = L.length; while (lo < hi) { const m = (lo + hi) >> 1; if (L[m].t <= t) lo = m + 1; else hi = m; }
  for (let i = Math.max(0, lo - 2); i < Math.min(L.length, lo + 1); i++) { const q = L[i], nx = L[i + 1], eng = nx && nx.t - (q.t + q.d) < .12, on = sm((t - q.t + .045) / (q.l ? .05 : .075)), off = 1 - sm((t - q.t - q.d + .03) / (eng ? (nx.l ? .05 : .11) : .11)), w = Math.min(on, off) * (.72 + .28 * q.a) * kraft; if (w <= 0) continue; let m = MOR[q.v] || MOR.a; if (q.z) { const u = sm((t - q.t - q.d * .25) / (q.d * .6)), b = MOR[q.z], r = {}; for (const k in m) r[k] = m[k] * (1 - u); for (const k in b) r[k] = (r[k] || 0) + b[k] * u; m = r; } for (const k in m) o[k] = Math.max(o[k] || 0, m[k] * w); }
  let s = 0; for (const k of C5) s += o[k] || 0; if (s > 1) for (const k of C5) if (o[k]) o[k] /= s; return o;
}
/** Betonungsschlaege: 0..1, ein kurzer Buckel je betonter Silbe (fuer Kopf und Haende) */
export function schlag(S, t) { let v = 0; for (const q of S.L) { if (q.a < .7) continue; const u = t - q.t + .06; if (u > 0 && u < .42) v = Math.max(v, q.a * (u < .10 ? sm(u / .10) : 1 - sm((u - .10) / .32))); } return v; }
