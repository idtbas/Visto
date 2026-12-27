#!/usr/bin/env python3
"""Schneidet die echten Aufnahmen für die vier Welten zu und packt sie mit den Sätzen in klang/<welt>.mp3 samt Verzeichnis inhalt.json.
Aufruf: welten.py <Ordner roh (FSD50K)> <Ordner tier> <Ordner wort (stimme.py)> <VSCO-2-CE> <Ziel>
Im Ordner tier liegen wal/ (Dryad 1ck400f), Offshore/ und GoA_Transient/ (D1VS3R) und vulkan/ (Zenodo 25449596), siehe LIZENZEN.md."""
import sys, os, json, glob, subprocess, tempfile, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfiltfilt, stft, istft
from scipy.ndimage import uniform_filter
ROH, TIER, WORT, VS, ZIEL = sys.argv[1:6]; FS = 48000; rng = np.random.default_rng(3); Z = lambda n: rng.standard_normal(int(n * FS))
def lies(p, a=0, b=None):
    x, fs = sf.read(p); x = x.mean(1) if x.ndim > 1 else x; x = x[int(a * fs):int(b * fs) if b else None]; g = np.gcd(int(fs), FS); return resample_poly(x, FS // g, fs // g) if fs != FS else x
roh = lambda i, a=0, b=None: lies(f'{ROH}/{i}.wav', a, b); f = lambda x, art, hz, n=2: sosfiltfilt(butter(n, hz, art, fs=FS, output='sos'), x)
def rand(x, an=.004, aus=.05): x = x.copy(); a, b = max(1, int(an * FS)), min(len(x), max(1, int(aus * FS))); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; return x
sp = lambda x, v=.8: x / np.abs(x).max() * v
def eff(x, v=.1): e = np.abs(x) > np.abs(x).max() * .05; y = x / np.sqrt((x[e] ** 2).mean()) * v; return np.where(np.abs(y) > .7, np.sign(y) * (.7 + .25 * np.tanh((np.abs(y) - .7) / .25)), y)
def rein(x, staerke=1.5, rest=.05, ruhe=.12):  # Grundrauschen entfernen: leiseste Rahmen als Muster
    t = stft(x, FS, nperseg=1024, noverlap=768)[2]; M = np.abs(t); e = M.sum(0); r = np.sqrt((M[:, np.argsort(e)[:max(4, int(len(e) * ruhe))]] ** 2).mean(1))[:, None]; G = np.sqrt(np.maximum(1 - (staerke * r / np.maximum(M, 1e-9)) ** 2, rest ** 2)); return istft(t * uniform_filter(G, (3, 3)), FS, nperseg=1024, noverlap=768)[1][:len(x)]
def einzel(x, n, vor=.01, d=.3, ab=.15, sch=.25):
    h = 240; e = np.sqrt(np.convolve(x * x, np.ones(h) / h, 'same')); o = []; i = 0; t = e.max() * sch
    while i < len(x) and len(o) < n:
        if e[i] > t: o.append(rand(x[max(0, i - int(vor * FS)):i + int(d * FS)], .003, .06)); i += int(max(d, ab) * FS)
        i += 60
    return o
def reihe(C, name, L):
    for i, x in enumerate(L): C[f'{name}{i}'] = x
s_ = lambda i, a, d, hp=60, an=.006, aus=.08, n=0, v=.8, lp=None: sp(rand(f(rein(roh(i, a, a + d), n) if n else roh(i, a, a + d), 'high', hp) if not lp else f(f(roh(i, a, a + d), 'high', hp), 'low', lp), an, aus), v)
def mix(*A):  # übereinander, wahlweise mit Versatz (Sekunden, Klang)
    A = [a if isinstance(a, tuple) else (0, a) for a in A]; o = np.zeros(max(int(t * FS) + len(x) for t, x in A))
    for t, x in A: o[int(t * FS):int(t * FS) + len(x)] += x
    return sp(o)
tief = lambda x, q: resample_poly(x, int(q * 100), 100)  # langsamer und tiefer

G, B, H, T, L = {}, {}, {}, {}, {}
# ---------- überall
for i, x in enumerate(einzel(f(roh(405112), 'high', 60), 7, .02, .5, .8, .3)): G[f'schritt{i}'] = sp(x)
G['schalter'] = s_(414763, .1, .2, 100, .001, .04); G['klopf'] = sp(rand(roh(144946), .002, .05)); G['tuer'] = sp(rand(f(roh(400328), 'high', 50))); G['zu'] = sp(rand(f(roh(426734), 'high', 45), .002, .1))
n = 0
for x in einzel(f(roh(51164), 'high', 400), 7, .05, .3, .33, .22) + einzel(f(roh(178669), 'high', 500), 5, .02, .16, .2, .3): G[f'schere{n}'] = sp(x); n += 1
x = roh(242867); x = rand(x[int(.18 * FS):], .02, .12); l = Z(len(x) / FS)[:len(x)]; e = np.convolve(np.abs(x), np.ones(1500) / 1500, 'same'); G['puste'] = eff(x + f(l, 'low', 160) * e * 5, .14)
for i, (g, d) in enumerate(((52, .16), (66, .12))): t = np.arange(int(.32 * FS)) / FS; G[f'herz{i}'] = sp(rand(np.sin(2 * np.pi * g * t * (1 + .5 * np.exp(-t * 40))) * np.exp(-t / d * 2.2) + .5 * np.sin(2 * np.pi * g * 2.1 * t) * np.exp(-t * 26) + .12 * f(rng.standard_normal(len(t)), 'low', 300) * np.exp(-t * 40), .006, .08))
reihe(G, 'stoff', [s_(431655, a, d, 90, .02, .15, 1.4) for a, d in ((.02, .62), (.6, .55), (1.5, .5), (2.1, .9))] + [s_(280205, a, d, 90, .03, .2, 1.4) for a, d in ((1., .62), (4.0, .25))])
reihe(G, 'atem', [s_(434548, a, d, 120, .05, .2, 1.2) for a, d in ((.34, 1.6), (2.2, .72), (3.0, .6), (3.9, 1.25), (6.05, 1.2), (7.3, 1.35))]); G['luft'] = s_(149111, 0, .5, 100, .02, .08)
gl = lambda n: rand(lies(f'{VS}/Percussion/Glock/glock_medium_{n}.wav')[:int(1.6 * FS)], .001, .5); G['ding0'] = sp(gl('C6')); G['ding1'] = sp(gl('G6'))
t = np.arange(int(5 * FS)) / FS; G['wusch*'] = eff(f(Z(5), 'band', [90, 700]) + .7 * f(Z(5), 'band', [700, 2600]) * .5)
G['wucht'] = s_(378558, 0, 4.3, 25, .002, 1.2); G['blech'] = s_(369082, .06, 1.8, 40, .002, .4); G['knister*'] = eff(f(f(roh(398814, .5, 8.6), 'high', 60), 'low', 12500, 6))
for i, k in enumerate((233606, 233607, 172000)): x = roh(k); j = np.abs(x).argmax(); G[f'bruch{i}'] = sp(rand(x[max(0, j - 900):j + int(1.6 * FS)], .002, .3), .9)
reihe(G, 'tropf', [s_(271334, a, .3, 200, .002, .08) for a in (0, 1.18, 1.74, 2.3)])
# ---------- Friseur
B['fliege*'] = eff(f(roh(390733, .03, .98), 'high', 140))
for i in range(4): t = np.arange(int(.07 * FS)) / FS; B[f'bein{i}'] = sp(rand(np.sin(2 * np.pi * rng.uniform(95, 140) * t) * np.exp(-t * 60) + .3 * f(rng.standard_normal(len(t)), 'band', [400, 2500]) * np.exp(-t * 120), .002, .01), .5)
B['laden'] = s_(72197, .5, 3.1, 120, .01, .5, 1.2); B['ladenzu'] = s_(72197, 5.0, 1.6, 90, .01, .4, 1.2); B['stuhl0'] = s_(159645, .55, 1.8, 120, .02, .1, 1.3); B['stuhl1'] = s_(159645, 3.7, 2.5, 120, .02, .1, 1.3); B['stuhl2'] = s_(117289, .04, .75, 120, .02, .1)
B['umhang'] = mix(s_(161415, .3, 1.2, 50, .05, .3), .5 * s_(280205, 2.05, 1.1, 150, .05, .3, 1.3)); B['kork'] = s_(434143, 8.84, .5, 40, .002, .1); B['giess'] = s_(220303, .05, 5., 90, .05, .3)
B['schluck'] = s_(320139, 1.5, .9, 80, .02, .1, 1.2); reihe(B, 'gluck', [s_(418853, a, .42, 60, .01, .08) for a in (.9, 1.86, 4.74)]); B['prost'] = s_(119133, .16, .75, 200, .002, .2)
reihe(B, 'hicks', [s_(38615, a, .4, 130, .01, .08, 1.2) for a in (1.54, 5.04, 8.1, 10.88, 13.96)]); B['ruelps'] = s_(428137, .24, .62, 70, .01, .1)
a, b = eff(f(roh(426423, .3, 5.6), 'high', 200)), eff(roh(184411, .1, 4.5)); m = min(len(a), len(b)); t = np.arange(m) / FS; B['maschine*'] = eff(a[:m] * .8 + b[:m] * .5 + .09 * sum(np.sin(2 * np.pi * 100 * k * t + k) / k for k in range(1, 7)))
B['telefon'] = s_(332073, 0, 5.1, 300, .003, .5); B['hoerer'] = s_(271399, 22.88, 1.1, 120, .005, .1, 1.2)
reihe(B, 'wetz', [s_(336586, 0, 1.2, 500, .003, .2), s_(336593, 0, 1.2, 500, .003, .2)])
# Rasiermesser: feines Schaben mit vielen winzigen Haarknackern
for i, (a, d) in enumerate(((.14, .95), (2.3, .62), (.3, .8), (.14, 1.1))):
    x = f(roh(104008, a, a + d), 'band', [900, 9000]); x = sp(x); q = np.zeros(len(x)); p = np.cumsum(rng.exponential(FS / 95, 200)).astype(int); p = p[p < len(x) - 80]; 
    for j in p: q[j:j + 60] += rng.uniform(.2, 1) * np.exp(-np.arange(60) / 9) * rng.choice([-1, 1])
    e = np.sin(np.linspace(0, np.pi, len(x))) ** .6; B[f'schab{i}'] = sp(rand((x * .5 + f(q, 'band', [1800, 12000]) * 1.1 + f(rng.standard_normal(len(x)), 'band', [2500, 9000]) * .12) * e, .02, .08))
B['foehn*'] = eff(f(roh(234292, 4, 16), 'high', 70)); reihe(B, 'spray', [s_(212178, a, d, 200, .005, .1) for a, d in ((.64, .34), (1.54, .64), (3.16, .3))]); B['schaum'] = s_(79390, .05, 1.2, 150, .02, .15, 1.3)
B['klaps'] = s_(326954, .76, .3, 150, .001, .08); B['klirr'] = s_(348106, 1.98, 3.3, 200, .002, .6); B['faellt'] = s_(414848, 0, .8, 60, .001, .1); reihe(B, 'schnarch', [s_(195794, a, d, 60, .08, .2, 1.4) for a, d in ((4.05, 1.25), (7.98, 1.3), (9.48, 2.1), (14.92, 1.15))])
B['handtuch'] = s_(84623, .02, 2.2, 700, .1, .9)
# ---------- Haus
H['auf'] = s_(383816, .94, 5.1, 70, .02, .3); H['auf2'] = s_(398746, .28, 6.6, 90, .03, .3, 1.3); H['knall'] = s_(406197, .1, 2.6, 35, .001, .8); H['zuschlag'] = s_(411790, .1, 1.1, 40, .001, .3)
reihe(H, 'diele', [s_(164494, .84, .3, 90), s_(164494, 1.32, .35, 90), s_(248258, .06, 1.1, 90, .02, .2, 1.2), s_(265754, 5.3, 1.5, 90, .05, .2, 1.3), s_(265754, 8.9, 1.4, 90, .05, .2, 1.3), s_(265754, 10.6, 1.25, 90, .05, .2, 1.3)])
for i, x in enumerate(einzel(f(roh(403600, .4, 13), 'high', 45), 6, .02, .3, .4, .3)): H[f'fuss{i}'] = sp(x)
H['renn'] = s_(369639, 3.1, 4.0, 60, .02, .2, 1.2); H['kratz0'] = s_(10360, 0, 4., 120, .01, .4); H['kratz1'] = s_(10362, 0, 5.1, 120, .01, .5); reihe(H, 'schleif', [s_(188204, 3.95, 1.1, 60, .05, .2, 1.2), s_(188204, 5.05, 2.0, 60, .05, .2, 1.2), s_(188204, 10.35, 2.2, 60, .05, .2, 1.2)])
x = f(roh(341612, .1, 3.7), 'high', 45); t = np.arange(len(x)) / FS; H['strom*'] = eff(x + .02 * sum(np.sin(2 * np.pi * 100 * k * t) / k for k in (1, 2, 3, 6))); H['klinke'] = s_(345312, .94, 1.25, 120, .01, .15, 1.2); H['ruettel'] = s_(370732, .02, 1.2, 60, .01, .1, 1.2); H['schluessel'] = s_(235661, .44, 2.0, 120, .02, .2, 1.2)
H['windpf0'] = s_(422865, .1, 3.5, 150, .6, 1.); H['windpf1'] = s_(422866, .3, 5.8, 150, .8, 1.4); reihe(H, 'schnuef', [s_(346024, a, d, 150, .01, .05, 1.2) for a, d in ((0, .42), (.58, .3), (1.14, .28), (1.66, .4))]); H['fauch'] = s_(363103, 0, .95, 90, .001, .2)
x = rein(roh(126731, .1, 9.6), 1.2); H['knurr0'] = sp(rand(f(x[:int(4.4 * FS)], 'high', 40), .1, .6)); H['knurr1'] = sp(rand(f(x[int(4.4 * FS):int(9.2 * FS)], 'high', 40), .2, .6))
hz = lambda q: rand(tief(roh(351422, .15, .6), q), .001, .1); st = rand(roh(104003, 0, 2.5), .002, .5); H['stapel'] = mix(sp(st), .5 * sp(hz(1)), (.35, .4 * sp(hz(.8))), (.8, .35 * sp(hz(1.3))), (1.35, .25 * sp(hz(.9))))
bell = lies(f'{ROH}/270587.wav', .8, 5); H['schlag'] = sp(rand(tief(bell, 2.6)[:int(5 * FS)], .001, 2.5))
# Spieluhr: ein echter Ton, davon Brahms' Wiegenlied (1868), zum Schluss läuft die Feder ab
ton = lies(f'{ROH}/157263.wav', 0, 1.4); ton = rand(sp(rein(ton, 1.1)), .001, .5); M = [(4, 1), (4, 1), (7, 2), (4, 1), (4, 1), (7, 2), (4, 1), (7, 1), (12, 1.5), (11, .5), (9, 1), (9, 1), (7, 2), (2, 1), (4, 1), (5, 2), (2, 1), (4, 1), (5, 2), (2, 1), (5, 1), (11, 1), (9, 1), (7, 1), (11, 1), (12, 3)]
def spieluhr(tempo, brems=0):
    o = np.zeros(int(40 * FS)); t = .05; s = sum(d for _, d in M); u = 0
    for n, d in M: q = 2 ** (n / 12 * 1.) * 2 ** (-.35 * brems * (u / s) ** 2 / 12 * 3) * 1.5; y = ton[(np.arange(int(len(ton) / q)) * q).astype(int)]; i = int((t + rng.uniform(-.012, .012)) * FS); o[i:i + len(y)] += y * rng.uniform(.75, 1); u += d; t += d * tempo * (1 + brems * (u / s) ** 3 * 2.2)
    return o[:int((t + .6) * FS)]
H['dose'] = sp(spieluhr(.42)); H['dose2'] = sp(spieluhr(.46, 1)); H['aufzieh'] = s_(336608, 0, 4.6, 200, .005, .1)
H['miau'] = sp(rand(roh(66515, 0, .62), .01, .1)); H['schnurr*'] = eff(f(roh(401825, 1, 9), 'high', 60) + 1.5 * f(roh(401825, 1, 9), 'high', 180))
# ---------- Tiefe
wal = lambda n, a, d, hp=250: rand(f(rein(lies(f'{TIER}/wal/{n}.mp3', a, a + d), 1.6, .04), 'high', hp), .3, .6)
T['lied0'] = eff(wal('Fram2013-28', 0, 18)); T['lied1'] = eff(wal('Fram2013-28', 18, 17)); T['ruf'] = eff(wal('Fram2012-57', 5, 17, 150)); T['bestie'] = eff(wal('Fram2013-2', 13.5, 18, 200)); T['bestie2'] = eff(wal('Fram2013-2', 3.5, 10, 200))
orca = lambda p, a, d: sp(rand(f(f(rein(lies(f'{TIER}/{p}.wav', max(0, a - 1), a + d + 1), 1.8, .03), 'high', 900, 4), 'low', 4400, 6)[int(min(a, 1) * FS):int((min(a, 1) + d) * FS)], .04, .15))
reihe(T, 'orca', [orca('Offshore/KO03_Enc8_Ex1', a, 1.05) for a in (.75, 3.95, 7.55, 12.0, 17.55, 20.6, 25.6)] + [orca('GoA_Transient/CA05_Enc48_Ex3', a, d) for a, d in ((18.2, 2.2), (21.0, 1.5), (23.2, 2.0), (30.2, 3.6))])
T['luke'] = s_(403313, .06, 1.9, 30, .001, .5); T['luke2'] = s_(400832, .86, 2.4, 30, .001, .6); T['riegel'] = s_(406197, .1, 1.6, 60, .001, .4); T['kette'] = s_(340534, 0, 1.5, 100, .002, .2)
reihe(T, 'blasen', [s_(121895, a, d, 50, .01, .2) for a, d in ((0, 2.55), (3.5, 1.0), (6.05, 1.05))]); T['blasen3'] = s_(68312, 1.3, 6.6, 80, .05, .6); T['hydro*'] = eff(f(roh(259173, 1.0, 9.6), 'high', 60))
T['motor*'] = eff(f(f(roh(394731, 1, 21), 'high', 35), 'low', 1400)); T['vulkan*'] = eff(f(lies(f'{TIER}/vulkan/Deployment_01.wav', 10, 28), 'high', 24))
reihe(T, 'aechz', [sp(rand(f(tief(x, q), 'high', 35), .05, .5)) for x, q in ((roh(379803, .2, 1.8), 2.2), (roh(172407, .75, 1.65), 3), (roh(234202, .2, 2.4), 3.5), (roh(234202, 2.4, 5), 4), (roh(234175, .2, 2.5), 3), (roh(10360, 0, 2.2), 3.2))]); T['druck'] = s_(390188, 1.1, 10.4, 35, .1, 1.); T['leck*'] = eff(f(roh(84623, .4, 5.2), 'high', 250)); T['platz'] = sp(rand(roh(351422, .15, .7), .001, .1))
T['alarm'] = sp(rand(f(f(roh(389509, 0, .45), 'low', 3500), 'high', 200), .01, .05)); T['wasserfall*'] = eff(f(roh(406694, 3.6, 10), 'high', 90)); T['auftauch'] = s_(320330, 2.2, 3.4, 60, .02, .8); T['platsch'] = s_(406665, .42, .9, 60, .01, .3)
reihe(T, 'moewe', [s_(194940, a, d, 500, .05, .2, 1.4) for a, d in ((3., 2.1), (8., 1.8), (9.9, 2.95), (12.9, 2.9))]); T['horn'] = s_(325542, .8, 4.9, 60, .05, .8)
t = np.arange(int(2.2 * FS)) / FS; T['ping'] = sp(rand(np.sin(2 * np.pi * 1180 * t + .4 * np.sin(2 * np.pi * 1180 * t)) * np.exp(-t * 3.4) * (1 - np.exp(-t * 250)) + .3 * np.sin(2 * np.pi * 1186.5 * t) * np.exp(-t * 2.2), .003, .5))  # Sonar: der einzige künstliche Ton, denn das ist er in echt auch
# ---------- Lichtung
reihe(L, 'amsel', [s_(189540, 0, 1.95, 700, .02, .15, 1.2), s_(189551, 0, 2.4, 700, .02, .15, 1.2), s_(189536, 0, 1.62, 700, .02, .1, 1.2)]); L['nacht'] = s_(18232, 2.4, 3.4, 700, .05, .2, 1.5); L['rotk'] = s_(416529, .9, 3.1, 900, .02, .2); L['specht'] = s_(434196, 1.2, 5.1, 200, .02, .2, 1.4); L['eule'] = s_(415153, .4, 4.9, 200, .05, .3, 1.4)
reihe(L, 'fluegel', [s_(125940, 1.65, 1.2, 180, .03, .2, 1.4), s_(125940, 7.4, 1.4, 180, .03, .2, 1.4), s_(65880, .2, 1.1, 250, .03, .2, 1.4)]); L['hummel*'] = eff(f(roh(194932, 1.2, 6.8), 'high', 90)); reihe(L, 'zweig', [s_(322415, .2, .4, 150, .002, .1), s_(354102, .2, .35, 150, .002, .1)]); reihe(L, 'laub', [s_(421791, a, d, 150, .02, .1, 1.2) for a, d in ((.6, .24), (1.34, .32), (2.12, .22), (2.84, .32))])
L['bach*'] = eff(f(roh(394304, 3, 13), 'high', 120)); L['glocke'] = s_(412918, 1.0, 19, 100, .05, 4.); L['feuer*'] = eff(f(roh(418274, .1, 17.5), 'high', 60)); L['applaus*'] = eff(f(roh(393571, 3, 13), 'high', 150))
def laut(x, loop):  # wahrgenommene Lautheit: Kopf- und Tieffilter wie in BS.1770, lautestes Fenster. Der Faktor macht alles gleich laut
    y = f(x, 'high', 55, 1); y = y + .58 * f(y, 'high', 1700, 1); n = int((.4 if loop else .1) * FS); return .1 / max(1e-4, np.sqrt(np.convolve(y * y, np.ones(n) / n, 'same').max()))
def sprachlaut(x):  # Stimme: mittlere Lautheit der gesprochenen Teile, damit jede Zeile gleich nah klingt, auch geflüstert
    y = f(x, 'high', 55, 1); y = y + .58 * f(y, 'high', 1700, 1); n = int(.2 * FS); b = np.array([(y[i:i + n] ** 2).mean() for i in range(0, max(1, len(y) - n), n // 4)]); return .057 / np.sqrt(b[b > b.max() * .06].mean())
def packe(name, clips, kb):
    o = [np.zeros(FS // 10)]; pos = FS // 10; V = {}
    for k, x in clips.items(): V[k] = [round(pos / FS, 5), round(len(x) / FS, 5), round(float(sprachlaut(x) if k.startswith('s-') else laut(x, '*' in k)), 3)]; o += [x, np.zeros(FS // 10)]; pos += len(x) + FS // 10
    with tempfile.NamedTemporaryFile(suffix='.wav') as w: sf.write(w.name, np.concatenate(o), FS); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ac', '1', '-ar', str(FS), '-b:a', f'{kb}k', f'{ZIEL}/{name}.mp3'], check=True)
    print(name, len(clips), 'Teile,', round(pos / FS), 's,', os.path.getsize(f'{ZIEL}/{name}.mp3') // 1024, 'KB', 'Faktoren', round(min(v[2] for v in V.values()), 2), round(max(v[2] for v in V.values()), 2)); return V
os.makedirs(ZIEL, exist_ok=True); R = {}
for n, C in (('gemein', G), ('friseur', B), ('haus', H), ('tiefe', T), ('licht', L)):
    for p in sorted(glob.glob(f'{WORT}/{n}/*.wav')): C['s-' + os.path.basename(p)[:-4]] = sf.read(p)[0]
    R[n] = packe(n, C, 96)
namen = [n for C in R.values() for n in C]; assert len(namen) == len(set(namen)), [n for n in namen if namen.count(n) > 1]
R['orte'] = {'b-wald': 36, 'b-voegel': 36, 'b-strand': 36, 'b-sturm': 36, 'b-passage': 36, 'b-see': 36, 'b-tief': 30}; R['kirche'] = .0764; R['schleife'] = round(2003478 / FS, 6); json.dump(R, open(f'{ZIEL}/inhalt.json', 'w'), separators=(',', ':'))
