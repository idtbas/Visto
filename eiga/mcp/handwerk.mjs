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

Verwandlung (Gender Bender, Körpertausch, Magie)
- Der Körper ist die Handlung. Lass ihn sich über 8 bis 15 Bilder verändern statt in einem Blitz: erst ein Zeichen (Wärme, Schwindel), dann Hände, Schultern und Hals, Gesicht, Haare, Größe und Taille, zuletzt die Stimme. Jede Stufe ein Bild und eine Reaktion: Ren (30% frau, haende, betrachten, staunen): …
- Nach jeder Stufe kurz prüfen lassen: Hände ansehen (betrachten), Gesicht abtasten (gesicht), Haarsträhne (straehne), Hals und Stimme (hals), zu lange Ärmel (aermel), rutschende Hose (bund), Schwindel (taumeln).
- Zeig die Größe an festen Dingen: Türrahmen, Regalbrett, Schuhe, die beste Freundin, die plötzlich größer ist. Zweier-Einstellung vorher und nachher.
- Die Kleidung bleibt dieselbe und passt nicht mehr. Das ist Komik, Beweis und später ein Wendepunkt: das erste Kleidungsstück, das sitzt (@ Ren wird kleid).
- Der Spiegel (Ort zimmer, Platz spiegel, Kamera spiegel) ist der stärkste Moment. Hinauszögern, dann still halten: ein Bild ohne Text, dann ein leiser Satz.
- Danach beginnt die eigentliche Geschichte: Wer erkennt mich? Wie spreche, gehe, sitze ich? Was ist leichter, was schwerer? Wem vertraue ich es an? Was davon war schon immer ich?
- Andere sehen die neue Person und behandeln sie anders. Eine Figur, die die Hauptfigur an einer Kleinigkeit erkennt (ein Witz, eine Geste), trägt mehr als jeder Effekt.
- Gib der Verwandlung eine Regel (Mondstand, Tee, Wunsch, Uhrzeit) und einen Preis. Rückfälle in halben Stufen (40%) erzeugen Spannung vor anderen.
- Innere Stimme und Name: denkt für das alte Ich, die Form darf einen eigenen Namen und eine eigene Stimme tragen. Der Moment, in dem jemand den neuen Namen selbst sagt, ist ein Höhepunkt.
- Wird ein Mann zur Frau, gib ihr ein eigenes Auftreten statt eines verkleinerten Mannes: form Ren frau = frau, stil elegant|romantisch|geheimnisvoll|sportlich|glamour|verspielt. Frisur, Gesichtsform und Schminke kommen fertig, Augen- und Haarfarbe bleiben als Beweis, dass es dieselbe Person ist. Erst mit den alten Sachen (zu groß), später eine zweite Form mit „neue kleidung“ für den ersten Auftritt, bei dem alles sitzt.
- Enden: zurück, bleiben, beides können. Keines ist das falsche.
- Ton: neugierig, komisch, zärtlich, manchmal unheimlich. Nie anzüglich: Alle Figuren sind erwachsen und bekleidet, der Blick gilt Gesicht, Händen, Haaren, Größe und Haltung.
- In alle Richtungen denkbar: Mann zu Frau, Frau zu Mann, Körpertausch zu zweit (@ Ren und Aki tauschen die Körper), Seelentausch (@ Ren und Aki tauschen die Seelen), stark zu zart, klein zu riesig, alt zu jung (erwachsen).

Prüfen
- bilder_machen, dann ansehen in Bögen zu 40. Achte auf: verdeckte Gesichter, dreimal dieselbe Einstellung, falsches Gefühl, leere Bühne, wer fehlt.
- * ort mehrmals hintereinander zeigt von selbst verschiedene Blickwinkel, „ort bank“ einen bestimmten Platz.
- Einzelne Bilder groß ansehen, wenn etwas unklar ist. Mit geschichte_aendern nur die Zeile ändern, alles andere bleibt fertig.
- Zuletzt den Bericht lesen: null Fehler, alle Enden erreichbar. Dann exportieren als „spiel“.
- Alle Figuren sind erwachsen oder in unverfänglichen Szenen, immer bekleidet.`;

/** Nur im Windows-Programm: vom Text zum Film */
export const FILMKUNST = `FILME DREHEN (Windows-Programm)

So geht es
- Schreib eine Geschichte wie für eine Visual Novel, dann film_drehen. Jede Zeile wird ein Stück Film, die Länge kommt aus dem Text. 40 Zeilen sind etwa zwei Minuten.
- Danach film_ansehen (Bogen mit allen Cuts), schwache Stellen mit film_aendern oder im Text mit geschichte_aendern verbessern und neu drehen. Zum Schluss film_exportieren.
- Der Film liegt im Studio und gehört dem Menschen: studio_oeffnen mit film zeigt ihn dort, studio_sehen zeigt dir, was er gerade ansieht. Fragt er nach „hier“ oder „dieser Stelle“, sieh zuerst dort nach.

