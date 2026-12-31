package atelier

import (
	"fmt"
	"image"
	"image/color"
	"math"
	"slices"

	"golang.org/x/image/draw"
	"golang.org/x/image/font"
	"golang.org/x/image/font/basicfont"
	"golang.org/x/image/math/fixed"

	"staffelei/internal/pinsel"
	"staffelei/internal/schablone"
)

// Zusammen legt alle sichtbaren Ebenen übereinander (RGB 0..1, Ausschnitt r).
// nur beschränkt auf eine einzelne Ebene auf weißem Grund.
func (a *Atelier) Zusammen(r pinsel.Rahmen, nur *Ebene) []float32 {
	a.mu.RLock()
	liste := slices.Clone(a.Ebenen)
	a.mu.RUnlock()
	if nur != nil {
		liste = []*Ebene{nur}
	}
	rw := r.X1 - r.X0
	acc := make([]float32, rw*(r.Y1-r.Y0)*3)
	if nur != nil {
		for i := range acc {
			acc[i] = 1
		}
	}
	for _, e := range liste {
		if !e.Sichtbar && nur == nil {
			continue
		}
		s := r.Schnitt(e.rahmen())
		if s.Leer() {
			continue
		}
		t := pinsel.Rahmen{X0: s.X0 - e.X, Y0: s.Y0 - e.Y, X1: s.X1 - e.X, Y1: s.Y1 - e.Y}
		e.sperre.sperren(t)
		e.mu.Lock()
		l := lage{e.X, e.Y, e.W, e.H, e.buf, e.Maske, e.Deckkraft}
		e.mu.Unlock()
		n := max(1, (r.Y1-r.Y0)/64)
		parallel(n, func(i int) {
			y0, y1 := r.Y0+(r.Y1-r.Y0)*i/n, r.Y0+(r.Y1-r.Y0)*(i+1)/n
			l.legeAuf(acc[(y0-r.Y0)*rw*3:(y1-r.Y0)*rw*3], pinsel.Rahmen{X0: r.X0, Y0: y0, X1: r.X1, Y1: y1})
		})
		e.sperre.freigeben(t)
	}
	return acc
}

func alsBild(acc []float32, w, h int) *image.RGBA {
	return &image.RGBA{Pix: nachRGBA(acc), Stride: w * 4, Rect: image.Rect(0, 0, w, h)}
}

// Ganz ist der Bereich der ganzen Leinwand.
func (a *Atelier) Ganz() pinsel.Rahmen { return pinsel.Rahmen{X0: 0, Y0: 0, X1: a.W, Y1: a.H} }

// Fertigbild liefert das gemalte Bild.
func (a *Atelier) Fertigbild() *image.RGBA { return alsBild(a.Zusammen(a.Ganz(), nil), a.W, a.H) }

func (a *Atelier) vorlageAusschnitt(r pinsel.Rahmen) []float32 {
	w := r.X1 - r.X0
	f := make([]float32, w*(r.Y1-r.Y0)*3)
	for y := r.Y0; y < r.Y1; y++ {
		z := a.Vorlage[(y*a.W+r.X0)*3 : (y*a.W+r.X1)*3]
		o := f[(y-r.Y0)*w*3:]
		for i, v := range z {
			o[i] = float32(v) / 255
		}
	}
	return f
}

// Veraendert sagt, ob das Bild absichtlich von der Vorlage abweicht.
func (a *Atelier) Veraendert() bool { return a.veraendert.Load() }

// Vergleiche misst, wie nah das Gemalte an der Vorlage ist.
func (a *Atelier) Vergleiche(r pinsel.Rahmen) (pinsel.Guete, bool) {
	if a.Vorlage == nil {
		return pinsel.Guete{}, false
	}
	r = r.Schnitt(a.Ganz())
	if r.Leer() {
		return pinsel.Guete{}, false
	}
	w, h := r.X1-r.X0, r.Y1-r.Y0
	return pinsel.Messe(a.vorlageAusschnitt(r), a.Zusammen(r, nil), nil, w, h, pinsel.Rahmen{X0: 0, Y0: 0, X1: w, Y1: h}), true
}

