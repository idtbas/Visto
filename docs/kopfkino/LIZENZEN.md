# Lizenzen

- **Kopf und Mimik:** ICT-FaceKit, USC Institute for Creative Technologies, MIT-Lizenz (Text unten). Hals, Augen und Mundraum wurden umgebaut, siehe `werkzeug/kopf.py`. https://github.com/ICT-VGL/ICT-FaceKit
- **Messdaten:** EarSet, Montanari, Ferlini u. a. 2023, CC BY 4.0, https://doi.org/10.5281/zenodo.8142332. Damit ist die Mund-Erkennung trainiert und die Puls-Erkennung geprüft. `daten/probe.bin` enthält umgerechnete Ausschnitte einer Person (25 Werte je Sekunde, geglättete Übergänge).
- **3D:** three.js, MIT-Lizenz, https://threejs.org
- **Verbindung:** PeerJS, MIT-Lizenz, https://peerjs.com, und qrcode-generator von Kazuhiko Arase, MIT-Lizenz. Übertragung über die App Sensor Logger von tszheichoi, https://github.com/tszheichoi/awesome-sensor-logger
- **Schrift:** Familjen Grotesk, SIL Open Font License 1.1, https://github.com/Familjen/Familjen-Grotesk

## Klang

- **Ohren:** `klang/ohren.bin` und `klang/ohren.json` sind umgerechnete Messungen am Kunstkopf Neumann KU100: „Near-Field Head-Related Impulse Responses“, Arend, Neidhardt, Pörschmann, TH Köln, https://doi.org/10.5281/zenodo.4297951. Zenodo nennt CC BY 4.0, die Dateien selbst CC BY-SA 3.0. Deshalb stehen beide Dateien hier unter **CC BY-SA 3.0**, https://creativecommons.org/licenses/by-sa/3.0/. Geändert: Laufzeit getrennt, Klangfarbe geglättet und verdichtet, Nahfeld als Filter, siehe `werkzeug/ohren.py`.
- **Stimme:** Jeder Satz ist eine echte Aufnahme von Thorsten Müller aus den Datensätzen „Thorsten-Voice“ (neutral, 2022.10) und „Thorsten-Voice emotional“, CC0, https://www.thorsten-voice.de. Es wurden vorhandene Sätze ausgesucht, entrauscht, in den Höhen ergänzt und zu neuen Geschichten geordnet. An diesen Geschichten hat Thorsten Müller nicht mitgewirkt. Auswahl: `werkzeug/drehbuch.txt`.
- **Orte (Wald, Vögel, Strand, Sturm, Passage, See):** EigenScape, Marc Ciufo Green und Damian Murphy, 2017, CC BY 4.0, https://doi.org/10.5281/zenodo.2628463. Geändert: auf Ambisonics erster Ordnung verkleinert, 36 Sekunden ausgewählt, zur Schleife überblendet, Spitzen gedämpft, siehe `werkzeug/orte.py`.
- **Kirche:** „ChurchIR“, Riccardo Giampiccolo, Sofia Parrinelli, Fabio Antonacci, 2025, CC BY 4.0, https://doi.org/10.5281/zenodo.14901751. Geändert: von 32 Mikrofonen in Ambisonics erster Ordnung umgerechnet, Direktschall entfernt, gekürzt.
- **Meer unter Wasser:** „Passive hydroacoustic dataset collected at the shallow hydrothermal field of Vulcano Island“, Agostino Semprebello, Antonino Torre, Gianluca Lazzaro, Alessandro Gattuso, Manfredi Longo, 2026, CC BY 4.0, https://doi.org/10.5281/zenodo.25449596. Geändert: Ausschnitte aus mehreren Richtungen überlagert, zur Schleife überblendet.
- **Grönlandwale:** „Extreme diversity in the songs of Spitsbergen's bowhead whales“, Kathleen M. Stafford, Christian Lydersen, Øystein Wiig, Kit M. Kovacs, 2018, CC0, https://doi.org/10.5061/dryad.1ck400f. Auch das „Ungetüm“ ist ein verlangsamter Grönlandwal.
- **Orcas:** „Examples of killer whale calls from passive acoustic monitoring in the Gulf of Alaska“, Ally Rice, Hannah Myers, Daniel Olsen, James Pilkington, John Hildebrand, Simone Baumann-Pickering, 2023, CC0, https://doi.org/10.6076/D1VS3R.
- **Geräusche:** aus FSD50K (Fonseca u. a., https://doi.org/10.5281/zenodo.4060432), geschnitten, entrauscht und bearbeitet, siehe `werkzeug/welten.py`. Die Nummern gehören zu freesound.org.
  - CC0: 10360, 10362, 38615, 51164, 66515, 79390, 104003, 104008, 117289, 119133, 144946, 157263, 159645, 164494, 172000, 172407, 178669, 184411, 188204, 189536, 189540, 189551, 195794, 233606, 233607, 234292, 235661, 242867, 248258, 265754, 270587, 280205, 320139, 320330, 322415, 326954, 332073, 336586, 336593, 336608, 340534, 341612, 345312, 351422, 354102, 363103, 369082, 369639, 370732, 378558, 383816, 389509, 390733, 393571, 394304, 394731, 398746, 398814, 400328, 401825, 403600, 405112, 406197, 406665, 406694, 414763, 414848, 415153, 418274, 418853, 421791, 422865, 422866, 426423, 426734, 431655, 434143, 434196, 434548.
  - CC BY 3.0, https://creativecommons.org/licenses/by/3.0/: dobroide: 18232 („20060419.nightingale.whistle.wav“); juskiddink: 65880 („Birds flapping wingsEQed.wav“), 125940 („Beating wings.wav“); digifishmusic: 68312 („Bubbles_cam.wav“); shall555: 72197 („sh_shop_door_bell_openclose.wav“); cmusounddesign: 84623 („iron steam.wav“); StephenSaldanha: 121895 („WATER_BUBBLES_LARGE 01.wav“); t000lish: 126731 („Creature2.mp3“); klankbeeld: 149111 („deep breath-in male 01.wav“), 259173 („water sand moving 001 140811_0365.wav“), 400832 („Bump against metal plate 02 170704_1197.wav“), 403313 („Bump against metal plate 03 170704_1197.wav“); CosmicEmbers: 161415 („cape-swoosh“); soundmary: 194932 („bee fly .mp3“), 194940 („gulls1.mp3“); OwlStorm: 212178 („Spray Bottle“); nebulousflynn: 220303 („Pouring Glass of Wine from Bottle“); Terhen: 234175 („Balloon_Creak_Long_Rub_3.wav“), 234202 („Balloon_Creak_Long_Twist_7.wav“); InspectorJ: 271334 („Water, Dripping, Slow, A.wav“), 346024 („Sniffing, Short, A.wav“), 411790 („Door, Wooden, Close, A (H4n).wav“), 412918 („Church Bells, Distant, B.wav“), 416529 („Bird Whistling, Single, Robin, A.wav“), 428137 („Burp, Male, Short, A.wav“); YleArkisto: 271399 („Puhelin soi, lankapuhelin, pöytäpuhelin / An old landline telephone rings, receiver, pick up, analogic, 1950s“), 325542 („Sumusireeni, laiva / Big boat in the harbour, foghorn signal at some distance 3x, siren“), 348106 („Lasia rikki, ikkunalasi / Glass break, window panes break on the floor one after another, edit“); Mafon2: 379803 („Metal Door Groaning“); Cell31_Sound_Productions: 390188 („Metal Groan_Steam release.wav“).
  - Berechnet sind nur Sonar, Herzschlag, Luftzug, Insektenbeine, Netzbrummen und das Knistern der Rasur. Die Spieluhr spielt Brahms' Wiegenlied auf einem einzelnen echten Ton.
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