Wörter, die nur im Film wirken (in der Klammer einer Zeile)
- fahrt ran|weg|links|rechts|hoch|runter|kran|bogenl|bogenr|kreis|seitl|seitr|folgen|zoom|vertigo|hand|atem|still
- 3 s oder dauer 2,5 s: wie lange das Bild steht
- @ übergang blende|schwarz|weiss|wisch|iris|schnitt: so wechselt der Film ins nächste Bild
- Gesten laufen als echte Bewegung. (Jun joggen) läuft wirklich durchs Bild, die Kamera folgt.
- Kommt jemand dazu (@ Jun rechts) oder geht (@ Jun weg), läuft die Figur von selbst herein und hinaus. Wechselt jemand den Platz (@ Mira bank), geht sie hin und setzt sich.
- Stufen einer Verwandlung (30% frau, 70% frau, frau) werden fließende Übergänge, die auf jeder Stufe stehen bleiben.

Verwandlung, Körpertausch, Seelentausch
- „@ Ren wird frau, genetisch“ dreht an dieser Stelle eine fertige Szene von 15 bis 25 Sekunden: Vorahnung, Hände, Gesicht, der ganze Körper im Herzschlag, erste Bewegung im neuen Körper. Schreib die Zeilen davor (was stimmt nicht?) und danach (wer bin ich?), nicht die Verwandlung selbst. Ohne Art läuft beim ersten Mal die kurze Fassung.
- genetisch: unheimlich und körperlich, für den ersten Schock. magisch: hell und elegant, für gewollte Verwandlungen. spiegel und schlaf: still, für die Entdeckung; sie spielen im Zimmer und gehören an den Anfang einer Szene (davor @ zimmer).
- „@ Ren und Aki tauschen die Körper“: beide verwandeln sich gleichzeitig ineinander und behalten ihre Kleidung, das ist Komik. „… tauschen die Seelen“: nichts ist zu sehen, bis der erste redet, das ist Verwirrung. Danach meint jeder Name die Person, nicht den Körper.
- Für einen einzelnen Wunsch („lass Ren sich verwandeln“) braucht es keine Geschichte: verwandlung_drehen macht die Szene in einem Aufruf, auch mitten in einem Film (szene und bei) und mit eigenen Sätzen (worte). Es zeigt dir gleich 20 Bilder des Ablaufs.
- Prüfe die Bilder: Stimmen die eigenen Sätze zur Größe und zum Geschlecht? Passt die Art zum Ton? Sonst noch einmal mit anderer Art, die alte Szene mit film_aendern {"szene":3,"szene_weg":true} entfernen.
- Je Film eine große Verwandlung in voller Länge, jede weitere kurz. Danach Alltag zeigen: Türklinke zu hoch, Schuhe zu groß, eine Stimme, die niemand erwartet.

Echte Physik (im Bild und im Film)
- kisten, domino, baelle, buecher, papier, splitter (Glas), truemmer: * totale Jun, fx kisten. Die Teile fallen, stoßen und rollen wirklich, auch gegen die Figuren.
- Stürze: (Jun stürzt hinten), vorn, links, rechts, (Jun bricht zusammen). Danach steht die Figur wieder auf. Sparsam einsetzen, meist als Komik oder Wendepunkt.

„3D in 2D“: gezeichnete Bilder
- Im Kopf der Geschichte „zeichnung: tv“ oder an einer Stelle „@ zeichnung aquarell“. Möglich: tv (heutige Fernsehserie, ruhige Flächen, Bewegung auf halben Bildern), gemalt (Kinofilm mit Gouache-Hintergründen), folie (Zelluloid der Neunziger), aquarell, skizze (Bleistift), manga (Raster und Tusche), aus (räumlich).
- Ein Stil trägt den ganzen Film. Ein Wechsel hat eine Bedeutung: Erinnerung als Aquarell, Tagtraum als Skizze, Höhepunkt für drei Sekunden als Manga.

Was einen Film gut macht
- Erste Einstellung: der Ort, lang genug zum Atmen (4 s). Dann die Figur in ihrer Welt, dann ihr Gesicht.
- Schneiden heißt weglassen. Dialoge halb so lang wie in einer Visual Novel, dafür Blicke und Pausen: * nah Mira, Mira traurig, 2 s
- Bewegung führt: Erst tut jemand etwas, dann redet er. Nie nur stehende Köpfe, spätestens alle vier Zeilen eine Geste, ein Weg oder ein leeres Bild.
- Die Fahrt gehört zum Gefühl: ran für Nähe, weg für Verlust, hand für Unruhe, kran für das Ende, still für Stille. Die meisten Bilder brauchen keine.
- Musik nicht durchlaufen lassen. Vor dem wichtigsten Satz „musik aus“, danach zwei Sekunden nichts.
- Verwandlung im Film: Anfang aus der Nähe (Hände, betrachten), dann die Stufen, dann eine ruhige Totale vor dem Spiegel. Zwischen den Stufen reden oder atmen lassen.
- Zeichnungen und Stürze wirken, weil sie selten sind.`;
