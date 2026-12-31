// Package atelier hält das Bild: Ebenen aus Pinselstrichen, die Maler daran,
// den Verlauf zum Zurücknehmen und die Live-Anzeige.
package atelier

import (
	"runtime"
	"sync"

	"staffelei/internal/pinsel"
	"staffelei/internal/schablone"
)

// Arten von Ebenen.
const (
	ArtVorlage = "vorlage" // malt einen Teil der Vorlage nach
	ArtEntwurf = "entwurf" // malt eine von Claude entworfene Zeichnung
	ArtFrei    = "frei"    // freie Striche
)

// Ebene ist eine Lage Farbe. Koordinaten der Striche sind relativ zu X, Y.
type Ebene struct {
	ID        int
	Name      string
	Art       string
	X, Y      int
	W, H      int
	Sichtbar  bool
	Deckkraft float32
	Grund     [4]uint8        // Grundton; Alpha 0 = durchsichtig
	Maske     []uint8         // Schablone W×H, nil = überall
	Ziel      []uint8         // RGB W×H: worauf hingemalt wird, nil = nichts
	ZielEigen bool            // Ziel weicht vom Original ab (umgefärbt, retuschiert …)
	Striche   []pinsel.Strich // was gemalt wurde, von unten nach oben

	buf        []float32 // gemalte Fläche, RGBA vormultipliziert
	gen        int       // steigt, wenn Striche nicht nur angehängt wurden
	weg        bool
	mu         sync.Mutex // Striche, buf-Zeiger, gen, Lage
	sperre     bereichSperre
	zielF      []float32
	zielN      int
	offen      int // wie viele Aufträge gerade daran arbeiten
	stricheAlt int
}

func (e *Ebene) rahmen() pinsel.Rahmen {
	return pinsel.Rahmen{X0: e.X, Y0: e.Y, X1: e.X + e.W, Y1: e.Y + e.H}
}

func neuerPuffer(w, h int, g [4]uint8) []float32 {
	b := make([]float32, w*h*4)
	if g[3] > 0 {
		r, gg, bb := float32(g[0])/255, float32(g[1])/255, float32(g[2])/255
		for i := 0; i < len(b); i += 4 {
			b[i], b[i+1], b[i+2], b[i+3] = r, gg, bb, 1
		}
	}
	return b
}

// male zeichnet Striche in Zeilenstreifen auf allen Kernen gleichzeitig. Jeder
// Streifen malt alle Striche, die ihn berühren, in der richtigen Reihenfolge.
func maleAlle(buf []float32, w, h int, st []pinsel.Strich) {
	n := min(runtime.GOMAXPROCS(0), max(1, h/32))
	if len(st) < 200 {
		n = 1
	}
	if n == 1 {
		for i := range st {
			st[i].Zeichnen(buf, w, h)
		}
		return
	}
	var wg sync.WaitGroup
	for k := 0; k < n; k++ {
		wg.Add(1)
		go func(y0, y1 int) {
			defer wg.Done()
			for i := range st {
				st[i].ZeichneStreifen(buf, w, h, y0, y1)
			}
		}(h*k/n, h*(k+1)/n)
	}
	wg.Wait()
}

// neuMalen baut die Fläche allein aus Grundton und Strichen auf.
func (e *Ebene) neuMalen() {
	b := neuerPuffer(e.W, e.H, e.Grund)
	maleAlle(b, e.W, e.H, e.Striche)
	e.buf = b
	e.gen++
}

// zielHolen liefert das Ziel als Fließkommawerte, geteilt zwischen allen
// Malern dieser Ebene; danach zielFrei aufrufen.
func (e *Ebene) zielHolen() []float32 {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.zielF == nil && e.Ziel != nil {
		f := make([]float32, len(e.Ziel))
		for i, v := range e.Ziel {
			f[i] = float32(v) / 255
		}
		e.zielF = f
	}
	e.zielN++
	return e.zielF
}

func (e *Ebene) zielFrei() {
	e.mu.Lock()
	if e.zielN--; e.zielN == 0 {
		e.zielF = nil
	}
	e.mu.Unlock()
}

func (e *Ebene) generation() int {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.weg {
		return -1
	}
	return e.gen
}

// anhaengen nimmt fertige (schon auf buf gemalte) Striche in die Liste auf.
func (e *Ebene) anhaengen(s []pinsel.Strich) {
	e.mu.Lock()
	e.Striche = append(e.Striche, s...)
	e.mu.Unlock()
}

// maskeAusPolygonen schneidet die Schablone einer Ebene.
func maskeAusPolygonen(ps []schablone.Polygon, x, y, w, h int, feder float32) []uint8 {
	f := schablone.Weich(schablone.Fuelle(ps, w, h, float32(x), float32(y), 1), w, h, feder)
	m := make([]uint8, len(f))
	for i, v := range f {
		m[i] = uint8(max(0, min(1, v))*255 + 0.5)
	}
	return m
}

// bereichSperre lässt mehrere Maler gleichzeitig an einer Ebene arbeiten,
// solange sich ihre Bereiche nicht berühren.
type bereichSperre struct {
	mu     sync.Mutex
	c      *sync.Cond
	aktiv  []pinsel.Rahmen
	wartet int
}

func (s *bereichSperre) sperren(r pinsel.Rahmen) {
	s.mu.Lock()
	if s.c == nil {
		s.c = sync.NewCond(&s.mu)
	}
	for {
		frei := true
		for _, a := range s.aktiv {
			if !a.Schnitt(r).Leer() {
				frei = false
				break
			}
		}
		if frei {
			break
		}
		s.c.Wait()
	}
	s.aktiv = append(s.aktiv, r)
	s.mu.Unlock()
}

func (s *bereichSperre) freigeben(r pinsel.Rahmen) {
	s.mu.Lock()
	for i, a := range s.aktiv {
		if a == r {
			s.aktiv = append(s.aktiv[:i], s.aktiv[i+1:]...)
			break
		}
	}
	s.mu.Unlock()
	s.c.Broadcast()
}

// alles sperrt die ganze Ebene für einen Umbau.
var alles = pinsel.Rahmen{X0: -1 << 30, Y0: -1 << 30, X1: 1 << 30, Y1: 1 << 30}

type teilSperre struct {
	s *bereichSperre
	r pinsel.Rahmen
}

func (t teilSperre) Lock()   { t.s.sperren(t.r) }
func (t teilSperre) Unlock() { t.s.freigeben(t.r) }
