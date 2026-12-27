#!/usr/bin/env python3
"""Baut klang/ohren.bin aus der Nahfeld-Messung des Kunstkopfs Neumann KU100 (TH Köln, https://doi.org/10.5281/zenodo.4297951).
Aufruf: ohren.py <Ordner mit HRIR_L2702_NF150.sofa> <Ordner mit HRIR_CIRC360_NF025.sofa> <Ziel>   (h5py, numpy, scipy)
Inhalt: Richtungsfilter fürs linke Ohr (rechts gespiegelt) ohne Laufzeit, Laufzeit-Rest, Nahfilter aus dem Kugelmodell, Ambisonics-Decoder dritter Ordnung."""
import sys, json, os
import numpy as np, h5py
from scipy.special import sph_harm_y, spherical_jn, spherical_yn, eval_legendre
from scipy.spatial import cKDTree
FS, C, NT, NF = 48000, 343.0, 96, 24
fern, kreis, ziel = sys.argv[1:4]
def sofa(p):
    h = h5py.File(p); P = h['SourcePosition'][:]; return np.radians(P[:, 0]), np.radians(P[:, 1]), h['Data.IR'][:].astype(float)
def vek(az, el): return np.stack([-np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)], -1)  # x rechts, y vorn, z oben; az nach links
az, el, IR = sofa(f'{fern}/HRIR_L2702_NF150.sofa'); V = vek(az, el); M = len(az)

