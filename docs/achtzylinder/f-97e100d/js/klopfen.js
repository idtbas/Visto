// Klopf auf ein Teil: Aus Länge, Dicke und Werkstoff folgen die Eigentöne eines freien Balkens, dazu die Dämpfung des Werkstoffs
const STOFF = { stahl: [205e9, 7850, .0016], guss: [110e9, 7200, .010], alu: [70e9, 2700, .0032], titan: [110e9, 4430, .0022], gummi: [6e6, 1150, .16], kunststoff: [3e9, 1200, .045], carbon: [70e9, 1600, .012] };
const MODEN = [1, 2.757, 5.404, 8.933, 13.34, 18.64], VERZERRT = [1, 1.02, .97, 1.03, .98, 1.01];
export function klopfe(ctx, { l, d, stoff, haerte = 1 }) { // l Länge, d Dicke in Metern
  const [E, rho, eta] = STOFF[stoff] || STOFF.stahl, fs = ctx.sampleRate, f1 = 1.028*d/(l*l)*Math.sqrt(E/rho), gummi = stoff === 'gummi', dauer = Math.min(2.6, gummi ? .35 : .25 + 1.2/(eta*60*Math.sqrt(Math.max(f1, 40)/40))), N = Math.round(dauer*fs), b = ctx.createBuffer(1, N, fs), x = b.getChannelData(0); const schlag = gummi ? .006 : .0007/haerte; let ort = .23 + Math.random()*.12, sum = 0;
  MODEN.forEach((m, i) => { let f = f1*m*VERZERRT[i]; while (f < 70) f *= 1.9; if (f > 15000) return; const w = 2*Math.PI*f/fs, dm = Math.PI*f*eta + (gummi ? 40 : 5 + f*.0011), g = Math.exp(-dm/fs), a = Math.abs(Math.sin((i + 1.5)*Math.PI*ort))/(1 + (f*schlag*2)**2); let h = 1; sum += a; for (let n = 0; n < N; n++) { x[n] += a*h*Math.sin(w*n); h *= g; } });
  let y = 0; for (let n = 0; n < Math.min(N, fs*.012); n++) { y += (Math.random()*2 - 1 - y)*.35; x[n] += y*.5*Math.exp(-n/fs/schlag/2.2); } const q = .42/Math.max(sum, .3); for (let n = 0; n < N; n++) x[n] *= q*(n < 24 ? n/24 : 1)*(n > N - 900 ? (N - n)/900 : 1);
  const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); return { f: f1, dauer };
}
