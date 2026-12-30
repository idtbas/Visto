# Motoren zum Anhören

Motorenwerkstatt im Browser: neun fertige Verbrenner, ein Elektroantrieb, acht Vorlagen und beliebig viele eigene. Jedes Teil von der Kurbelwelle bis zum Reifen lässt sich ändern, in 3D ansehen und anhören. Kein Ton der Simulation ist aufgenommen. Alles, was man hört, entsteht in Echtzeit aus der gerechneten Gasströmung, beim Elektroantrieb aus den Magnetkräften, und aus Schwingungen der Bauteile. Einstieg ist `index.html`, ohne Bauschritt und ohne Internet. Hauptgerät ist ein Tablet im Querformat mit Kopfhörern.

## Die Motoren

| Motor | Vorbild für die Maße | Drehmoment gerechnet / Werk | Leistung gerechnet / Werk |
|---|---|---|---|
| V8, 4,2 l | Audi RS4 (B7) | 428 / 430 Nm | 322 / 309 kW |
| V6, 3,2 l | Alfa Romeo 3.2 V6 24V | 304 / 300 Nm | 193 / 184 kW |
| V10, 5,2 l | Audi R8 5.2 FSI | 540 / 540 Nm | 422 / 397 kW |
| V12, 6,5 l | Lamborghini 6.5 V12 | 673 / 690 Nm | 538 / 515 kW |
| W16 mit vier Turbos, 8,0 l | Bugatti Veyron 16.4 | 1257 / 1250 Nm | 776 / 736 kW |
| Boxer 6, 4,0 l | Porsche 911 GT3 | 460 / 460 Nm | 397 / 368 kW |
| Fünfzylinder Turbo, 2,5 l | Audi 2.5 TFSI | 489 / 480 Nm | 306 / 294 kW |
| Superbike, Reihenvierer, 1,0 l | BMW S 1000 RR | 120 / 113 Nm | 159 / 154 kW |
| Cruiser V2, 1,87 l | Harley-Davidson 114 | 161 / 155 Nm | 70 / 69 kW |
| Eigenbau | keines | 1 bis 16 Zylinder; Reihe, V, Boxer oder W | |

Diese laufen auf demselben Rechenkern. Ein Motor besteht nur aus Daten in `js/motoren.js`: Maße, Zündfolgen, Ventile, Ansaugung, Krümmer und Abgasanlagen.

## Der Elektroantrieb

Vorbild für die Maße ist der Heckantrieb des Tesla Model 3: Dauermagnetmotor mit 6 Polen und 54 Nuten, einstufig übersetzt mit 31/81 und 24/83 Zähnen, also 9,04 zu 1. Er hat einen eigenen Rechenkern (`kern/strom.c`, übersetzt nach `js/kernstrom.js`), Fahrwerk, Raum und Gehör teilt er mit den Verbrennern.

| Teil | Modell | Datei |
|---|---|---|
| Wechselrichter | sechs Transistoren schalten die Akkuspannung im wählbaren Takt auf die Wicklungen, mit Totzeit, gerechnet in 192.000 Schritten je Sekunde | `kern/strom.c` |
| Motor | drei Phasenströme im mitdrehenden Bezug, Sättigung, Feldschwächung, Dauermagnete, Kurzschlussläufer oder Reluktanz | `kern/strom.c`, Maße in `js/strom.js` |
| Klang | Luftspaltfeld an jedem Zahn, daraus nach Maxwell die Zugkraft, daraus Schwingungen von Ständerring und Gehäuse; dazu Zahneingriffe, Lager, Pumpen, Schütze und der Warnton für Fußgänger | `kern/strom.c` |
| Akku | Ruhespannung, Innenwiderstand, Erwärmung, Laden und Bremsen in den Akku | `kern/strom.c` |
| Was sich umbauen lässt | Pole, Nuten, Wicklung, Magnete, Schrägung, Luftspalt, Transistoren, Takt, Zellen, zweiter Motor vorn | `js/strombau.js` |
| 3D-Modell mit Wicklung, Wechselrichter, Akku und sichtbarem Drehfeld | | `js/strom3d.js` |
| Montageregeln und Fehlercodes | | `js/strommontage.js` |
| Namen, Ausführungen, geführte Aufgaben | | `js/stromnamen.js`, `js/stromaufgaben.js` |
| Messplatz | 17 Sensoren passen an den Antrieb, dazu Multimeter, Diagnose und die Laptop-Programme „Drehfeld“ und „Umrichter“; acht geführte Messungen | `js/messstrom.js` |

