package pinsel

import (
	"math"
	"math/rand"
	"runtime"
	"sort"
	"sync"
	"sync/atomic"
)

// Auftrag beschreibt, was gemalt werden soll: ein Ziel, die Stellen, auf die es
// ankommt, und wie genau hingeschaut wird.
type Auftrag struct {
	W, H    int
	Ziel    []float32 // RGB 0..1, wird nur gelesen
	Buf     []float32 // RGBA vormultipliziert; die Ebene, auf die gemalt wird
	Gewicht []float32 // je Pixel: wie sehr zählt eine Abweichung dort (auch beim Übermalen)
	Hier    []bool    // je Pixel: soll hier gemalt werden
	Bereich Rahmen

	Grob, Fein float32 // größter und kleinster Pinselradius in Pixeln
	Toleranz   float32 // mittlerer Farbfehler (0..1), der noch in Ordnung ist
	Runden     int     // Durchgänge je Pinselgröße
	Maler      uint8
	Same       int64

	// Fertig bekommt jeden Schwung fertiger Striche, bereits auf Buf gemalt.
	// Sperre umschließt das Lesen und Schreiben von Buf, damit mehrere Maler
	// an derselben Ebene arbeiten können.
	Fertig  func([]Strich)
	Sperre  sync.Locker
	Abbruch func() bool
	Platz   chan struct{} // begrenzt die gleichzeitig rechnenden Kerne
}

// Male arbeitet sich vom großen zum kleinen Pinsel vor und setzt Striche dort,
// wo die Leinwand noch vom Ziel abweicht. Es liefert die Zahl der Striche.
func (a *Auftrag) Male() int {
	a.Bereich = a.Bereich.Schnitt(Rahmen{0, 0, a.W, a.H})
	if a.Bereich.Leer() {
		return 0
	}
	if a.Runden < 1 {
		a.Runden = 1
	}
	if a.Fein < 0.5 {
		a.Fein = 0.5
	}
	if a.Grob < a.Fein {
		a.Grob = a.Fein
	}
	gesamt := 0
	stufen := 1 + int(math.Round(math.Log(float64(a.Grob/a.Fein))/math.Log(1.9)))
	for i := 0; i < stufen; i++ {
		r := a.Grob
		if stufen > 1 {
			r = a.Grob * float32(math.Pow(float64(a.Fein/a.Grob), float64(i)/float64(stufen-1)))
		}
		runden := a.Runden
		if i == stufen-1 {
			runden += a.Runden / 2
		}
		for k := 0; k < runden; k++ {
			if a.Abbruch != nil && a.Abbruch() {
				return gesamt
			}
			n := a.durchgang(r, int64(i*100+k))
			gesamt += n
			if n == 0 {
				break
			}
		}
	}
	return gesamt
}

// durchgang geht einmal mit Pinselradius r über den Bereich. Die Fläche wird in
// Kacheln zerlegt, die in vier Farben wie ein Schachbrett abgearbeitet werden:
// Gleichfarbige Kacheln sind so weit voneinander weg, dass sich ihre Striche
// nie berühren. So malen alle Kerne gleichzeitig und das Ergebnis bleibt gleich.
func (a *Auftrag) durchgang(r float32, nr int64) int {
	reich := int(math.Ceil(float64(r)*reichweite)) + 2
	kachel := max(4*reich, 48)
	b := a.Bereich
	nx, ny := (b.X1-b.X0+kachel-1)/kachel, (b.Y1-b.Y0+kachel-1)/kachel
	var gesamt int64
	for farbe := 0; farbe < 4; farbe++ {
		if a.Abbruch != nil && a.Abbruch() {
			break
		}
		var liste []Rahmen
		for ky := farbe / 2; ky < ny; ky += 2 {
			for kx := farbe % 2; kx < nx; kx += 2 {
				x0, y0 := b.X0+kx*kachel, b.Y0+ky*kachel
				liste = append(liste, Rahmen{x0, y0, min(x0+kachel, b.X1), min(y0+kachel, b.Y1)})
			}
		}
		if len(liste) == 0 {
			continue
		}
		if a.Sperre != nil {
			a.Sperre.Lock()
			// Während des Wartens kann die Ebene umgebaut worden sein.
			if a.Abbruch != nil && a.Abbruch() {
				a.Sperre.Unlock()
				break
			}
		}
		ergebnis := make([][]Strich, len(liste))
		var naechste int64 = -1
		var wg sync.WaitGroup
		for w := 0; w < min(runtime.GOMAXPROCS(0), len(liste)); w++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if a.Platz != nil {
					a.Platz <- struct{}{}
					defer func() { <-a.Platz }()
				}
				h := &hand{a: a}
				for {
					i := int(atomic.AddInt64(&naechste, 1))
					if i >= len(liste) {
						return
					}
					h.rnd = rand.New(rand.NewSource(a.Same*7919 + nr*104729 + int64(i)*31 + int64(farbe)))
					ergebnis[i] = h.kachel(liste[i], r)
				}
			}()
		}
		wg.Wait()
		var alle []Strich
		for _, e := range ergebnis {
			alle = append(alle, e...)
		}
		if len(alle) > 0 && a.Fertig != nil {
			a.Fertig(alle)
		}
		if a.Sperre != nil {
			a.Sperre.Unlock()
		}
		gesamt += int64(len(alle))
	}
	return int(gesamt)
}

