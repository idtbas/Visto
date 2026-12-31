package atelier

import (
	"errors"
	"fmt"
	"image"
	"math"
	"runtime"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"staffelei/internal/pinsel"
	"staffelei/internal/schablone"
)

// Rand, den eine Ebene über ihre Schablone hinaus malt, damit an den Kanten
// nichts durchscheint.
const ueberstand = 10

// Papier ist der Grundton der leeren Leinwand.
var Papier = [4]uint8{247, 244, 238, 255}

// Maler ist jemand, der mitmalt: ein Claude-Agent oder die Person am Rechner.
type Maler struct {
	Nr      uint8     `json:"nr"`
	Name    string    `json:"name"`
	Aufgabe string    `json:"aufgabe"`
	Striche int64     `json:"striche"`
	Zuletzt time.Time `json:"-"`
	Malt    int       `json:"malt"` // laufende Aufträge
}

// Atelier ist ein Bild in Arbeit.
type Atelier struct {
	mu      sync.RWMutex // Aufbau: Ebenenliste, Verlauf
	W, H    int
	Vorlage []uint8 // RGB; wird nur angeschaut
	Titel   string
	Ebenen  []*Ebene // unten → oben
	naechst int

	verlauf []stand
	pos     int

	malerMu sync.Mutex
	maler   []*Maler

	platz      chan struct{}
	stopp      atomic.Int64 // erhöht sich beim Anhalten; Aufträge vergleichen
	Anzeige    *Anzeige
	Geaendert  func() // meldet Änderungen am Aufbau (Ebenen, Maler, Verlauf)
	same       atomic.Int64
	epoche     atomic.Int64 // steigt beim Zurücknehmen
	veraendert atomic.Bool  // Bild weicht absichtlich von der Vorlage ab
}

// Neu legt ein Atelier mit leerer Leinwand an. vorlage darf nil sein.
func Neu(w, h int, vorlage []uint8) *Atelier {
	a := &Atelier{W: w, H: h, Vorlage: vorlage, naechst: 1, platz: make(chan struct{}, max(1, runtime.GOMAXPROCS(0)))}
	a.Anzeige = neueAnzeige(a)
	e := &Ebene{Name: "Leinwand", Art: ArtFrei, W: w, H: h, Sichtbar: true, Deckkraft: 1, Grund: Papier}
	if vorlage != nil {
		e.Art, e.Ziel = ArtVorlage, vorlage
	}
	e.buf = neuerPuffer(w, h, e.Grund)
	a.mu.Lock()
	a.fuegeEin(e, -1)
	a.merkeOhneSperre("Leere Leinwand", "")
	a.mu.Unlock()
	a.Anzeige.wecke()
	return a
}

// Schliessen beendet die Live-Anzeige.
func (a *Atelier) Schliessen() {
	a.Anhalten()
	a.Anzeige.schliesse()
}

// Anhalten bricht alle laufenden Malaufträge ab.
func (a *Atelier) Anhalten() { a.stopp.Add(1) }

func (a *Atelier) melde() {
	if a.Geaendert != nil {
		a.Geaendert()
	}
}

func (a *Atelier) fuegeEin(e *Ebene, ueber int) {
	e.ID = a.naechst
	a.naechst++
	if ueber < 0 || ueber >= len(a.Ebenen) {
		a.Ebenen = append(a.Ebenen, e)
	} else {
		a.Ebenen = slices.Insert(a.Ebenen, ueber, e)
	}
}

// Finde sucht eine Ebene nach Name oder Nummer.
func (a *Atelier) Finde(name string) (*Ebene, error) {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.finde(name)
}

func (a *Atelier) finde(name string) (*Ebene, error) {
	n := strings.TrimSpace(name)
	var da []string
	for _, e := range a.Ebenen {
		if strings.EqualFold(e.Name, n) || fmt.Sprint(e.ID) == n || "#"+fmt.Sprint(e.ID) == n {
			return e, nil
		}
		da = append(da, e.Name)
	}
	return nil, fmt.Errorf("Ebene %q gibt es nicht. Vorhanden: %s", name, strings.Join(da, ", "))
}

