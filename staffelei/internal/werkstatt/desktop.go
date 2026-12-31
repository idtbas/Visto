package werkstatt

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
)

// desktopOrdner liefert die Einstellungsordner von Claude Desktop, die es auf
// diesem Rechner gibt (klassische Installation und Store-Paket).
func desktopOrdner() []string {
	var kandidaten []string
	switch runtime.GOOS {
	case "windows":
		kandidaten = append(kandidaten, filepath.Join(os.Getenv("APPDATA"), "Claude"))
		m, _ := filepath.Glob(filepath.Join(os.Getenv("LOCALAPPDATA"), "Packages", "Claude_*", "LocalCache", "Roaming", "Claude"))
		kandidaten = append(kandidaten, m...)
	default:
		if d, err := os.UserConfigDir(); err == nil {
			kandidaten = append(kandidaten, filepath.Join(d, "Claude"))
		}
	}
	var da []string
	for _, d := range kandidaten {
		if i, err := os.Stat(d); err == nil && i.IsDir() {
			da = append(da, d)
		}
	}
	return da
}

// trageEin ergänzt oder entfernt nur den eigenen Eintrag „staffelei“ in der
// Einstellungsdatei von Claude Desktop. Alles andere bleibt, wie es ist.
func trageEin(datei, exe string, an bool) (geaendert bool, err error) {
	alt, err := os.ReadFile(datei)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return false, err
	}
	bom := []byte{0xef, 0xbb, 0xbf}
	inhalt := map[string]json.RawMessage{}
	if t := bytes.TrimSpace(bytes.TrimPrefix(alt, bom)); len(t) > 0 {
		if err := json.Unmarshal(t, &inhalt); err != nil {
			return false, errors.New("Die Einstellungsdatei von Claude Desktop ist kein gültiges JSON, ich lasse sie in Ruhe")
		}
	}
	server := map[string]json.RawMessage{}
	if r, ok := inhalt["mcpServers"]; ok {
		if err := json.Unmarshal(r, &server); err != nil {
			return false, errors.New("Der Abschnitt mcpServers ist unlesbar, ich lasse ihn in Ruhe")
		}
	}
	if an {
		soll, _ := json.Marshal(map[string]any{"command": exe, "args": []string{"mcp"}})
		var ist bytes.Buffer
		if json.Compact(&ist, server["staffelei"]) == nil {
			var a, b any
			json.Unmarshal(ist.Bytes(), &a)
			json.Unmarshal(soll, &b)
			x, _ := json.Marshal(a)
			y, _ := json.Marshal(b)
			if bytes.Equal(x, y) {
				return false, nil
			}
		}
		server["staffelei"] = soll
	} else {
		if _, da := server["staffelei"]; !da {
			return false, nil
		}
		delete(server, "staffelei")
	}
	if inhalt["mcpServers"], err = json.Marshal(server); err != nil {
		return false, err
	}
	neu, err := json.MarshalIndent(inhalt, "", "  ")
	if err != nil {
		return false, err
	}
	if len(alt) > 0 {
		sicher := datei + ".vor-staffelei"
		if _, err := os.Stat(sicher); errors.Is(err, os.ErrNotExist) {
			if err := os.WriteFile(sicher, alt, 0o600); err != nil {
				return false, err
			}
		}
	}
	return true, schreibeSicher(datei, neu)
}

// VerbindeDesktop hält den Eintrag in Claude Desktop aktuell.
func (s *Staffelei) VerbindeDesktop() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	an := s.Einst().Desktop
	ordner := desktopOrdner()
	hinweis, drin := "", false
	for _, d := range ordner {
		g, e := trageEin(filepath.Join(d, "claude_desktop_config.json"), exe, an)
		if e != nil {
			err = e
			hinweis = e.Error()
			continue
		}
		drin = an
		if g && an {
			hinweis = "Neu eingetragen. Claude Desktop einmal ganz beenden und neu starten, dann kennt es Staffelei."
		}
	}
	r := s.claude
	r.mu.Lock()
	r.desktop, r.eintrag = len(ordner) > 0, drin
	if hinweis != "" || !drin {
		r.desktopT = hinweis
	}
	r.mu.Unlock()
	s.meldeStand()
	return err
}
