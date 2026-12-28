# Eiga Atelier (Windows)

Die große Ausgabe des Film-Studios: eigenes Programm, Modelle der zweiten Generation, echte Physik, gezeichnete Bilder („3D in 2D“) und ein eingebauter MCP-Server, über den Claude ganze Filme und Visual Novels baut. Die Web-Seite unter `docs/karada` läuft davon unabhängig weiter.

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `huelle/main.mjs` | Electron-Hauptprozess: Fenster, unsichtbarer Zeichner, Einstellungen, Verbindung zu Claude |
| `huelle/mcp.mjs` | Vermittler: Claude startet `Eiga.exe` damit als stdio-Server, er findet oder startet das Programm |
| `huelle/einrichten.nsi` | Installer (NSIS), nur für den angemeldeten Benutzer, mit Deinstallation |
| `../mcp/` | MCP-Server mit allen Werkzeugen (Geschichten, Figuren, Bilder, Filme, Studio) |
| `../../docs/karada/js/pro/` | alles, was nur das Programm kann (siehe unten) |
| `modell/` | Python-Werkstatt der neuen Modelle (Blender als Modul, MakeHuman-Grundnetz) |
| `schrift/` | Schriften für den Betrieb ohne Internet |
| `daten.tar.xz.*` | fertige Modelldaten, Vorschaubilder, Schriftdateien (geteilt, `cat daten.tar.xz.* \| tar xJ`) |
| `test/` | Fahrer für echte Tests: `ui.cjs` (Oberfläche), `mcp.cjs` (Claude-Seite) |

Module in `js/pro`: `fein` (Loop-Unterteilung zur Laufzeit), `stueck` (genähte Kleidung am Steuernetz), `stoff` (Stoff mit Eigenkollision), `kraft` (Festkörper und Stürze mit Rapier), `ultra` (Umgebungsverdeckung, Lichtstrahlen), `guete` (Bildstufen), `zeichner`/`zeichenwahl` („3D in 2D“), `drehbuch` (aus einer Geschichte wird ein Film), `filmwerk`/`befehle` (Werkzeuge für Claude), `pc` (Einstellungen), `abwicklung` (Texturen für den 3D-Export).

`globalThis.EIGA_PRO` schaltet die Zweige in den gemeinsamen Modulen. Im Web ist er `false`.

## Bauen

```
node pro/bau.mjs            # Seite und Hülle nach pro/app
node pro/paket.mjs setup    # Electron prüfen (SHA-256), Eiga.exe beschriften, Eiga-Setup.exe
```

Gebraucht werden Electron 45.8.2 (win32-x64) aus der offiziellen Veröffentlichung, `esbuild`, `resedit` und `nsis`. Die Pfade in den Skripten zeigen auf den Arbeitsordner und müssen angepasst werden.

## Herkunft und Lizenzen

- Körper: Grundnetz von MakeHuman (CC0), auf Skelett und Stil angepasst.
- Köpfe: VRoid-Beispielmodelle von pixiv (CC0), neu geformt, auf dem feinen Netz mit Lippen, Nase und Lidern ergänzt.
- Haare, Kleidung, Kulissen, Musik: eigene Arbeit.
- three.js (MIT), Rapier (Apache 2.0), MediaPipe (Apache 2.0), PeerJS (MIT), Electron (MIT), Schriften unter SIL OFL 1.1.

## Was geprüft ist

Unter Linux mit Software-Zeichnung: Oberfläche, alle MCP-Werkzeuge vom Kaltstart bis zum fertigen Video, lange Geschichten, 3D-Export (GLB in three.js, Avatar in three-vrm). Unter Wine: Hauptprozess, Installer und Deinstallation. **Nicht geprüft:** ein echter Windows-PC, echte Grafikkarten, die Verbindung zur Claude-App unter Windows und das AAC-Tonformat im Export.
