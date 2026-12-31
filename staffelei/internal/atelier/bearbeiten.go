package atelier

import (
	"errors"
	"fmt"
	"math"
	"slices"
	"strings"

	"staffelei/internal/pinsel"
	"staffelei/internal/schablone"
)

// umbauen führt eine Änderung aus, während niemand sonst auf der Ebene malt.
func (a *Atelier) umbauen(e *Ebene, titel, maler string, f func() error) error {
	a.malt(a.MalerNr(maler), titel, 0, 0)
	e.sperre.sperren(alles)
	e.mu.Lock()
	err := f()
	e.zielF = nil
	e.mu.Unlock()
	e.sperre.freigeben(alles)
	if err != nil {
		return err
	}
	a.veraendert.Store(true)
	a.Anzeige.wecke()
	a.merke(titel, maler)
	a.melde()
	return nil
}

// feld liefert die Auswahl als 0..1 je Pixel der Ebene (nil = ganze Ebene).
func (e *Ebene) feld(bereich []schablone.Polygon, feder float32) []float32 {
	if len(bereich) == 0 {
		return nil
	}
	return schablone.Weich(schablone.Fuelle(bereich, e.W, e.H, float32(e.X), float32(e.Y), 1), e.W, e.H, feder)
}

// Umfaerben mischt die Farben aller Striche einer Ebene neu. Mit Bereich werden
// nur die Striche dort umgemischt und die Ränder danach sauber nachgemalt.
func (a *Atelier) Umfaerben(e *Ebene, w Farbwandel, bereich []schablone.Polygon, maler string, abbruch func() bool) error {
	if w.Staerke <= 0 {
		w.Staerke = 1
	}
	titel := "„" + e.Name + "“ umgefärbt"
	err := a.umbauen(e, titel, maler, func() error {
		f := e.feld(bereich, 1.5)
		// mittlere Farbe des betroffenen Bereichs
		var su [3]float64
		var n float64
		st := max(1, e.W*e.H/60000)
		for i := 0; i < e.W*e.H; i += st {
			g := float64(1)
			if f != nil {
				g = float64(f[i])
			}
			if e.Maske != nil {
				g *= float64(e.Maske[i]) / 255
			}
			p := e.buf[i*4 : i*4+4]
			if g *= float64(p[3]); g < 0.02 {
				continue
			}
			l, aa, bb := nachLab(p[0]/p[3], p[1]/p[3], p[2]/p[3])
			su[0] += float64(l) * g
			su[1] += float64(aa) * g
			su[2] += float64(bb) * g
			n += g
		}
		if n == 0 {
			return errors.New("In diesem Bereich ist auf der Ebene nichts gemalt")
		}
		m := w.mischer(float32(su[0]/n), float32(su[1]/n), float32(su[2]/n))
		misch := func(c [3]uint8, t float32) [3]uint8 {
			if t <= 0 {
				return c
			}
			r, g, b := float32(c[0])/255, float32(c[1])/255, float32(c[2])/255
			nr, ng, nb := m(r, g, b)
			return [3]uint8{byte8(r + (nr-r)*t), byte8(g + (ng-g)*t), byte8(b + (nb-b)*t)}
		}
		an := func(x, y float32) float32 {
			if f == nil {
				return 1
			}
			u, v := int(x), int(y)
			if u < 0 || v < 0 || u >= e.W || v >= e.H {
				return 0
			}
			return f[v*e.W+u]
		}
		neu := make([]pinsel.Strich, len(e.Striche))
		parallel(len(neu), func(i int) {
			s := e.Striche[i]
			fo := s.Form()
			t := an(fo.P[fo.N/2][0], fo.P[fo.N/2][1])
			s.C0, s.C1 = misch(s.C0, t), misch(s.C1, t)
			neu[i] = s
		})
		e.Striche = neu
		if f == nil {
			g := misch([3]uint8{e.Grund[0], e.Grund[1], e.Grund[2]}, 1)
			e.Grund = [4]uint8{g[0], g[1], g[2], e.Grund[3]}
		}
		if e.Ziel != nil {
			z := make([]uint8, len(e.Ziel))
			parallel(e.H, func(y int) {
				for i := y * e.W; i < (y+1)*e.W; i++ {
					t := float32(1)
					if f != nil {
						t = f[i]
					}
					c := misch([3]uint8{e.Ziel[i*3], e.Ziel[i*3+1], e.Ziel[i*3+2]}, t)
					copy(z[i*3:], c[:])
				}
			})
			e.Ziel, e.ZielEigen = z, true
		}
		e.neuMalen()
		return nil
	})
	if err == nil && len(bereich) > 0 && e.Ziel != nil {
		_, err = a.Male(e, weiter(bereich, 4), 8, maler, titel, abbruch)
	}
	return err
}