// Reichweite liefert, wie weit Striche mit Radius r über den Bereich hinausreichen.
func Reichweite(r float32) int { return int(math.Ceil(float64(r)*reichweite)) + 2 }

// reichweite: kein Strich reicht weiter als reichweite·r über den Startpunkt hinaus.
const reichweite = 8

// hand ist der Arbeitsplatz eines Kerns.
type hand struct {
	a     *Auftrag
	rnd   *rand.Rand
	alpha []float32
	t     []float32
}

type zelle struct {
	x, y   int
	fehler float32
}

func (h *hand) kachel(k Rahmen, r float32) []Strich {
	a := h.a
	schritt := max(1, int(r/3))
	zg := max(2, int(math.Round(float64(r)*1.25)))
	grenze := a.Toleranz * a.Toleranz * 3
	var zellen []zelle
	for y := k.Y0; y < k.Y1; y += zg {
		for x := k.X0; x < k.X1; x += zg {
			var summe, gew, maxi float32
			mx, my := x, y
			for v := y; v < min(y+zg, k.Y1); v += schritt {
				for u := x; u < min(x+zg, k.X1); u += schritt {
					i := v*a.W + u
					if !a.Hier[i] {
						continue
					}
					e := a.abweichung(i)
					summe += e
					gew++
					if e > maxi {
						maxi, mx, my = e, u, v
					}
				}
			}
			if gew > 0 && summe/gew > grenze {
				zellen = append(zellen, zelle{mx, my, summe})
			}
		}
	}
	sort.Slice(zellen, func(i, j int) bool { return zellen[i].fehler > zellen[j].fehler })
	var fertig []Strich
	for _, z := range zellen {
		// Die Stelle kann inzwischen von einem Nachbarstrich gedeckt sein.
		if a.abweichung(z.y*a.W+z.x) < grenze*0.5 {
			continue
		}
		if s, ok := h.strich(z.x, z.y, r); ok {
			s.Zeichnen(a.Buf, a.W, a.H)
			fertig = append(fertig, s)
		}
	}
	return fertig
}

func (a *Auftrag) abweichung(i int) float32 {
	z, p := a.Ziel[i*3:i*3+3:i*3+3], a.Buf[i*4:i*4+3:i*4+3]
	d0, d1, d2 := z[0]-p[0], z[1]-p[1], z[2]-p[2]
	return d0*d0 + d1*d1 + d2*d2
}

// richtung misst am Ziel, wohin die Form an dieser Stelle läuft (Strukturtensor).
func (a *Auftrag) richtung(x, y int, r float32) (cx, cy, klar float32) {
	n := max(1, int(r*1.2+0.5))
	st := max(1, n/3)
	var xx, yy, xy float32
	hell := func(u, v int) float32 {
		u, v = min(max(u, 0), a.W-1), min(max(v, 0), a.H-1)
		z := a.Ziel[(v*a.W+u)*3:]
		return z[0]*0.3 + z[1]*0.59 + z[2]*0.11
	}
	for v := y - n; v <= y+n; v += st {
		for u := x - n; u <= x+n; u += st {
			gx, gy := hell(u+st, v)-hell(u-st, v), hell(u, v+st)-hell(u, v-st)
			xx += gx * gx
			yy += gy * gy
			xy += gx * gy
		}
	}
	d := float32(math.Hypot(float64(xx-yy), float64(2*xy)))
	if d < 1e-9 {
		return 1, 0, 0
	}
	// Winkel quer zum stärksten Anstieg
	w := 0.5*math.Atan2(float64(2*xy), float64(xx-yy)) + math.Pi/2
	return float32(math.Cos(w)), float32(math.Sin(w)), d / (xx + yy + 1e-6)
}