- **Fehler wie in echt:** Ohne Pilotleitung bleiben die Schütze offen, zwei vertauschte Phasen lösen die Überstromabschaltung aus, ein durchgebrannter Transistor lässt den Motor ruckeln.
- **Nachgelesen:** Zähnezahlen, Nuten und Pole, Bauart der Motoren vorn und hinten, Durchmesser des Ständers.
- **Angenommen:** Takt des Wechselrichters, Eigenschwingungen, Dämpfung und alle Pegel. Sie liegen in üblicher Größe, gemessen ist nichts davon.

## Die Werkstatt

Bild und Ton lesen dieselben Zahlen. Wer den Hub verstellt, bekommt längere Kurbelzapfen im Bild, andere Kräfte im Triebwerk und einen anderen Klang.

| Aufgabe | Datei |
|---|---|
| Alle Teile mit Grenzen, Einheiten und Kurztexten; aus Änderungen wird ein vollständiger Motor | `js/baukasten.js` |
| Acht fertige Umbauten (Formel-V10, Dragster-V8, Rallye-Fünfer, V16, VR6, Big-Bang-Vierer, Bulldog, Kreischer) | `js/vorlagen.js` |
| Stückliste, Regler, eigene Garage, Leistungskurve | `js/bauseite.js` |
| Leistungsprüfstand: fährt den umgebauten Motor im Hintergrund durch das Drehzahlband | `js/kurve.js` |
| Grundkörper: Rohre, Zahnräder, Nocken, Schaufelräder, Federn, Speichen | `js/geo.js` |
| Baugruppen aus den Maßen des Motors: Kurbeltrieb, Ventiltrieb, Lader, Krümmer, Getriebe, Räder, Bremsen, Hülle des Wagens | `js/teile3d.js` |
| Anbauteile: Anlasser mit Ritzel, Anker und Kohlebürsten, Lichtmaschine, Pumpen, Riemen und Ketten, Kühler, Batterie, Kabel, Tank, Messstab | `js/anbau3d.js` |
| Flüssigkeiten mit sichtbarem Spiegel in Wanne, Tank und Kühler | `js/fluessig3d.js` |
| Was sich bewegt: Verbrennung im Zylinder, Gassäulen, Einspritzstrahl, Ölkreislauf, Dampf, Qualm, Kanister | `js/leben3d.js` |
| Betriebsstoffe einfüllen, Messstab, Warnlampen, Meldungen, Reparatur | `js/service.js` |
| Name und ein Satz Erklärung zu jedem Einzelteil | `js/namen.js` |
| Szene, Licht, Kamera, Zerlegen, Glühen, Zeitlupe | `js/werkstatt.js` |
| Klopfton eines angetippten Teils aus den Eigentönen eines freien Balkens | `js/klopfen.js` |

- **Ohne Unterbrechung:** Bleiben die Rohre gleich, übernimmt der laufende Motor neue Zahlen zwischen zwei Rechenschritten (`zahlen` in `kern/motor.c`). Andere Rohre brauchen ein neues Netz, dann wird der Ton kurz aus- und wieder eingeblendet.
- **Einzeln hören:** Jede Baugruppe lässt sich allein anhören. Das Mikrofon wandert dazu ans Teil und danach zurück.
- **Vereinfacht:** Die Nockenwellen liegen bei jedem Motor oben, auch beim Cruiser und beim Dragster. Die Karosserie ist nur eine Hülle. Halter sind Zutat des Bildes und haben keinen Einfluss auf den Ton.