func byte8(v float32) uint8 { return uint8(min(max(v, 0), 1)*255 + 0.5) }

// weiter liefert die Rechtecke um die Polygone, um r vergrößert.
func weiter(ps []schablone.Polygon, r float32) []schablone.Polygon {
	x0, y0, x1, y1 := schablone.Rahmen(ps)
	return []schablone.Polygon{{{x0 - r, y0 - r}, {x1 + r, y0 - r}, {x1 + r, y1 + r}, {x0 - r, y1 + r}}}
}

type abbildung func(x, y float32) (float32, float32)

// umformen setzt eine Ebene geometrisch um: Jeder Strich wandert mit, die
// Schablone und das Ziel ebenso. Koordinaten sind Leinwandkoordinaten.
func (e *Ebene) umformen(neu pinsel.Rahmen, vor, zurueck abbildung, dicke float32) {
	nw, nh := neu.X1-neu.X0, neu.Y1-neu.Y0
	st := make([]pinsel.Strich, len(e.Striche))
	parallel(len(st), func(i int) {
		s := e.Striche[i]
		f := s.Form()
		for k := 0; k < f.N; k++ {
			x, y := vor(f.P[k][0]+float32(e.X), f.P[k][1]+float32(e.Y))
			f.P[k] = [2]float32{x - float32(neu.X0), y - float32(neu.Y0)}
		}
		f.R0 *= dicke
		f.R1 *= dicke
		n := pinsel.Neu(&f, [3]float32{}, [3]float32{}, s.Maler)
		n.C0, n.C1, n.Weich, n.Deck, n.Art = s.C0, s.C1, s.Weich, s.Deck, s.Art
		st[i] = n
	})
	hol := func(q []uint8, k int, leer uint8) []uint8 {
		z := make([]uint8, nw*nh*k)
		parallel(nh, func(y int) {
			for x := 0; x < nw; x++ {
				u, v := zurueck(float32(x+neu.X0)+0.5, float32(y+neu.Y0)+0.5)
				u, v = u-float32(e.X)-0.5, v-float32(e.Y)-0.5
				drin := u > -1 && v > -1 && u < float32(e.W) && v < float32(e.H)
				i := (y*nw + x) * k
				if !drin && leer == 0 {
					continue
				}
				u, v = min(max(u, 0), float32(e.W-1)), min(max(v, 0), float32(e.H-1))
				a, b := int(u), int(v)
				a1, b1 := min(a+1, e.W-1), min(b+1, e.H-1)
				fu, fv := u-float32(a), v-float32(b)
				for c := 0; c < k; c++ {
					o := (float32(q[(b*e.W+a)*k+c])*(1-fu)+float32(q[(b*e.W+a1)*k+c])*fu)*(1-fv) + (float32(q[(b1*e.W+a)*k+c])*(1-fu)+float32(q[(b1*e.W+a1)*k+c])*fu)*fv
					z[i+c] = uint8(o + 0.5)
				}
			}
		})
		return z
	}
	if e.Maske != nil {
		e.Maske = hol(e.Maske, 1, 0)
	}
	if e.Ziel != nil {
		e.Ziel, e.ZielEigen = hol(e.Ziel, 3, 1), true
	}
	e.Striche = st
	e.X, e.Y, e.W, e.H = neu.X0, neu.Y0, nw, nh
	e.neuMalen()
}

// Lage beschreibt Verschieben, Skalieren, Drehen und Spiegeln einer Ebene um
// ihren Mittelpunkt.
type Lage struct {
	DX, DY   float32
	Faktor   float32
	Grad     float32
	Spiegeln bool
}

