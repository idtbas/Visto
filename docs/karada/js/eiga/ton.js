// Tonspur: sammelt alles, was in einer Szene klingt, spielt es bildgenau ab und mischt es fuer den fertigen Film.
import { SR, GERAEUSCH, ATMO, murmel, wuerfel } from './klang.js';
import { spiele, hall } from './musik.js';
import { hash } from './sprache.js';
import { musikDavor, musikBis, stimmeBei } from './modell.js';

const ez = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const BODEN = { strand: 'sand', wald: 'gras', wiese: 'gras', dojo: 'holz', zimmer: 'holz', klasse: 'holz', arena: 'sand', wolken: 'gras' };
/** Atmosphaere zu Ort, Tageszeit und Wetter: [Name, Lautstaerke] */
export function atmoVon(sz) {
  const n = /nacht|blau/.test(sz.zeit), re = /regen|gewitter/.test(sz.wetter), sc = sz.wetter === 'schnee', L = [], I = /klasse|zimmer|dojo/.test(sz.set), k = I ? .35 : 1; if (re) L.push(['regen', I ? .30 : .62]); if (I) L.push(['raum', .8]);
  if (/strand/.test(sz.set)) L.push(['wellen', .62]); if (/stadt/.test(sz.set)) L.push(['stadt', .55], ['menge', .22]); if (/bahnsteig|strasse/.test(sz.set)) L.push(['stadt', .20]); if (/wald/.test(sz.set)) L.push(['bach', .16]); if (/arena|wolken|wiese|dach/.test(sz.set)) L.push(['wind', .42]); if (/schrein/.test(sz.set)) L.push(['wind', .22]); if (sc) L.push(['wind', .30 * k]); if (sz.set === 'leere') L.push(['weltraum', .20]); if (sz.set === 'klasse' && !n) L.push(['menge', .10]);
  if (!re && !sc && sz.set !== 'leere' && sz.set !== 'arena') { if (n) { if (!/stadt/.test(sz.set)) L.push(['grillen', .30 * k]); } else if (/tag|gold|abend/.test(sz.zeit) && /klasse|strasse|schrein|wiese|bahnsteig|dach|dojo|zimmer/.test(sz.set)) L.push([sz.zeit === 'tag' ? 'zikaden' : 'voegel', .26 * k]); else if (/morgen|tag|gold/.test(sz.zeit)) L.push(['voegel', .30 * k]); } return L;
}
/** Blitze eines Gewitters, fest je Szene */
export function blitze(sz) { if (sz.wetter !== 'gewitter') return []; const r = wuerfel(hash(sz.id + 'b')), L = []; let t = 1.2 + r() * 1.5; while (t < sz.d) { L.push([t, .5 + r() * .5]); t += 3.2 + r() * 5.5; } return L; }
export const zugZeiten = (sz) => { if (sz.set !== 'bahnsteig') return []; const L = []; if (sz.halt) { const [a, b] = sz.halt; if (a > 0) L.push(a - 3.2); if (b != null && b < sz.d) L.push(b + .3); return L; } for (let t = sz.zug ?? 3.9; t < sz.d; t += 26) if (t >= -1) L.push(t); return L; };