# --- Ankunftszeit je Ohr: Kreuzkorrelation mit der minimalphasigen Fassung, zehnfach feiner
def minphase(H):  # H: Betrag 0..Nyquist
    n = 2 * (H.shape[-1] - 1); c = np.fft.irfft(np.log(np.maximum(H, 1e-7)), n); w = np.zeros(n); w[0] = w[n // 2] = 1; w[1:n // 2] = 2; return np.fft.irfft(np.exp(np.fft.rfft(c * w)), n)
def ankunft(x, N=1024, up=10):
    X = np.fft.rfft(x, N); m = minphase(np.abs(X)); K = X * np.conj(np.fft.rfft(m, N)); f = np.arange(K.shape[-1]) * FS / N; K = K * np.exp(-(f / 6000) ** 4)  # Nase nicht mitzählen
    Z = np.zeros((len(x), N * up // 2 + 1), complex); Z[:, :K.shape[1]] = K; r = np.fft.irfft(Z, N * up); return r[:, :200 * up].argmax(-1) / up
tl = ankunft(IR[:, 0])
# Kugelmodell der Laufzeit: Radius, Ohrlage, Grundverzögerung passend zur Messung
def weg(p, a, ohr):  # p: (…,3) Meter, kürzester Weg um die Kugel zum Ohr
    r = np.linalg.norm(p, axis=-1); th = np.arccos(np.clip((p @ ohr) / r, -1, 1)); t0 = np.arccos(np.clip(a / r, -1, 1)); return np.where(th < t0, np.sqrt(np.maximum(r * r + a * a - 2 * a * r * np.cos(th), 0)), np.sqrt(np.maximum(r * r - a * a, 0)) + a * (th - t0))
best = (9e9,)
for a in np.arange(.080, .102, .001):
    for ya in np.radians(np.arange(-16, 5, 2)):
        for za in np.radians(np.arange(-16, 5, 4)):
            o = np.array([-np.cos(ya) * np.cos(za), np.sin(ya) * np.cos(za), np.sin(za)]); d = tl / FS * C - weg(V * 1.5, a, o); s = d.std()
            if s < best[0]: best = (s, a, ya, za, d.mean(), o)
_, A, ya, za, D0, OHR = best; rest = tl - (weg(V * 1.5, A, OHR) + D0) * FS / C
print(f'Kugel: Radius {A*100:.1f} cm, Ohr {np.degrees(ya):.0f}° nach hinten/vorn, {np.degrees(za):.0f}° hoch, Restfehler {rest.std()/FS*1e6:.0f} µs')

# --- Ausrichten, diffusfeldentzerren
N = 1024; f = np.arange(N // 2 + 1) * FS / N; X = np.fft.rfft(IR[:, 0], N) * np.exp(2j * np.pi * f / FS * (tl[:, None] - 8))
P = (np.abs(X) ** 2).mean(0); G = np.zeros_like(P)
for i, q in enumerate(f): b = max(1, int(i * .12)); G[i] = P[max(0, i - b):i + b + 1].mean()
E = 1 / np.sqrt(G / G[(f > 300) & (f < 1500)].mean()); E = np.clip(E, .25, 4); E[f > 18000] = E[np.searchsorted(f, 18000)]; e = np.fft.rfft(minphase(E), N); X *= e
h = np.fft.irfft(X, N); fenster = np.ones(NT); fenster[-24:] = np.cos(np.linspace(0, np.pi / 2, 24)) ** 2; H0 = h[:, :NT] * fenster; print('Energie in', NT, 'Werten:', round(float((H0 ** 2).sum() / (h ** 2).sum()), 5))
# Raster 5 x 5 Grad aus den nächsten Messpunkten
AZ, EL = np.radians(np.arange(0, 360, 5)), np.radians(np.arange(-90, 91, 5)); ga, ge = np.meshgrid(AZ, EL); R = vek(ga.ravel(), ge.ravel()); d, i = cKDTree(V).query(R, 4); w = 1 / np.maximum(d, 1e-3) ** 2; w /= w.sum(1, keepdims=True); g = (H0[i] * w[..., None]).sum(1); gr = (rest[i] * w).sum(1)
lo = np.sqrt((np.abs(np.fft.rfft(H0[i], 256)) ** 2 * w[..., None]).sum(1)); hi = np.abs(np.fft.rfft(g, 256)); print('Verlust durchs Mitteln bei 12 kHz: %.2f dB' % (20 * np.log10((hi / lo)[:, 60:68]).mean()))

# --- Nahfeld: starre Kugel (Duda und Martens), Verhältnis nah zu 1,5 m je Winkel zum Ohr
RHO = np.array([.105, .12, .14, .17, .21, .27, .36, .5, .8, 1.5]); TH = np.radians(np.arange(0, 181, 10)); Nf = 129; ff = np.arange(Nf) * FS / 256
def kugel(r, th):
    H = np.zeros((len(th), Nf), complex)
    for k, q in enumerate(ff):
        q = max(q, 20.) ; ka, kr = 2 * np.pi * q / C * A, 2 * np.pi * q / C * r; n = np.arange(int(1.4 * ka + 14 + 26 * (A / r) ** 2 * 2)); 
        hn = lambda z, d=False: spherical_jn(n, z, d) + 1j * spherical_yn(n, z, d)
        with np.errstate(all='ignore'): t = (2 * n + 1) * hn(kr) / hn(ka, True)
        t[~np.isfinite(t)] = 0; H[:, k] = np.array([(t * eval_legendre(n, np.cos(x))).sum() for x in th]) * r / ka * np.exp(-1j * kr) 
    return H
ref = kugel(1.5, TH); NAH = np.zeros((len(RHO), len(TH), NF)); 
for j, r in enumerate(RHO):
    q = np.abs(kugel(r, TH)) / np.abs(ref); q[:, ff > 17000] = q[:, [np.searchsorted(ff, 17000)]]; sm = q.copy()
    for b in range(Nf): z = max(1, int(b * .15)); sm[:, b] = np.sqrt((q[:, max(0, b - z):b + z + 1] ** 2).mean(1))
    NAH[j] = np.stack([minphase(s)[:NF] for s in sm]) * np.r_[np.ones(NF - 8), np.cos(np.linspace(0, np.pi / 2, 8)) ** 2]
print('Pegel nah am zugewandten / abgewandten Ohr bei 12 cm (500 Hz): %.1f / %.1f dB' % tuple(20 * np.log10(np.abs(np.fft.rfft(NAH[1], 256))[[0, -1], 3])))

# --- Prüfung an der echten Messung bei 25 cm: Pegelunterschied zwischen den Ohren, Bänder, alle fünf Grad
def fuer(p, spiegel=False):  # Filter und Verzögerung wie in der Klangmaschine
    p = np.array(p, float); 
    if spiegel: p = p * [-1, 1, 1]
    r = np.linalg.norm(p); ohr = OHR * A; zu = p - ohr; zu /= np.linalg.norm(zu); k = np.clip((1.5 - r) / 1.2, 0, 1); 
    n = p / r; blick = n * (1 - PAR(r)) + zu * PAR(r); blick /= np.linalg.norm(blick); dd, ii = cKDTree(R).query(blick, 4); ww = 1 / np.maximum(dd, 1e-3) ** 2; ww /= ww.sum(); b = (g[ii] * ww[:, None]).sum(0)
    th = np.degrees(np.arccos(np.clip(n @ OHR, -1, 1))) / 10; t0 = min(int(th), 17); u = th - t0; j = min(max(np.searchsorted(RHO, r) - 1, 0), len(RHO) - 2); v = np.clip((np.log(r) - np.log(RHO[j])) / (np.log(RHO[j + 1]) - np.log(RHO[j])), 0, 1)
    q = (NAH[j, t0] * (1 - u) + NAH[j, t0 + 1] * u) * (1 - v) + (NAH[j + 1, t0] * (1 - u) + NAH[j + 1, t0 + 1] * u) * v; return np.convolve(b, q)
if os.path.exists(f'{kreis}/HRIR_CIRC360_NF025.sofa'):
    for name, r in (('NF025', .25), ('NF050', .5)):
        ca, ce, cI = sofa(f'{kreis}/HRIR_CIRC360_{name}.sofa'); B = [(200, 700), (700, 2000), (2000, 6000), (6000, 14000)]; F2 = np.arange(513) * FS / 1024
        for par in (0., .5, 1.):
            PAR = lambda r: par * np.clip((1 - r) / .5, 0, 1); err = []
            for k in range(0, 360, 5):
                p = vek(ca[k], 0.) * r; L, Rr = (np.abs(np.fft.rfft(fuer(p, s), 1024)) ** 2 for s in (False, True)); m = np.abs(np.fft.rfft(cI[k], 1024)) ** 2
                err.append([10 * np.log10(L[(F2 > a) & (F2 < b)].mean() / Rr[(F2 > a) & (F2 < b)].mean()) - 10 * np.log10(m[0][(F2 > a) & (F2 < b)].mean() / m[1][(F2 > a) & (F2 < b)].mean()) for a, b in B])
            print(f'{r*100:.0f} cm, Parallaxe {par:.0f}: mittlerer Fehler Ohrunterschied je Band', np.round(np.abs(err).mean(0), 1), 'dB')

# --- Ambisonics dritter Ordnung, unten kleinste Quadrate, oben nur Betrag (MagLS)
def sh(v):  # reell, ACN, N3D
    a = np.arctan2(-v[:, 0], v[:, 1]); t = np.arccos(np.clip(v[:, 2], -1, 1)); o = []
    for n in range(4):
        for m in range(-n, n + 1): y = sph_harm_y(n, abs(m), t, a); o.append(np.sqrt(4 * np.pi) * ((-1) ** m * np.sqrt(2) * (y.imag if m < 0 else y.real) if m else y.real))
    return np.stack(o, 1)
Y = sh(V); pinv = np.linalg.solve(Y.T @ Y + 1e-4 * M * np.eye(16), Y.T); T0 = X * np.exp(2j * np.pi * f / FS * 8) * np.exp(-2j * np.pi * f / FS * (tl[:, None] - tl.mean())); W = np.zeros((16, len(f)), complex); fc = 1700
for k in range(len(f)):
    t = T0[:, k]; ls = pinv @ t
    if f[k] > fc / 1.3 and k: ph = np.angle(Y @ W[:, k - 1]) ; ml = pinv @ (np.abs(t) * np.exp(1j * ph)); u = np.clip((f[k] - fc / 1.3) / (fc * 1.3 - fc / 1.3), 0, 1); ls = ls * (1 - u) + ml * u
    W[:, k] = ls
W[:, -1] = W[:, -1].real; dec = np.roll(np.fft.irfft(W, N), 44, 1); ganz = (dec ** 2).sum(); dec = dec[:, :128]; dec[:, -32:] *= np.cos(np.linspace(0, np.pi / 2, 32)) ** 2; print('Decoder: Energie behalten', round(float((dec ** 2).sum() / ganz), 4)); q = np.abs(np.fft.rfft(Y @ dec, N)); print('Decoder gegen Messung, Betragsfehler je Band:', [round(float(np.abs(20 * np.log10(q[:, (f > a) & (f < b)] / np.abs(X[:, (f > a) & (f < b)]))).mean()), 1) for a, b in ((100, 1500), (1500, 5000), (5000, 14000))], 'dB'); print('mittlere Verzögerung Ohr: Richtungsfilter 8 + Laufzeit', round(float(tl.mean()), 1), 'Decoder 44')

# --- Ambisonics erster Ordnung für echte Aufnahmen von Orten. Oben nur Betrag; Mitte und Seite so nachgeregelt, dass Klangfarbe und Weite des diffusen Schalls zur Messung passen
sig = np.array([1, -1, 1, 1.]); Y1 = Y[:, :4]; p1 = np.linalg.solve(Y1.T @ Y1 + 1e-4 * M * np.eye(4), Y1.T); W1 = np.zeros((4, len(f)), complex); fc = 750
rechts = cKDTree(V).query(V * [-1, 1, 1])[1]; TR = T0[rechts]; zm, zs = (np.abs(T0 + TR) ** 2).mean(0), (np.abs(T0 - TR) ** 2).mean(0)
for k in range(len(f)):
    t = T0[:, k]; ls = p1 @ t
    if f[k] > fc / 1.3 and k: ph = np.angle(Y1 @ W1[:, k - 1]); ml = p1 @ (np.abs(t) * np.exp(1j * ph)); u = np.clip((f[k] - fc / 1.3) / (fc * 1.3 - fc / 1.3), 0, 1); ls = ls * (1 - u) + ml * u
    W1[:, k] = ls
gm, gs = (np.sqrt(z / np.maximum(4 * (np.abs(W1[i]) ** 2).sum(0), 1e-9)) for z, i in ((zm, [0, 2, 3]), (zs, [1]))); glatt = lambda g: np.array([np.exp(np.log(g[max(0, i - max(1, i // 9)):i + max(1, i // 9) + 1]).mean()) for i in range(len(g))])
gm, gs = glatt(gm), glatt(np.clip(gs, .5, 4)); gm[f > 18000] = gm[np.searchsorted(f, 18000)]; gs[f > 18000] = gs[np.searchsorted(f, 18000)]; print('Nachregeln Mitte/Seite bei 300, 2000, 8000 Hz (dB):', [tuple(np.round(20 * np.log10([gm[k], gs[k]]), 1)) for k in np.searchsorted(f, (300, 2000, 8000))]); W1[[0, 2, 3]] *= gm; W1[1] *= gs; W1[:, -1] = W1[:, -1].real
d1 = np.roll(np.fft.irfft(W1, N), 44, 1); ganz = (d1 ** 2).sum(); d1 = d1[:, :128]; d1[:, -32:] *= np.cos(np.linspace(0, np.pi / 2, 32)) ** 2; q = np.abs(np.fft.rfft(d1, N)) ** 2; print('Decoder 1: Energie behalten', round(float((d1 ** 2).sum() / ganz), 4), 'diffuse Klangfarbe gegen Messung je Band (dB):', [round(float(10 * np.log10(q.sum(0)[(f > a) & (f < b)].mean() / (np.abs(X) ** 2).mean(0)[(f > a) & (f < b)].mean())), 1) for a, b in ((100, 600), (600, 2000), (2000, 6000), (6000, 14000))])

# --- schreiben: Int16, je Block eigener Maßstab
teile = {'richtung': g, 'rest': gr, 'nah': NAH, 'dec': dec, 'de1': d1}; kopf = {'fs': FS, 'radius': round(float(A), 4), 'ohr': [round(float(x), 5) for x in OHR], 'taps': NT, 'nahTaps': NF, 'rho': RHO.tolist(), 'decTaps': 128, 'vor': 8, 'decVor': 44, 'd0': round(float(D0), 5), 'mittel': round(float(tl.mean()), 3), 'teile': {}}; roh = b''
for k, v in teile.items(): s = float(np.abs(v).max()); kopf['teile'][k] = [len(roh) // 2, v.size, s / 32767]; roh += np.round(v / s * 32767).astype('<i2').tobytes()
os.makedirs(ziel, exist_ok=True); open(f'{ziel}/ohren.bin', 'wb').write(roh); json.dump(kopf, open(f'{ziel}/ohren.json', 'w'), separators=(',', ':')); print(len(roh) // 1024, 'KB')