func (a *Atelier) index(e *Ebene) int { return slices.Index(a.Ebenen, e) }

// MalerNr liefert die Nummer eines Malers und legt ihn bei Bedarf an.
func (a *Atelier) MalerNr(name string) uint8 {
	name = strings.TrimSpace(name)
	if name == "" {
		name = "Claude"
	}
	if r := []rune(name); len(r) > 28 {
		name = string(r[:28])
	}
	a.malerMu.Lock()
	defer a.malerMu.Unlock()
	for _, m := range a.maler {
		if strings.EqualFold(m.Name, name) {
			return m.Nr
		}
	}
	if len(a.maler) >= 250 {
		return 249
	}
	m := &Maler{Nr: uint8(len(a.maler)), Name: name}
	a.maler = append(a.maler, m)
	return m.Nr
}

// MalerListe liefert eine Kopie aller Maler.
func (a *Atelier) MalerListe() []Maler {
	a.malerMu.Lock()
	defer a.malerMu.Unlock()
	l := make([]Maler, len(a.maler))
	for i, m := range a.maler {
		l[i] = *m
	}
	return l
}

func (a *Atelier) beschaeftigt() bool {
	a.malerMu.Lock()
	defer a.malerMu.Unlock()
	return slices.ContainsFunc(a.maler, func(m *Maler) bool { return m.Malt > 0 })
}

func (a *Atelier) malt(nr uint8, aufgabe string, d int, striche int) {
	a.malerMu.Lock()
	if int(nr) < len(a.maler) {
		m := a.maler[nr]
		m.Malt += d
		m.Striche += int64(striche)
		m.Zuletzt = time.Now()
		if aufgabe != "" {
			m.Aufgabe = aufgabe
		}
	}
	a.malerMu.Unlock()
}

// NeueEbene schneidet mit einer Schablone einen Teil der Vorlage heraus und
// übernimmt die Striche, die dort schon liegen.
func (a *Atelier) NeueEbene(name string, umriss []schablone.Polygon, anlegen bool, feder float32, maler string) (*Ebene, error) {
	if a.Vorlage == nil {
		return nil, errors.New("Es gibt keine Vorlage; lege stattdessen eine freie Ebene an")
	}
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, errors.New("Die Ebene braucht einen Namen")
	}
	if len(umriss) == 0 {
		return nil, errors.New("Der Umriss fehlt")
	}
	for i, p := range umriss {
		if len(p) < 3 {
			return nil, fmt.Errorf("Umriss %d hat weniger als 3 Punkte", i+1)
		}
	}
	if _, err := a.Finde(name); err == nil {
		return nil, fmt.Errorf("Ebene %q gibt es schon", name)
	}
	if anlegen {
		x0, y0, x1, y1 := schablone.Rahmen(umriss)
		band := min(max(float32(math.Hypot(float64(x1-x0), float64(y1-y0)))*0.035, 3), 28)
		umriss = schablone.Anlegen(a.vorlageF(), a.W, a.H, umriss, band, nil)
	}
	x0, y0, x1, y1 := schablone.Rahmen(umriss)
	r := pinsel.Rahmen{X0: int(x0) - ueberstand, Y0: int(y0) - ueberstand, X1: int(x1) + ueberstand + 1, Y1: int(y1) + ueberstand + 1}.Schnitt(pinsel.Rahmen{X0: 0, Y0: 0, X1: a.W, Y1: a.H})
	if r.X1-r.X0 < 4 || r.Y1-r.Y0 < 4 {
		return nil, errors.New("Der Umriss liegt außerhalb des Bildes oder ist zu klein")
	}
	e := &Ebene{Name: name, Art: ArtVorlage, X: r.X0, Y: r.Y0, W: r.X1 - r.X0, H: r.Y1 - r.Y0, Sichtbar: true, Deckkraft: 1}
	e.Maske = maskeAusPolygonen(umriss, e.X, e.Y, e.W, e.H, max(feder, 0.7))
	e.Ziel = make([]uint8, e.W*e.H*3)
	for y := 0; y < e.H; y++ {
		copy(e.Ziel[y*e.W*3:(y+1)*e.W*3], a.Vorlage[((y+e.Y)*a.W+e.X)*3:])
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	// Was darunter schon gemalt ist, übernimmt die neue Ebene Strich für Strich.
	unten := a.Ebenen[0]
	e.Grund = unten.Grund
	if e.Grund[3] == 0 {
		e.Grund = Papier
	}
	unten.mu.Lock()
	alt := unten.Striche
	ux, uy := unten.X, unten.Y
	unten.mu.Unlock()
	for i := range alt {
		if alt[i].Rahmen(unten.W, unten.H).Schnitt(pinsel.Rahmen{X0: e.X - ux, Y0: e.Y - uy, X1: e.X - ux + e.W, Y1: e.Y - uy + e.H}).Leer() {
			continue
		}
		s := alt[i]
		s.Schiebe(ux-e.X, uy-e.Y)
		e.Striche = append(e.Striche, s)
	}
	e.stricheAlt = len(e.Striche)
	e.neuMalen()
	a.fuegeEin(e, -1)
	a.merkeOhneSperre("Ebene „"+name+"“", maler)
	go a.melde()
	return e, nil
}

