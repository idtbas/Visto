#!/usr/bin/env python3
"""Schneidet Geräusche (FSD50K, nur CC0) zu, erzeugt den Rest und packt alles mit Stimme und Orchester in klang/*.mp3 samt Verzeichnis.
Aufruf: geraeusche.py <Ordner roh> <Ordner stimme> <Ordner orch> <VSCO-2-CE> <Ziel>"""
import sys, os, json, glob, subprocess, tempfile, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt
ROH, ST, ORCH, VS, ZIEL = sys.argv[1:6]; FS = 48000; rng = np.random.default_rng(3); C = {}
def lies(p, a=0, b=None):
    x, fs = sf.read(p); x = x.mean(1) if x.ndim > 1 else x; x = resample_poly(x, FS, fs) if fs != FS else x; return x[int(a * FS):int(b * FS) if b else None]
roh = lambda i, a=0, b=None: lies(f'{ROH}/{i}.wav', a, b); f = lambda x, art, hz, n=2: sosfiltfilt(butter(n, hz, art, fs=FS, output='sos'), x)
def rand(x, an=.002, aus=.03): x = x.copy(); a, b = int(an * FS), int(aus * FS); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; return x
sp = lambda x, v=.8: x / np.abs(x).max() * v
def eff(x, v=.1): e = np.abs(x) > np.abs(x).max() * .05; y = x / np.sqrt((x[e] ** 2).mean()) * v; return np.where(np.abs(y) > .7, np.sign(y) * (.7 + .25 * np.tanh((np.abs(y) - .7) / .25)), y)
def einzel(x, n, vor=.01, d=.3, ab=.15, sch=.25):  # laute Anfänge finden
    h = 240; e = np.sqrt(np.convolve(x * x, np.ones(h) / h, 'same')); o = []; i = 0; t = e.max() * sch
    while i < len(x) and len(o) < n:
        if e[i] > t: o.append(rand(x[max(0, i - int(vor * FS)):i + int(d * FS)], .003, .06)); i += int(max(d, ab) * FS)
        i += 60
    return o
Z = lambda n: rng.standard_normal(int(n * FS))
for i, x in enumerate(einzel(f(roh(405112), 'high', 60), 7, .02, .5, .8, .3)): C[f'schritt{i}'] = sp(x)
for i, k in enumerate((361743, 361758)): C[f'schnipp{i}'] = sp(einzel(roh(k), 1, .004, .22)[0])
C['klopf'] = sp(rand(roh(144946), .002, .05)); n = 0
for x in einzel(f(roh(51164), 'high', 400), 7, .05, .3, .33, .22) + einzel(f(roh(178669), 'high', 500), 5, .02, .16, .2, .3): C[f'schere{n}'] = sp(x); n += 1
a, b = eff(f(roh(426423, .3, 5.6), 'high', 200)), eff(roh(184411, .1, 4.5)); m = min(len(a), len(b)); t = np.arange(m) / FS; C['maschine*'] = eff(a[:m] * .8 + b[:m] * .5 + .09 * sum(np.sin(2 * np.pi * 100 * k * t + k) / k for k in range(1, 7)))
x = roh(242867); x = rand(x[int(.18 * FS):], .02, .12); l = Z(len(x) / FS)[:len(x)]; e = np.convolve(np.abs(x), np.ones(1500) / 1500, 'same'); C['puste'] = eff(x + f(l, 'low', 160) * e * 5, .14)
C['fliege*'] = eff(f(roh(390733, .03, .98), 'high', 140))
C['regen*'] = eff(f(roh(420469, 2, 12), 'high', 300)); C['leinwand*'] = eff(f(roh(348024, .2, 7), 'high', 90)); C['sims*'] = eff(f(roh(427549, 1, 9), 'high', 200))
C['donner0'] = sp(rand(roh(240791, .75, 6), .003, .8), .9); C['donner1'] = sp(rand(roh(394071, .6, 14), .05, 2.), .9)
x = f(roh(164475, 1.55, 2.5), 'high', 90); kl = np.zeros(len(x)); q = int(.11 * FS); kn = Z(.05) * np.exp(-np.arange(int(.05 * FS)) / 300); kl[q:q + len(kn)] = f(kn, 'high', 1500) * .5; C['schirm'] = sp(rand(sp(x) + kl, .01, .2))
C['tuer'] = sp(rand(f(roh(400328), 'high', 50))); C['zu'] = sp(rand(f(roh(426734), 'high', 45), .002, .1))
for i, x in enumerate(einzel(f(roh(321582), 'high', 250), 2, .01, .2, .3, .45)): C[f'tick{i}'] = sp(x, .6)
C['miau0'] = sp(rand(roh(66515, 0, .62), .01, .1)); C['miau1'] = sp(rand(roh(110010), .01, .08)); C['schnurr*'] = eff(f(roh(401825, 1, 9), 'high', 60) + 1.5 * f(roh(401825, 1, 9), 'high', 180))
for i, k in enumerate((233606, 233607, 172000)): x = roh(k); j = np.abs(x).argmax(); C[f'bruch{i}'] = sp(rand(x[max(0, j - 900):j + int(1.6 * FS)], .002, .3), .9)
for i in range(8):  # dicke Tropfen auf gespanntem Stoff
    t = np.arange(int(.12 * FS)) / FS; g = rng.uniform(260, 620); x = np.sin(2 * np.pi * g * t * (1 + .25 * np.exp(-t * 90))) * np.exp(-t * rng.uniform(55, 95)) + .55 * f(rng.standard_normal(len(t)), 'band', [900, 5200]) * np.exp(-t * 330) + .3 * np.sin(2 * np.pi * g * 2.31 * t) * np.exp(-t * 130); C[f'tropf{i}'] = sp(rand(x, .0004, .02))