// Blick beschreibt, was sich Claude ansehen möchte.
type Blick struct {
	Art     string // vorlage, bild, vergleich, fehler
	R       pinsel.Rahmen
	Ebene   *Ebene // nur diese Ebene
	Umrisse bool   // Schablonen einzeichnen
	Seite   int    // längste Bildseite
}

// Ansehen rendert einen Ausschnitt mit Koordinatenlineal.
func (a *Atelier) Ansehen(b Blick) (*image.RGBA, error) {
	if b.R.Leer() {
		b.R = a.Ganz()
	}
	r := b.R.Schnitt(a.Ganz())
	if r.X1-r.X0 < 4 || r.Y1-r.Y0 < 4 {
		return nil, fmt.Errorf("Der Ausschnitt ist leer oder zu klein. Die Leinwand ist %d×%d", a.W, a.H)
	}
	if a.Vorlage == nil && b.Art != "bild" {
		return nil, fmt.Errorf("Es gibt keine Vorlage, nur das Bild selbst")
	}
	if b.Seite <= 0 {
		b.Seite = 1000
	}
	w, h := r.X1-r.X0, r.Y1-r.Y0
	var teile []*image.RGBA
	var titel []string
	nimm := func(f []float32, t string) {
		teile, titel = append(teile, alsBild(f, w, h)), append(titel, t)
	}
	switch b.Art {
	case "vorlage":
		nimm(a.vorlageAusschnitt(r), "Vorlage")
	case "bild", "":
		nimm(a.Zusammen(r, b.Ebene), "Gemalt")
	case "vergleich":
		nimm(a.vorlageAusschnitt(r), "Vorlage")
		nimm(a.Zusammen(r, b.Ebene), "Gemalt")
	case "fehler":
		v, g := a.vorlageAusschnitt(r), a.Zusammen(r, nil)
		f := make([]float32, len(v))
		for i := 0; i < len(v); i += 3 {
			d := float32(math.Abs(float64(v[i]-g[i]))+math.Abs(float64(v[i+1]-g[i+1]))+math.Abs(float64(v[i+2]-g[i+2]))) / 3
			t := min(1, d*8) // 32 von 255 = volle Farbe
			grau := (v[i] + v[i+1] + v[i+2]) / 3 * 0.35
			f[i], f[i+1], f[i+2] = grau+t*(1-grau), grau+max(0, t-0.5)*1.4, grau*(1-t)
		}
		nimm(f, "Abweichung (gelb = stark)")
	default:
		return nil, fmt.Errorf("Unbekannte Ansicht %q; möglich: vorlage, bild, vergleich, fehler", b.Art)
	}
	nebeneinander := len(teile) == 2 && float64(w)/float64(h) < 1.5
	s := float64(b.Seite) / float64(max(w, h))
	if nebeneinander {
		s = min(s, float64(b.Seite)*1.5/float64(2*w))
	} else if len(teile) == 2 {
		s = min(s, float64(b.Seite)*1.5/float64(2*h))
	}
	s = min(s, 6)
	if s > 1 && s < 1.15 {
		s = 1
	}
	const links, oben = 34, 16
	zw, zh := max(1, int(float64(w)*s+0.5)), max(1, int(float64(h)*s+0.5))
	bw, bh := zw+links, zh+oben
	n := len(teile)
	gesamt := image.Rect(0, 0, bw*n, bh)
	if n == 2 && !nebeneinander {
		gesamt = image.Rect(0, 0, bw, bh*n)
	}
	aus := image.NewRGBA(gesamt)
	draw.Draw(aus, gesamt, image.NewUniform(color.RGBA{28, 28, 30, 255}), image.Point{}, draw.Src)
	// Linealschritt so, dass die Zahlen lesbar bleiben
	schritt := 1000
	for _, k := range []int{5, 10, 20, 25, 50, 100, 200, 250, 500} {
		if float64(k)*s >= 58 {
			schritt = k
			break
		}
	}
	for i, t := range teile {
		o := image.Pt(i*bw, 0)
		if n == 2 && !nebeneinander {
			o = image.Pt(0, i*bh)
		}
		ziel := image.Rect(o.X+links, o.Y+oben, o.X+links+zw, o.Y+oben+zh)
		if s == 1 {
			draw.Draw(aus, ziel, t, image.Point{}, draw.Src)
		} else if s > 1 {
			draw.CatmullRom.Scale(aus, ziel, t, t.Bounds(), draw.Src, nil)
		} else {
			draw.BiLinear.Scale(aus, ziel, t, t.Bounds(), draw.Src, nil)
		}
		if b.Umrisse {
			a.zeichneUmrisse(aus, ziel, r, s)
		}
		linie := func(x0, y0, x1, y1 int) {
			for y := y0; y < y1; y++ {
				for x := x0; x < x1; x++ {
					p := aus.PixOffset(x, y)
					hell := int(aus.Pix[p])+int(aus.Pix[p+1])+int(aus.Pix[p+2]) > 384
					for k := 0; k < 3; k++ {
						v := int(aus.Pix[p+k])
						if hell {
							v -= 34
						} else {
							v += 38
						}
						aus.Pix[p+k] = uint8(min(max(v, 0), 255))
					}
				}
			}
		}
		for x := (r.X0 + schritt - 1) / schritt * schritt; x < r.X1; x += schritt {
			px := ziel.Min.X + int(float64(x-r.X0)*s)
			linie(px, ziel.Min.Y, px+1, ziel.Max.Y)
			schreibe(aus, px+2, o.Y+12, fmt.Sprint(x), color.RGBA{230, 230, 235, 255})
		}
		for y := (r.Y0 + schritt - 1) / schritt * schritt; y < r.Y1; y += schritt {
			py := ziel.Min.Y + int(float64(y-r.Y0)*s)
			linie(ziel.Min.X, py, ziel.Max.X, py+1)
			schreibe(aus, o.X+3, min(py+11, ziel.Max.Y-1), fmt.Sprint(y), color.RGBA{230, 230, 235, 255})
		}
		schreibe(aus, ziel.Min.X+4, ziel.Max.Y-5, titel[i], color.RGBA{255, 214, 90, 255})
	}
	return aus, nil
}