func (a *Atelier) vorlageF() []float32 {
	f := make([]float32, len(a.Vorlage))
	for i, v := range a.Vorlage {
		f[i] = float32(v) / 255
	}
	return f
}

// NeueFreie legt eine durchsichtige Ebene für freie Striche an.
func (a *Atelier) NeueFreie(name string) (*Ebene, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if e, err := a.finde(name); err == nil {
		return e, nil
	}
	e := &Ebene{Name: strings.TrimSpace(name), Art: ArtFrei, W: a.W, H: a.H, Sichtbar: true, Deckkraft: 1}
	if e.Name == "" {
		return nil, errors.New("Die Ebene braucht einen Namen")
	}
	e.buf = neuerPuffer(e.W, e.H, e.Grund)
	a.fuegeEin(e, -1)
	// Kein eigener Schritt im Verlauf: Gleich folgen die ersten Striche, und
	// beides wird zusammen zurückgenommen.
	go a.melde()
	return e, nil
}

// NeuerEntwurf legt eine Ebene an, die eine von Claude entworfene Zeichnung als
// Ziel hat. Der Entwurf selbst erscheint nicht auf der Leinwand, er wird gemalt.
func (a *Atelier) NeuerEntwurf(name string, bild *image.NRGBA, x, y int, maler string, ueber string) (*Ebene, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, errors.New("Die Ebene braucht einen Namen")
	}
	// auf den sichtbaren Teil zuschneiden
	b := bild.Bounds()
	var r pinsel.Rahmen
	for v := b.Min.Y; v < b.Max.Y; v++ {
		for u := b.Min.X; u < b.Max.X; u++ {
			if bild.Pix[bild.PixOffset(u, v)+3] > 2 {
				r = r.Dazu(pinsel.Rahmen{X0: u - b.Min.X, Y0: v - b.Min.Y, X1: u - b.Min.X + 1, Y1: v - b.Min.Y + 1})
			}
		}
	}
	if r.Leer() {
		return nil, errors.New("Der Entwurf ist leer: Es war nichts zu sehen. Stimmen viewBox und Koordinaten?")
	}
	r = pinsel.Rahmen{X0: r.X0 - 2, Y0: r.Y0 - 2, X1: r.X1 + 2, Y1: r.Y1 + 2}.Schnitt(pinsel.Rahmen{X0: 0, Y0: 0, X1: b.Dx(), Y1: b.Dy()})
	e := &Ebene{Name: name, Art: ArtEntwurf, X: x + r.X0, Y: y + r.Y0, W: r.X1 - r.X0, H: r.Y1 - r.Y0, Sichtbar: true, Deckkraft: 1, ZielEigen: true}
	e.Maske = make([]uint8, e.W*e.H)
	e.Ziel = make([]uint8, e.W*e.H*3)
	var su [4]float64
	for v := 0; v < e.H; v++ {
		for u := 0; u < e.W; u++ {
			p := bild.Pix[bild.PixOffset(b.Min.X+r.X0+u, b.Min.Y+r.Y0+v):]
			i := v*e.W + u
			e.Maske[i] = p[3]
			copy(e.Ziel[i*3:i*3+3], p[:3])
			for k := 0; k < 3; k++ {
				su[k] += float64(p[k]) * float64(p[3])
			}
			su[3] += float64(p[3])
		}
	}
	// Durchsichtige Stellen haben keine Farbe: Farbe vom Rand nach außen ziehen
	zieheFarbe(e.Ziel, e.Maske, e.W, e.H)
	// Auch der Grundton kommt mit dem Pinsel auf die Ebene.
	e.Striche = grundierung(e.W, e.H, [3]float32{float32(su[0] / su[3] / 255), float32(su[1] / su[3] / 255), float32(su[2] / su[3] / 255)}, a.MalerNr(maler))
	e.buf = neuerPuffer(e.W, e.H, e.Grund)
	maleAlle(e.buf, e.W, e.H, e.Striche)
	a.mu.Lock()
	defer a.mu.Unlock()
	if alt, err := a.finde(name); err == nil {
		// gleicher Name: der neue Entwurf ersetzt den alten an derselben Stelle
		if alt.Art != ArtEntwurf {
			return nil, fmt.Errorf("Ebene %q gibt es schon und sie ist kein Entwurf", name)
		}
		i := a.index(alt)
		e.ID = alt.ID
		alt.stilllegen()
		a.Ebenen[i] = e
	} else {
		pos := -1
		if ueber != "" {
			u, err := a.finde(ueber)
			if err != nil {
				return nil, err
			}
			pos = a.index(u) + 1
		}
		a.fuegeEin(e, pos)
	}
	a.veraendert.Store(true)
	a.merkeOhneSperre("Entwurf „"+name+"“", maler)
	go a.melde()
	return e, nil
}

