// Package pinsel ist das eigentliche Malwerkzeug von Staffelei.
//
// Alles, was auf der Leinwand landet, entsteht durch Strich.Zeichnen. Es gibt
// keinen Weg, Pixel der Vorlage auf die Leinwand zu übertragen: Die Anpassung
// (anpassen.go) liest die Vorlage nur, um Lage, Breite und Farbe eines Strichs
// zu bestimmen – so wie ein Maler hinschaut und eine Farbe mischt.
package pinsel

import "math"

// MaxPunkte ist die größte Zahl von Stützpunkten eines Strichs.
const MaxPunkte = 6

const (
	ortEinheit    = 16   // Stützpunkte: 1/16 Pixel
	radiusEinheit = 32   // Radien: 1/32 Pixel
	ortVersatz    = 1024 // Striche dürfen bis 1024 px links/oben außerhalb beginnen
)

// Strich ist ein einzelner Pinselstrich. Die Werte sind gerundet gespeichert,
// damit ein gespeichertes Bild beim erneuten Malen exakt gleich aussieht.
type Strich struct {
	P      [MaxPunkte][2]uint16 // Stützpunkte, siehe Ort
	N      uint8                // Zahl der Stützpunkte (1..MaxPunkte)
	Weich  uint8                // 0 = harte Kante, 255 = ganz weich
	Deck   uint8                // Deckkraft
	Maler  uint8                // wer ihn gemalt hat
	R0, R1 uint16               // Radius am Anfang und am Ende
	C0, C1 [3]uint8             // Farbe am Anfang und am Ende (doppelt geladener Pinsel)
	Art    uint8                // Malen oder Radieren
}

// Arten von Strichen.
const (
	Malen    uint8 = 0
	Radieren uint8 = 1
)

func rundeOrt(v float32) uint16 {
	q := math.Round(float64(v+ortVersatz) * ortEinheit)
	return uint16(math.Max(0, math.Min(65535, q)))
}

func ort(v uint16) float32 { return float32(v)/ortEinheit - ortVersatz }

func rundeRadius(v float32) uint16 {
	return uint16(math.Max(1, math.Min(65535, math.Round(float64(v)*radiusEinheit))))
}

func rundeByte(v float32) uint8 {
	if v <= 0 {
		return 0
	}
	if v >= 1 {
		return 255
	}
	return uint8(v*255 + 0.5)
}

// Form ist die ungerundete Beschreibung eines Strichs ohne Farbe.
type Form struct {
	P      [MaxPunkte][2]float32
	N      int
	R0, R1 float32
	Weich  float32
	Deck   float32
}

// Neu macht aus Form und Farben einen speicherbaren Strich.
func Neu(f *Form, c0, c1 [3]float32, maler uint8) Strich {
	var s Strich
	s.N = uint8(f.N)
	for i := 0; i < f.N; i++ {
		s.P[i] = [2]uint16{rundeOrt(f.P[i][0]), rundeOrt(f.P[i][1])}
	}
	s.R0, s.R1 = rundeRadius(f.R0), rundeRadius(f.R1)
	s.Weich, s.Deck, s.Maler = rundeByte(f.Weich), rundeByte(f.Deck), maler
	for k := 0; k < 3; k++ {
		s.C0[k], s.C1[k] = rundeByte(c0[k]), rundeByte(c1[k])
	}
	return s
}

// Form liefert die Geometrie des gespeicherten Strichs.
func (s *Strich) Form() Form {
	var f Form
	f.N = int(s.N)
	for i := 0; i < f.N; i++ {
		f.P[i] = [2]float32{ort(s.P[i][0]), ort(s.P[i][1])}
	}
	f.R0, f.R1 = float32(s.R0)/radiusEinheit, float32(s.R1)/radiusEinheit
	f.Weich, f.Deck = float32(s.Weich)/255, float32(s.Deck)/255
	return f
}

// Farben liefert Anfangs- und Endfarbe als 0..1.
func (s *Strich) Farben() (c0, c1 [3]float32) {
	for k := 0; k < 3; k++ {
		c0[k], c1[k] = float32(s.C0[k])/255, float32(s.C1[k])/255
	}
	return
}

