// Einstieg des Windows-Programms: erst die Grafikkarte kennenlernen, dann das Studio
import { Kraft, ladeKraft } from './kraft.js';
import { KRAFTWERK } from '../eiga/werk.js';
import { vorbereiten, horche, wache, einstBlatt, imProgramm } from './pc.js';

globalThis.EIGA_EINST = einstBlatt; const da = new Promise((ok) => { globalThis.EIGA_DA = ok; });
await vorbereiten(); await ladeKraft().then(() => { KRAFTWERK.neu = (B, S) => new Kraft(B, S); }, (e) => console.error('Physik nicht geladen', e)); if (location.hash === '#werkstatt') { globalThis.EIGA_TUN = (await import('./filmwerk.js')).TUN; import('../eiga/bruecke.js'); } else { if (imProgramm) horche(() => da); let A = null; da.then((a) => (A = a)); wache(document.getElementById('gl'), () => A); import('../app.js').then(() => import('./wandelwahl.js')); }