func gerade(x, y, cx, cy, vor, zurueck, r, weich float32) Form {
	var f Form
	f.N = 2
	f.P[0] = [2]float32{x - cx*zurueck, y - cy*zurueck}
	f.P[1] = [2]float32{x + cx*vor, y + cy*vor}
	f.R0, f.R1, f.Weich, f.Deck = r, r, weich, 1
	return f
}

// strich sucht für eine Stelle den Strich, der die Abweichung am meisten senkt.
func (h *hand) strich(ix, iy int, r float32) (Strich, bool) {
	a := h.a
	x, y := float32(ix)+0.5, float32(iy)+0.5
	cx, cy, klar := a.richtung(ix, iy, r)
	var best Form
	var b0, b1 [3]float32
	bg := float32(0)
	probe := func(f Form) bool {
		if g, c0, c1 := h.gewinn(&f); g > bg {
			bg, best, b0, b1 = g, f, c0, c1
			return true
		}
		return false
	}
	for _, l := range [...]float32{0.4, 1.6, 4} {
		probe(gerade(x, y, cx, cy, l*r, l*r, r, 0.6))
	}
	probe(gerade(x, y, cx, cy, r, r, r*0.6, 0.3))
	if klar < 0.5 {
		probe(gerade(x, y, -cy, cx, 1.6*r, 1.6*r, r, 0.6))
	}
	probe(gerade(x, y, cx, cy, r, r, r*1.3, 1))
	if klar > 0.35 {
		if f, ok := a.verfolge(x, y, cx, cy, r); ok {
			probe(f)
		}
	}
	if bg <= 0 {
		return Strich{}, false
	}
	// Von Hand nachbessern: kleine Änderungen probieren, Besseres behalten.
	weite := r
	for i := 0; i < 14; i++ {
		f := best
		j := h.rnd.Intn(6)
		z := func() float32 { return float32(h.rnd.NormFloat64()) * weite * 0.5 }
		switch j {
		case 0:
			f.P[0][0] += z()
			f.P[0][1] += z()
		case 1:
			f.P[f.N-1][0] += z()
			f.P[f.N-1][1] += z()
		case 2:
			dx, dy := z(), z()
			for k := 0; k < f.N; k++ {
				f.P[k][0] += dx
				f.P[k][1] += dy
			}
		case 3:
			m := float32(math.Exp(h.rnd.NormFloat64() * 0.3))
			f.R0 = min(max(f.R0*m, r*0.4), r*1.6)
			f.R1 = min(max(f.R1*m, r*0.4), r*1.6)
		case 4:
			f.R1 = min(max(f.R1*float32(math.Exp(h.rnd.NormFloat64()*0.5)), r*0.25), r*1.6)
		case 5:
			f.Weich = min(max(f.Weich+float32(h.rnd.NormFloat64())*0.35, 0), 1)
		}
		f.R0, f.R1 = max(f.R0, 0.35), max(f.R1, 0.35)
		for k := 0; k < f.N; k++ {
			g := (reichweite - 1.7) * r
			f.P[k][0] = min(max(f.P[k][0], x-g), x+g)
			f.P[k][1] = min(max(f.P[k][1], y-g), y+g)
		}
		probe(f)
		weite *= 0.93
	}
	// Lohnt sich der Strich überhaupt?
	if bg < a.Toleranz*a.Toleranz*3*max(1, r*r*0.6) {
		return Strich{}, false
	}
	return Neu(&best, b0, b1, a.Maler), true
}