for i in range(5):  # Tropfen in die Pfütze: Klick, dann eine aufsteigende Blase
    t = np.arange(int(.14 * FS)) / FS; g = rng.uniform(700, 1700); s = np.maximum(t - .012, 0); x = .5 * f(rng.standard_normal(len(t)), 'high', 2500) * np.exp(-t * 700) + (t > .012) * np.sin(2 * np.pi * (g * s + g * 2.2 * s * s)) * np.exp(-s * 48); C[f'platsch{i}'] = sp(rand(x, .0004, .02))
for i, (g, d) in enumerate(((52, .16), (66, .12))):  # Herz: dumpf, aber mit Obertönen, die kleine Lautsprecher schaffen
    t = np.arange(int(.32 * FS)) / FS; x = np.sin(2 * np.pi * g * t * (1 + .5 * np.exp(-t * 40))) * np.exp(-t / d * 2.2) + .5 * np.sin(2 * np.pi * g * 2.1 * t) * np.exp(-t * 26) + .12 * f(rng.standard_normal(len(t)), 'low', 300) * np.exp(-t * 40); C[f'herz{i}'] = sp(rand(x, .006, .08))
t = np.arange(int(5 * FS)) / FS; C['wusch*'] = eff(f(Z(5), 'band', [90, 700]) + .7 * f(Z(5), 'band', [700, 2600]) * .5); C['brumm*'] = eff(sum(np.sin(2 * np.pi * h * t + h) * v * (1 + .3 * np.sin(2 * np.pi * w * t)) for h, v, w in ((55.2, 1, .4), (110.4, .8, .6), (165.8, .5, .2), (221.2, .35, .8), (332, .2, 1.)))); C['knarr'] = sp(rand(roh(264154)[:int(1.2 * FS)], .02, .15))
t = np.arange(int(.9 * FS)) / FS; C['gong'] = sp(sum(np.sin(2 * np.pi * h * t) * np.exp(-t * d) * v for h, v, d in ((212, 1, 7), (538, .8, 9), (913, .7, 12), (1490, .5, 16), (2310, .4, 22), (3420, .3, 30))) + .4 * f(rng.standard_normal(len(t)), 'high', 1500) * np.exp(-t * 160))
g = lambda n: rand(lies(f'{VS}/Percussion/Glock/glock_medium_{n}.wav')[:int(1.6 * FS)], .001, .5); C['ding0'] = sp(g('C6')); C['ding1'] = sp(g('G6')); C['applaus*'] = eff(f(roh(393571, 3, 13), 'high', 150))
for i in range(4): t = np.arange(int(.07 * FS)) / FS; C[f'pfote{i}'] = sp(rand(np.sin(2 * np.pi * rng.uniform(95, 140) * t) * np.exp(-t * 60) + .3 * f(rng.standard_normal(len(t)), 'band', [400, 2500]) * np.exp(-t * 120), .002, .01), .5)
# Stimme: 22 kHz, Höhen darüber aus der Hüllkurve ergänzt
S = {}
for p in sorted(glob.glob(f'{ST}/*.wav')):
    x = lies(p); h = f(x, 'band', [6500, 10000]); e = np.sqrt(np.convolve(h * h, np.ones(480) / 480, 'same')); x = f(x, 'high', 65) + f(rng.standard_normal(len(x)), 'band', [10200, 15500]) * e * .55; l = np.abs(x) > np.abs(x).max() * .02; i, j = np.nonzero(l)[0][[0, -1]]; S[os.path.basename(p)[:-4]] = eff(rand(x[max(0, i - 700):j + 2400], .008, .04))
def packe(name, clips, kb, fs=FS):  # alles hintereinander mit Abstand; Zeiten in Sekunden
    o = [np.zeros(FS // 10)]; pos = FS // 10; V = {}
    for k, x in clips.items(): V[k] = [round(pos / FS, 5), round(len(x) / FS, 5)]; o += [x, np.zeros(FS // 10)]; pos += len(x) + FS // 10
    with tempfile.NamedTemporaryFile(suffix='.wav') as w: sf.write(w.name, np.concatenate(o), FS); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-ar', str(fs), '-b:a', f'{kb}k', f'{ZIEL}/{name}.mp3'], check=True)
    print(name, len(clips), 'Teile,', round(pos / FS), 's,', os.path.getsize(f'{ZIEL}/{name}.mp3') // 1024, 'KB'); return V
os.makedirs(ZIEL, exist_ok=True); R = {'geraeusch': packe('geraeusch', C, 96), 'stimme': packe('stimme', S, 72)}
for p in sorted(glob.glob(f'{ORCH}/*.wav')): k = os.path.basename(p)[:-4]; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-ac', '1', '-ar', '44100', '-b:a', '64k', f'{ZIEL}/o-{k}.mp3'], check=True)
R['schleife'] = round(2003478 / FS, 6); json.dump(R, open(f'{ZIEL}/inhalt.json', 'w'), separators=(',', ':')); print({k: v[1] for k, v in R['geraeusch'].items()})