func schreibe(b *image.RGBA, x, y int, t string, c color.Color) {
	for _, v := range [2]struct {
		dx int
		c  color.Color
	}{{1, color.RGBA{0, 0, 0, 255}}, {0, c}} {
		d := font.Drawer{Dst: b, Src: image.NewUniform(v.c), Face: basicfont.Face7x13, Dot: fixed.P(x+v.dx, y+v.dx)}
		d.DrawString(t)
	}
}

// Farbtafel für Umrisse und Maler.
var Tafel = [][3]uint8{{255, 92, 70}, {64, 156, 255}, {255, 196, 40}, {52, 199, 120}, {200, 110, 255}, {255, 130, 190}, {40, 205, 210}, {255, 150, 50},
	{150, 210, 60}, {130, 130, 255}, {230, 70, 130}, {90, 220, 170}, {210, 170, 110}, {110, 190, 255}, {240, 240, 120}, {190, 150, 230}}

func (a *Atelier) zeichneUmrisse(b *image.RGBA, ziel image.Rectangle, r pinsel.Rahmen, s float64) {
	a.mu.RLock()
	liste := slices.Clone(a.Ebenen)
	a.mu.RUnlock()
	for i, e := range liste {
		if e.Maske == nil {
			continue
		}
		f := Tafel[i%len(Tafel)]
		c := color.RGBA{f[0], f[1], f[2], 255}
		var gx, gy, gn float64
		for _, p := range e.Umriss(1) {
			for k := range p {
				q := p[(k+1)%len(p)]
				x0, y0 := (float64(p[k][0])-float64(r.X0))*s, (float64(p[k][1])-float64(r.Y0))*s
				x1, y1 := (float64(q[0])-float64(r.X0))*s, (float64(q[1])-float64(r.Y0))*s
				n := int(math.Max(math.Abs(x1-x0), math.Abs(y1-y0))) + 1
				for j := 0; j < n; j++ {
					t := float64(j) / float64(n)
					pt := image.Pt(ziel.Min.X+int(x0+(x1-x0)*t), ziel.Min.Y+int(y0+(y1-y0)*t))
					if pt.In(ziel) {
						b.SetRGBA(pt.X, pt.Y, c)
						if pt.X+1 < ziel.Max.X {
							b.SetRGBA(pt.X+1, pt.Y, c)
						}
						gx += float64(pt.X)
						gy += float64(pt.Y)
						gn++
					}
				}
			}
		}
		if gn > 0 {
			schreibe(b, int(gx/gn)-len(e.Name)*3, int(gy/gn), e.Name, c)
		}
	}
}

