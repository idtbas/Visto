# Automatikgetriebe

Physikalische Simulation eines Achtgang-Automatikgetriebes (Radsatzschema 8HP) mit 3D-Schnittmodell. Läuft ohne Bauschritt im Browser, Einstieg ist `index.html`. Hauptgerät ist ein Tablet, quer oder hochkant.

## Was gerechnet wird

Schrittweite 0,25 ms, 15 Drehfreiheitsgrade. Es gibt keine geskriptete Übersetzung und kein vorgegebenes Schaltgefühl: Beides entsteht aus Zwangsbedingungen, Reibung und Öldruck.

| Teil | Modell | Datei |
|---|---|---|
| Radsätze, Kupplungen, Bremsen | Massenmatrix mit starren Zahnradzwängen, Coulomb-Reibung als Komplementaritätsproblem (haften oder gleiten) | `js/kern.js`, `js/antrieb.js` |
| Drehmomentwandler | Hrovat/Tobler: Pumpe, Turbine, Leitrad, Ölstrom; Freilauf ergibt sich selbst | `js/wandler.js` |
| Motor | V6-Turbo, Zylinderdruck über Kurbelwinkel, Massenkräfte, Ladedruckaufbau, Schubabschaltung, Zündwinkeleingriff | `js/motor.js` |
| Hydraulik | Pumpe, Leckage, Ventil, Kolbenfüllung, temperaturabhängige Zähigkeit | `js/hydraulik.js` |
| Steuergerät | Kupplung-zu-Kupplung-Schaltung mit Füllen, Momenten- und Drehzahlphase, Bergerkennung, Wandlerkupplung. Es darf nur Drücke vorgeben, Motormoment anfordern und Sensoren lesen | `js/steuerung.js` |
| Fahrzeug | Reifen nach Pacejka mit Einlauflänge, Allrad, Luft, Steigung, Schlupfregelung | `js/antrieb.js` |
| Wärme, Energie | Temperatur je Lamellenpaket und des Öls, vollständige Leistungsbilanz | `js/antrieb.js` |

Darstellung: `js/bauteile.js` (Längsschnitt in mm), `js/zahnrad.js` (Evolventenverzahnung), `js/szene.js` (three.js), `js/anzeige.js` (Diagramme), `js/klang.js` und `js/klangwerk.js` (Klang aus Zündfolge und Zahneingriff), `js/app.js` (Bedienung, Versuche).

## Was belegt ist und was nicht

In `js/daten.js` steht an jedem Wert `[V]` veröffentlicht, `[R]` aus veröffentlichten Werten gerechnet oder `[A]` angenommen.

- **Veröffentlicht oder daraus gerechnet:** Übersetzungen und Zähnezahlen, welche Welle woran hängt, Schaltlogik, Wandlergleichungen mit Parametersatz, Fahrzeugdaten der Vergleichslimousine (S4, 260 kW, 500 Nm).
- **Eigene Auslegung:** Lamellenzahl und -größe, Kolbenflächen, Drücke, Trägheiten, Pumpe, Reibwerte, Reglerverhalten, Moduln, Lage der Teile im Gehäuse. Es ist kein Abbild eines bestimmten Serienteils.
- **Im Bild verändert:** Lüftspiele und Kolbenwege sind vergrößert, die Drehung ist einstellbar verlangsamt, die Ölteilchen im Wandler sind Marken im berechneten Strom.

Quellen: [Wikipedia, ZF 8HP](https://en.wikipedia.org/wiki/ZF_8HP_transmission), [US8105196B2](https://patents.google.com/patent/US8105196B2/en), [Wandlermodell, Chalmers](https://publications.lib.chalmers.se/records/fulltext/245130/245130.pdf), [Wandlerparameter, arXiv 2305.15216](https://arxiv.org/pdf/2305.15216), [Fahrzeugdaten, auto-data.net](https://www.auto-data.net/de/audi-s4-b9-3.0-tfsi-v6-354hp-quattro-tiptronic-22824), [Test, auto motor und sport](https://www.auto-motor-und-sport.de/test/audi-s4-avant-2017/technische-daten/).

## Prüfen

```
node pruefen/statik.mjs        # Übersetzungen gegen die veröffentlichten Werte
node pruefen/fahrt.mjs         # 0–100, 0–200, Viertelmeile, Schaltzeiten
node pruefen/energie.mjs       # Energiebilanz, Grenze 1 %
node pruefen/umbau.mjs         # Werkstatt: jede Änderung wirkt in die richtige Richtung
node pruefen/klang.mjs         # Grundton, Übersteuerung
node pruefen/oberflaeche.mjs   # tippt alles einmal an (braucht playwright)
```

Fremde Teile: three.js 0.182 (MIT, `vendor/`), Schrift Barlow Semi Condensed (OFL, `fonts/`).