3D-Darstellung mit [three.js](https://threejs.org) (MIT, Lizenz in `lib/LICENSE-three.txt`), unverändert mitgeliefert.

### Schrauben, Regal, Messplatz

Jedes Teil lässt sich aus- und einbauen, jede Schraube drehen, jedes Kabel abziehen und neu verlegen. Was fehlt oder falsch steckt, fehlt auch im Rechenkern.

| Aufgabe | Datei |
|---|---|
| Regeln der Montage: was woran sitzt, was davor sitzt, was ein fehlendes Teil im Kern bewirkt, Kabelnetz mit Kurzschluss | `js/montage.js` |
| Ausbauen, ablegen, einbauen, Drehmoment, Stecker, Rückgängig | `js/werkbank.js`, Bedienfeld in `js/handseite.js` |
| Leitungen am heißen Krümmer: qualmen, dann durchgeschmort | `js/hitze.js` |
| Schrauben aller Größen | `js/bolzen3d.js` |
| Kabel und Schläuche als Seile mit Steckern | `js/leitung3d.js` |
| Regal: Motor von null, Bilder der Teile, Ziehen aus dem Regal, Baufolge, wohin die Kamera schaut | `js/regal.js` |
| Das Teil in der Hand: greifen, führen, ansetzen, hineingleiten; Schlüssel für die Schrauben; der Drehständer | `js/hand.js` |
| Gussteile: Block, Köpfe, Deckel, Wanne, Getriebeglocke, geteilte Pleuel und Lagerdeckel | `js/guss3d.js` |
| Oberflächen (Guss, Schrumpflack, gefräst, gedreht), Studio-Licht, Boden | `js/stoff.js` |
| Der Weg zum fertigen Bild: Verdeckung, Lichthof, Filmkurve, Verfeinern im Stand | `js/bildner.js` |
| Ausführungen je Teil, Nachrüstteile, Leitungen von der Rolle | `js/katalog.js` |
| Sensoren und ihre Signale | `js/signale.js`, Bedienfeld in `js/messseite.js` |
| Tisch, Koffer, Messbox, Laptop, Multimeter, Endoskop, Zündlichtpistole | `js/geraete3d.js`, `js/endoskop.js` |
| Das Betriebssystem des Laptops und seine Programme | `js/laptopos.js`, `js/laptopapps.js`, `js/handbuch.js` |
| Kennfeld für Zündung und Gemisch, das der Laptop in das Steuergerät schreibt | `js/kennfeld.js` |
| Tipp-Knopf und geführte Aufgaben | `js/tipps.js`, `js/aufgaben.js`, `js/messaufgaben.js` |
| Tastatur und Trackpad | `js/tastatur.js` |
| Geräusche der Werkbank, alle gerechnet | `js/geraeusch.js` |

- **Ohne Vorgabe:** Kein Umriss zeigt, wohin ein Teil gehört. Man hält es in der Hand, führt es an den Motor, und nahe am Sitz fasst es und gleitet auf seiner echten Achse hinein: Kolben von oben in die Buchse, Kurbelwelle und Lagerschalen in den umgedrehten Block. Der Ständer dreht den Motor so, dass die Arbeitsstelle oben liegt. Der Platz leuchtet nur dezent warm.
- **Bild im Stand:** Bewegt sich etwas, rechnet das Bild auf feinen Bildschirmen mit 72 % der Punkte je Richtung und schärft beim Vergrößern nach. So kostet ein Bild in der Bewegung etwa so viel wie vor dem neuen Licht: mit einem Software-Zeichner gemessen je nach Ansicht zwischen 4 % weniger und 24 % mehr, bei den schwersten Ansichten höchstens 12 % mehr. Sobald es ruht, legt es 40 leicht versetzte Bilder übereinander und zeichnet danach nichts mehr.
- **Baufolge:** Die Reihenfolge im Regal kommt aus denselben Regeln wie das Zerlegen. Ein Teil erscheint nach seinem Träger und vor allem, was es verdeckt.
- **Bilder der Teile:** Der Browser zeichnet sie beim Öffnen aus den echten 3D-Teilen, also passen sie immer zum Umbau.
- **Bündelung:** Tausende Einzelteile landen in wenigen Zeichenaufrufen (`js/buendel.js`). Sie bleiben trotzdem einzeln anfassbar.

### Betriebsstoffe

Ein neuer Motor steht trocken da. Benzin, Öl und Kühlwasser füllt man selbst ein, und was fehlt, fehlt auch im Rechenkern (`kern/stoffe.c`).

| Zustand | Folge |
|---|---|
| Tank leer | Druck in der Benzinleitung fällt, der Motor stottert und geht aus. Der Anlasser dreht weiter, bis die Batterie leer ist |
| Zu wenig Öl | Pumpe zieht Luft, Öldruck bricht ein, Lager reiben und klopfen, am Ende geht der Motor fest |
| Zu viel Öl | Die Kurbelwelle schlägt es zu Schaum, es verbrennt blau |
| Zu wenig Kühlwasser | Unter Last kocht er, danach Fressschaden |
| Batterie leer | Der Magnetschalter klackt, mehr nicht |

- **Verbrauch:** Jede Einspritzung zieht ihre Menge aus dem Tank. Bei Vollgas kommen 230 bis 290 g je kWh heraus. Auf Wunsch läuft das Benzin zehn- oder hundertmal so schnell weg, oder alles bleibt immer voll.
- **Verbrennung im Bild:** Der Kern schreibt für jeden Zylinder Druck, Temperatur und verbrannten Anteil in 144 Schritten je Arbeitsspiel mit. Daraus entstehen Größe und Farbe der Flamme, auch in der Zeitlupe.
- **Je Motor gemerkt:** Füllstände und Schäden bleiben beim Motorwechsel und beim Neuladen erhalten.
- **Verkürzt:** Einfüllen, Schäden und Überhitzen gehen schneller als in Wirklichkeit.

## Was gerechnet wird

Schrittweite je nach Gerät 1/48000 s bis 1/192000 s.

| Teil | Modell | Datei |
|---|---|---|
| Rohre | Eindimensionale Gasdynamik (Euler-Gleichungen, Wellen in dritter Ordnung) mit Querschnitt, Wandreibung auch für schnelle Schwingungen, Wärme, Stoßfronten, Absorption in den Dämpfern | `kern/gas.c` |
| Zylinder | Ventile, Verbrennung, Restgas, unverbranntes Gemisch im Auspuff samt Zündung | `kern/motor.c` |
| Aufladung | Schraubenkompressor mit Umluftklappe; Turbolader mit Wastegate, Kennfeld samt Pumpgrenze, Ladeluftkühler und Abblasventil | `kern/lader.c` |
| Antrieb | Steuergerät mit Leerlaufregler, Kupplung, 6 Gänge, Fahrwiderstände, Fahrer für den Rundkurs | `kern/motor.c` |
| Rohröffnungen | Abstrahlung, Beugung, Strahlrauschen | `kern/muendung.c` |
| Nebengeräusche | Relais, Benzinpumpe, Anlasser, Sekundärluftpumpe, Lichtmaschine, Lüfter, Getriebe, Reifen, Fahrtwind, Knistern beim Abkühlen; kalte Rohre klingen anders als heiße | `kern/neben.c` |
| Hören | Sieben Schallquellen mit Laufzeit und Dopplereffekt, Richtwirkung der Endrohre, schwankende Luft, Boden, Häuserschlucht, Tunnel, Tiefgarage, Innenraum, Kunstkopf mit gemessenen Ohrkurven, Mikrofonarten mit Übersteuern | `kern/hoeren.c`, `kern/ohr_klang.h` |

### Kein Dosenklang

- **Gitter:** Kurze Wellen verlieren in jeder Zelle etwas Kraft. Dieser Verlust lässt sich ausrechnen und wird an der Mündung zurückgegeben (`gitterStart` in `kern/motor.c`). Die einfache Rechenstufe klingt dadurch bis 5 kHz wie die feine.
- **Boden und Wände:** Sie werfen tiefe Töne geschlossen zurück und streuen den Rest über einige Millisekunden. Ein scharfes Spiegelbild würde bei jedem Motor dieselben Töne auslöschen.
- **Ohrkurven:** `kern/ohr.py` nimmt die Färbung heraus, die beide Ohren gemeinsam haben, und lässt die Unterschiede zwischen den Ohren stehen. Es schreibt `kern/ohr_klang.h` aus den Messwerten in `kern/ohr.h`.
- **Bass:** Im Kopfhörer hört man leiser als am Wagen, und leise verliert das Ohr den Bass (ISO 226, Werte aus dem Gedächtnis). Kunstkopf und das Mikrofon ohne Übersteuern gleichen das aus.

### Ruhig unter Last

- **Wirbel:** Im Leerlauf bleiben sie lebendig, bei hoher Strömung treten sie zurück (`ruhe` in `kern/motor.c`).
- **Rohrwand und Endtopf:** Schnelles Gas schluckt hohe Töne (`ZF_` in `kern/gas.c`), der Endtopf verschmiert steile Druckstöße (`GLATT_T`). Beides ist nach einem Hörurteil abgestimmt und nicht aus Messwerten hergeleitet.

### Das Mikrofon, das nie übersteuert

Zwei Ohren wie beim Kunstkopf, aber ohne Kapsel und ohne Anschlag. Die Lautstärke folgt der gemessenen Lautheit, zehn Dezibel mehr am Motor sind zwei bis drei mehr im Kopfhörer. Einzelne Spitzen sieht der Regler 8 ms vorher und nimmt sie sanft zurück, die Wellenform bleibt dabei erhalten (gemessen unter 0,2 % Abweichung hinter dem Wagen, unter 1 % am offenen Rohr).

Umschalter „Original“: `js/original.js` spielt fertige Hörproben aus `ton/` Byte für Byte so ab, wie sie sind. Die Dateien gehören nicht zum Repo und liegen nur im Artefakt; ohne sie bleibt die Simulation. `python3 pruefen/huellkurve.py` zeichnet ihre Kurve neu.

`js/bauplan.js` übersetzt einen Motor in Rohre, Knoten und Öffnungen für den Kern. Oberfläche: `js/app.js`, Zeichnung `js/bild.js`, `js/wagen.js` und `js/zylinder.js`, Strecke `js/strecke.js`, Motororgel `js/orgel.js`, Tonausgabe `js/klang.js` und `js/werk.js` (AudioWorklet). `js/kern.js` und `js/kernstrom.js` sind die übersetzten Rechenkerne, erzeugt mit `sh kern/bau.sh` (clang und wasm-ld).

## Was belegt ist und was nicht

- **Veröffentlicht:** Hubraum, Bohrung, Hub, Verdichtung, Zylinderwinkel, Zündfolge, Drehmoment, Leistung und Höchstdrehzahl der Vorbilder.
- **Angenommen:** Rohrlängen und Durchmesser, Steuerzeiten, Dämpferfüllung, Laderkennfeld, Schwungmassen, der Körperschall des Blocks und die Pegel der Nebengeräusche. Sie liegen in üblicher Größe, sind aber an keinem Fahrzeug gemessen. Steuerzeiten, Rohrmaße und Reibung wurden so abgestimmt, dass die Drehmomentkurve zum Vorbild passt.
- **Eigenbau:** Steuerzeiten, Ventile und Rohre folgen aus Faustregeln, solange man sie nicht selbst einstellt.
- **Abgleich:** Geprüft wurden Drehmoment, Leistung, Leerlauf, Fahrleistungen, Pegel und Spektren. Ein Vergleich mit Aufnahmen echter Fahrzeuge fehlt.

Es ist kein Abbild bestimmter Fahrzeuge und keine Software der genannten Hersteller.

## Prüfen

```
node pruefen/motor.mjs                    # alles, etwa acht Minuten
node pruefen/motor.mjs kraft              # Drehmoment und Leistung; auch: farbe, ruhe, leben, umbau, lader, fahrt, spiel, baukasten, regler, stoffe, mikrofon
node pruefen/motor.mjs leben v6,r4        # nur einzelne Motoren
node pruefen/seite.mjs bilder masse       # Browser (braucht playwright); auch: teile, stoffe, vorrat, motoren, spielen, umbau, aufladung, eigenbau, werkstatt, vorlagen, original
node pruefen/seite.mjs bilder motoren r5,r4   # nur eine Auswahl
```

## Quellen

- V8: [Selbststudienprogramm 377](https://www.volkspage.net/technik/ssp/ssp/SSP_377.pdf), [Datenblatt RS4](https://www.auto-data.net/en/audi-rs4-avant-8e-b7-4.2-fsi-v8-32v-420hp-quattro-4531)
- V6: [Alfa Romeo V6](https://en.wikipedia.org/wiki/Alfa_Romeo_V6_engine), [Datenblatt 156 GTA](https://auto-data.net/en/alfa-romeo-156-gta-3.2-i-v6-24v-250hp-1493)
- V10: [Audi MediaCenter, R8](https://www.audi-mediacenter.com/en/the-new-audi-r8-updated-dynamics-for-the-high-performance-sports-car-11734/engine-11738), [Selbststudienprogramm 923603](https://www.vaglinks.com/Docs/SSP/VWUSA.COM_SSP_923603_5.2lL_V10_FSI_Engine.pdf)
- V12: [Lamborghini V12](https://en.wikipedia.org/wiki/Lamborghini_V12)
- W16: [Bugatti, Pressemitteilung zum Motor](https://newsroom.bugatti.com/press-releases/bugatti-w16-engine-the-last-of-its-kind), [Zündfolge, Bohrung und Hub](https://www.whichcar.com.au/features/geek-speak-bugattis-lethal-w16), [Getriebe](https://www.iseecars.com/car/2007-bugatti-veyron-specs). Nachgelesen sind Hubraum, Bohrung, Hub, Leistung und Drehmoment ([Wikipedia](https://en.wikipedia.org/wiki/Bugatti_W16_engine)); Zündfolge, Verdichtung und Getriebe stammen aus Suchauszügen. Höchstdrehzahl, Pleuel, Ventile und Lader sind Annahmen; das Klangbild ist an einer Hörprobe des Nutzers ausgerichtet, kein Ton stammt daraus
- Boxer: [Datenblatt 911 GT3](https://www.autoevolution.com/engine/porsche-911-gt3-2017-40-6mt-500-hp.html), [Porsche, 992 GT3](https://media.porsche.com/mediakit/911-gt3-touring-package/specifications/pdk/PAG-992-911GT3-TP-PDK-WLTP-EN.pdf)
- Fünfzylinder: [Audi MediaCenter, RS 3](https://www.audi-mediacenter.com/en/high-performance-redefined-audi-rs-3-sportback-and-rs-3-sedan-14310/the-engine-legendary-five-cylinder-14313)
- Superbike: [BMW Motorrad, S 1000 RR](https://www.bmw-motorrad.co.uk/en/models/sport/s1000rr/technicaldata.html)
- Cruiser: [Milwaukee-Eight](https://www.wikipedia.org/wiki/Harley-Davidson_Milwaukee-Eight_engine)
- Elektroantrieb: [Zähnezahlen](https://insideevs.com/news/518692/tesla-model-3y-drive-units/), [Betriebsanleitung Model 3](https://www.tesla.com/ownersmanual/model3/en_mo/GUID-E414862C-CFA1-4A0B-9548-BE21C32CAA58.html), [Nuten und Pole](https://digitalcommons.calpoly.edu/cgi/viewcontent.cgi?article=4644&context=theses), [Maße des Ständers](https://strathprints.strath.ac.uk/84639/1/Bhuiyan_etal_Springer_2023_Modelling_and_optimization_of_interior.pdf), [andere Angabe zum Durchmesser](https://www.sciencedirect.com/science/article/pii/S2590123025011831)
- Zündfolgen: [Firing order](https://en.wikipedia.org/wiki/Firing_order)
- Reifen: Rollgeräuschformel aus CNOSSOS-EU, Fahrzeugklasse 1, aus dem Gedächtnis übernommen und nicht nachgeschlagen
- Ohrkurven: KEMAR-Messungen von Bill Gardner und Keith Martin, MIT Media Lab, 1994
- Klangfarbentreue Ohrkurven: [Merimaa, AES Convention 127, 2009](https://aes.org/publications/elibrary-page/?id=15107), Verfahren nach der Kurzfassung nachgebaut