// grundierung bedeckt eine Fläche lückenlos mit breiten, deckenden Bahnen.
func grundierung(w, h int, farbe [3]float32, maler uint8) []pinsel.Strich {
	r := min(max(float32(min(w, h))/8, 4), 60)
	bahnen := int(float32(h)/(1.4*r)) + 1
	st := make([]pinsel.Strich, bahnen)
	for i := range st {
		y := (float32(i) + 0.5) * float32(h) / float32(bahnen)
		f := pinsel.Form{N: 2, R0: r, R1: r, Deck: 1}
		f.P[0], f.P[1] = [2]float32{0, y}, [2]float32{float32(w), y}
		if i%2 == 1 { // hin und her
			f.P[0], f.P[1] = f.P[1], f.P[0]
		}
		st[i] = pinsel.Neu(&f, farbe, farbe, maler)
	}
	return st
}

func (e *Ebene) stilllegen() {
	e.mu.Lock()
	e.weg = true
	e.mu.Unlock()
}

func zieheFarbe(ziel, maske []uint8, w, h int) {
	da := make([]bool, w*h)
	var rand []int
	for i := range da {
		if maske[i] >= 8 {
			da[i] = true
			rand = append(rand, i)
		}
	}
	for k := 0; k < len(rand); k++ {
		p := rand[k]
		x, y := p%w, p/w
		for _, d := range [4][2]int{{1, 0}, {0, 1}, {-1, 0}, {0, -1}} {
			u, v := x+d[0], y+d[1]
			if u < 0 || v < 0 || u >= w || v >= h || da[v*w+u] {
				continue
			}
			j := v*w + u
			da[j] = true
			copy(ziel[j*3:j*3+3], ziel[p*3:p*3+3])
			rand = append(rand, j)
		}
	}
}

