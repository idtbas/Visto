// Wo Visual Novels liegen: im Speicher dieses Geraets, oder (mit Claude am PC) als Ordner auf der Festplatte ueber den kleinen Server.
import { Lager, neuId } from './modell.js';

const LOKAL = window.KARADA?.lokal || null;
/** Geraetespeicher */
const hier = {
  ordner: false,
  async liste() { return ((await Lager.kv('novellen')) || []).slice().sort((a, b) => b.t - a.t); },
  async lies(id) { return (await Lager.kv('nv:' + id)) || ''; },
  async schreib(id, text, info = {}) { await Lager.setzeKv('nv:' + id, text); const L = ((await Lager.kv('novellen')) || []).filter((q) => q.id !== id), alt = ((await Lager.kv('novellen')) || []).find((q) => q.id === id) || {}; L.push({ ...alt, ...info, id, t: Date.now() }); return Lager.setzeKv('novellen', L); },
  async weg(id) { await Lager.setzeKv('novellen', ((await Lager.kv('novellen')) || []).filter((q) => q.id !== id)); await this.raeume(id, new Set()); await Lager.wegKv('nv:' + id); await Lager.wegKv('nvk:' + id); this.M?.delete(id); },
  neu: async () => 'n' + neuId(),
  /** Verzeichnis der fertigen Bilder: Schluessel -> kleine Vorschau */
  async verz(id) { this.M ??= new Map(); let m = this.M.get(id); if (!m) { m = new Map(Object.entries((await Lager.kv('nvk:' + id)) || {})); this.M.set(id, m); } return m; },
  async da(id) { return new Set((await this.verz(id)).keys()); },
  bild: (id, key) => Lager.kv('nvb:' + id + ':' + key).then((b) => b || null),
  async klein(id, key) { return (await this.verz(id)).get(key) || null; },
  async setzBild(id, key, b, k) { (await this.verz(id)).set(key, k); await Lager.setzeKv('nvb:' + id + ':' + key, b); clearTimeout(this.st); this.st = setTimeout(() => this.fest(id), 1500); },
  async fest(id) { clearTimeout(this.st); const m = this.M?.get(id); if (m) await Lager.setzeKv('nvk:' + id, Object.fromEntries(m)).catch(() => {}); },
  /** nicht mehr gebrauchte Bilder vergessen */
  async raeume(id, da) { const m = await this.verz(id); let n = 0; for (const k of [...m.keys()]) if (!da.has(k)) { m.delete(k); await Lager.wegKv('nvb:' + id + ':' + k); n++; } if (n) await this.fest(id); },
};
/** Ordner auf dem PC */
const api = (p, o) => fetch(LOKAL.api + p, { ...o, headers: { 'x-eiga': LOKAL.k, ...o?.headers } });
const server = {
  ordner: true,
  async liste() { return (await api('projekte')).json(); }, async lies(id) { const r = await api('text/' + encodeURIComponent(id)); return r.ok ? r.text() : ''; },
  async schreib(id, text, info = {}) { /* Vorschau kommt aus den Bildern selbst; alt: worauf diese Fassung aufbaut */ const r = await api('text/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify({ text, alt: info.alt }) }); return r.status === 409 ? 'neuer' : r.ok; }, async weg(id) { await api('text/' + encodeURIComponent(id), { method: 'DELETE' }); }, async neu(name) { return (await (await api('neu', { method: 'POST', body: name || 'Neue Geschichte' })).json()).id; },
  async bild(id, key) { const r = await api(`bild/${encodeURIComponent(id)}/${key}`).catch(() => null); return r?.ok ? r.blob() : null; }, async klein() { return null; }, async setzBild(id, key, b) { await api(`bild/${encodeURIComponent(id)}/${key}`, { method: 'PUT', body: b }); }, async da(id) { return new Set(await (await api('schluessel/' + encodeURIComponent(id))).json()); }, async raeume() {}, async fest(id) { await api('ordnen/' + encodeURIComponent(id), { method: 'POST' }).catch(() => {}); },
};
export const Ablage = LOKAL ? server : hier;
export { LOKAL, api };
