# MMI Simulator

Nachbau der Audi-Bedienung des Modelljahrs 2026 („Digitale Bühne“) für einen Fahrsimulator zu Hause: 14,5-Zoll-MMI, 11,9-Zoll-Virtual-Cockpit, 10,9-Zoll-Beifahrerdisplay und Head-up. Alles ist per Touch bedienbar.

**Inoffizieller, nicht kommerzieller Nachbau. Kein Produkt der AUDI AG und nicht mit ihr verbunden. Nicht für echte Fahrzeuge.** Symbole, Fahrzeugmodell und Grafiken sind selbst gezeichnet, es sind keine Audi-Dateien enthalten.

## Starten

| Zweck | So geht es |
|---|---|
| Ein Rechner | Einzeldatei bauen (siehe unten) und doppelklicken, oder den Ordner über einen beliebigen Webserver öffnen |
| Mehrere Geräte im Heimnetz | `node server/bridge.mjs`, dann auf jedem Gerät die angezeigte Adresse öffnen |

Benötigt einen aktuellen Browser, für die Brücke Node.js 20 oder neuer. Es gibt keine weiteren Abhängigkeiten.

Die Startseite bietet die Displays an. Direkt geht es über die Adresse:

| Adresse | Anzeige |
|---|---|
| `?display=mmi` | MMI-Touchdisplay mit Klimaleiste |
| `?display=cockpit` | Audi virtual cockpit |
| `?display=passenger` | Beifahrerdisplay |
| `?display=stage` | alles zusammen: Blick durch die Scheibe, Displays, Lenkrad und Pedale. Auf dem Handy eigene Aufteilung (siehe unten) |
| `?display=tacho` | Audi-Tacho fürs Handy neben einem Spiel, randlos (siehe unten) |
| `?display=world` | nur der Blick durch die Scheibe, für Fernseher oder Beamer |
| `?display=hud` (`&mirror=1`) | Head-up, optional für eine Spiegelscheibe |

Fenster im selben Browser gleichen sich automatisch ab. Tippen mit drei Fingern schaltet Vollbild um. Antrieb, Ausstattung, Farbe und Fahrsignale stehen unter *Einstellungen → Simulator*.

## BeamNG.drive, auch auf einem Cloud-PC

Spiel und Anzeige müssen dafür nicht im selben Netz sein:

1. Auf dem PC, auf dem BeamNG läuft, PowerShell öffnen und einfügen: `irm https://idtbas.github.io/Visto/mmi/beamng.txt | iex`. Im Browser erscheinen ein QR-Code und ein Code aus acht Buchstaben.
2. In BeamNG in den Optionen unter „Protokolle“ (je nach Version bei „Andere“ oder „Erweitert“) *OutGauge* und *MotionSim* einschalten, beide mit IP `127.0.0.1` und Port `4444`.
3. Den QR-Code mit dem Handy scannen. Es öffnet sich der Tacho. Auf dem iPhone danach in Safari „Teilen“ und „Zum Home-Bildschirm“: Von dort gestartet ist er randlos, und der Code ist schon drin.

So spielt das iPad (Bildstrom vom Cloud-PC), und das Handy ist der Tacho. Ohne Kamera geht es auf der Startseite über *Mit BeamNG verbinden*. Mehrere Geräte können denselben Code benutzen; auf einem Tablet mit der kompletten Bühne stehen dann Cockpit und MMI groß im Bild.

**Tacho bedienen:** Mitte antippen wechselt zwischen Rundinstrument, Strecke, Assistenz und Sport-Tacho. Links und rechts wechseln die Kacheln (g-Meter, Fahrdaten, Durchschnitt, Rundenzeit, Motor, Launch Control). Das Zahnrad oben links öffnet Design, Fahrprofil und Helligkeit. Die Strecke zeichnet sich aus der gefahrenen Spur, weil BeamNG keine Karte verrät. Skala und roter Bereich passen sich an den Motor an, sobald das Spiel eine Schaltanzeige oder höhere Drehzahlen meldet. Hochkant mit Drehsperre steht das Bild trotzdem quer.