// verdeckt liefert je Pixel der Ebene, ob dort eine deckende Ebene darüber liegt.
func (a *Atelier) verdeckt(e *Ebene) []bool {
	v := make([]bool, e.W*e.H)
	a.mu.RLock()
	defer a.mu.RUnlock()
	i := a.index(e)
	if i < 0 {
		return v
	}
	for _, o := range a.Ebenen[i+1:] {
		if !o.Sichtbar || o.Deckkraft < 1 || o.Maske == nil || o.Art == ArtFrei {
			continue
		}
		s := o.rahmen().Schnitt(e.rahmen())
		if s.Leer() {
			continue
		}
		f := make([]float32, o.W*o.H)
		for k, m := range o.Maske {
			if m >= 250 {
				f[k] = 1
			}
		}
		tief := schablone.Abstand(f, o.W, o.H, false)
		for y := s.Y0; y < s.Y1; y++ {
			for x := s.X0; x < s.X1; x++ {
				if tief[(y-o.Y)*o.W+x-o.X] > ueberstand-3 {
					v[(y-e.Y)*e.W+x-e.X] = true
				}
			}
		}
	}
	return v
}

// Genauigkeit übersetzt die Stufe 1..10 in Pinsel und Sorgfalt.
func Genauigkeit(stufe int) (fein, toleranz float32, runden int) {
	switch {
	case stufe <= 1:
		return 14, 0.07, 1
	case stufe == 2:
		return 8, 0.055, 1
	case stufe == 3:
		return 5, 0.045, 1
	case stufe == 4:
		return 3.2, 0.036, 1
	case stufe == 5:
		return 2.2, 0.03, 1
	case stufe == 6:
		return 1.5, 0.025, 2
	case stufe == 7:
		return 1.1, 0.02, 2
	case stufe == 8:
		return 0.8, 0.015, 3
	case stufe == 9:
		return 0.6, 0.011, 3
	default:
		return 0.5, 0.006, 4
	}
}

// Bericht fasst zusammen, was ein Malauftrag gebracht hat.
type Bericht struct {
	Striche     int
	Dauer       time.Duration
	Vorher      pinsel.Guete
	Nachher     pinsel.Guete
	Schwach     []Stelle
	Abgebrochen bool
}

// Stelle ist ein Bereich mit noch sichtbarer Abweichung.
type Stelle struct {
	R      pinsel.Rahmen
	Fehler float64 // mittlere Abweichung 0..255
}

