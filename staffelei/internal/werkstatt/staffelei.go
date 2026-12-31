// Package werkstatt verbindet Atelier, Oberfläche und Claude.
package werkstatt

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"

	"golang.org/x/image/draw"

	"staffelei/internal/atelier"
)

// Version der App.
const Version = "1.0.0"

// Einstellungen merkt sich die App zwischen den Starts.
type Einstellungen struct {
	Maler   int     `json:"maler"`   // Zahl der Agenten, die gleichzeitig malen
	Gang    string  `json:"gang"`    // flott, ausgewogen, gruendlich
	Seite   int     `json:"seite"`   // längste Seite neuer Leinwände
	Tempo   float64 `json:"tempo"`   // Tempo der Live-Ansicht
	Desktop bool    `json:"desktop"` // in Claude Desktop eintragen
	Claude  string  `json:"claude"`  // eigener Pfad zu Claude Code, sonst leer
}

// Eintrag ist eine Zeile im Gespräch.
type Eintrag struct {
	ID    int    `json:"id"`
	Art   string `json:"art"` // du, claude, schritt, fehler, hinweis
	Text  string `json:"text"`
	Maler string `json:"maler,omitempty"`
	Offen bool   `json:"offen,omitempty"` // läuft noch
	Zeit  int64  `json:"zeit"`
}

// Staffelei ist die laufende App.
type Staffelei struct {
	Daten   string // Ordner für Einstellungen und Bilder
	Bilder  string // Ordner für fertige Bilder
	Token   string
	Adresse string // http://127.0.0.1:Port

	// ZeigeFenster holt das Fenster nach vorn (vom Hauptprogramm gesetzt).
	ZeigeFenster func()

	werkzeuge []Werkzeug

	mu             sync.Mutex
	a              *atelier.Atelier
	kennung        string // Dateiname des Bilds in der Galerie
	sitzung        int
	einst          Einstellungen
	gespraech      []Eintrag
	letzteID       int
	letzterAuftrag string
	kunden         map[string]time.Time // verbundene MCP-Programme
	hoerer         map[chan ereignis]bool
	raster         map[string]chan rasterErgebnis
	standWecker    *time.Timer
	sicherWecker   *time.Timer
	sichern        sync.Mutex

	claude   *Runde
	log      *log.Logger
	logDatei *os.File
}

type ereignis struct {
	art   string
	daten any
}

type rasterErgebnis struct {
	im  *image.NRGBA
	err error
}

func zufall() string {
	var b [24]byte
	rand.Read(b[:])
	return base64.RawURLEncoding.EncodeToString(b[:])
}

// Neu richtet die App ein. Mit leerem Datenordner entsteht nur die
// Werkzeugliste (für die Brücke zu Claude Desktop).
func Neu(daten, bilder string) *Staffelei {
	s := &Staffelei{Daten: daten, Bilder: bilder, Token: zufall(), kunden: map[string]time.Time{}, hoerer: map[chan ereignis]bool{}, raster: map[string]chan rasterErgebnis{},
		einst: Einstellungen{Maler: 6, Gang: "ausgewogen", Seite: 1600, Tempo: 1, Desktop: true}, log: log.New(os.Stderr, "", log.LstdFlags)}
	s.baueWerkzeuge()
	s.claude = neueRunde(s)
	if daten == "" {
		return s
	}
	os.MkdirAll(filepath.Join(daten, "Bilder"), 0o700)
	if f, err := os.Create(filepath.Join(daten, "protokoll.txt")); err == nil {
		s.logDatei = f
		s.log.SetOutput(f)
	}
	if b, err := os.ReadFile(filepath.Join(daten, "einstellungen.json")); err == nil {
		json.Unmarshal(b, &s.einst)
	}
	s.einst.pruefe()
	return s
}

func (e *Einstellungen) pruefe() {
	e.Maler = min(max(e.Maler, 1), 16)
	if !slices.Contains([]string{"flott", "ausgewogen", "gruendlich"}, e.Gang) {
		e.Gang = "ausgewogen"
	}
	e.Seite = min(max(e.Seite, 800), 2800)
	e.Tempo = min(max(e.Tempo, 0.05), 50)
}

func (s *Staffelei) protokoll(f string, a ...any) { s.log.Printf(f, a...) }

// Einst liefert die Einstellungen.
func (s *Staffelei) Einst() Einstellungen {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.einst
}