// Umriss liefert die Kontur der Schablone in Leinwandkoordinaten.
func (e *Ebene) Umriss(genau float32) []schablone.Polygon {
	if e.Maske == nil {
		return nil
	}
	f := make([]float32, len(e.Maske))
	for i, m := range e.Maske {
		f[i] = float32(m) / 255
	}
	return schablone.Umriss(f, e.W, e.H, float32(e.X), float32(e.Y), 1, genau)
}

// Farbe misst Vorlage und Bild an einem Punkt (Mittel über 3×3 Pixel).
func (a *Atelier) Farbe(x, y int) (vorlage, bild [3]uint8, ok bool) {
	r := pinsel.Rahmen{X0: x - 1, Y0: y - 1, X1: x + 2, Y1: y + 2}.Schnitt(a.Ganz())
	if r.Leer() {
		return
	}
	mittel := func(f []float32) (c [3]uint8) {
		for k := 0; k < 3; k++ {
			var s float32
			for i := k; i < len(f); i += 3 {
				s += f[i]
			}
			c[k] = byte8(s / float32(len(f)/3))
		}
		return
	}
	if a.Vorlage != nil {
		vorlage = mittel(a.vorlageAusschnitt(r))
	}
	return vorlage, mittel(a.Zusammen(r, nil)), true
}

// Miniatur zeigt eine Ebene klein und durchsichtig. Mit sicht wird sie auf den
// Teil zugeschnitten, auf dem etwas gemalt ist; o ist die Lage des gezeigten
// Teils auf der Leinwand.
func (a *Atelier) Miniatur(id, seite int, sicht bool) (_ image.Image, o pinsel.Rahmen) {
	a.mu.RLock()
	i := slices.IndexFunc(a.Ebenen, func(e *Ebene) bool { return e.ID == id })
	var e *Ebene
	if i >= 0 {
		e = a.Ebenen[i]
	}
	a.mu.RUnlock()
	if e == nil {
		return nil, o
	}
	e.sperre.sperren(alles)
	defer e.sperre.freigeben(alles)
	o = e.rahmen()
	if sicht {
		o = e.sichtRahmen().Schnitt(o)
	}
	x0, y0, bw, bh := o.X0-e.X, o.Y0-e.Y, o.X1-o.X0, o.Y1-o.Y0
	s := max(1, float64(max(bw, bh))/float64(seite))
	w, h := max(1, int(float64(bw)/s)), max(1, int(float64(bh)/s))
	im := image.NewNRGBA(image.Rect(0, 0, w, h))
	n := max(1, int(s/3))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			var c [4]float32
			var k float32
			for v := 0; v < 3; v++ {
				for u := 0; u < 3; u++ {
					px, py := min(x0+int(float64(x)*s)+u*n, e.W-1), min(y0+int(float64(y)*s)+v*n, e.H-1)
					q := e.buf[(py*e.W+px)*4:]
					m := float32(1)
					if e.Maske != nil {
						m = float32(e.Maske[py*e.W+px]) / 255
					}
					for j := range c {
						c[j] += q[j] * m
					}
					k++
				}
			}
			if c[3] > 0 {
				im.SetNRGBA(x, y, color.NRGBA{R: byte8(c[0] / c[3]), G: byte8(c[1] / c[3]), B: byte8(c[2] / c[3]), A: byte8(c[3] / k)})
			}
		}
	}
	return im, o
}

// SetzeTitel benennt das Bild um.
func (a *Atelier) SetzeTitel(t string) {
	a.mu.Lock()
	a.Titel = t
	a.mu.Unlock()
	a.melde()
}
