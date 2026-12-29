# Schreibt js/huellkurve.js: Spitzenwerte der Dateien in ton/ für das Bild, 50 je Sekunde. Der Ton selbst bleibt unberührt.
import base64, subprocess, sys, numpy as np
r = {}
for n in ['Motoren-Rauscharm', 'W16-Quad-Turbo-V2']:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'ton/{n}.mp3', '-ar', '48000', '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
    x = np.abs(x).max(1); m = len(x)//960; r[n] = base64.b64encode(np.minimum(255, np.round(x[:m*960].reshape(m, 960).max(1)*255)).astype(np.uint8).tobytes()).decode()
open('js/huellkurve.js', 'w').write('// Erzeugt von pruefen/huellkurve.py\nexport const HUELL = {\n' + ''.join(f"  '{k}': '{v}',\n" for k, v in r.items()) + '};\n')
