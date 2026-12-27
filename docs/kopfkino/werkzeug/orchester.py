#!/usr/bin/env python3
"""Spielt den kleinen Walzer für das Finale ein: acht einzelne Spuren, als Schleife ohne Naht.
Aufruf: orchester.py <VSCO-2-CE> <Zielordner für wav>   Instrumente: Versilian Community Sample Library, CC0. Komposition: für dieses Projekt geschrieben."""
import sys, glob, os, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
V, Z = sys.argv[1:3]; FS = 48000; BPM = 138; B = 60 / BPM; TAKTE = 32; L = int(round(TAKTE * 3 * B * FS)); rng = np.random.default_rng(7)
def ton(x, fs):  # Grundton als MIDI-Zahl
    e = np.convolve(x * x, np.ones(2048), 'same'); i = min(int(e.argmax() + .12 * fs), max(0, len(x) - int(.35 * fs))); w = x[i:i + int(.3 * fs)] * np.hanning(len(x[i:i + int(.3 * fs)])); S = np.abs(np.fft.rfft(w, 1 << 17)); f = np.fft.rfftfreq(1 << 17, 1 / fs); best = (0, 0)
    for m in np.arange(26, 110, .1):
        q = 440 * 2 ** ((m - 69) / 12); g = sum(S[int(q * k / f[1]) - 3:int(q * k / f[1]) + 4].max() / k ** .4 for k in range(1, 7) if q * k < fs / 2 - 200) - .6 * sum(S[int(q * (k + .5) / f[1]) - 3:int(q * (k + .5) / f[1]) + 4].max() for k in range(0, 3) if q * (k + .5) < fs / 2 - 200)
        if g > best[0]: best = (g, m)
    return best[1]
NAMEN = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
import re
def lade(muster, filt=lambda n: True, gl=0):
    o = []
    for p in sorted(glob.glob(f'{V}/{muster}')):
        n = os.path.basename(p)
        if not filt(n): continue
        x, fs = sf.read(p); x = x.mean(1) if x.ndim > 1 else x
        if fs != FS: x = resample_poly(x, FS, fs)
        a = np.nonzero(np.abs(x) > np.abs(x).max() * .02)[0][0]; x = x[max(0, a - 150):]; m = re.search(r'_([A-G])(#?)(-?\d)', n); nm = 12 * (int(m[3]) + 1) + NAMEN[m[1]] + (1 if m[2] else 0); o.append((nm, ton(x, FS), x / np.abs(x).max()))
    v = 12 * int(round(np.median([(g - n) / 12 for n, g, _ in o]))); o = [(n + v + (((g - n + 6) % 12 - 6) if abs((g - n + 6) % 12 - 6) < .8 else 0), x) for n, g, x in o]
    print(muster, len(o), 'Töne, von', round(min(t[0] for t in o)), 'bis', round(max(t[0] for t in o))); return o
def spiel(sp, inst, m, t, d, v=1., aus=.12, an=0.):
    k, x = min(inst, key=lambda q: abs(q[0] - m) + rng.random() * .3); r = 2 ** ((m - k) / 12); n = int(min(len(x) / r - 2, (d + aus) * FS)); i = np.arange(n) * r; j = i.astype(int); f = i - j; y = x[j] * (1 - f) + x[np.minimum(j + 1, len(x) - 1)] * f; h = np.ones(n); a = int(aus * FS)
    if n > a: h[-a:] = np.cos(np.linspace(0, np.pi / 2, a)) ** 2
    if an: h[:int(an * FS)] *= np.linspace(0, 1, int(an * FS))
    s = int((t * B + rng.normal(0, .007)) * FS); idx = (s + np.arange(n)) % L; np.add.at(sp, idx, y * h * v * (1 + rng.normal(0, .06)))