func (s *Staffelei) setzeEinst(e Einstellungen) {
	e.pruefe()
	s.mu.Lock()
	s.einst = e
	a := s.a
	s.mu.Unlock()
	if a != nil {
		a.Anzeige.SetzeTempo(e.Tempo)
	}
	b, _ := json.MarshalIndent(e, "", "  ")
	if err := schreibeSicher(filepath.Join(s.Daten, "einstellungen.json"), b); err != nil {
		s.protokoll("Einstellungen: %v", err)
	}
	s.meldeStand()
}

// schreibeSicher ersetzt eine Datei in einem Zug.
func schreibeSicher(pfad string, b []byte) error {
	t := pfad + ".neu"
	if err := os.WriteFile(t, b, 0o600); err != nil {
		return err
	}
	if err := os.Rename(t, pfad); err != nil {
		os.Remove(t)
		return err
	}
	return nil
}

// Atelier liefert das geöffnete Bild oder nil.
func (s *Staffelei) Atelier() *atelier.Atelier {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.a
}

type extra struct {
	Gespraech []Eintrag `json:"gespraech"`
	Claude    string    `json:"claude"` // Sitzung zum Weiterreden
}

// oeffne setzt ein neues Atelier als aktuelles Bild ein.
func (s *Staffelei) oeffne(a *atelier.Atelier, kennung string, x extra) {
	s.claude.Beenden()
	s.SichereJetzt()
	s.mu.Lock()
	alt := s.a
	s.a, s.kennung = a, kennung
	s.sitzung++
	s.gespraech = x.Gespraech
	s.letzteID = 0
	for i := range s.gespraech {
		s.gespraech[i].Offen = false
		s.letzteID = max(s.letzteID, s.gespraech[i].ID)
	}
	s.letzterAuftrag = ""
	tempo := s.einst.Tempo
	s.mu.Unlock()
	s.claude.Weiter(x.Claude)
	a.Anzeige.SetzeTempo(tempo)
	a.Geaendert = func() { s.meldeStand(); s.planeSichern() }
	if alt != nil {
		alt.Anhalten()
		alt.Schliessen()
	}
	s.sende("neu", nil)
	s.meldeStand()
}

var unschoen = regexp.MustCompile(`[^\p{L}\p{N} ._()-]+`)

func dateiname(t string) string {
	t = strings.Trim(strings.TrimSpace(unschoen.ReplaceAllString(t, " ")), ".")
	if r := []rune(t); len(r) > 60 {
		t = strings.TrimSpace(string(r[:60]))
	}
	if t == "" {
		return "Bild"
	}
	return t
}

func neueKennung() string {
	return time.Now().Format("20060102-150405-") + strings.ToLower(zufall()[:4])
}

// NeuesBild legt eine Leinwand mit Vorlage an.
func (s *Staffelei) NeuesBild(im image.Image, titel string) error {
	b := im.Bounds()
	w, h := b.Dx(), b.Dy()
	if w < 8 || h < 8 {
		return errors.New("Das Bild ist zu klein")
	}
	lang := max(w, h)
	// Kleine Bilder bekommen eine etwas größere Leinwand, damit Striche Platz haben.
	ziel := min(max(lang, 1000), s.Einst().Seite)
	if max(w, h) > 12*min(w, h) {
		return errors.New("Das Bild ist extrem schmal, damit kann ich nichts anfangen")
	}
	if ziel != lang {
		f := float64(ziel) / float64(lang)
		n := image.NewRGBA(image.Rect(0, 0, max(8, int(float64(w)*f+0.5)), max(8, int(float64(h)*f+0.5))))
		draw.Draw(n, n.Bounds(), image.White, image.Point{}, draw.Src)
		draw.CatmullRom.Scale(n, n.Bounds(), im, b, draw.Over, nil)
		im = n
	}
	rgb, w, h := atelier.RGBAus(im)
	a := atelier.Neu(w, h, rgb)
	a.Titel = titel
	s.oeffne(a, neueKennung(), extra{})
	s.planeSichern()
	return nil
}

// LeereLeinwand legt eine Leinwand ohne Vorlage an.
func (s *Staffelei) LeereLeinwand(w, h int) error {
	if w < 64 || h < 64 || w > 4096 || h > 4096 {
		return errors.New("Die Leinwand braucht zwischen 64 und 4096 Pixel je Seite")
	}
	a := atelier.Neu(w, h, nil)
	a.Titel = "Freie Leinwand"
	s.oeffne(a, neueKennung(), extra{})
	return nil
}

