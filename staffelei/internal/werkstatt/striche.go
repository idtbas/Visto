package werkstatt

import (
	"fmt"
	"math"
	"strconv"
	"strings"

	"staffelei/internal/pinsel"
)

// LiesStriche übersetzt die Kurzschrift des Werkzeugs „striche“.
func LiesStriche(t string) ([]pinsel.Strich, pinsel.Rahmen, error) {
	var st []pinsel.Strich
	var r pinsel.Rahmen
	c0, c1 := [3]uint8{30, 30, 30}, [3]uint8{30, 30, 30}
	b0, b1, weich, deck := float32(6), float32(6), float32(0.3), float32(1)
	radieren := false
	zahl := func(s string) (float32, error) {
		v, err := strconv.ParseFloat(s, 32)
		if err != nil || math.IsNaN(v) || math.Abs(v) > 20000 {
			return 0, fmt.Errorf("%q ist keine brauchbare Zahl", s)
		}
		return float32(v), nil
	}
	for nr, zeile := range strings.FieldsFunc(t, func(c rune) bool { return c == '\n' || c == ';' }) {
		var pt [][2]float32
		fehler := func(err error) error { return fmt.Errorf("Zeile %d: %w", nr+1, err) }
		for _, w := range strings.Fields(zeile) {
			var err error
			switch {
			case strings.HasPrefix(w, "#"):
				a, b, zwei := strings.Cut(w, ">")
				if c0, err = farbe(a); err == nil {
					if c1 = c0; zwei {
						c1, err = farbe(b)
					}
				}
				radieren = false
			case strings.EqualFold(w, "radieren"):
				radieren = true
			case w[0] == 'b' && len(w) > 1:
				a, b, zwei := strings.Cut(w[1:], ">")
				if b0, err = zahl(a); err == nil {
					if b1 = b0; zwei {
						b1, err = zahl(b)
					}
				}
			case w[0] == 'w' && len(w) > 1:
				weich, err = zahl(w[1:])
			case w[0] == 'd' && len(w) > 1:
				deck, err = zahl(w[1:])
			default:
				a, b, ok := strings.Cut(w, ",")
				if !ok {
					return nil, r, fehler(fmt.Errorf("%q nicht verstanden", w))
				}
				var x, y float32
				if x, err = zahl(a); err == nil {
					y, err = zahl(b)
				}
				pt = append(pt, [2]float32{x, y})
			}
			if err != nil {
				return nil, r, fehler(err)
			}
		}
		if len(pt) == 0 {
			continue
		}
		neu := Kurve(pt, c0, c1, b0/2, b1/2, weich, deck, radieren)
		st = append(st, neu...)
		for _, p := range pt {
			m := int(max(b0, b1)/2) + 1
			r = r.Dazu(pinsel.Rahmen{X0: int(p[0]) - m, Y0: int(p[1]) - m, X1: int(p[0]) + m + 1, Y1: int(p[1]) + m + 1})
		}
	}
	if len(st) == 0 {
		return nil, r, fmt.Errorf("Keine Striche gefunden. Beispiel: #a03040 b8 w0.4 100,200 140,230")
	}
	if len(st) > 200000 {
		return nil, r, fmt.Errorf("Zu viele Striche auf einmal")
	}
	return st, r, nil
}

// Kurve legt eine glatte Linie durch die Punkte und zerlegt sie in Striche.
func Kurve(pt [][2]float32, c0, c1 [3]uint8, r0, r1, weich, deck float32, radieren bool) []pinsel.Strich {
	r0, r1 = min(max(r0, 0.3), 1000), min(max(r1, 0.3), 1000)
	weich, deck = min(max(weich, 0), 1), min(max(deck, 0), 1)
	fein := pt
	if len(pt) > 2 { // Catmull-Rom
		fein = nil
		hol := func(i int) [2]float32 { return pt[min(max(i, 0), len(pt)-1)] }
		for i := 0; i+1 < len(pt); i++ {
			p0, p1, p2, p3 := hol(i-1), hol(i), hol(i+1), hol(i+2)
			l := math.Hypot(float64(p2[0]-p1[0]), float64(p2[1]-p1[1]))
			n := min(max(int(l/float64(max(2, min(r0, r1)))), 2), 24)
			for k := 0; k < n; k++ {
				t := float32(k) / float32(n)
				var q [2]float32
				for a := 0; a < 2; a++ {
					q[a] = 0.5 * (2*p1[a] + (p2[a]-p0[a])*t + (2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t + (3*p1[a]-p0[a]-3*p2[a]+p3[a])*t*t*t)
				}
				fein = append(fein, q)
			}
		}
		fein = append(fein, pt[len(pt)-1])
	}
	mische := func(t float32) (c [3]float32) {
		for k := range c {
			c[k] = (float32(c0[k])*(1-t) + float32(c1[k])*t) / 255
		}
		return
	}
	var aus []pinsel.Strich
	schritt := pinsel.MaxPunkte - 1
	// Mit Deckkraft < 1 würden sich Teilstücke an den Nahtstellen doppeln;
	// dann lieber weniger Punkte und nur ein Strich.
	if deck < 1 && len(fein) > pinsel.MaxPunkte {
		var g [][2]float32
		for k := 0; k < pinsel.MaxPunkte; k++ {
			g = append(g, fein[k*(len(fein)-1)/(pinsel.MaxPunkte-1)])
		}
		fein = g
	}
	letzter := max(1, len(fein)-1)
	for i := 0; i == 0 || i < len(fein)-1; i += schritt {
		var f pinsel.Form
		e := min(i+schritt, len(fein)-1)
		for k := i; k <= e; k++ {
			f.P[f.N] = fein[k]
			f.N++
		}
		t0, t1 := float32(i)/float32(letzter), float32(e)/float32(letzter)
		f.R0, f.R1 = r0+(r1-r0)*t0, r0+(r1-r0)*t1
		f.Weich, f.Deck = weich, deck
		s := pinsel.Neu(&f, mische(t0), mische(t1), 0)
		if radieren {
			s.Art = pinsel.Radieren
		}
		aus = append(aus, s)
	}
	return aus
}
