#!/usr/bin/env python3
"""Echte Orte und ein echter Raum als Ambisonics erster Ordnung (ACN, N3D).
Aufruf: orte.py <EigenScape-Lite als wav> <Vulkan-Aufnahme> <ChurchIR.zip> <Ziel>
Orte: 36 s aus EigenScape (Green und Murphy, https://doi.org/10.5281/zenodo.2628463), die ruhigste Stelle, nahtlos in sich überblendet; je zwei Stereodateien (W,Y) und (Z,X)."""
import sys, os, io, zipfile, subprocess, tempfile, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt
from scipy.special import sph_harm_y, spherical_jn, spherical_yn
ORT, VUL, KIR, ZIEL = sys.argv[1:5]; FS = 48000; X = 3; os.makedirs(ZIEL, exist_ok=True); f = lambda x, a, hz, n=2: sosfiltfilt(butter(n, hz, a, fs=FS, output='sos'), x, axis=0)
def mp3(x, name, kb):
    with tempfile.NamedTemporaryFile(suffix='.wav') as w: sf.write(w.name, x, FS, subtype='FLOAT'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w.name, '-ar', str(FS), '-b:a', f'{kb}k', '-joint_stereo', '0', f'{ZIEL}/{name}.mp3'], check=True)
def paar(y, name, kb=128): y = np.concatenate([y, y[:FS // 2]]); mp3(y[:, :2], f'{name}-a', kb); mp3(y[:, 2:], f'{name}-b', kb); print(name, [round(20 * np.log10(np.sqrt((c ** 2).mean()) + 1e-9), 1) for c in y.T], 'Spitze', round(np.abs(y).max(), 2), os.path.getsize(f'{ZIEL}/{name}-a.mp3') // 512, 'KB')
def schleife(x, L):  # L Sekunden, Ende in den Anfang geblendet
    n, k = int(L * FS), int(X * FS); y = x[:n].copy(); t = np.linspace(0, 1, k)[:, None]; y[:k] = x[:k] * np.sqrt(t) + x[n:n + k] * np.sqrt(1 - t); return y
def ort(datei, name, L=36, von=None, hp=45, ziel=.05, spitze=.6):
    x = sf.read(f'{ORT}/{datei}.wav')[0]; x = f(x, 'high', hp); x[:, 1:] *= np.sqrt(3); n = int((L + X) * FS)
    if von is None: h = FS // 2; e = np.abs(x[:, 0])[:len(x) // h * h].reshape(-1, h).max(1); w = n // h + 1; q = [np.sort(e[i:i + w])[-3:].mean() / np.median(e[i:i + w]) for i in range(len(e) - w)]; von = int(np.argmin(q)) / 2
    y = schleife(x[int(von * FS):int(von * FS) + n], L); y *= ziel / np.sqrt((y[:, 0] ** 2).mean()); m = np.abs(y).max(1); g = np.minimum(1, spitze / np.maximum(m, 1e-9)); k = 2400; g = np.minimum.reduce([np.roll(g, s) for s in range(-k, k, 240)]); g = np.convolve(np.pad(g, k, 'wrap'), np.ones(2 * k + 1) / (2 * k + 1), 'valid'); paar(y * g[:, None], name); print('   ab', von, 's')
for a in (('Woodland.4', 'b-wald'), ('Woodland.7', 'b-voegel'), ('Beach.8', 'b-strand'), ('PedestrianZone.7', 'b-sturm'), ('ShoppingCentre.5', 'b-passage'), ('Woodland.6', 'b-see')): ort(*a)
# Unterwasser: acht unabhängige Stücke derselben Hydrophon-Aufnahme aus acht Richtungen, das ergibt einen echten diffusen Druck von überall
x, fs = sf.read(VUL); from scipy.signal import resample_poly; x = f(resample_poly(x if x.ndim == 1 else x.mean(1), 3, 2), 'high', 22); L = 30; n = int((L + X) * FS); y = np.zeros((n, 4)); R = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]) / np.sqrt(3)
for i, r in enumerate(R): s = x[int(i * 11.7 * FS):][:n]; y += s[:, None] * np.array([1, 3 ** .5 * r[1], 3 ** .5 * r[2], 3 ** .5 * r[0]])
y = schleife(y, L); y *= .05 / np.sqrt((y[:, 0] ** 2).mean()); paar(y, 'b-tief', 112)
# Kirche: 32 Kapseln auf einer starren Kugel von 4,2 cm (Eigenmike) in Ambisonics umrechnen
W = np.radians(np.array([69, 0, 90, 32, 111, 0, 90, 328, 32, 0, 55, 45, 90, 69, 125, 45, 148, 0, 125, 315, 90, 291, 55, 315, 21, 91, 58, 90, 121, 90, 159, 89, 69, 180, 90, 212, 111, 180, 90, 148, 32, 180, 55, 225, 90, 249, 125, 225, 148, 180, 125, 135, 90, 111, 55, 135, 21, 269, 58, 270, 122, 270, 159, 271]).reshape(32, 2).astype(float))
def Y(t, p, N=4):
    o = []
    for n in range(N + 1):
        for m in range(-n, n + 1): y = sph_harm_y(n, abs(m), t, p); o.append(np.sqrt(4 * np.pi) * ((-1) ** m * np.sqrt(2) * (y.imag if m < 0 else y.real) if m else y.real))
    return np.stack(o, 1)
P = np.linalg.pinv(Y(W[:, 0], W[:, 1]))[:4]; z = zipfile.ZipFile(KIR)
def kirche(n):
    x, fs = sf.read(io.BytesIO(z.read(f'EIG/{n}.wav'))); a = x @ P.T; N = 2 ** int(np.ceil(np.log2(len(a) + 4096))); A = np.fft.rfft(a, N, axis=0); fr = np.maximum(np.fft.rfftfreq(N, 1 / FS), 5); k = 2 * np.pi * fr / 343 * .042
    def b(n): j, yv = spherical_jn(n, k), spherical_yn(n, k); jd, yd = spherical_jn(n, k, True), spherical_yn(n, k, True); return 1j ** n * (j - jd / (jd - 1j * yd) * (j - 1j * yv))
    for c in range(4): q = b(1 if c else 0); A[:, c] *= np.conj(q) / (np.abs(q) ** 2 + (.05 if c else 1e-3) ** 2)
    return np.fft.irfft(A, N, axis=0)[:len(a)]
for n in ('SC_MC_EIG_2', 'SC_ML_EIG_2', 'SC_MR_EIG_2', 'SC_MC_EIG_8'):
    h = f(kirche(n), 'high', 60); i = int(np.abs(h[:, 0]).argmax()); w = h[i - 24:i + 60]; I = (w[:, :1] * w[:, 1:]).sum(0); e = np.cumsum(h[i:, 0][::-1] ** 2)[::-1]; d = 10 * np.log10(e / e[0]); rt = (np.searchsorted(-d, 25) - np.searchsorted(-d, 5)) / FS * 3; print(n, 'direkt bei', i, 'Richtung Azimut', round(np.degrees(np.arctan2(I[0], I[2]))), 'Höhe', round(np.degrees(np.arctan2(I[1], np.hypot(I[0], I[2])))), 'Nachhallzeit', round(rt, 2))
h = f(kirche('SC_MC_EIG_8'), 'high', 60); i = int(np.abs(h[:, 0]).argmax()); h = h[i + 200:i + 200 + int(3.4 * FS)]; n = len(h); h *= np.minimum(1, np.arange(n) / 150)[:, None] * np.cos(np.clip((np.arange(n) / n - .6) / .4, 0, 1) * np.pi / 2)[:, None] ** 2; h /= np.sqrt((h[:, 0] ** 2).sum()); mp3(h[:, :2] * .8 / max(np.abs(h).max(), 1e-9), 'r-kirche-a', 128); mp3(h[:, 2:] * .8 / np.abs(h).max(), 'r-kirche-b', 128); print('Kirche', n / FS, 's, Faktor', round(np.abs(h).max() / .8, 4))
