// spricht wie Claude mit dem Programm: node pro/test/mcp.cjs '<json-aufrufe>'
const { spawn } = require('child_process'), rl = require('readline'), fs = require('fs'), S = '/tmp/claude-0/s/361816611995/scratchpad/pro/';
const k = spawn(S + 'e/linux/electron', [S + 'app/mcp.cjs'], { env: { ...process.env, DISPLAY: ':77', ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: '', EIGA_DATEN: S + 'test/daten', EIGA_ORDNER: S + 'test/ordner', EIGA_APP: S + 'app', EIGA_ZUSATZ: '--no-sandbox --software', EIGA_LAUT: '1' }, stdio: ['pipe', 'pipe', 'inherit'] });
let n = 0; const W = new Map(), t0 = Date.now(); rl.createInterface({ input: k.stdout }).on('line', (z) => { const m = JSON.parse(z); if (m.id !== undefined && W.has(m.id)) { W.get(m.id)(m); W.delete(m.id); } else console.log('  ->', JSON.stringify(m).slice(0, 160)); });
const ruf = (method, params) => new Promise((ja) => { const id = ++n; W.set(id, ja); k.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
(async () => {
  const i = await ruf('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } }); console.log('initialize', JSON.stringify(i.result?.serverInfo || i), Date.now() - t0, 'ms'); k.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  const w = await ruf('tools/list', {}); console.log('Werkzeuge', w.result.tools.map((x) => x.name).join(', '));
  for (const [name, a] of JSON.parse(process.argv[2] || '[]')) { const t = Date.now(), r = await ruf('tools/call', { name, arguments: a, _meta: { progressToken: 'p' } }); let j = 0; for (const c of r.result?.content || []) if (c.type === 'text') console.log(`[${name}]`, c.text.slice(0, +process.env.LANG_ || 500)); else { const p = S + 'test/' + (process.env.TAG || name) + '_' + ++j + '.jpg'; fs.writeFileSync(p, Buffer.from(c.data, 'base64')); console.log('Bild', p, c.data.length); } if (r.error) console.log('FEHLER', r.error); console.log(' ', Date.now() - t, 'ms'); }
  k.stdin.end(); setTimeout(() => process.exit(), 500);
})();