// Bewege verschiebt, skaliert, dreht oder spiegelt eine Ebene.
func (a *Atelier) Bewege(e *Ebene, l Lage, maler string) error {
	if a.erste() == e {
		return errors.New("Die unterste Ebene ist die Leinwand selbst und bleibt liegen")
	}
	if l.Faktor == 0 {
		l.Faktor = 1
	}
	if l.Faktor < 0.05 || l.Faktor > 12 {
		return errors.New("Der Faktor muss zwischen 0,05 und 12 liegen")
	}
	return a.umbauen(e, "„"+e.Name+"“ bewegt", maler, func() error {
		if l.Faktor == 1 && l.Grad == 0 && !l.Spiegeln && l.DX == float32(int(l.DX)) && l.DY == float32(int(l.DY)) {
			e.X += int(l.DX)
			e.Y += int(l.DY)
			e.ZielEigen = true
			return nil
		}
		// Mittelpunkt des sichtbaren Teils
		r := e.sichtRahmen()
		cx, cy := float32(r.X0+r.X1)/2, float32(r.Y0+r.Y1)/2
		s64, c64 := math.Sincos(float64(l.Grad) * math.Pi / 180)
		s, c := float32(s64), float32(c64)
		sp := float32(1)
		if l.Spiegeln {
			sp = -1
		}
		vor := func(x, y float32) (float32, float32) {
			x, y = (x-cx)*l.Faktor*sp, (y-cy)*l.Faktor
			return x*c - y*s + cx + l.DX, x*s + y*c + cy + l.DY
		}
		zurueck := func(x, y float32) (float32, float32) {
			x, y = x-cx-l.DX, y-cy-l.DY
			x, y = x*c+y*s, -x*s+y*c
			return x/l.Faktor*sp + cx, y/l.Faktor + cy
		}
		q := e.rahmen()
		var n pinsel.Rahmen
		for _, p := range [4][2]int{{q.X0, q.Y0}, {q.X1, q.Y0}, {q.X0, q.Y1}, {q.X1, q.Y1}} {
			x, y := vor(float32(p[0]), float32(p[1]))
			n = n.Dazu(pinsel.Rahmen{X0: int(math.Floor(float64(x))), Y0: int(math.Floor(float64(y))), X1: int(math.Ceil(float64(x))) + 1, Y1: int(math.Ceil(float64(y))) + 1})
		}
		n = n.Schnitt(pinsel.Rahmen{X0: -a.W / 2, Y0: -a.H / 2, X1: a.W * 3 / 2, Y1: a.H * 3 / 2})
		if n.X1-n.X0 < 2 || n.Y1-n.Y0 < 2 {
			return errors.New("Damit läge die Ebene außerhalb des Bildes")
		}
		e.umformen(n, vor, zurueck, l.Faktor)
		return nil
	})
}

func (a *Atelier) erste() *Ebene {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.Ebenen[0]
}

// sichtRahmen ist der Bereich, in dem die Ebene etwas zeigt (Leinwandkoordinaten).
func (e *Ebene) sichtRahmen() pinsel.Rahmen {
	var r pinsel.Rahmen
	for y := 0; y < e.H; y++ {
		for x := 0; x < e.W; x++ {
			i := y*e.W + x
			if e.Maske != nil && e.Maske[i] < 20 || e.buf[i*4+3] < 0.05 {
				continue
			}
			r = r.Dazu(pinsel.Rahmen{X0: x, Y0: y, X1: x + 1, Y1: y + 1})
		}
	}
	if r.Leer() {
		return e.rahmen()
	}
	return pinsel.Rahmen{X0: r.X0 + e.X, Y0: r.Y0 + e.Y, X1: r.X1 + e.X, Y1: r.Y1 + e.Y}
}

// Zug zieht die Farbe um einen Punkt herum ein Stück mit.
type Zug struct{ X, Y, DX, DY, Radius float32 }

