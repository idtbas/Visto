// Umweg fuer die Kopplung, wenn zwischen zwei Netzen keine Direktverbindung (WebRTC) zustande kommt:
// ein oeffentlicher MQTT-Vermittler reicht die Fahrdaten durch. Er sieht nur verschluesselte Bytes (AES-GCM),
// Schluessel und Kanalname entstehen aus dem Code, den nur PC und Handy kennen.
const T = new TextEncoder(), U = new TextDecoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const probe = globalThis.location && new URLSearchParams(location.search).get('relais'); // nur fuer Tests: eigener Vermittler
export const VERMITTLER = probe ? probe.split(',') : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const kannRelais = () => !!(globalThis.crypto?.subtle && globalThis.WebSocket);

async function schluessel(code) {
  const k = await crypto.subtle.importKey('raw', T.encode('mmi26 ' + code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: T.encode('mmi26 relais 1'), iterations: 150000 }, k, 384));
  return { key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'mmi26/' + hex(b.slice(32)) };
}
const zu = async (key, d) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, d)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; };
const auf = async (key, d) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12)));

// ---------- Kleinster noetiger Teil von MQTT 3.1.1 (nur Verbinden, Abonnieren, Senden ohne Quittung) ----------
const str = s => { const b = T.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const paket = (kopf, rumpf) => { const l = []; let n = rumpf.length; do { let b = n % 128; n = n >> 7; if (n) b |= 128; l.push(b); } while (n); const o = new Uint8Array(1 + l.length + rumpf.length); o[0] = kopf; o.set(l, 1); o.set(rumpf, 1 + l.length); return o; };
function leitung(url, sub, empfang, bereit) {
  let ws = null, ok = false, naechst = 0, warte = 3000, ping = 0, hoer = 0, zuEnde = false;
  const auf1 = () => {
    let puf = new Uint8Array(0); const w = ws = new WebSocket(url, 'mqtt'); w.binaryType = 'arraybuffer'; hoer = Date.now();
    w.onopen = () => w.send(paket(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('mmi26' + hex(crypto.getRandomValues(new Uint8Array(8))))]));
    w.onmessage = e => {
      hoer = Date.now(); const n = new Uint8Array(e.data), z = new Uint8Array(puf.length + n.length); z.set(puf); z.set(n, puf.length); puf = z;
      for (;;) {
        let i = 1, l = 0, m = 1, b; do { if (i >= puf.length) return; b = puf[i++]; l += (b & 127) * m; m *= 128; } while (b & 128); if (puf.length < i + l) return; const art = puf[0] >> 4, d = puf.slice(i, i + l); puf = puf.slice(i + l);
        if (art === 2) { if (d[1]) return w.close(); w.send(paket(0x82, [0, 1, ...str(sub), 0])); } else if (art === 9) { ok = true; warte = 3000; bereit?.(); } else if (art === 3) { const t = d[0] << 8 | d[1]; empfang(d.slice(2 + t)); }
      }
    };
    w.onclose = w.onerror = () => { if (ws !== w) return; ws = null; ok = false; naechst = Date.now() + warte; warte = Math.min(60000, warte * 2); };
  };
  return {
    get ok() { return ok; },
    /** regelmaessig aufrufen: verbindet neu und haelt die Leitung offen */
    takt() { if (zuEnde) return; const t = Date.now(); if (!ws) { if (t >= naechst) try { auf1(); } catch { naechst = t + 60000; } return; } if (!ok) { if (t - hoer > 12000) ws.close(); return; } if (t - hoer > 75000) return ws.close(); if (t - ping > 25000) { ping = t; ws.send(paket(0xc0, [])); } },
    send(topic, d) { if (ok && ws.readyState === 1 && ws.bufferedAmount < 16384) { const k = str(topic), r = new Uint8Array(k.length + d.length); r.set(k); r.set(d, k.length); ws.send(paket(0x30, r)); } },
    zu() { zuEnde = true; ok = false; const w = ws; ws = null; try { w?.close(); } catch { /* schon zu */ } },
  };
}

/** PC-Seite: wartet auf Handys und schickt ihnen, was es Neues gibt. zahl() nennt die Geraete, die gerade zuhoeren */
export async function relaisPC(code, wechsel) {
  const { key, topic } = await schluessel(code), geraete = new Map(); let nr = 0;
  const L = VERMITTLER.map((u, i) => leitung(u, topic + '/z', async d => { try { const m = JSON.parse(U.decode(await auf(key, d))); if (!/^\w{4,20}$/.test(m.id)) return; const neu = !geraete.has(m.id + i); geraete.set(m.id + i, [i, m.id, Date.now()]); if (neu) wechsel?.(); } catch { /* fremde Nachricht */ } }));
  const aktiv = () => { const t = Date.now(); for (const [k, g] of geraete) if (t - g[2] > 9000) geraete.delete(k); return [...geraete.values()]; };
  const senden = async (art, teile) => { const w = new Set(aktiv().map(g => g[0])); if (!w.size) return; const n = teile.reduce((s, p) => s + p.length + 1, 9), b = new Uint8Array(n); new DataView(b.buffer).setFloat64(0, Date.now() + (nr = (nr + 1) % 1000) / 1000); b[8] = art; let o = 9; for (const p of teile) { b[o++] = p.length; b.set(p, o); o += p.length; } const c = await zu(key, b); for (const i of w) L[i].send(topic + '/a', c); };
  return { takt() { L.forEach(l => l.takt()); senden(0, []); }, daten: teile => senden(1, teile), zahl: () => new Set(aktiv().map(g => g[1])).size, bereit: () => L.some(l => l.ok) };
}

/** Handy-Seite: meldet sich bei allen Vermittlern, bleibt beim ersten, der antwortet */
export async function relaisHandy(code, daten, lebt) {
  const { key, topic } = await schluessel(code), id = hex(crypto.getRandomValues(new Uint8Array(6))); let wahl = -1, zuletzt = 0, gehoert = 0, gruss = 0;
  const hallo = async i => { const c = await zu(key, T.encode(JSON.stringify({ id }))); L[i].send(topic + '/z', c); };
  const L = VERMITTLER.map((u, i) => leitung(u, topic + '/a', async d => { try { const b = await auf(key, d), z = new DataView(b.buffer).getFloat64(0); if (z <= zuletzt) return; zuletzt = z; if (wahl < 0) wahl = i; gehoert = Date.now(); if (b[8] === 0) return lebt(); for (let o = 9; o < b.length;) { const n = b[o++]; daten(b.slice(o, o + n)); o += n; } } catch { /* fremde Nachricht */ } }, () => hallo(i)));
  return {
    takt() { const t = Date.now(); if (wahl >= 0 && t - gehoert > 6000) wahl = -1; L.forEach((l, i) => { if (wahl < 0 || i === wahl) l.takt(); }); if (t - gruss > 2400) { gruss = t; L.forEach((l, i) => { if (l.ok && (wahl < 0 || i === wahl)) hallo(i); }); } },
    bereit: () => L.some(l => l.ok), zu() { L.forEach(l => l.zu()); },
  };
}
