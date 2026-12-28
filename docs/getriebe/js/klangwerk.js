// Klangerzeugung im Audio-Thread. Nichts ist aufgenommen: Jede Zündung schickt einen Druckstoß durch zwei Abgasstränge,
// die Verzahnungen klingen mit ihrer Eingriffsfrequenz, Wind und Reifen rauschen mit der Geschwindigkeit.
class Klangwerk extends AudioWorkletProcessor {
  constructor() {
    super(); this.z = { w:70, last:.2, feuer:[1,1,1,1,1,1], saetze:[0,0,0,0,0,0,0,0], pf:0, pa:0, tf:0, ta:0, v:0, laut:0 }; this.i = { w:70, last:.2, v:0, laut:0, pa:0, ta:0, tf:0, pf:0, s:new Float64Array(8) };
    this.port.onmessage = e => { this.z = e.data; };
    const n = 4096; this.n = n; this.b = [0,1].map(() => ({ hin:new Float32Array(n), rueck:new Float32Array(n), A:0, t:9, ta:.001, lp:0, r:0 })); this.endrohr = new Float32Array(n); this.endr = new Float32Array(n);
    this.k = 0; this.phi = 0; this.zyl = 0; this.ph = new Float64Array(8); this.y = new Float64Array(16); this.seed = 1;
  }
  zufall() { this.seed = (this.seed*16807) % 2147483647; return this.seed/1073741823.5 - 1; }
  process(_, aus) {
    const L = aus[0][0], R = aus[0][1] || L, fs = sampleRate, z = this.z, i = this.i, y = this.y, n = this.n, m = n - 1, g = 1 - Math.exp(-1/(fs*.012));
    const d1 = Math.round(fs*2.1/560), d2 = Math.round(fs*2.6/470), PI2 = 2*Math.PI;
    for (let q = 0; q < L.length; q++) {
      for (const f of ['w','last','v','laut','pa','ta','tf','pf']) i[f] += g*(z[f] - i[f]); for (let a = 0; a < 8; a++) i.s[a] += g*(z.saetze[a] - i.s[a]);
      // Kurbelwelle: alle 120° öffnet ein Auslass, abwechselnd links und rechts
      this.phi += i.w/fs*180/Math.PI; if (this.phi >= 120) { this.phi -= 120; this.zyl = (this.zyl + 1) % 6; const b = this.b[this.zyl & 1], an = z.feuer[this.zyl]; b.A = (an ? .16 + i.last : .05)*(1 + .05*this.zufall()); b.t = 0; b.ta = .00055 + .055/Math.max(60, i.w)*.5; }
      let sum = 0; const k = this.k, rau = this.zufall();
      for (const b of this.b) {
        b.t += 1/fs; const u = b.t/b.ta, kol = b.t*i.w/Math.PI, p = b.A*(u*Math.exp(1 - u) + .3*(kol < 1 ? Math.sin(Math.PI*kol) : 0) + .10*rau*u*Math.exp(1 - u*.6));
        const zur = b.rueck[(k - d1) & m]; b.r += .35*(zur - b.r); b.hin[k & m] = p + .62*b.r; const an = b.hin[(k - d1) & m]; b.lp += .16*(an - b.lp); sum += b.lp; b.an = b.lp;
      }
      // Vereinigung, Schalldämpfer als Tiefpass, offenes Rohrende
      const er = this.endr[(k - d2) & m], v1 = .5*sum + .28*er; y[0] += .11*(v1 - y[0]); this.endrohr[k & m] = y[0]; const ende = this.endrohr[(k - d2) & m]; this.endr[k & m] = -.55*ende; for (const b of this.b) b.rueck[k & m] = -.34*(.5*sum + .5*er) + .12*b.an;
      const hp = ende - y[1]; y[1] += .012*(ende - y[1]); y[2] += .22*(hp - y[2]); let s = 1.35*y[2] + .35*hp;
      // Ansaug- und Verbrennungsrauschen, von den Zündungen moduliert
      y[3] += .10*(rau - y[3]); y[4] += .02*(y[3] - y[4]); s += (y[3] - y[4])*(.10*i.last*Math.min(1.6, i.w/300) + .012)*(.55 + .45*Math.abs(hp)*3);
      // Verzahnung der vier Sätze, Zahnradpumpe, Turbolader
      let zt = 0; for (let a = 0; a < 4; a++) { const f = i.s[a*2]; if (f > 40 && f < 9000) { this.ph[a] = (this.ph[a] + f/fs) % 1; const p = PI2*this.ph[a]; zt += i.s[a*2+1]*(Math.sin(p) + .38*Math.sin(2*p + 1) + .14*Math.sin(3*p)); } }
      this.ph[4] = (this.ph[4] + i.pf/fs) % 1; zt += i.pa*(Math.sin(PI2*this.ph[4]) + .3*Math.sin(2*PI2*this.ph[4])); this.ph[5] = (this.ph[5] + i.tf/fs) % 1; zt += i.ta*Math.sin(PI2*this.ph[5] + .4*Math.sin(PI2*this.ph[5]*.5));
      y[5] += .45*(zt - y[5]); s += y[5];
      // Reifen und Fahrtwind
      const v = Math.min(80, Math.abs(i.v)), r2 = this.zufall(); y[6] += .018*(r2 - y[6]); y[7] += .09*(r2 - y[7]); y[8] += .012*(y[7] - y[8]); s += y[6]*.9*Math.pow(v/40, 1.3)*.5 + (y[7] - y[8])*.16*Math.pow(v/45, 2.3);
      const o = Math.tanh(s*.8*i.laut); L[q] = o; if (R !== L) { y[9] += .5*(o - y[9]); R[q] = .86*o + .14*y[9]; } this.k++;
    }
    return true;
  }
}
registerProcessor('klangwerk', Klangwerk);