// Male lässt einen Maler einen Bereich einer Ebene malen, bis sie dort so nah
// am Ziel ist, wie die Stufe verlangt.
func (a *Atelier) Male(e *Ebene, bereich []schablone.Polygon, stufe int, maler, aufgabe string, abbruch func() bool) (Bericht, error) {
	if e.Ziel == nil {
		return Bericht{}, fmt.Errorf("Ebene %q hat kein Ziel zum Hinmalen. Für freie Ebenen gibt es Striche", e.Name)
	}
	nr := a.MalerNr(maler)
	if aufgabe == "" {
		aufgabe = e.Name
	}
	a.malt(nr, aufgabe, 1, 0)
	go a.melde()
	defer func() { a.malt(nr, "", -1, 0); a.melde(); a.Anzeige.wecke() }()

	ziel := e.zielHolen()
	defer e.zielFrei()
	e.mu.Lock()
	gen, buf := e.gen, e.buf
	ex, ey, w, h := e.X, e.Y, e.W, e.H
	maske := e.Maske
	e.mu.Unlock()

	// hier: wo gemalt wird. acht: worauf beim Malen Rücksicht genommen wird –
	// auch außerhalb des eigenen Bereichs, damit niemand bei anderen kleckst.
	hier, acht := make([]bool, w*h), make([]float32, w*h)
	r := pinsel.Rahmen{X0: 0, Y0: 0, X1: w, Y1: h}
	if maske != nil {
		f := make([]float32, w*h)
		for i, m := range maske {
			if m > 2 {
				f[i] = 1
			}
		}
		for i, d := range schablone.Abstand(f, w, h, true) {
			hier[i] = d <= ueberstand-4
		}
	} else {
		for i := range hier {
			hier[i] = true
		}
	}
	for i, v := range a.verdeckt(e) {
		if v {
			hier[i] = false
		}
	}
	for i := range acht {
		if acht[i] = 1; !hier[i] {
			acht[i] = 0.25
		}
	}
	if len(bereich) > 0 {
		x0, y0, x1, y1 := schablone.Rahmen(bereich)
		r = r.Schnitt(pinsel.Rahmen{X0: int(x0) - ex - 2, Y0: int(y0) - ey - 2, X1: int(x1) - ex + 3, Y1: int(y1) - ey + 3})
		if r.Leer() {
			return Bericht{}, fmt.Errorf("Der Bereich liegt nicht auf der Ebene %q (sie reicht von %d,%d bis %d,%d)", e.Name, ex, ey, ex+w, ey+h)
		}
		for i, v := range schablone.Fuelle(bereich, w, h, float32(ex), float32(ey), 1) {
			hier[i] = hier[i] && v > 0
		}
	}
	fein, tol, runden := Genauigkeit(stufe)
	grob := min(max(float32(max(r.X1-r.X0, r.Y1-r.Y0))/16, fein), 72)

	lies := func() []float32 {
		e.sperre.sperren(r)
		defer e.sperre.freigeben(r)
		return nurRGB(buf, w, r)
	}
	b := Bericht{}
	b.Vorher = pinsel.Messe(ziel, lies(), hier, w, h, r)
	stopp, epoche := a.stopp.Load(), a.epoche.Load()
	t0 := time.Now()
	reich := pinsel.Reichweite(grob)
	auftrag := pinsel.Auftrag{
		W: w, H: h, Ziel: ziel, Buf: buf, Gewicht: acht, Hier: hier, Bereich: r,
		Grob: grob, Fein: fein, Toleranz: tol, Runden: runden, Maler: nr, Same: a.same.Add(1),
		Platz:  a.platz,
		Sperre: teilSperre{&e.sperre, pinsel.Rahmen{X0: r.X0 - reich, Y0: r.Y0 - reich, X1: r.X1 + reich, Y1: r.Y1 + reich}},
		Abbruch: func() bool {
			b.Abgebrochen = a.stopp.Load() != stopp || abbruch != nil && abbruch() || e.generation() != gen
			return b.Abgebrochen
		},
		Fertig: func(s []pinsel.Strich) {
			e.anhaengen(s)
			a.malt(nr, "", 0, len(s))
			a.Anzeige.wecke()
		},
	}
	b.Striche = auftrag.Male()
	b.Dauer = time.Since(t0)
	ist := lies()
	b.Nachher = pinsel.Messe(ziel, ist, hier, w, h, r)
	b.Schwach = schwach(ziel, ist, hier, w, h, r, ex, ey)
	if b.Striche > 0 && a.epoche.Load() == epoche {
		a.merke(fmt.Sprintf("%s gemalt", e.Name), maler)
	}
	return b, nil
}

func nurRGB(buf []float32, w int, r pinsel.Rahmen) []float32 {
	o := make([]float32, len(buf)/4*3)
	for y := r.Y0; y < r.Y1; y++ {
		for i := y*w + r.X0; i < y*w+r.X1; i++ {
			copy(o[i*3:i*3+3], buf[i*4:i*4+3])
		}
	}
	return o
}

// schwach sucht die drei Stellen mit der größten Abweichung.
func schwach(ziel, ist []float32, g []bool, w, h int, r pinsel.Rahmen, ox, oy int) []Stelle {
	k := max(16, max(r.X1-r.X0, r.Y1-r.Y0)/14)
	var l []Stelle
	for y := r.Y0; y < r.Y1; y += k {
		for x := r.X0; x < r.X1; x += k {
			var s, n float64
			for v := y; v < min(y+k, r.Y1); v++ {
				for u := x; u < min(x+k, r.X1); u++ {
					i := v*w + u
					if !g[i] {
						continue
					}
					for c := 0; c < 3; c++ {
						s += math.Abs(float64(ziel[i*3+c] - ist[i*3+c]))
					}
					n += 3
				}
			}
			if n > float64(k*k)/2 {
				l = append(l, Stelle{pinsel.Rahmen{X0: x + ox, Y0: y + oy, X1: min(x+k, r.X1) + ox, Y1: min(y+k, r.Y1) + oy}, s / n * 255})
			}
		}
	}
	slices.SortFunc(l, func(a, b Stelle) int {
		if a.Fehler > b.Fehler {
			return -1
		} else if a.Fehler < b.Fehler {
			return 1
		}
		return 0
	})
	return l[:min(3, len(l))]
}

