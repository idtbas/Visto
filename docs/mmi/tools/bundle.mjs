// Baut eine einzelne HTML-Datei, die ohne Webserver per Doppelklick laeuft.
// Aufruf:  npm i --no-save esbuild && node tools/bundle.mjs ziel.html   (oder ESBUILD=Pfad zum Modul)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || 'mmi.html';
const { build } = await import(process.env.ESBUILD ? pathToFileURL(process.env.ESBUILD).href : 'esbuild'); const rd = (f, e) => readFile(path.join(R, f), e);
const js = await build({ entryPoints: [path.join(R, 'js/main.js')], bundle: true, minify: true, format: 'iife', charset: 'utf8', write: false, legalComments: 'none', define: { 'import.meta.url': 'location.href' } });
const css = await build({ stdin: { contents: ['mmi', 'apps', 'cockpit', 'pad'].map(f => `@import "./css/${f}.css";`).join('') + '@import "./vendor/maplibre-gl.css";', loader: 'css', resolveDir: R }, bundle: true, minify: true, write: false, loader: { '.woff2': 'dataurl', '.svg': 'dataurl' } });
const safe = s => s.replace(/<\/script/gi, '<\\/script'), icon = 'data:image/svg+xml;base64,' + (await rd('assets/icon.svg')).toString('base64');
const data = { car: (await rd('assets/car.bin')).toString('base64'), base: safe(await rd('assets/basis.geojson', 'utf8')), demo: safe(await rd('assets/demo-route.json', 'utf8')), ml: safe(await rd('vendor/maplibre-gl.js', 'utf8')) };
let html = (await rd('index.html', 'utf8')).replace(/<link rel="(manifest|stylesheet)"[^>]*>\n/g, '').replace('assets/icon.svg', icon);
html = html.replace('</head>', () => `<style>${css.outputFiles[0].text}</style>\n</head>`).replace(/<script type="module"[^>]*><\/script>/, () => `<script>globalThis.MMI_CAR="${data.car}";globalThis.MMI_BASE=${data.base};globalThis.MMI_DEMO=${data.demo}</script>\n<script>${data.ml}</script>\n<script>${safe(js.outputFiles[0].text)}</script>`);
await writeFile(out, html); console.log(out, (html.length / 1e6).toFixed(1) + ' MB');