// verfolge führt den Pinsel der Form entlang, solange die Farbe ähnlich bleibt:
// so entstehen Haarsträhnen, Lidkanten, Faltenlinien.
func (a *Auftrag) verfolge(x, y, cx, cy, r float32) (Form, bool) {
	hol := func(px, py float32) (z [3]float32, ok bool) {
		u, v := int(px), int(py)
		if u < 0 || v < 0 || u >= a.W || v >= a.H {
			return z, false
		}
		copy(z[:], a.Ziel[(v*a.W+u)*3:])
		return z, true
	}
	start, _ := hol(x, y)
	weg := r * 2.4
	arm := func(dx, dy float32, n int) [][2]float32 {
		var p [][2]float32
		px, py := x, y
		for i := 0; i < n; i++ {
			px, py = px+dx*weg, py+dy*weg
			c, ok := hol(px, py)
			if !ok {
				break
			}
			d := (c[0]-start[0])*(c[0]-start[0]) + (c[1]-start[1])*(c[1]-start[1]) + (c[2]-start[2])*(c[2]-start[2])
			if d > 0.03 {
				break
			}
			p = append(p, [2]float32{px, py})
			nx, ny, k := a.richtung(int(px), int(py), r)
			if k < 0.3 {
				break
			}
			if nx*dx+ny*dy < 0 {
				nx, ny = -nx, -ny
			}
			if nx*dx+ny*dy < 0.5 {
				break
			}
			dx, dy = nx, ny
		}
		return p
	}
	vor, rueck := arm(cx, cy, 2), arm(-cx, -cy, 2)
	if len(vor)+len(rueck) < 2 {
		return Form{}, false
	}
	var f Form
	for i := len(rueck) - 1; i >= 0; i-- {
		f.P[f.N] = rueck[i]
		f.N++
	}
	f.P[f.N] = [2]float32{x, y}
	f.N++
	for _, p := range vor {
		f.P[f.N] = p
		f.N++
	}
	f.R0, f.R1, f.Weich, f.Deck = r*0.8, r*0.8, 0.5, 1
	return f, true
}

// gewinn mischt für eine Strichform die besten beiden Farben (kleinste
// Quadrate) und liefert, um wie viel der quadratische Fehler sinkt.
func (h *hand) gewinn(f *Form) (float32, [3]float32, [3]float32) {
	a := h.a
	var c0, c1 [3]float32
	b := f.Rahmen(a.W, a.H)
	if b.Leer() {
		return 0, c0, c1
	}
	sp := f.spur()
	st := max(1, int(max(f.R0, f.R1)/5))
	var a00, a01, a11 float64
	var y0, y1 [3]float64
	var alt, yy float64
	for y := b.Y0; y < b.Y1; y += st {
		i := y*a.W + b.X0
		for x := b.X0; x < b.X1; x, i = x+st, i+st {
			g := a.Gewicht[i]
			if g <= 0 {
				continue
			}
			al, t := sp.auftrag(float32(x)+0.5, float32(y)+0.5)
			if al <= 0 {
				continue
			}
			p1 := al * t
			p0 := al - p1
			gp0, gp1 := g*p0, g*p1
			a00 += float64(gp0 * p0)
			a01 += float64(gp0 * p1)
			a11 += float64(gp1 * p1)
			q := 1 - al
			z, c := a.Ziel[i*3:i*3+3:i*3+3], a.Buf[i*4:i*4+3:i*4+3]
			for k := 0; k < 3; k++ {
				e := z[k] - c[k]
				v := z[k] - q*c[k]
				alt += float64(g * e * e)
				yy += float64(g * v * v)
				y0[k] += float64(gp0 * v)
				y1[k] += float64(gp1 * v)
			}
		}
	}
	if a00+a11 < 1e-6 {
		return 0, c0, c1
	}
	reg := 1e-4 + 0.002*(a00+a11)
	neu := yy
	for k := 0; k < 3; k++ {
		// Regularisierung zieht beide Enden zur gemeinsamen Farbe
		m00, m01, m11 := a00+reg, a01-reg, a11+reg
		det := m00*m11 - m01*m01
		if det < 1e-9 {
			return 0, c0, c1
		}
		u := (y0[k]*m11 - y1[k]*m01) / det
		v := (y1[k]*m00 - y0[k]*m01) / det
		u, v = math.Max(0, math.Min(1, u)), math.Max(0, math.Min(1, v))
		c0[k], c1[k] = float32(u), float32(v)
		neu += -2*(u*y0[k]+v*y1[k]) + u*u*a00 + 2*u*v*a01 + v*v*a11
	}
	return float32((alt - neu) * float64(st*st)), c0, c1
}
