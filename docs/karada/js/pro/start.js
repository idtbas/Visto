// Einstieg des Windows-Programms: erst die Grafikkarte kennenlernen, dann das Studio
import { vorbereiten, horche, wache, einstBlatt, imProgramm } from './pc.js';

globalThis.EIGA_EINST = einstBlatt; const da = new Promise((ok) => { globalThis.EIGA_DA = ok; });
await vorbereiten(); if (location.hash === '#werkstatt') import('../eiga/bruecke.js'); else { if (imProgramm) horche(() => da); let A = null; da.then((a) => (A = a)); wache(document.getElementById('gl'), () => A); import('../app.js'); }