- **Aus dem Spiel:** Tempo, Drehzahl, Gang, Gas, Bremse, Tank, Öl- und Wassertemperatur, Ladedruck, Blinker, Fernlicht, Parkbremse, Schaltanzeige und die Leuchten für ESC, ABS, Öldruck und Batterie, soweit das Fahrzeug sie hat. Mit MotionSim auch Querkraft und Lenkung, berechnet aus der gefahrenen Spur.
- **Nicht aus dem Spiel:** Reichweite und Verbrauch (geschätzt), Uhrzeit, Außentemperatur und die Karte. Das Navi kennt die BeamNG-Welt nicht und fährt mit dem Tempo des Spiels über echte Straßen. Das Tempolimit bleibt deshalb ausgeblendet.
- **Technik:** Das Skript ([beamng.txt](beamng.txt)) installiert nichts und öffnet keinen Port nach außen. Es reicht die UDP-Pakete an eine Seite unter `http://localhost:47815` weiter, die per WebRTC direkt und verschlüsselt mit Handy oder iPad spricht. Den Kontakt vermittelt der öffentliche Dienst PeerJS. Lässt ein Netz keine Direktverbindung zu, springt nach wenigen Sekunden ein Umweg über öffentliche MQTT-Vermittler ein (HiveMQ, EMQX, Mosquitto). Sie sehen nur verschlüsselte Bytes (AES-GCM), der Schlüssel entsteht aus dem Code.
- **Bleibt es bei „PC wird gesucht“,** steht nach etwa sieben Sekunden darunter, woran es liegt: Seite mit dem QR-Code geschlossen, anderer Code oder gesperrte Netze.
- **Grenze:** Es braucht einen Cloud-PC mit eigenem Windows. Reine Spiele-Streams wie GeForce NOW lassen kein Skript neben dem Spiel zu.

## Telemetrie im Heimnetz

Die Brücke nimmt Fahrdaten entgegen und stellt alle Displays auf „Telemetrie“ um.

| Quelle | Einrichtung |
|---|---|
| Live for Speed, BeamNG.drive | OutGauge an diesen Rechner, Port 4444 (`--outgauge=`) |
| Forza Motorsport, Forza Horizon | „Data Out“ an diesen Rechner, Port 5300 (`--forza=`) |
| Assetto Corsa | `--ac=IP-des-Spielrechners` |
| Euro Truck / American Truck Simulator | ets2-telemetry-server starten, dann `--ets2` (`--ets2=URL` für andere Adressen) |
| Alles andere | JSON per `POST /api/telemetry` |

```sh
curl -X POST http://localhost:8080/api/telemetry -H 'content-type: application/json' \
  -d '{"name":"Mein Sim","speed":88,"rpm":2400,"gear":4,"throttle":0.3,"limit":100}'
```

Felder: `speed` (km/h), `rpm`, `gear` (Zahl oder P/R/N/D), `throttle`, `brake` (0 bis 1), `steer` (-1 bis 1), `ax`, `ay` (g), `fuel` (0 bis 1), `battery` (%), `oil` (°C), `boost` (bar), `odo` (km), `limit`, `cruise`, `cruiseSet`, `handbrake`, `blinkL`, `blinkR`, `hazard`, `highbeam`, `ignition`, `pos` ([Länge, Breite]), `heading` (Grad).

Die Brücke hat keine Anmeldung. Sie gehört ins Heimnetz, nicht ins offene Internet.

## Auf dem Tablet

Die komplette Bühne ist auf das iPad Pro 11 Zoll im Querformat abgestimmt, passt sich aber auch Hochformat und Desktop an:

- **Oben die Straße:** 3D-Welt mit Head-up-Display, Innen- und Außenspiegel. Wischen schaut sich um, *Fahrer* wechselt die Kamera zu Haube und Ansicht von hinten.
- **Lenkrad links:** am Kranz ziehen lenkt, die Tasten darauf funktionieren wie im Auto.
- **Bremse und Gas rechts unten:** je höher der Daumen, desto mehr Pedal. Lenken, Gas geben und Tippen geht gleichzeitig.
- ***MMI*** holt das Display groß heran, ***Straße*** vergrößert die Scheibe, ***Beifahrer*** tauscht das MMI gegen das Beifahrerdisplay.
- Tageszeit und Wetter sind echt (Sonnenstand und Wetter am Standort des Wagens) oder frei wählbar.

Vollbild auf dem iPad: in Safari *Teilen → Zum Home-Bildschirm*, dann von dort starten.

## Auf dem Handy (quer)

Die komplette Bühne zeigt auf kleinen Bildschirmen ein Display groß in der Mitte und die Bedienung in den Rändern neben der Dynamic Island:

- **Bremse links, Gas rechts:** je höher der Daumen, desto mehr Pedal. Den Daumen seitlich ziehen lenkt.
- **Leiste unten:** Start/Stop, Gang, Automatik oder Selbstfahren, Wechsel zwischen Cockpit, MMI, Beifahrer und Straße. Dahinter liegen die Lenkradtasten und weitere Funktionen (Warnblinker, Lichthupe, Neigen zum Lenken, nur Display).
- Alles lässt sich mit einem zweiten Finger bedienen, während der Daumen auf dem Gas bleibt.

Vollbild auf dem iPhone: in Safari *Teilen → Zum Home-Bildschirm*, dann von dort starten.

## Fahrsimulation