// Verforme zieht Teile des Bildes in Form (z. B. Mundwinkel hoch). Ohne Ebene
// wandern alle Ebenen gemeinsam. Entstandene Lücken werden nachgemalt.
func (a *Atelier) Verforme(e *Ebene, zuege []Zug, maler string, abbruch func() bool) error {
	if len(zuege) == 0 {
		return errors.New("Es fehlt mindestens ein Zug (x, y, dx, dy, radius)")
	}
	var r pinsel.Rahmen
	rand := 0
	for i, z := range zuege {
		if z.Radius < 2 {
			return fmt.Errorf("Zug %d braucht einen Radius von mindestens 2", i+1)
		}
		// stärker als der halbe Radius würde falten
		if d := float32(math.Hypot(float64(z.DX), float64(z.DY))); d > z.Radius*0.6 {
			zuege[i].Radius = d / 0.6
		}
		z = zuege[i]
		r = r.Dazu(pinsel.Rahmen{X0: int(z.X - z.Radius), Y0: int(z.Y - z.Radius), X1: int(z.X+z.Radius) + 1, Y1: int(z.Y+z.Radius) + 1})
		rand = max(rand, int(math.Ceil(math.Max(math.Abs(float64(z.DX)), math.Abs(float64(z.DY))))))
	}
	kraft := func(z *Zug, x, y float32) float32 {
		dx, dy := x-z.X, y-z.Y
		q := (dx*dx + dy*dy) / (z.Radius * z.Radius)
		if q >= 1 {
			return 0
		}
		return (1 - q) * (1 - q)
	}
	vor := func(x, y float32) (float32, float32) {
		for i := range zuege {
			k := kraft(&zuege[i], x, y)
			x, y = x+zuege[i].DX*k, y+zuege[i].DY*k
		}
		return x, y
	}
	zurueck := func(x, y float32) (float32, float32) {
		for i := len(zuege) - 1; i >= 0; i-- {
			z := &zuege[i]
			u, v := x, y
			for n := 0; n < 6; n++ {
				k := kraft(z, u, v)
				u, v = x-z.DX*k, y-z.DY*k
			}
			x, y = u, v
		}
		return x, y
	}
	a.mu.RLock()
	liste := []*Ebene{e}
	if e == nil {
		liste = slices.Clone(a.Ebenen)
	}
	a.mu.RUnlock()
	for _, l := range liste {
		if l.rahmen().Schnitt(r).Leer() {
			continue
		}
		err := a.umbauen(l, "„"+l.Name+"“ in Form gezogen", maler, func() error {
			n := l.rahmen()
			if l.Maske != nil {
				n = pinsel.Rahmen{X0: n.X0 - rand, Y0: n.Y0 - rand, X1: n.X1 + rand, Y1: n.Y1 + rand}
			}
			l.umformen(n, vor, zurueck, 1)
			return nil
		})
		if err != nil {
			return err
		}
		if l.Ziel != nil {
			b := []schablone.Polygon{{{float32(r.X0), float32(r.Y0)}, {float32(r.X1), float32(r.Y0)}, {float32(r.X1), float32(r.Y1)}, {float32(r.X0), float32(r.Y1)}}}
			if _, err := a.Male(l, b, 8, maler, "Form nachmalen", abbruch); err != nil {
				return err
			}
		}
	}
	return nil
}

// WeichZeichnen macht eine Ebene (oder einen Bereich) unscharf, indem sie mit
// weicherem Ziel übermalt wird.
func (a *Atelier) WeichZeichnen(e *Ebene, radius float32, bereich []schablone.Polygon, maler string, abbruch func() bool) error {
	if e.Ziel == nil {
		return errors.New("Diese Ebene hat kein Ziel, sie lässt sich nicht weichzeichnen")
	}
	radius = min(max(radius, 0.5), 60)
	// Was unter anderen Ebenen liegt, soll nicht in die Unschärfe hineinfärben.
	fremd := a.fremd(e, 3)
	titel := "„" + e.Name + "“ weichgezeichnet"
	err := a.umbauen(e, titel, maler, func() error {
		n := e.W * e.H
		f := e.feld(bereich, max(2, radius/2))
		g := make([]float32, n)
		for i := range g {
			if !fremd[i] {
				g[i] = 1
			}
			if e.Maske != nil {
				g[i] *= 0.02 + float32(e.Maske[i])/255
			}
		}
		gw := schablone.Weich(g, e.W, e.H, radius)
		z := slices.Clone(e.Ziel)
		parallel(3, func(c int) {
			k := make([]float32, n)
			for i := range k {
				k[i] = float32(e.Ziel[i*3+c]) * g[i]
			}
			k = schablone.Weich(k, e.W, e.H, radius)
			for i := range k {
				if gw[i] < 1e-4 {
					continue
				}
				t := float32(1)
				if f != nil {
					t = f[i]
				}
				z[i*3+c] = uint8(float32(z[i*3+c])*(1-t) + min(255, k[i]/gw[i])*t + 0.5)
			}
		})
		e.Ziel, e.ZielEigen = z, true
		return nil
	})
	if err != nil {
		return err
	}
	b := bereich
	if len(b) > 0 {
		b = weiter(b, radius*2)
	}
	_, err = a.Male(e, b, 8, maler, titel, abbruch)
	return err
}