// Freihand setzt fertige Striche auf eine Ebene (Koordinaten auf der Leinwand).
func (a *Atelier) Freihand(e *Ebene, st []pinsel.Strich, maler, aufgabe string) error {
	if len(st) == 0 {
		return errors.New("Keine Striche angegeben")
	}
	nr := a.MalerNr(maler)
	e.sperre.sperren(alles)
	e.mu.Lock()
	for i := range st {
		st[i].Maler = nr
		st[i].Schiebe(-e.X, -e.Y)
	}
	maleAlle(e.buf, e.W, e.H, st)
	e.Striche = append(e.Striche, st...)
	e.mu.Unlock()
	e.sperre.freigeben(alles)
	a.malt(nr, aufgabe, 0, len(st))
	a.veraendert.Store(true)
	a.Anzeige.wecke()
	a.merke(fmt.Sprintf("%d Striche auf „%s“", len(st), e.Name), maler)
	a.melde()
	return nil
}

// EbenenInfo ist eine Zusammenfassung für Listen.
type EbenenInfo struct {
	ID        int     `json:"id"`
	Name      string  `json:"name"`
	Art       string  `json:"art"`
	X         int     `json:"x"`
	Y         int     `json:"y"`
	W         int     `json:"w"`
	H         int     `json:"h"`
	Sichtbar  bool    `json:"sichtbar"`
	Deckkraft float32 `json:"deckkraft"`
	Striche   int     `json:"striche"`
	HatZiel   bool    `json:"hatZiel"`
}

// Uebersicht listet alle Ebenen von unten nach oben.
func (a *Atelier) Uebersicht() []EbenenInfo {
	a.mu.RLock()
	defer a.mu.RUnlock()
	l := make([]EbenenInfo, len(a.Ebenen))
	for i, e := range a.Ebenen {
		e.mu.Lock()
		l[i] = EbenenInfo{e.ID, e.Name, e.Art, e.X, e.Y, e.W, e.H, e.Sichtbar, e.Deckkraft, len(e.Striche), e.Ziel != nil}
		e.mu.Unlock()
	}
	return l
}

// MitZiel liefert alle sichtbaren Ebenen mit Ziel, die den Bereich berühren.
func (a *Atelier) MitZiel(r pinsel.Rahmen) []*Ebene {
	a.mu.RLock()
	defer a.mu.RUnlock()
	var l []*Ebene
	for _, e := range a.Ebenen {
		if e.Ziel != nil && e.Sichtbar && (r.Leer() || !e.rahmen().Schnitt(r).Leer()) {
			l = append(l, e)
		}
	}
	return l
}

// Oberste liefert die oberste nachgemalte Ebene, die den größten Teil des
// Bereichs bedeckt.
func (a *Atelier) Oberste(bereich []schablone.Polygon) *Ebene {
	if len(bereich) == 0 {
		return nil
	}
	a.mu.RLock()
	defer a.mu.RUnlock()
	for i := len(a.Ebenen) - 1; i >= 0; i-- {
		e := a.Ebenen[i]
		if e.Ziel == nil || !e.Sichtbar {
			continue
		}
		var drin, alle float32
		for k, v := range schablone.Fuelle(bereich, e.W, e.H, float32(e.X), float32(e.Y), 1) {
			alle += v
			if e.Maske == nil || e.Maske[k] > 128 {
				drin += v
			}
		}
		x0, y0, x1, y1 := schablone.Rahmen(bereich)
		if alle > 0 && drin > alle*0.5 && alle > (x1-x0)*(y1-y0)*0.2 {
			return e
		}
	}
	return a.Ebenen[0]
}
