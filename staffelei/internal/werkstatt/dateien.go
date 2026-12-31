package werkstatt

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"staffelei/internal/atelier"
)

func (s *Staffelei) sichereNach(a *atelier.Atelier, stamm string, x extra) error {
	var b bytes.Buffer
	if err := a.Speichere(&b, x); err != nil {
		return err
	}
	if err := schreibeSicher(stamm+".staffelei", b.Bytes()); err != nil {
		return err
	}
	var v bytes.Buffer
	jpeg.Encode(&v, a.Vorschau(420), &jpeg.Options{Quality: 84})
	if err := schreibeSicher(stamm+".jpg", v.Bytes()); err != nil {
		return err
	}
	t, _ := json.Marshal(map[string]any{"titel": a.Titel, "w": a.W, "h": a.H})
	return schreibeSicher(stamm+".json", t)
}

// Galeriebild ist ein gespeichertes Bild.
type Galeriebild struct {
	Kennung string `json:"kennung"`
	Titel   string `json:"titel"`
	W       int    `json:"w"`
	H       int    `json:"h"`
	Zeit    int64  `json:"zeit"`
}

var kennungOK = regexp.MustCompile(`^[0-9A-Za-z_-]{8,40}$`)

func (s *Staffelei) galerie() []Galeriebild {
	l := []Galeriebild{}
	dateien, _ := filepath.Glob(filepath.Join(s.Daten, "Bilder", "*.staffelei"))
	for _, d := range dateien {
		k := strings.TrimSuffix(filepath.Base(d), ".staffelei")
		i, err := os.Stat(d)
		if err != nil || !kennungOK.MatchString(k) {
			continue
		}
		g := Galeriebild{Kennung: k, Zeit: i.ModTime().UnixMilli()}
		if b, err := os.ReadFile(strings.TrimSuffix(d, ".staffelei") + ".json"); err == nil {
			json.Unmarshal(b, &g)
		}
		l = append(l, g)
	}
	sort.Slice(l, func(i, j int) bool { return l[i].Zeit > l[j].Zeit })
	return l
}

func (s *Staffelei) galerieOeffnen(k string) error {
	if !kennungOK.MatchString(k) {
		return errors.New("Unbekanntes Bild")
	}
	s.SichereJetzt()
	b, err := os.ReadFile(filepath.Join(s.Daten, "Bilder", k+".staffelei"))
	if err != nil {
		return errors.New("Das Bild ist nicht mehr da")
	}
	a, roh, err := atelier.Oeffne(b)
	if err != nil {
		return err
	}
	var x extra
	json.Unmarshal(roh, &x)
	s.oeffne(a, k, x)
	return nil
}

func (s *Staffelei) galerieLoeschen(k string) error {
	if !kennungOK.MatchString(k) {
		return errors.New("Unbekanntes Bild")
	}
	s.mu.Lock()
	offen := s.a != nil && s.kennung == k
	s.mu.Unlock()
	if offen {
		return errors.New("Dieses Bild ist gerade offen")
	}
	for _, e := range []string{".staffelei", ".jpg", ".json"} {
		os.Remove(filepath.Join(s.Daten, "Bilder", k+e))
	}
	return nil
}

// ablage schreibt eine fertige Datei in den Bilderordner, ohne etwas zu
// überschreiben, und liefert den Pfad.
func (s *Staffelei) ablage(name, endung string, inhalt []byte) (string, error) {
	if err := os.MkdirAll(s.Bilder, 0o755); err != nil {
		return "", err
	}
	name = dateiname(name)
	for i := 1; i < 1000; i++ {
		n := name + endung
		if i > 1 {
			n = fmt.Sprintf("%s %d%s", name, i, endung)
		}
		p := filepath.Join(s.Bilder, n)
		f, err := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return "", err
		}
		_, err = f.Write(inhalt)
		if e := f.Close(); err == nil {
			err = e
		}
		return p, err
	}
	return "", errors.New("Kein freier Dateiname")
}

func (s *Staffelei) exportiere() (string, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return "", err
	}
	var b bytes.Buffer
	if err := png.Encode(&b, a.Fertigbild()); err != nil {
		return "", err
	}
	return s.ablage(a.Titel+" gemalt", ".png", b.Bytes())
}