// fremd markiert Pixel der Ebene, über denen andere nachgemalte Ebenen liegen:
// Dort zeigt das Ziel der Ebene etwas, das nicht zu ihr gehört.
func (a *Atelier) fremd(e *Ebene, rand float32) []bool {
	v := make([]bool, e.W*e.H)
	a.mu.RLock()
	defer a.mu.RUnlock()
	i := a.index(e)
	for _, o := range a.Ebenen[max(0, i+1):] {
		if o.Art != ArtVorlage || o.Maske == nil {
			continue
		}
		markiere(v, e, o, rand)
	}
	return v
}

func markiere(v []bool, e, o *Ebene, rand float32) {
	f := make([]float32, o.W*o.H)
	for k, m := range o.Maske {
		if m > 40 {
			f[k] = 1
		}
	}
	d := schablone.Abstand(f, o.W, o.H, true)
	s := o.rahmen().Schnitt(e.rahmen())
	for y := s.Y0; y < s.Y1; y++ {
		for x := s.X0; x < s.X1; x++ {
			if d[(y-o.Y)*o.W+x-o.X] <= rand {
				v[(y-e.Y)*e.W+x-e.X] = true
			}
		}
	}
}

// Retuschiere malt einen Bereich so weiter, wie seine Umgebung aussieht.
func (a *Atelier) Retuschiere(e *Ebene, bereich []schablone.Polygon, maler string, abbruch func() bool) error {
	if len(bereich) == 0 {
		return errors.New("Der Bereich zum Retuschieren fehlt")
	}
	weg := make([]bool, e.W*e.H)
	f := schablone.Fuelle(bereich, e.W, e.H, float32(e.X), float32(e.Y), 1)
	for i, d := range schablone.Abstand(f, e.W, e.H, true) {
		weg[i] = d <= 2
	}
	return a.retusche(e, weg, a.fremd(e, 3), "Retusche auf „"+e.Name+"“", maler, abbruch)
}

func (a *Atelier) retusche(e *Ebene, weg, fremd []bool, titel, maler string, abbruch func() bool) error {
	if e.Ziel == nil {
		return errors.New("Diese Ebene hat kein Ziel; radiere dort stattdessen")
	}
	var r pinsel.Rahmen
	quelle := make([]bool, len(weg))
	for i := range weg {
		drin := e.Maske == nil || e.Maske[i] > 200
		quelle[i] = !weg[i] && !fremd[i] && drin
		if weg[i] {
			r = r.Dazu(pinsel.Rahmen{X0: i % e.W, Y0: i / e.W, X1: i%e.W + 1, Y1: i/e.W + 1})
		}
	}
	if r.Leer() {
		return errors.New("Der Bereich liegt nicht auf dieser Ebene")
	}
	err := a.umbauen(e, titel, maler, func() error {
		z, ok := ergaenze(e.Ziel, e.W, e.H, weg, quelle)
		if !ok {
			return errors.New("Um den Bereich herum ist nichts, woran sich die Retusche halten könnte")
		}
		e.Ziel, e.ZielEigen = z, true
		return nil
	})
	if err != nil {
		return err
	}
	x0, y0, x1, y1 := float32(r.X0+e.X-3), float32(r.Y0+e.Y-3), float32(r.X1+e.X+3), float32(r.Y1+e.Y+3)
	_, err = a.Male(e, []schablone.Polygon{{{x0, y0}, {x1, y0}, {x1, y1}, {x0, y1}}}, 8, maler, titel, abbruch)
	return err
}

// Loesche nimmt eine Ebene weg. Mit auffuellen wird die Stelle, die sie
// verdeckt hat, aus der Umgebung weitergemalt.
func (a *Atelier) Loesche(e *Ebene, auffuellen bool, maler string, abbruch func() bool) error {
	a.mu.Lock()
	i := a.index(e)
	if i < 0 {
		a.mu.Unlock()
		return errors.New("Diese Ebene ist schon weg")
	}
	if i == 0 {
		a.mu.Unlock()
		return errors.New("Die unterste Ebene ist die Leinwand und kann nicht gelöscht werden")
	}
	a.Ebenen = slices.Delete(slices.Clone(a.Ebenen), i, i+1)
	e.stilllegen()
	unten := slices.Clone(a.Ebenen[:i])
	if e.Art == ArtVorlage {
		a.veraendert.Store(true)
	}
	a.merkeOhneSperre("„"+e.Name+"“ entfernt", maler)
	a.mu.Unlock()
	a.Anzeige.wecke()
	a.melde()
	if auffuellen && e.Art == ArtVorlage {
		return a.fuelleUnter(e, unten, maler, abbruch)
	}
	return nil
}