am, dm, e7, F, C, G, em = [57, 60, 64], [57, 62, 65], [56, 59, 62, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62], [55, 59, 64]
AK = [(am, 45), (am, 45), (dm, 50), (dm, 50), (e7, 40), (e7, 40), (am, 45), (am, 45), (F, 41), (F, 41), (C, 48), (C, 48), (dm, 50), (e7, 40), (am, 45), (e7, 40), (C, 48), (C, 48), (G, 43), (G, 43), (am, 45), (am, 45), (em, 40), (em, 40), (F, 41), (C, 48), (dm, 50), (am, 45), (e7, 40), (e7, 40), (am, 45), (am, 45)]
A1 = '69 1 72 1 76 1|81 2 79 1|77 1 76 1 74 1|77 3|76 1 74 1 71 1|68 2 71 1|72 1 71 1 69 1|76 3|77 1 79 1 81 1|84 2 81 1|79 1 77 1 76 1|79 3|77 1 76 1 74 1|76 1 74 1 71 1|69 3|0 2 79 1'
B1 = '76 2 79 1|84 3|83 1 81 1 79 1|74 3|72 2 76 1|81 3|79 1 78 1 76 1|71 3|69 1 72 1 77 1|76 2 72 1|74 1 77 1 81 1|84 2 83 1|83 1 81 1 80 1|77 1 76 1 74 1|72 2 71 1|69 3'
def noten(s, t0):
    t = t0
    for w in s.replace('|', ' ').split(' ')[0::2] and list(zip(*[iter(s.replace('|', ' ').split())] * 2)): yield int(w[0]), t, float(w[1]); t += float(w[1])
S = {k: np.zeros(L) for k in ('floete', 'geige', 'cello', 'bass', 'harfe', 'klarinette', 'glocken', 'pauke')}
fl = lade('Woodwinds/Flute/susvib/*.wav'); ge = lade('Strings/Solo Violin/Arco Vib/*.wav', lambda n: '_f' in n); ce = lade('Strings/Cello Section/susvib/*.wav'); ba = lade('Strings/Solo Contrabass/Pizz/*.wav'); ha = lade('Strings/Harp/*.wav'); ks = lade('Woodwinds/Clarinet/stac/*.wav', lambda n: '_v2' in n); kl = lade('Woodwinds/Clarinet/susLong/*.wav'); gl = lade('Percussion/Glock/*.wav')
pp = [p for p in sorted(glob.glob(f'{V}/Percussion/Timpani/*.wav'))]; print([os.path.basename(p) for p in pp][:28])
for m, t, d in noten(A1, 0):
    if m: spiel(S['floete'], fl, m, t, d * B * .97, .8, .1, .012)
for m, t, d in noten(B1, 48): spiel(S['geige'], ge, m, t, d * B, .8, .16, .03)
# Geige im ersten Teil: ruhige zweite Stimme; Flöte im zweiten: Schnörkel in den langen Noten
for t, (ch, b) in enumerate(AK[:16]):
    if t % 2 == 0: spiel(S['geige'], ge, ch[1] + 12, t * 3, 6 * B * .95, .38, .3, .12)
for t in (17, 19, 21, 23, 31): ch = AK[t][0]; [spiel(S['floete'], fl, n + 24, t * 3 + .5 + i * .5, B * .45, .5, .06) for i, n in enumerate([ch[0], ch[1], ch[2], ch[1] + 12, ch[2]])]
CE = [45, 48, 50, 53, 52, 50, 48, 45, 53, 52, 52, 48, 50, 52, 45, 47, 48, 52, 50, 47, 48, 45, 47, 43, 45, 48, 50, 52, 52, 56, 57, 45]
for t, n in enumerate(CE): spiel(S['cello'], ce, n, t * 3, 3 * B, .8, .25, .06)
for t, (ch, b) in enumerate(AK):
    r = b if t % 2 == 0 else (b + 7 if b + 7 < 53 else b - 5); spiel(S['bass'], ba, r - 12 if r > 45 else r, t * 3, 2.4 * B, .95, .2)
    if t % 4 == 3: spiel(S['bass'], ba, b, t * 3 + 2, B, .6, .2)
    c = sorted(ch)[:3]; auf = [c[0], c[1], c[2], c[0] + 12, c[2], c[1]]; [spiel(S['harfe'], ha, n + (12 if t >= 16 else 0), t * 3 + i * .5, 1.8 * B, .62 if i else .8, .5) for i, n in enumerate(auf)]
    for q in (1, 2): [spiel(S['klarinette'], ks, n, t * 3 + q, .5 * B, .42, .08) for n in c[:2]]
