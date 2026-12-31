# Staffelei

Windows-App, in der Claude ein Bild mit Pinselstrichen nachmalt, während man zusieht. Danach lässt es sich im Gespräch oder von Hand verändern.

## Starten

1. `Staffelei.exe` öffnen. Es gibt keine Installation. Weil die Datei nicht signiert ist, warnt Windows beim ersten Mal: „Weitere Informationen“, dann „Trotzdem ausführen“.
2. Die App sucht Claude Code auf dem PC und verbindet sich. Fehlt es, richtet ein Knopf es ein; danach meldet man sich einmal mit dem Claude-Konto an (Pro, Max, Team, Enterprise oder Console).
3. Bild hineinziehen, einfügen (Strg+V) oder auswählen, dazuschreiben, was Claude machen soll, „Nachmalen“.

Ist Claude Desktop installiert, trägt sich Staffelei dort ebenfalls als MCP-Server ein (abschaltbar in den Einstellungen; vorher wird eine Sicherung der Datei angelegt).

## Was dabei passiert

- Claude sieht sich die Vorlage an, schneidet Schablonen für die wichtigen Teile und holt bis zu 16 Maler dazu. Jeder ist ein eigener Agent mit eigenem Pinsel, Namen und Farbe.
- Auf die Leinwand kommen ausschließlich Pinselstriche: Bahn, Breite, Farbverlauf, Weichheit, Deckkraft. Kein Pixel der Vorlage wird kopiert. Gesichert wird nur die Strichliste, und aus ihr entsteht beim Öffnen wieder genau dasselbe Bild.
- Die Maler sagen, wo wie genau gemalt wird. Die einzelnen Striche setzt die Pinsel-Engine in Go: Sie misst an der Vorlage, wo die Leinwand noch abweicht, und passt Lage und Farbe jedes Strichs an.
- Neues (Hut, Brille, Hintergrund) entwirft Claude als Zeichnung, die ebenfalls mit Strichen gemalt wird.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `internal/pinsel` | Striche zeichnen und anpassen |
| `internal/schablone` | Umrisse und Ausschneiden |
| `internal/atelier` | Ebenen, Verlauf, Bearbeiten, Live-Anzeige, Speichern |
| `internal/werkstatt` | MCP-Server, Werkzeuge, Verbindung zu Claude, Oberfläche |
| `fenster_windows.go` | Fenster mit WebView2 |
| `pruefung` | Prüfung der fertigen exe auf Windows (läuft in GitHub Actions) |

Werkzeuge für Claude: `status`, `ansehen`, `ebene_anlegen`, `malen`, `entwurf`, `striche`, `bearbeiten`.

Bauen (auch unter Linux oder macOS):

```
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -buildvcs=false -ldflags "-s -w -H windowsgui" -o Staffelei.exe .
go test ./...
```

Daten liegen in `%LOCALAPPDATA%\Staffelei`, fertige Bilder und Videos in `Bilder\Staffelei`. Die App hört nur auf `127.0.0.1` und verlangt ein zufälliges Kennwort je Start.
