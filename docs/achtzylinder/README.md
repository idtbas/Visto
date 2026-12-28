# Motoren zum Anhören

Klangsimulation zweier Motoren im Browser: ein sportlicher V8 und der 3.0 TDI aus dem Audi A6 4F. Kein Ton ist aufgenommen. Alles, was man hört, entsteht in Echtzeit aus der gerechneten Gasströmung, aus Schwingungen des Motorblocks und aus der Drehzahl der Nebenaggregate. Einstieg ist `index.html`, ohne Bauschritt und ohne Internet. Hauptgerät ist ein Tablet im Querformat mit Kopfhörern.

## Was gerechnet wird

Schrittweite je nach Gerät 1/48000 s oder die Hälfte davon.

| Teil | Modell | Datei |
|---|---|---|
| Rohre | Eindimensionale Gasdynamik (Euler-Gleichungen, zweite Ordnung) mit Querschnitt, Wandreibung, Wärme, Stoßfronten, Absorption in den Dämpfern | `kern/gas.c` |
| V8 | 4,2 l, 90°, Kreuz- oder Flachwelle, Ventile, Verbrennung, unverbranntes Gemisch im Auspuff samt Zündung, 7 Abgasanlagen, 3 Krümmer | `kern/motor.c` |
| Diesel | 3,0 l V6, bis zu 4 Einspritzungen je Takt, Zündverzug, vorgemischte und gesteuerte Verbrennung, Lader mit verstellbaren Leitschaufeln, Ladeluftkühler, Abgasrückführung, Oxidationskatalysator, Partikelfilter | `kern/tdi.c` |
| Antrieb | Steuergerät mit Leerlaufregler, Wandler mit Überbrückung, 6 Gänge, Fahrwiderstände | `kern/motor.c`, `kern/tdi.c` |
| Nebenaggregate (Diesel) | siehe unten | `kern/neben.c` |
| Rohröffnungen | Abstrahlung, Beugung, Strahlrauschen | `kern/muendung.c` |
| Hören | Laufzeit und Dopplereffekt, Boden, Häuserschlucht, Tunnel, Tiefgarage, Innenraum, Kunstkopf mit gemessenen Ohrkurven, Mikrofonarten mit Übersteuern | `kern/hoeren.c`, `kern/ohr.h` |

Oberfläche: `js/app.js`, Zeichnung `js/bild.js`, Tonausgabe `js/klang.js` und `js/werk.js` (AudioWorklet). `js/kern.js` und `js/kern_tdi.js` sind die übersetzten Rechenkerne, erzeugt mit `sh kern/bau.sh` (clang und wasm-ld).

## Was am Diesel außer der Verbrennung klingt

Jede Quelle hängt an ihrer eigenen Drehzahl.

- Lader: Unwucht, Ölfilm, Schaufeln, Strömung, Pumpen beim Gaswegnehmen
- Hochdruckpumpe, Injektoren, Ventiltrieb, Ketten
- Klimakompressor mit 7 Kolben, Kältemittel, Gebläse innen
- Generator, Servopumpe, zwei Kühlerlüfter mit Nachlauf, Kraftstoffpumpe im Tank
- Anlasser mit Magnetschalter, Ritzel und Auslauf
- Zahneingriff von Getriebe und Achsantrieb, Lastwechselruck, Bremsen, Reifen
- Kompressor der Luftfederung mit Abblasen
- nach dem Abstellen: Stellmotoren und knisternder Auspuff
- Partikelfilter freibrennen: späte Einspritzung, höherer Leerlauf

## Was belegt ist und was nicht

- **Veröffentlicht:** Hubraum, Bohrung, Hub, Verdichtung, Zylinderwinkel, Zündfolge, Drehmoment und Leistung beider Vorbilder, Einspritzdruck, Übersetzungen, Fahrzeugmasse, Aufbau der Abgasanlage des A6, Zähnezahlen des Getriebes.
- **Angenommen:** Rohrlängen und Durchmesser, Dämpferfüllung, Laderkennfeld, Riemenübersetzungen, Schaufel- und Zähnezahlen der Nebenaggregate, Körperschall des Blocks und die Pegel aller Nebengeräusche. Sie liegen in üblicher Größe, sind aber nicht am Fahrzeug gemessen.
- **Abgleich:** Drehmoment, Leistung, Leerlauf, Beschleunigung und Vorbeifahrpegel liegen bei den veröffentlichten Werten. Der Klang wurde mit Messungen (Spektren, Pegel) geprüft. Ein Vergleich mit einer Aufnahme eines echten A6 fehlt.

Es ist kein Abbild eines bestimmten Wagens und keine Software von Audi.

## Prüfen

```
node pruefen/motor.mjs 1          # V8: Drehmoment, Leerlauf, Mikrofon
node pruefen/motor.mjs 2          # V8: Abgasanlagen, Fehlzündungen, Räume
node pruefen/motor.mjs 3          # Diesel: Drehmoment, Leerlauf, 0 auf 100
node pruefen/motor.mjs 4          # Diesel: Klimaanlage, Anlasser, Freibrennen, Ruhe im Stand
node pruefen/seite.mjs bilder v8      # Browser (braucht playwright), auch: diesel, masse
```

## Quellen

- V8: [Selbststudienprogramm 377](https://www.volkspage.net/technik/ssp/ssp/SSP_377.pdf), [Datenblatt RS4](https://www.auto-data.net/en/audi-rs4-avant-8e-b7-4.2-fsi-v8-32v-420hp-quattro-4531)
- Diesel: [Selbststudienprogramm 325](https://www.volkspage.net/technik/ssp/ssp/SSP_325.pdf), [Selbststudienprogramm 350](https://www.vaglinks.com/Docs/SSP/VWUSA.COM_SSP_350_3.0L_V6_TDI_engine.pdf), [Datenblatt A6 3.0 TDI](https://www.auto-data.net/de/audi-a6-4f-c6-3.0-tdi-v6-233hp-quattro-dpf-tiptronic-4655)
- Getriebe: [ZF 6HP](https://en.wikipedia.org/wiki/ZF_6HP_transmission)
- Ohrkurven: KEMAR-Messungen von Bill Gardner und Keith Martin, MIT Media Lab, 1994