// FuelleUnter malt auf den Ebenen darunter weiter, was e verdeckt.
func (a *Atelier) FuelleUnter(e *Ebene, maler string, abbruch func() bool) error {
	a.mu.RLock()
	unten := slices.Clone(a.Ebenen[:max(0, a.index(e))])
	a.mu.RUnlock()
	return a.fuelleUnter(e, unten, maler, abbruch)
}

func (a *Atelier) fuelleUnter(e *Ebene, unten []*Ebene, maler string, abbruch func() bool) error {
	for _, u := range unten {
		if u.Art != ArtVorlage || u.rahmen().Schnitt(e.rahmen()).Leer() {
			continue
		}
		weg := make([]bool, u.W*u.H)
		markiere(weg, u, e, 4)
		n, m := 0, 0
		for i, w := range weg {
			if !w {
				continue
			}
			if u.Maske != nil && u.Maske[i] < 30 {
				weg[i] = false
				continue
			}
			n++
		}
		for _, v := range e.Maske {
			if v > 40 {
				m++
			}
		}
		if n < m/50 {
			continue
		}
		if err := a.retusche(u, weg, a.fremd(u, 3), "„"+u.Name+"“ hinter „"+e.Name+"“ ergänzt", maler, abbruch); err != nil {
			return err
		}
	}
	return nil
}

// Dupliziere legt eine Kopie der Ebene darüber an.
func (a *Atelier) Dupliziere(e *Ebene, name, maler string) (*Ebene, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if name = strings.TrimSpace(name); name == "" {
		name = e.Name + " Kopie"
	}
	if _, err := a.finde(name); err == nil {
		return nil, fmt.Errorf("Ebene %q gibt es schon", name)
	}
	e.mu.Lock()
	k := &Ebene{Name: name, Art: ArtEntwurf, X: e.X, Y: e.Y, W: e.W, H: e.H, Sichtbar: true, Deckkraft: e.Deckkraft, Grund: e.Grund,
		Maske: e.Maske, Ziel: e.Ziel, ZielEigen: true, Striche: slices.Clone(e.Striche)}
	if e.Ziel == nil {
		k.Art = ArtFrei
	}
	e.mu.Unlock()
	k.neuMalen()
	a.fuegeEin(k, a.index(e)+1)
	a.veraendert.Store(true)
	a.merkeOhneSperre("„"+e.Name+"“ verdoppelt", maler)
	a.Anzeige.wecke()
	go a.melde()
	return k, nil
}

// Eigenschaften ändert Name, Sichtbarkeit, Deckkraft oder Reihenfolge.
type Eigenschaften struct {
	Name      *string
	Sichtbar  *bool
	Deckkraft *float32
	Stelle    *int // neue Stelle, 1 = direkt über der Leinwand
}

// Setze übernimmt Eigenschaften einer Ebene.
func (a *Atelier) Setze(e *Ebene, p Eigenschaften, maler string) error {
	a.mu.Lock()
	i := a.index(e)
	if i < 0 {
		a.mu.Unlock()
		return errors.New("Diese Ebene ist nicht mehr da")
	}
	if p.Name != nil {
		n := strings.TrimSpace(*p.Name)
		if o, err := a.finde(n); n == "" || err == nil && o != e {
			a.mu.Unlock()
			return fmt.Errorf("Der Name %q ist leer oder schon vergeben", n)
		}
		e.Name = n
	}
	if p.Sichtbar != nil {
		e.Sichtbar = *p.Sichtbar
	}
	if p.Deckkraft != nil {
		e.Deckkraft = min(max(*p.Deckkraft, 0), 1)
	}
	if p.Stelle != nil {
		if i == 0 {
			a.mu.Unlock()
			return errors.New("Die Leinwand bleibt ganz unten")
		}
		n := slices.Delete(slices.Clone(a.Ebenen), i, i+1)
		a.Ebenen = slices.Insert(n, min(max(*p.Stelle, 1), len(n)), e)
	}
	a.merkeOhneSperre("„"+e.Name+"“ geändert", maler)
	a.mu.Unlock()
	a.Anzeige.wecke()
	a.melde()
	return nil
}