Das Auto fährt auf dem echten Straßennetz aus den Kartendaten. Die Automatik hält Tempolimits, Abstand und Kurventempo ein, stoppt an Ampeln und beachtet Vorfahrt und Kreisverkehre. Ohne Ziel fährt sie frei umher. Beim Selbstfahren wählen Blinker oder Lenkrad an Kreuzungen die Richtung, wer die Route verlässt, bekommt eine neue. Ampelphasen, Vorfahrt und Verkehr sind simuliert, nicht die echten vor Ort. Straßenbindung, Ampeln, Verkehr und Geräusche sind unter *Einstellungen → Simulator* abschaltbar.

Die Umgebung vor der Scheibe entsteht beim Fahren aus Karten-, Höhen- und Satellitendaten: Straßen mit Markierung, Gehwegen und Brücken, Häuser auf ihrem echten Grundriss, Wasser und Bäume dort, wo das Luftbild Baumkronen zeigt. Fassaden, viele Gebäudehöhen, parkende und fahrende Autos, Ampeln und Schilder sind geschätzt oder simuliert. Kommt das Gerät nicht mit, sinkt die Auflösung der Scheibe von selbst.

## Was echt ist und was simuliert

- **Echt (Internet nötig):** Karte und Satellitenbild, Straßennetz, Routen mit Tempolimits, Geländehöhen, Lage und Grundriss der Häuser, Sonnenstand, Zielsuche, Wetter, Online-Radio. Ohne Netz bleiben eine Grundkarte und eine Beispielroute Ingolstadt–München.
- **Echt im Gerät:** eigene Musikdateien, Sprachbedienung und Ansagen, soweit der Browser sie anbietet. Die Spracherkennung mancher Browser läuft über deren Anbieter.
- **Simuliert:** Telefon und Nachrichten, CarPlay und Android Auto, Verkehrslage, Assistenz- und Parkfunktionen, UKW, Apps im Store (außer Wetter, Video, Vier in Reihe, Notizen).

## Genauigkeit

Aufbau, Farben, Proportionen und Funktionsumfang folgen veröffentlichten Fotos, Pressetexten und Anleitungen. Drei Einschränkungen:

- Wo es keine deutsche Quelle gab, sind Menütexte eigene Übersetzungen.
- Pixelmaße sind aus Fotos abgeleitet, Audi veröffentlicht sie nicht vollständig.
- Tiefe Untermenüs stützen sich teils auf die Anleitung der direkten Vorgängerversion.

Quellen:

- Audi: [Updates für fünf Audi Baureihen (16916)](https://www.audi.com/de/medieninformationen/updates-fuer-fuenf-audi-baureihen-noch-mehr-emotionen-komfort-und-features-16916), [Bildalbum 3016](https://www.audi.com/en/images/album/updates-for-five-audi-model-series-more-emotion-comfort-and-features-in-store-3016), [Technik-Lexikon: Bedienung und Displays (16948)](https://www.audi.com/en/audi-technology-lexicon-7180/user-operation-displays-and-infotainment-16948), [Q6 e-tron: Anzeige- und Bedienkonzept (15941)](https://www.audi.com/en/the-audi-q6-e-tron-electric-mobility-on-a-new-level-15929/experience-digitalization-new-display-and-operating-concept-15941), dazu die Mitteilungen 16771, 17012, 17903, 18007, 18145 und 18329
- Audi of America: [Meldung 660](https://media.audiusa.com/releases/660), [Meldung 666](https://media.audiusa.com/releases/666)
- Berichte mit Fotos: [Motoring Chronicle](https://motoringchronicle.com/2026-model-year-audi-a5-and-q5-see-significant-digital-design-technology-and-dynamic-enhancements/), [Conceptcarz](https://www.conceptcarz.com/a59781/2026-model-year-audi-a5-q5.aspx), [The Modern Daily](https://themoderndaily.com/audi-unveils-2026-a6-tfsi-refresh-featuring-digital-stage-experience/)
- Menüpfade (Vorgängerstand): [mycarusermanual.com](https://www.mycarusermanual.com/audi/a5/4-door/2025-2026/touch-display)

## Einzeldatei bauen

```sh
npm i --no-save esbuild && node tools/bundle.mjs mmi-simulator.html
```

## Daten und Lizenzen

Karten © OpenStreetMap-Mitwirkende (ODbL) über OpenFreeMap/OpenMapTiles, Satellitenbild Esri World Imagery, Routen OSRM, Zielsuche Photon (Komoot), Wetter Open-Meteo (CC BY 4.0), Sender radio-browser.info, Geländehöhen Terrain Tiles (AWS Open Data, Mapzen/Tilezen), Grundkarte Natural Earth (gemeinfrei). MapLibre GL JS (BSD-3-Clause), three.js (MIT), PeerJS (MIT), uqr (MIT), Schrift Encode Sans (OFL), Lizenztexte in `vendor/` und `fonts/`.

Beim Benutzen gehen Kartenausschnitt, Suchtext und simulierte Position an diese Dienste. Unter *Einstellungen → Verbindungen* lässt sich die Datenverbindung abschalten.
