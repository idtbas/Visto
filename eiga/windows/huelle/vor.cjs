// Kleine Bruecke zwischen Studio und Windows. Nur das Noetigste, alles andere bleibt getrennt.
const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('eiga-info'), art = (process.argv.find((a) => a.startsWith('--eiga-art=')) || '').slice(11); const H = [];
ipcRenderer.on('eiga', (_, d) => { for (const f of H) f(d); });
contextBridge.exposeInMainWorld('EIGA_PC', { info, art, ruf: (was, ...a) => ipcRenderer.invoke('eiga', was, ...a), hoere: (f) => { H.push(f); }, antworte: (nr, a) => ipcRenderer.send('eiga-antwort', nr, a) });
