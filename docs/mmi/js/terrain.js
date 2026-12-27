// Echte Hoehen aus den offenen Hoehenkacheln (Terrain Tiles, AWS Open Data) fuer Hoehenanzeige, Steigung und Verbrauch.
const Z = 12, tiles = new Map(); let bad = 0;
function tile(x, y) { const k = x + '/' + y; let t = tiles.get(k); if (!t) { t = { d: null }; tiles.set(k, t); if (tiles.size > 24) tiles.delete(tiles.keys().next().value); const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => { const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); try { t.d = g.getImageData(0, 0, 256, 256).data; } catch { bad++; } }; im.onerror = () => { bad++; }; im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`; } return t.d; }
/** Hoehe in Metern oder null, solange die Kachel laedt */
export function height([lo, la]) {
  if (bad > 4) return null; const s = Math.sin(la * Math.PI / 180), X = (lo / 360 + .5) * 2 ** Z * 256 - .5, Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** Z * 256 - .5; const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
  const px = (x, y) => { const d = tile(x >> 8, y >> 8); if (!d) return null; const i = ((y & 255) * 256 + (x & 255)) * 4; return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; };
  const a = px(x0, y0), b = px(x0 + 1, y0), c = px(x0, y0 + 1), e = px(x0 + 1, y0 + 1); if (a == null || b == null || c == null || e == null) return null; return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy;
}