for t, n, d in ((16, 72, 6), (18, 71, 6), (20, 69, 6), (22, 67, 6), (24, 69, 3), (25, 67, 3), (26, 65, 3), (27, 64, 3), (28, 68, 6), (30, 69, 5)): spiel(S['klarinette'], kl, n, t * 3, d * B, .5, .2, .05)
for t in (1, 3, 7, 9, 11): ch = AK[t][0]; [spiel(S['glocken'], gl, n + 24, t * 3 + 1 + i, 2 * B, .4, .6) for i, n in enumerate(ch[1:3])]
for m, t, d in noten(B1, 48):
    if d < 3 or t % 6 < 3: spiel(S['glocken'], gl, m + 12, t, 3 * B, .5, .8)
def pauke(p, t, v, d=1.6): x, fs = sf.read(p); x = x.mean(1) if x.ndim > 1 else x; x = resample_poly(x, FS, fs) if fs != FS else x; a = np.nonzero(np.abs(x) > np.abs(x).max() * .05)[0][0]; x = x[a:a + int(d * FS)] / np.abs(x).max(); x[-4800:] *= np.linspace(1, 0, 4800)[-len(x):]; np.add.at(S['pauke'], (int(t * B * FS) + np.arange(len(x))) % L, x * v)
nahe = {}
for p in pp:
    x, fs = sf.read(p); x = x.mean(1) if x.ndim > 1 else x; nahe[p] = ton(x, fs)
def pk(m): return min(nahe, key=lambda p: min(abs((nahe[p] - m) % 12), 12 - abs((nahe[p] - m) % 12)))
for t in (0, 4, 8, 12, 16, 18, 20, 22, 24, 28, 30): pauke(pk(AK[t][1]), t * 3, .7 if t < 16 else .95)
for t in (15, 29): [pauke(pk(40), t * 3 + i * .25, .12 + .06 * i, .5) for i in range(12)]
import json; json.dump({'B': B, 'floete': list(noten(A1, 0)), 'geige': list(noten(B1, 48)), 'cello': [(n, t * 3, 3) for t, n in enumerate(CE)], 'glocken': [(m + 12, t, d) for m, t, d in noten(B1, 48) if d < 3 or t % 6 < 3], 'bass': [((b if t % 2 == 0 else (b + 7 if b + 7 < 53 else b - 5)) - (12 if (b if t % 2 == 0 else (b + 7 if b + 7 < 53 else b - 5)) > 45 else 0), t * 3, 2) for t, (c, b) in enumerate(AK)], 'harfe': [(sorted(c)[0] + (12 if t > 15 else 0), t * 3, .5) for t, (c, b) in enumerate(AK)]}, open(Z + '/noten.json', 'w')) if os.makedirs(Z, exist_ok=True) is None else 0; ziel = {'floete': .11, 'geige': .12, 'cello': .12, 'bass': .12, 'harfe': .1, 'klarinette': .085, 'glocken': .06, 'pauke': .11}
for k, x in S.items():
    x = sosfilt(butter(2, 40, 'high', fs=FS, output='sos'), np.r_[x, x])[L:]; lau = np.sqrt(np.mean(x[np.abs(x) > np.abs(x).max() * .03] ** 2)); x *= ziel[k] / lau; x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .25 * np.tanh((np.abs(x) - .7) / .25)), x); sf.write(f'{Z}/{k}.wav', np.r_[x, x[:FS // 2]], FS); print(f'{k:11s} Spitze {np.abs(x).max():.2f}')
print('Schleife', L, 'Werte =', round(L / FS, 3), 's')
import subprocess
for k in S: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{Z}/{k}.wav', '-ac', '1', '-ar', '44100', '-b:a', '64k', f'{Z}/o-{k}.mp3'], check=True)
