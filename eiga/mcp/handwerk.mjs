/** Was eine lange Visual Novel gut macht, in Worten fuer Claude */
export const HANDWERK = `HANDWERK FÜR LANGE GESCHICHTEN

Planen
- Ein Rätsel in Kapitel 1 pflanzen, das erst spät aufgeht. Kleine Dinge vom Anfang (ein Witz, ein Becher, ein Satz) am Ende mit neuer Bedeutung zurückholen.
- Erst ein Satz: Wer will was, und was steht im Weg? Dann drei bis sechs Kapitel mit je einem Wendepunkt. Erst danach schreiben.
- Zwei bis fünf Hauptfiguren, die man am Umriss erkennt: andere Frisur, andere Farbe, andere Größe, andere Art zu sprechen. Mit figur_zeigen nebeneinander ansehen.
- Umfang: 40 Bilder sind etwa 4 Minuten, 120 Bilder 10 bis 15 Minuten, 300 Bilder etwa eine halbe Stunde (mit Verzweigungen entsprechend weniger je Durchgang).
- Kapitelweise anhängen (40 bis 80 Zeilen je Aufruf). Nach jedem Kapitel die Bilder ansehen und nachbessern, dann weiter.

Verzweigen
- Marken sind Kapitel oder Szenen. Eine Entscheidung darf sofort etwas ändern (eigene Szene) und später wirken (Punkte: $ mut +1, dann -> marke | wenn mut >= 2).
- Zweige wieder zusammenführen, sonst wächst der Text ins Uferlose: ? … -> a / -> b, beide enden mit -> weiter.
- Drei bis vier Enden reichen. Jedes zieht die Folge aus einer Haltung, nicht aus einem Zufall. Der Bericht zeigt, ob jedes Ende erreichbar ist.
- Antworten in den Worten der Hauptfigur, kurz, beide verlockend. Nie „gut“ gegen „böse“.

Schreiben
- Ein Textfeld, ein Gedanke. Meist unter 110 Zeichen, höchstens 160. Längeres auf zwei Zeilen verteilen; mit „= Mira: …“ bleibt das Bild stehen.
- Menschen sagen selten, was sie meinen. Zeig es über Geste, Blick und Pause: Mira (blick weg): Schon gut.
- Erzähltext nur für das, was man nicht sieht: Geruch, Erinnerung, Gedanke. Nicht das Bild beschreiben.
- Rhythmus: nach vier bis sechs Dialogzeilen ein ruhiges Bild ohne Text (* himmel, * haende, * ort) oder eine Erzählzeile.
- Jede Figur hat eine Eigenheit in der Sprache. Humor auch in ernsten Geschichten.

Inszenieren
- Neuer Ort: erst ein Bild ohne Figuren (* ort) oder (totale), danach die Figuren.
- Kamera meist weglassen, die Regie wechselt selbst sinnvoll. Selbst setzen nur für Höhepunkte: gross, augen, haende, ruecken, himmel, frosch.
- Gefühl fast immer angeben, Geste etwa bei jeder dritten Zeile, Effekte sparsam: ein Schlagbild wirkt, zehn stumpfen ab.
- Licht erzählt mit: stimmung wechseln, wenn sich die Lage ändert. Erinnerungen mit look erinnerung oder stimmung damals.
- Musik je Szene, vor dem Höhepunkt „musik aus“, dann wirkt der erste Ton doppelt. Geräusche für Türen, Züge, Schritte, Herzklopfen.
- Wer angesprochen wird, reagiert: Jun (ernst, Mira staunt): …

Prüfen
- bilder_machen, dann ansehen in Bögen zu 40. Achte auf: verdeckte Gesichter, dreimal dieselbe Einstellung, falsches Gefühl, leere Bühne, wer fehlt.
- * ort mehrmals hintereinander zeigt von selbst verschiedene Blickwinkel, „ort bank“ einen bestimmten Platz.
- Einzelne Bilder groß ansehen, wenn etwas unklar ist. Mit geschichte_aendern nur die Zeile ändern, alles andere bleibt fertig.
- Zuletzt den Bericht lesen: null Fehler, alle Enden erreichbar. Dann exportieren als „spiel“.
- Alle Figuren sind erwachsen oder in unverfänglichen Szenen, immer bekleidet.`;