// Ende liefert den letzten Punkt (dort sitzt der Pinsel nach dem Strich).
func (s *Strich) Ende() (x, y float32) {
	i := int(s.N) - 1
	if i < 0 {
		return 0, 0
	}
	return ort(s.P[i][0]), ort(s.P[i][1])
}

// Rahmen ist ein halboffenes Pixelrechteck.
type Rahmen struct{ X0, Y0, X1, Y1 int }

// Leer sagt, ob der Rahmen keine Pixel enthält.
func (r Rahmen) Leer() bool { return r.X1 <= r.X0 || r.Y1 <= r.Y0 }

// Schnitt liefert die Überlappung.
func (r Rahmen) Schnitt(o Rahmen) Rahmen {
	return Rahmen{max(r.X0, o.X0), max(r.Y0, o.Y0), min(r.X1, o.X1), min(r.Y1, o.Y1)}
}

// Dazu liefert das kleinste Rechteck um beide.
func (r Rahmen) Dazu(o Rahmen) Rahmen {
	if r.Leer() {
		return o
	}
	if o.Leer() {
		return r
	}
	return Rahmen{min(r.X0, o.X0), min(r.Y0, o.Y0), max(r.X1, o.X1), max(r.Y1, o.Y1)}
}

// Rahmen des Strichs, auf w×h beschnitten.
func (f *Form) Rahmen(w, h int) Rahmen {
	x0, y0 := f.P[0][0], f.P[0][1]
	x1, y1 := x0, y0
	for i := 1; i < f.N; i++ {
		x0, x1 = min(x0, f.P[i][0]), max(x1, f.P[i][0])
		y0, y1 = min(y0, f.P[i][1]), max(y1, f.P[i][1])
	}
	r := max(f.R0, f.R1) + 0.5
	b := Rahmen{
		int(math.Ceil(float64(x0 - r - 0.5))), int(math.Ceil(float64(y0 - r - 0.5))),
		int(math.Floor(float64(x1+r-0.5))) + 1, int(math.Floor(float64(y1+r-0.5))) + 1,
	}
	return b.Schnitt(Rahmen{0, 0, w, h})
}

type abschnitt struct {
	ax, ay, dx, dy float32
	inv            float32 // 1/Länge²
	t0, dt         float32 // Anteil an der Gesamtlänge
}

type spur struct {
	seg    [MaxPunkte]abschnitt
	n      int
	r0, dr float32
	weich  float32
	deck   float32
}

func (f *Form) spur() spur {
	var s spur
	s.r0, s.dr, s.weich, s.deck = f.R0, f.R1-f.R0, f.Weich, f.Deck
	if f.N <= 1 {
		s.n = 1
		s.seg[0] = abschnitt{ax: f.P[0][0], ay: f.P[0][1]}
		return s
	}
	var gesamt float32
	var len_ [MaxPunkte]float32
	for i := 0; i+1 < f.N; i++ {
		dx, dy := f.P[i+1][0]-f.P[i][0], f.P[i+1][1]-f.P[i][1]
		len_[i] = float32(math.Sqrt(float64(dx*dx + dy*dy)))
		gesamt += len_[i]
	}
	if gesamt < 1e-4 {
		s.n = 1
		s.seg[0] = abschnitt{ax: f.P[0][0], ay: f.P[0][1]}
		return s
	}
	var t float32
	for i := 0; i+1 < f.N; i++ {
		dx, dy := f.P[i+1][0]-f.P[i][0], f.P[i+1][1]-f.P[i][1]
		a := abschnitt{ax: f.P[i][0], ay: f.P[i][1], dx: dx, dy: dy, t0: t, dt: len_[i] / gesamt}
		if l2 := dx*dx + dy*dy; l2 > 1e-8 {
			a.inv = 1 / l2
		}
		s.seg[i] = a
		t += a.dt
	}
	s.n = f.N - 1
	return s
}

