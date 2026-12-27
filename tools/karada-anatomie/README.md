# Anatomie-Kern fuer Karada

Regler werden nicht einzeln begrenzt. Stattdessen gelten Regeln fuer Verhaeltnisse am fertigen Koerper (Taille zu Huefte, Hals zu Kopf, Auge zu Gesicht …). Wie stark jeder Regler auf jedes Verhaeltnis wirkt, wird einmal am echten Netz vermessen und steht dann in `docs/karada/js/harmonie.js`.

- `regeln.mjs`, `gesicht.mjs`: die Regeln und Grenzen fuer Koerper und Gesicht
- `anat.mjs`: formt und misst eine Figur ohne Browser
- `harm.mjs`: vermisst alle Regler und schreibt `harmonie.js` neu (`node harm.mjs 500 3`, gut eine Minute). Nach jeder Aenderung an `shape.js`, `params.js` oder den Regeln noetig
- `harmonie.src.js`: der Loeser, in den die Messwerte eingesetzt werden
- `anat2.mjs f|m Anzahl alt|neu [ecken]`, `ges1.mjs f|m Anzahl alt|neu [ecken]`: Anteil zufaelliger Koerper und Gesichter ohne Regelbruch, ohne und mit Kern
- `affe.cjs Saat Sekunden`: bedient die echte App wahllos und meldet Fehler (braucht Playwright und einen Webserver auf Port 8123 im Hauptordner des Repos)
