// Baut das Windows-Programm: node pro/bau.mjs [seite] [huelle]
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
/* Woerter, die auf einem PC anders heissen */ const WORTE = [['wird von diesem iPad entfernt', 'wird von diesem PC gelöscht']]; const pcWorte = { name: 'pc', setup(b) { b.onLoad({ filter: /app\/js\/eiga\/[a-z-]+\.js$/ }, (a) => { let t = fs.readFileSync(a.path, 'utf8'); for (const [x, y] of WORTE) t = t.replaceAll(x, y); return { contents: t, loader: 'js' }; }); } };
const S = '/tmp/claude-0/s/361816611995/scratchpad/', Z = S + 'pro/app/', { build } = createRequire(S + 'bau/')('esbuild'), was = process.argv.slice(2), alles = !was.length; fs.mkdirSync(Z, { recursive: true });
if (alles || was.includes('huelle')) {
  const b = (e, o) => build({ entryPoints: [S + e], bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: Z + o, charset: 'utf8', legalComments: 'none', external: ['electron'], logOverride: { 'empty-import-meta': 'silent' } });
  await b('pro/huelle/main.mjs', 'main.cjs'); await b('pro/huelle/mcp.mjs', 'mcp.cjs'); fs.copyFileSync(S + 'pro/huelle/vor.cjs', Z + 'vor.cjs'); fs.writeFileSync(Z + 'package.json', JSON.stringify({ name: 'eiga-atelier', productName: 'Eiga Atelier', version: '2.0.0', main: 'main.cjs', private: true }, null, 1)); fs.copyFileSync(S + 'mcp/teile/icon.png', Z + 'icon.png'); console.log('Huelle ok');
}
if (alles || was.includes('seite')) {
  const A = S + 'app/', T = Z + 'studio/'; fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T + 'js', { recursive: true });
  const r = await build({ entryPoints: { app: A + 'js/pro/start.js' }, bundle: true, splitting: true, format: 'esm', minify: true, outdir: T + 'js', charset: 'utf8', target: 'chrome140', define: { 'globalThis.EIGA_PRO': 'true' }, plugins: [pcWorte], external: ['../live/vision.js'], legalComments: 'none', loader: { '.wasm': 'file' }, metafile: true });
  for (const d of ['css', 'data', 'img', 'live']) if (fs.existsSync(A + d)) fs.cpSync(A + d, T + d, { recursive: true }); if (fs.existsSync(S + 'pro/daten')) fs.cpSync(S + 'pro/daten', T + 'data', { recursive: true }); if (fs.existsSync(S + 'pro/img')) fs.cpSync(S + 'pro/img', T + 'img', { recursive: true });
  let h = fs.readFileSync(A + 'index.html', 'utf8').replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<claude-share[\s\S]*?<\/claude-share>\n?/, '').replace('<script type="module" src="js/app.js"></script>', '<script src="js/vor.js"></script><script type="module" src="js/app.js"></script>');
  fs.writeFileSync(T + 'index.html', h); fs.copyFileSync(A + 'js/pro/vor.js', T + 'js/vor.js'); const g = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, f) => a + (f.isDirectory() ? g(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0); console.log('Seite', (g(T) / 1e6).toFixed(1), 'MB', r.warnings.length, 'Warnungen');
}
