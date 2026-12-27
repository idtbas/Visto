// MP4 selbst gebaut: jedes Bild einzeln kodiert (H.264), dadurch ruckelfrei und unabhaengig vom Tempo des Geraets.
const u32 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = (n) => [n >> 8 & 255, n & 255], txt = (s) => [...s].map((c) => c.charCodeAt(0)), Z = (n) => new Array(n).fill(0);
const box = (t, ...c) => { const l = c.map((x) => (x instanceof Uint8Array ? x : Uint8Array.from(x))), n = l.reduce((a, x) => a + x.length, 8), o = new Uint8Array(n); o.set(u32(n)); o.set(txt(t), 4); let p = 8; for (const x of l) { o.set(x, p); p += x.length; } return o; };
const full = (t, v, f, ...c) => box(t, [v, f >> 16 & 255, f >> 8 & 255, f & 255], ...c), MAT = [...u32(65536), ...Z(12), ...u32(65536), ...Z(12), ...u32(0x40000000)];
const PRI = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9 }, TRA = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, MTX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
/** S: Bilder in Kodierreihenfolge { d: Bytes, key, t: Zeitpunkt in Bildern }, dt: Dauer je Bild in Neunzigtausendsteln */
export function mux(S, w, h, dt, cfg) {
  const n = S.length, D = n * dt, cs = cfg.colorSpace, sizes = [], sync = [], ct = []; let bytes = 0; S.forEach((s, i) => { sizes.push(...u32(s.d.length)); bytes += s.d.length; if (s.key) sync.push(...u32(i + 1)); ct.push(...u32(1), ...u32((s.t - i) * dt)); });
  const colr = cs?.matrix && MTX[cs.matrix] !== undefined ? [box('colr', txt('nclx'), u16(PRI[cs.primaries] ?? 1), u16(TRA[cs.transfer] ?? 1), u16(MTX[cs.matrix]), [cs.fullRange ? 128 : 0])] : [];
  const entry = box('avc1', Z(6), u16(1), Z(16), u16(w), u16(h), u32(0x480000), u32(0x480000), Z(4), u16(1), Z(32), u16(24), [255, 255], box('avcC', cfg.description), ...colr), moov = (at) => box('moov', full('mvhd', 0, 0, Z(8), u32(90000), u32(D), u32(65536), u16(256), Z(10), MAT, Z(24), u32(2)),
    box('trak', full('tkhd', 0, 3, Z(8), u32(1), Z(4), u32(D), Z(16), MAT, u32(w << 16), u32(h << 16)), box('mdia', full('mdhd', 0, 0, Z(8), u32(90000), u32(D), u16(0x55c4), Z(2)), full('hdlr', 0, 0, Z(4), txt('vide'), Z(12), txt('Karada'), [0]), box('minf', full('vmhd', 0, 1, Z(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
      box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1), u32(n), u32(dt)), full('stss', 0, 0, u32(sync.length / 4), sync), ...(S.some((s, i) => s.t !== i) ? [full('ctts', 1, 0, u32(n), ct)] : []), full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)), full('stsz', 0, 0, u32(0), u32(n), sizes), full('stco', 0, 0, u32(1), u32(at)))))));
  const head = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), at = head.length + moov(0).length + 8; return new Blob([head, moov(at), Uint8Array.from([...u32(bytes + 8), ...txt('mdat')]), ...S.map((s) => s.d)], { type: 'video/mp4' });
}
const pick = {};
/** passende Einstellung des Geraets oder null */
export async function h264(w, h, fps) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null; const k = w + 'x' + h; if (k in pick) return pick[k];
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f']) { const c = { codec, width: w, height: h, framerate: fps, bitrate: Math.round(w * h * fps * .2), avc: { format: 'avc' }, latencyMode: 'quality' }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return (pick[k] = c); } catch { /* naechste */ } } return (pick[k] = null);
}
/** n Bilder kodieren; frame(i) liefert die Leinwand zu Bild i. Gibt null zurueck, wenn abgebrochen wurde */
export async function encode(c, n, dur, frame, tell, stopped) {
  const S = [], us = 1e6 * dur / n; let cfg = null, err = null; const enc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); S.push({ d, key: k.type === 'key', t: Math.round(k.timestamp / us) }); if (m?.decoderConfig?.description) { const q = m.decoderConfig, b = q.description; cfg = { colorSpace: q.colorSpace, description: new Uint8Array(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b.slice(0)) }; } }, error: (e) => (err = e) });
  try {
    enc.configure(c); for (let i = 0; i < n && !err; i++) { if (stopped()) return null; const f = new VideoFrame(frame(i), { timestamp: Math.round(i * us), duration: Math.round(us) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); tell(i / n); do await new Promise((r) => setTimeout(r, 0)); while (enc.encodeQueueSize > 3 && !err && !stopped()); }
    if (!err) await enc.flush(); if (err) throw err; if (S.length !== n || !cfg) throw new Error('unvollstaendig: ' + S.length + '/' + n); return mux(S, c.width, c.height, Math.round(90000 * dur / n), cfg);
  } finally { if (enc.state !== 'closed') enc.close(); }
}