const fest = new Map(), warten = new Map();
export class Ton {
  constructor() { this.laut = 1; this.aufn = new Map(); this.quellen = []; }
  /** muss aus einer Beruehrung heraus gerufen werden */
  wecken() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C({ latencyHint: 'interactive' }); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* aeltere Safaris */ } this.aus = this.netz(this.ctx, this.ctx.destination); } if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return this.ctx; }
  netz(c, ziel) { const L = c.createDynamicsCompressor(), H = c.createConvolver(), hg = c.createGain(), mu = c.createGain(), st = c.createGain(), ge = c.createGain(), at = c.createGain(), g = c.createGain(); L.threshold.value = -5; L.ratio.value = 12; L.attack.value = .003; L.release.value = .15; H.buffer = hall(c, 1.9, 3); hg.gain.value = .8; for (const n of [mu, st, ge, at]) n.connect(g); hg.connect(H); H.connect(g); g.connect(L); L.connect(ziel); g.gain.value = this.laut; return { musik: mu, stimme: st, ger: ge, atmo: at, hall: hg, g }; }
  puffer(k, f, stereo) { let b = fest.get(k); if (b) return b; const x = f(); const c = this.ctx || (this.stumm ??= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, SR)); b = c.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); fest.set(k, b); void stereo; return b; }
  /** Aufnahme als Puffer (aus dem Speicher) */
  async aufnahme(id, holen) { if (this.aufn.has(id)) return this.aufn.get(id); const blob = await holen(id); if (!blob) return null; const c = this.ctx || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, SR), a = await blob.arrayBuffer(), b = await new Promise((ok, no) => { const p = c.decodeAudioData(a, ok, no); p?.then?.(ok, no); }); this.aufn.set(id, b); return b; }
  /** Einblicke: alles, was in der Szene klingt. { t, art, k (Schluessel), mach (baut den Puffer), g, p, schleife, ein, aus, d, bus, hall } */
  plan(film, sz, spiel, allein) {
    const i = Math.max(0, film.sz.indexOf(sz));
    const L = [], push = (o) => L.push(o), ca = (w) => film.cast.find((c) => c.id === w), m = film.misch || {}, V = { musik: m.musik ?? .8, stimme: m.stimme ?? 1, ger: m.ger ?? .85, atmo: m.atmo ?? .8 };
    if (sz.atmo !== false) for (const [n, g] of atmoVon(sz)) push({ t: 0, d: sz.d, bus: 'atmo', k: 'a:' + n, mach: ATMO[n], g: g * V.atmo * .55, schleife: 1, ein: .4, aus: .5 });
    if (sz.ger !== false && spiel) { let n = 0; const letzte = {}; for (const e of [...spiel.ereignisse(), ...(spiel.kraftEv?.(sz) || [])]) { if (e.t < 0 || e.t > sz.d) continue; const o = e.x !== undefined ? e : spiel.R.get(e.w)?.ort(e.t), p = o ? Math.max(-.7, Math.min(.7, o.x / 6)) : 0, art = e.art; if (art === 'schritt') { const b = sz.wetter === 'regen' || sz.wetter === 'gewitter' ? 'wasser' : BODEN[sz.set] || 'hart', v = n++ % 5; push({ t: e.t, bus: 'ger', k: 's:' + b + v, mach: () => GERAEUSCH.schritt(.8, b), g: .34 * e.stark * V.ger, p, rate: .92 + v * .04 }); } else if (GERAEUSCH[art]) { if (letzte[art + e.w] > e.t - .08) continue; letzte[art + e.w] = e.t; push({ t: Math.max(0, e.t - (/wusch|hieb|faust/.test(art) ? .12 : 0)), bus: 'ger', k: 'g:' + art, mach: GERAEUSCH[art], g: ({ stoff: .5, landung: .6, einschlag: 1, abheben: .8, sprung: .6, aura: .55, strahl: .9 }[art] ?? .8) * V.ger * (e.x !== undefined ? .3 + .6 * e.stark : 1), ...(e.x !== undefined ? { rate: .82 + .36 * ((e.t * 37.7) % 1) } : {}), p, hall: /einschlag|block|strahl|explosion/.test(art) ? .35 : .08 }); } } }
    for (const [t, s] of blitze(sz)) push({ t: t + .25 + (1 - s) * 1.6, bus: 'ger', k: 'g:donner', mach: GERAEUSCH.donner, g: s * .8 * V.ger, hall: .3 }); for (const t of zugZeiten(sz)) if (sz.ger !== false) push({ t: Math.max(0, t - .4), bus: 'ger', k: 'g:zug', mach: GERAEUSCH.zug, g: .7 * V.ger });
    for (const c of sz.clips) {
      if (c.t >= sz.d) continue; if (c.k === 'text') { const f = ca(c.w), g = (c.v ?? 1) * V.stimme; if (c.aud) push({ t: c.t + (c.audAb || 0), bus: 'stimme', aud: c.aud, g: g * 1.0, rate: c.audR || 1, hall: c.stil === 'gedanke' ? .7 : .05, d: c.d + .4 }); else if ((film.stimmen || 'murmel') === 'murmel' && c.s?.trim() && f?.st?.a !== 'stumm') { const st = { h: f ? stimmeBei(film, film.sz.indexOf(sz), f, c.t + .1).h : .5, k: f?.st?.k ?? .2, fluestern: c.stil === 'fluestern', ruf: c.stil === 'ruf' || /wut|ruf/.test(c.x || ''), leise: 0 }, d = Math.round(c.d * 50) / 50; push({ t: c.t, bus: 'stimme', k: 'm:' + [c.s, st.h, st.k, c.stil, st.ruf, d].join('|'), mach: () => murmel(c.s, st, d).b, g: g * .62, hall: c.stil === 'gedanke' ? .8 : .06 }); } }
      else if (c.k === 'ton') { if (c.aud) push({ t: c.t, bus: 'ger', aud: c.aud, g: (c.v ?? 1) * V.ger, d: c.d, aus: .1 }); else if (GERAEUSCH[c.n]) push({ t: c.t, bus: 'ger', k: 'g:' + c.n, mach: GERAEUSCH[c.n], g: (c.v ?? 1) * V.ger, hall: .15 }); else if (ATMO[c.n]) push({ t: c.t, bus: 'atmo', k: 'a:' + c.n, mach: ATMO[c.n], g: (c.v ?? 1) * .5, schleife: 1, d: c.d, ein: .3, aus: .4 }); }
      else if (c.k === 'musik') musik(c, c.t, i);
      else if (c.k === 'fx' && c.laut !== false) { const n = { reisszoom: 'zoom', blitzlicht: 'umschlag', schlagbild: 'treffer', wisch: 'umschlag', schock: 'schock' }[c.n]; if (n) push({ t: c.t, bus: 'ger', k: 'g:' + n, mach: GERAEUSCH[n], g: .5 * V.ger }); }
    }
    if (allein) for (const q of musikDavor(film, i)) if (!sz.clips.some((c) => c.k === 'musik' && c.t < .05)) musik(q.c, q.von, q.k);
    function musik(c, t, k) { const d = c.weiter ? musikBis(film, k, c) : Math.min(c.d, sz.d - c.t); if (c.aud) push({ weiter: c.weiter, t, bus: 'musik', aud: c.aud, ab: c.ab || 0, g: (c.v ?? .8) * V.musik, d, ein: c.auf ?? .05, aus: c.zu ?? .8, schleife: 1, duck: 1 }); else push({ weiter: c.weiter, t, bus: 'musik', mus: [c.n, d, c.saat || 0], g: (c.v ?? .8) * V.musik * .8, d, ein: c.auf ?? 0, aus: c.zu ?? .05, duck: 1 }); }
    // Musik weicht dem Dialog
    L.duck = sz.clips.filter((c) => c.k === 'text' && c.t < sz.d).map((c) => [c.t, c.t + c.d]).sort((a, b) => a[0] - b[0]); return L;
  }
  /** alle Puffer bauen; holen(id) liefert Aufnahmen */
  async lade(L, holen, melde) {
    let i = 0, t0 = performance.now(); for (const q of L) { if (q.b) continue; if (q.aud) q.b = await this.aufnahme(q.aud, holen).catch(() => null); else if (q.mus) q.b = await spiele(...q.mus).catch(() => null); else if (q.mach) q.b = this.puffer(q.k, q.mach); i++; melde?.(i / L.length); if (performance.now() - t0 > 24) { await new Promise((r) => setTimeout(r)); t0 = performance.now(); } } return L;
  }
  setze(c, N, L, q, ab, w0) {
    if (!q.b) return null; const d = q.d ?? (q.b.duration / (q.rate || 1)), end = q.t + d; if (end <= ab + .01) return null; const s = c.createBufferSource(), g = c.createGain(), t = Math.max(0, q.t - ab), off = Math.max(0, ab - q.t), G = g.gain, da = d - off; s.buffer = q.b; if (q.rate) s.playbackRate.value = q.rate; if (q.schleife) s.loop = true; const T = w0 + t, ein = q.ein && off < q.ein ? q.ein - off : 0, aus = q.aus ?? .02; G.setValueAtTime(ein ? q.g * (1 - ein / q.ein) + 1e-4 : q.g, T); if (ein) G.linearRampToValueAtTime(q.g, T + ein); if (q.duck && L.duck?.length) { for (const [a, b] of L.duck) { const x = a - ab, y = b - ab; if (y < t || a > end) continue; G.setTargetAtTime(q.g * .52, Math.max(T + ein, w0 + x - .12), .10); G.setTargetAtTime(q.g, Math.max(T + ein, w0 + y + .12), .30); } } if (q.d) { const e = T + da; if (q.duck) { const h = c.createGain(); h.gain.setValueAtTime(1, Math.max(w0, e - Math.min(aus, da))); h.gain.linearRampToValueAtTime(0, e); s.connect(g); g.connect(h); this.weiter(c, N, h, q); s.start(T, this.lage(q, off)); s.stop(e + .02); return s; } G.setValueAtTime(q.g, Math.max(T + ein, e - aus)); G.linearRampToValueAtTime(0, e); } s.connect(g); this.weiter(c, N, g, q); s.start(T, this.lage(q, off)); if (q.d) s.stop(T + da + .02); return s;
  }
  lage(q, off) { const L = q.b.duration, x = (off + (q.ab || 0)) * (q.rate || 1); return q.schleife ? x % L : Math.min(L, x); }
  weiter(c, N, g, q) { let n = g; if (q.p && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = q.p; g.connect(p); n = p; } n.connect(N[q.bus]); if (q.hall) { const h = c.createGain(); h.gain.value = q.hall; n.connect(h); h.connect(N.hall); } }
  /** Wiedergabe ab Szenenzeit ab; liefert eine Uhr, die Bild und Ton zusammenhaelt */
  starte(L, ab, vorlauf = .06) { this.stopp(); const c = this.wecken(); if (!c) return null; const w0 = c.currentTime + vorlauf; for (const q of L) { const s = this.setze(c, this.aus, L, q, ab, w0); if (s) this.quellen.push(s); } this.w0 = w0; this.ab = ab; return () => ab + c.currentTime - w0 - (c.outputLatency || c.baseLatency || 0) * .8; }
  stopp() { for (const s of this.quellen) { try { s.stop(); s.disconnect(); } catch { /* schon zu Ende */ } } this.quellen = []; }
  /** einzelner Klang zum Anhoeren */
  probe(name, art = 'ger', o = {}) { const c = this.wecken(); if (!c) return; this.probeAus(); const los = (b, d) => { if (!b) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = art === 'musik' ? .6 : .7; s.connect(g); g.connect(this.aus.g); s.start(); if (d) { g.gain.setValueAtTime(g.gain.value, c.currentTime + d - .6); g.gain.linearRampToValueAtTime(0, c.currentTime + d); s.stop(c.currentTime + d); } this.pr = s; }; if (art === 'musik') return spiele(name, o.d || 14, o.saat || 0).then((b) => los(b)); if (art === 'atmo') return los(this.puffer('a:' + name, ATMO[name]), 4); if (art === 'stimme') return los(this.puffer('p:' + JSON.stringify([name, o]), () => murmel(name, o).b)); los(this.puffer('g:' + name, GERAEUSCH[name])); }
  probeAus() { try { this.pr?.stop(); } catch { /* schon still */ } this.pr = null; }
  /** ganze Tonspur eines Films: P = [{ L, t0, d, ue }] */
  async mische(P, dauer, melde) { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new C(2, Math.ceil(dauer * SR), SR); for (const { L, t0, d } of P) { const N = this.netz(c, c.destination), g = N.g.gain; g.setValueAtTime(1, 0); g.setValueAtTime(1, Math.max(0, t0 + d - .12)); g.linearRampToValueAtTime(.0, t0 + d + .02); for (const q of L) this.setze(c, N, L, q, 0, t0); } melde?.(.5); const b = await c.startRendering(); melde?.(1); return b; }
}
void ez;
