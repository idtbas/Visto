# Lizenzen

- **Kopf und Mimik:** ICT-FaceKit, USC Institute for Creative Technologies, MIT-Lizenz (Text unten). Hals, Augen und Mundraum wurden umgebaut, siehe `werkzeug/kopf.py`. https://github.com/ICT-VGL/ICT-FaceKit
- **Messdaten:** EarSet, Montanari, Ferlini u. a. 2023, CC BY 4.0, https://doi.org/10.5281/zenodo.8142332. Damit ist die Mund-Erkennung trainiert und die Puls-Erkennung geprüft. `daten/probe.bin` enthält umgerechnete Ausschnitte einer Person (25 Werte je Sekunde, geglättete Übergänge).
- **3D:** three.js, MIT-Lizenz, https://threejs.org
- **Verbindung:** PeerJS, MIT-Lizenz, https://peerjs.com, und qrcode-generator von Kazuhiko Arase, MIT-Lizenz. Übertragung über die App Sensor Logger von tszheichoi, https://github.com/tszheichoi/awesome-sensor-logger
- **Schrift:** Familjen Grotesk, SIL Open Font License 1.1, https://github.com/Familjen/Familjen-Grotesk

## Klang

- **Ohren:** `klang/ohren.bin` und `klang/ohren.json` sind umgerechnete Messungen am Kunstkopf Neumann KU100: „Near-Field Head-Related Impulse Responses“, Arend, Neidhardt, Pörschmann, TH Köln, https://doi.org/10.5281/zenodo.4297951. Zenodo nennt CC BY 4.0, die Dateien selbst CC BY-SA 3.0. Deshalb stehen beide Dateien hier unter **CC BY-SA 3.0**, https://creativecommons.org/licenses/by-sa/3.0/. Geändert: Laufzeit getrennt, Klangfarbe geglättet und verdichtet, Nahfeld als Filter, siehe `werkzeug/ohren.py`.
- **Stimme:** künstlich erzeugt mit Piper aus dem Stimmmodell Thorsten-Voice (Thorsten Müller, CC0), https://www.thorsten-voice.de. Text: `werkzeug/drehbuch.json`.
- **Geräusche:** FSD50K, nur Aufnahmen mit CC0, geschnitten und bearbeitet. Nummern bei freesound.org: 405112, 361743, 361758, 144946, 51164, 178669, 426423, 184411, 242867, 390733, 420469, 348024, 427549, 240791, 394071, 164475, 400328, 426734, 321582, 66515, 110010, 401825, 233606, 233607, 172000, 264154, 393571. Manche Klänge sind berechnet, siehe `werkzeug/geraeusche.py`.
- **Orchester:** Instrumente aus VSCO 2 Community Edition, Versilian Studios, CC0, https://github.com/sgossner/VSCO-2-CE. Der Walzer ist für diese Seite geschrieben, siehe `werkzeug/orchester.py`.
- **Vorausberechnung der Kopfbewegung:** mit EarSet bestimmt (siehe oben).

AirPods und iPhone sind Marken von Apple. Dieses Projekt gehört nicht zu Apple.

## ICT-FaceKit

```
MIT License

Copyright (c) 2020 USC Institute for Creative Technologies

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