// ---- Gespräch ----

func (s *Staffelei) schreibe(e Eintrag) int {
	s.mu.Lock()
	if e.ID == 0 {
		s.letzteID++
		e.ID = s.letzteID
		e.Zeit = time.Now().UnixMilli()
		s.gespraech = append(s.gespraech, e)
		if n := len(s.gespraech); n > 600 {
			s.gespraech = slices.Clone(s.gespraech[n-500:])
		}
	} else if i := slices.IndexFunc(s.gespraech, func(x Eintrag) bool { return x.ID == e.ID }); i >= 0 {
		e.Zeit = s.gespraech[i].Zeit
		s.gespraech[i] = e
	} else {
		s.mu.Unlock()
		return e.ID
	}
	s.mu.Unlock()
	s.sende("eintrag", e)
	return e.ID
}

// schritt zeigt einen Werkzeugaufruf im Gespräch, solange er läuft.
func (s *Staffelei) schritt(name string, roh json.RawMessage) func(error) {
	t, maler := beschreibeAufruf(name, roh)
	if t == "" || s.Daten == "" {
		return func(error) {}
	}
	e := Eintrag{Art: "schritt", Text: t, Maler: maler, Offen: true}
	e.ID = s.schreibe(e)
	return func(err error) {
		e.Offen = false
		if err != nil {
			e.Text += " – ging nicht"
		}
		s.schreibe(e)
	}
}

func beschreibeAufruf(name string, roh json.RawMessage) (string, string) {
	var p struct {
		Maler, Ansicht, Ebene, Name, Aktion string
		Ausschnitt                          []float64
		Ebenen                              []struct{ Name string }
		Auftraege                           []struct {
			Ebene, Maler string
			Detail       int
			Bereich      any
		}
	}
	json.Unmarshal(roh, &p)
	auf := func() string {
		if p.Ebene == "" {
			return ""
		}
		return " (" + p.Ebene + ")"
	}
	switch name {
	case "ansehen":
		switch {
		case len(p.Ausschnitt) > 0:
			return "schaut genau hin", p.Maler
		case p.Ansicht == "vorlage":
			return "studiert die Vorlage", p.Maler
		}
		return "tritt einen Schritt zurück und vergleicht", p.Maler
	case "ebene_anlegen":
		var l []string
		for _, e := range p.Ebenen {
			l = append(l, e.Name)
		}
		return "schneidet Schablonen: " + strings.Join(l, ", "), p.Maler
	case "malen":
		var l []string
		detail := 0
		for i, q := range p.Auftraege {
			n := q.Ebene
			if n == "" {
				n = "alles"
				if q.Bereich != nil {
					n = "einen Ausschnitt"
				}
			}
			if !slices.Contains(l, n) {
				l = append(l, n)
			}
			switch {
			case q.Maler == "" || p.Maler == q.Maler:
			case p.Maler == "" && i == 0:
				p.Maler = q.Maler
			default: // mehrere Maler auf einmal: Die Leitung verteilt
				p.Maler = "Claude"
			}
			detail = max(detail, q.Detail)
		}
		wie := "malt "
		switch {
		case detail >= 9:
			wie = "malt haarfein "
		case detail >= 1 && detail <= 3:
			wie = "untermalt "
		}
		if len(l) > 6 {
			l = append(l[:5], fmt.Sprintf("und %d weitere", len(l)-5))
		}
		return wie + strings.Join(l, ", "), p.Maler
	case "entwurf":
		return "entwirft und malt „" + p.Name + "“", p.Maler
	case "striche":
		return "setzt Striche von Hand" + auf(), p.Maler
	case "bearbeiten":
		t := map[string]string{"umfaerben": "färbt um", "bewegen": "verschiebt", "verformen": "zieht in Form", "entfernen": "lässt verschwinden",
			"loeschen": "löscht", "retuschieren": "retuschiert", "weichzeichnen": "zeichnet weich", "verdoppeln": "verdoppelt", "setzen": "ordnet", "zurueck": "macht einen Schritt rückgängig"}[p.Aktion]
		if t == "" {
			t = "bearbeitet"
		}
		return t + auf(), p.Maler
	}
	return "", p.Maler
}

func (s *Staffelei) mcpVerbunden(name string) {
	if name == "" {
		return
	}
	s.mu.Lock()
	s.kunden[name] = time.Now()
	s.mu.Unlock()
	s.meldeStand()
}