// auftrag liefert Deckkraft und Lage entlang des Strichs für einen Punkt.
func (s *spur) auftrag(x, y float32) (alpha, t float32) {
	best := float32(1e30) // Abstand minus Radius
	var br float32
	for i := 0; i < s.n; i++ {
		a := &s.seg[i]
		px, py := x-a.ax, y-a.ay
		u := (px*a.dx + py*a.dy) * a.inv
		if u < 0 {
			u = 0
		} else if u > 1 {
			u = 1
		}
		ex, ey := px-u*a.dx, py-u*a.dy
		tt := a.t0 + u*a.dt
		r := s.r0 + s.dr*tt
		aussen := r + 0.5
		d2 := ex*ex + ey*ey
		if d2 >= aussen*aussen {
			continue
		}
		d := float32(math.Sqrt(float64(d2)))
		if v := d - r; v < best {
			best, t, br = v, tt, r
		}
	}
	if best > 0.5 {
		return 0, 0
	}
	// 1 px Kantenglättung, dazu die Weichheit des Pinsels
	u := (0.5 - best) / (1 + br*s.weich)
	if u >= 1 {
		return s.deck, t
	}
	return u * u * (3 - 2*u) * s.deck, t
}

// Zeichnen malt den Strich in einen vormultiplizierten RGBA-Puffer (float32,
// 0..1) der Größe w×h und liefert den berührten Bereich.
func (s *Strich) Zeichnen(buf []float32, w, h int) Rahmen {
	return s.ZeichneStreifen(buf, w, h, 0, h)
}

// Rahmen liefert den Bereich, den der Strich auf einer w×h-Fläche berührt.
func (s *Strich) Rahmen(w, h int) Rahmen {
	f := s.Form()
	return f.Rahmen(w, h)
}

// Schiebe verschiebt den Strich um ganze Pixel; das Ergebnis bleibt exakt gleich.
func (s *Strich) Schiebe(dx, dy int) {
	for i := 0; i < int(s.N); i++ {
		s.P[i][0] = uint16(min(max(int(s.P[i][0])+dx*ortEinheit, 0), 65535))
		s.P[i][1] = uint16(min(max(int(s.P[i][1])+dy*ortEinheit, 0), 65535))
	}
}

// ZeichneStreifen malt nur die Zeilen y0 bis y1 des Strichs. So können mehrere
// Kerne ein Bild gemeinsam neu malen, ohne sich in die Quere zu kommen.
func (s *Strich) ZeichneStreifen(buf []float32, w, h, y0, y1 int) Rahmen {
	f := s.Form()
	b := f.Rahmen(w, h)
	b.Y0, b.Y1 = max(b.Y0, y0), min(b.Y1, y1)
	if b.Leer() {
		return b
	}
	if s.Art == Radieren {
		return s.radieren(&f, b, buf, w)
	}
	sp := f.spur()
	c0, c1 := s.Farben()
	d := [3]float32{c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]}
	for y := b.Y0; y < b.Y1; y++ {
		i := (y*w + b.X0) * 4
		for x := b.X0; x < b.X1; x++ {
			a, t := sp.auftrag(float32(x)+0.5, float32(y)+0.5)
			if a > 0 {
				p := buf[i : i+4 : i+4]
				q := 1 - a
				p[0] = p[0]*q + (c0[0]+t*d[0])*a
				p[1] = p[1]*q + (c0[1]+t*d[1])*a
				p[2] = p[2]*q + (c0[2]+t*d[2])*a
				p[3] = p[3]*q + a
			}
			i += 4
		}
	}
	return b
}

// radieren nimmt Farbe weg (für freie Ebenen).
func (s *Strich) radieren(f *Form, b Rahmen, buf []float32, w int) Rahmen {
	sp := f.spur()
	for y := b.Y0; y < b.Y1; y++ {
		i := (y*w + b.X0) * 4
		for x := b.X0; x < b.X1; x++ {
			if a, _ := sp.auftrag(float32(x)+0.5, float32(y)+0.5); a > 0 {
				q := 1 - a
				buf[i] *= q
				buf[i+1] *= q
				buf[i+2] *= q
				buf[i+3] *= q
			}
			i += 4
		}
	}
	return b
}
