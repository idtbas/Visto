# Anatomie-Kern fuer Karada

Regler werden nicht einzeln begrenzt. Stattdessen gelten Regeln fuer Verhaeltnisse am fertigen Koerper (Taille zu Huefte, Hals zu Kopf, Auge zu Gesicht …). Sie stehen mit dem Massband in `docs/karada/js/messen.js`.

1. Vorhersage: wie stark jeder Regler auf jedes Verhaeltnis wirkt, ist am echten Netz gelernt und steht in `docs/karada/js/harmonie.js`
2. Kontrolle: die App formt jede Figur, misst sie nach und zieht dort nach, wo eine Grenze ueberschritten ist, bis alle Regeln gelten

- `probe.mjs f|m Anzahl zufall|ecken|mix [Start] [chibi]`: formt und misst Figuren unabhaengig vom Kern nach, alle Regler zugleich. Erwartet: jede Figur regelkonform
- `sprung.mjs f|m Figuren mild|mix [chibi]`: zieht Regler (oder den Chibi-Regler) durch und sucht Spruenge in der Form
- `anat.mjs`, `regeln.mjs`, `gesicht.mjs`: formen, messen und pruefen ohne Browser
- `notbremse.mjs Anzahl`: wie oft der Kern eine Figur zurücknehmen muss, wie lange er rechnet und wie viel von den eingestellten Reglern übrig bleibt. Erwartet: fast nie, unter 0,1 s, über 90 %
- `speicher.cjs`: wiederholt Umziehen, Seitenwechsel, Fotos und Exporte und zählt, ob Speicher, Netze, Texturen oder Zeichenflächen liegen bleiben
- `schwung.cjs`: misst, wie schnell Schweif- und Haarspitzen schwingen, je Bewegung und Bildrate; findet Ketten, die sich aufschaukeln
- `huefte.cjs`: laeuft der Koerper weich? Weg und Ruck der Huefte je Bild fuer alle Bewegungen
- `wechsel.cjs`: Bewegung an jeder Stelle stoppen oder wechseln, springt etwas?
- `takt.mjs`: prüft die Schärfe-Automatik (`takt.js`) gegen Geräte-Modelle, etwa Stromsparmodus, Überhitzung, schwache Grafik
- `harm.mjs`: lernt die Vorhersage neu und schreibt `harmonie.js` (`node harm.mjs 500 3`, gut eine Minute). Nach jeder Aenderung an `shape.js`, `params.js` oder den Regeln noetig
- `harmonie.src.js`: der Loeser, in den die Messwerte eingesetzt werden
- `anat2.mjs f|m Anzahl alt|neu [ecken]`, `ges1.mjs f|m Anzahl alt|neu [ecken]`: Anteil zufaelliger Koerper und Gesichter ohne Regelbruch, ohne und mit Kern
- `affe.cjs Saat Sekunden`: bedient die echte App wahllos und meldet Fehler (braucht Playwright und einen Webserver auf Port 8123 im Hauptordner des Repos)
- `affe-webkit.mjs Saat Sekunden`: derselbe Zufallstest im Safari-Motor (WebKitGTK). Braucht `webkit2gtk-driver`, `Xvfb` und einen laufenden `WebKitWebDriver --port=4444`; `wk.mjs` steuert ihn fern