// ---- Ereignisse an die Oberfläche ----

func (s *Staffelei) hoere() (chan ereignis, func()) {
	c := make(chan ereignis, 256)
	s.mu.Lock()
	s.hoerer[c] = true
	s.mu.Unlock()
	return c, func() {
		s.mu.Lock()
		if s.hoerer[c] {
			delete(s.hoerer, c)
			close(c)
		}
		s.mu.Unlock()
	}
}

func (s *Staffelei) sende(art string, daten any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for c := range s.hoerer {
		select {
		case c <- ereignis{art, daten}:
		default: // Oberfläche hängt: Verbindung trennen, sie holt sich dann alles neu
			delete(s.hoerer, c)
			close(c)
		}
	}
}

// meldeStand schickt den Zustand gebündelt, höchstens etwa zehnmal je Sekunde.
func (s *Staffelei) meldeStand() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.standWecker == nil && s.Daten != "" {
		s.standWecker = time.AfterFunc(90*time.Millisecond, func() {
			s.mu.Lock()
			s.standWecker = nil
			s.mu.Unlock()
			s.sende("stand", s.stand())
		})
	}
}

func (s *Staffelei) stand() map[string]any {
	s.mu.Lock()
	a := s.a
	m := map[string]any{"sitzung": s.sitzung, "einstellungen": s.einst, "version": Version, "windows": runtime.GOOS == "windows"}
	kunden := []string{}
	for k, t := range s.kunden {
		if time.Since(t) < 10*time.Minute {
			kunden = append(kunden, k)
		}
	}
	slices.Sort(kunden)
	m["kunden"] = kunden
	s.mu.Unlock()
	m["claude"] = s.claude.Stand()
	if a != nil {
		schritte, pos := a.Verlauf()
		b := map[string]any{"w": a.W, "h": a.H, "titel": a.Titel, "vorlage": a.Vorlage != nil, "ebenen": a.Uebersicht(), "maler": a.MalerListe(), "tafel": atelier.Tafel,
			"verlauf": schritte, "stelle": pos, "veraendert": a.Veraendert()}
		m["bild"] = b
	}
	return m
}

// ---- Rasterung von Entwürfen ----

// rastere lässt die Oberfläche einen SVG-Entwurf rendern. Er dient nur als
// Ziel; auf die Leinwand kommt er als Pinselstriche.
func (s *Staffelei) rastere(ctx context.Context, svg string, w, h int) (*image.NRGBA, error) {
	id := zufall()
	c := make(chan rasterErgebnis, 1)
	s.mu.Lock()
	s.raster[id] = c
	n := len(s.hoerer)
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		delete(s.raster, id)
		s.mu.Unlock()
	}()
	if n == 0 {
		return nil, errors.New("Das Fenster der App ist nicht offen")
	}
	s.sende("raster", map[string]any{"id": id, "svg": svg, "w": w, "h": h})
	select {
	case r := <-c:
		return r.im, r.err
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-time.After(25 * time.Second):
		return nil, errors.New("Die App hat den Entwurf nicht rechtzeitig gezeichnet")
	}
}

// ---- Sichern ----

func (s *Staffelei) planeSichern() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.Daten == "" {
		return
	}
	if s.sicherWecker != nil {
		s.sicherWecker.Stop()
	}
	s.sicherWecker = time.AfterFunc(4*time.Second, s.SichereJetzt)
}

// SichereJetzt legt das aktuelle Bild in der Galerie ab.
func (s *Staffelei) SichereJetzt() {
	s.sichern.Lock()
	defer s.sichern.Unlock()
	sitzung := s.claude.Sitzung()
	s.mu.Lock()
	a, k := s.a, s.kennung
	x := extra{Gespraech: slices.Clone(s.gespraech), Claude: sitzung}
	if s.sicherWecker != nil {
		s.sicherWecker.Stop()
		s.sicherWecker = nil
	}
	s.mu.Unlock()
	if a == nil || s.Daten == "" {
		return
	}
	n := 0
	for _, e := range a.Uebersicht() {
		n += e.Striche
	}
	if n == 0 {
		return // noch nichts gemalt
	}
	if err := s.sichereNach(a, filepath.Join(s.Daten, "Bilder", k), x); err != nil {
		s.protokoll("Sichern: %v", err)
	}
}
