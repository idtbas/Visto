// Gespeicherte Figuren und Posen: im Browser und, wenn verfuegbar, im privaten Speicher des Kontos (auf allen Geraeten).
const KEY = 'karada.sammlung', read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const tell = new Set(); let items = read(KEY, null), gone = new Set(read(KEY + '.weg', [])), col = null;
if (!Array.isArray(items)) items = (read('karada.figuren', []) || []).map((q, i) => ({ id: 'alt' + i + Date.now().toString(36), k: 'figur', name: q.name, p: q.p, img: q.img, t: Date.now() - i })); // aeltere Fassung uebernehmen
const sync = () => { write(KEY, items); write(KEY + '.weg', [...gone].slice(-200)); for (const f of tell) f(); };
// Werte als Text ablegen: so ueberstehen verschachtelte Posen und Animationen jeden Speicher
const out = (q) => ({ k: q.k, t: q.t, name: q.name, img: q.img || '', j: JSON.stringify(q.p) }), back = (id, d) => { try { const p = JSON.parse(d.j); return p && typeof p === 'object' ? { id, k: String(d.k), t: +d.t || 0, name: String(d.name || 'Ohne Namen').slice(0, 24), img: String(d.img || ''), p, s: 1 } : null; } catch { return null; } };
export const onChange = (f) => tell.add(f);
export const cloud = () => !!col;
export const list = (k) => items.filter((q) => q.k === k).sort((a, b) => b.t - a.t);
const push = (q) => col?.doc(q.id).set(out(q)).then(() => { q.s = 1; write(KEY, items); }, () => { /* bleibt im Browser, naechster Versuch beim naechsten Oeffnen */ });
export function add(k, o) { const q = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), k, t: Date.now(), ...o }; items.push(q); sync(); push(q); return q; }
export function remove(id) { items = items.filter((q) => q.id !== id); gone.add(id); sync(); col?.doc(id).delete().catch(() => { /* beim naechsten Abgleich */ }); }
/** Abgleich mit dem Konto, sobald der Speicher antwortet */
export async function connect() {
  try {
    const use = window.claude?.use; if (!use) return; const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; col = db.collection('data/users/' + id);
    col.onSnapshot((s) => {
      const seen = new Map(); for (const d of s.docs) { const q = back(d.id, d.data()); if (q && !gone.has(d.id)) seen.set(d.id, q); } if (s.metadata?.fromCache) { for (const [i, q] of seen) if (!items.some((x) => x.id === i)) items.push(q); sync(); return; }
      for (const d of s.docs) if (gone.has(d.id)) col.doc(d.id).delete().catch(() => {}); for (const q of items) if (!seen.has(q.id) && !q.s) { seen.set(q.id, q); push(q); } items = [...seen.values()]; sync(); // schon abgeglichene, dort fehlende Eintraege wurden auf einem anderen Geraet geloescht
    }, () => { col = null; });
  } catch { col = null; }
}
