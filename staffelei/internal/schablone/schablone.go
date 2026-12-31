// Package schablone schneidet Schablonen: Claude umreißt grob, was zu einer
// Ebene gehört, und die Schablone legt sich an die echten Kanten an.
package schablone

import (
	"image"
	"math"

	"golang.org/x/image/vector"
)

// Polygon ist ein geschlossener Umriss in Bildpunkten.
type Polygon [][2]float32

// Rahmen aller Polygone.
func Rahmen(ps []Polygon) (x0, y0, x1, y1 float32) {
	x0, y0, x1, y1 = 1e9, 1e9, -1e9, -1e9
	for _, p := range ps {
		for _, q := range p {
			x0, x1 = min(x0, q[0]), max(x1, q[0])
			y0, y1 = min(y0, q[1]), max(y1, q[1])
		}
	}
	return
}

// Fuelle rastert Polygone mit Kantenglättung in ein w×h-Feld (0..1). Punkte
// werden um (-ox,-oy) verschoben und mit s skaliert.
func Fuelle(ps []Polygon, w, h int, ox, oy, s float32) []float32 {
	aus := make([]float32, w*h)
	if w <= 0 || h <= 0 {
		return aus
	}
	r := vector.NewRasterizer(w, h)
	for _, p := range ps {
		if len(p) < 3 {
			continue
		}
		r.MoveTo((p[0][0]-ox)*s, (p[0][1]-oy)*s)
		for _, q := range p[1:] {
			r.LineTo((q[0]-ox)*s, (q[1]-oy)*s)
		}
		r.ClosePath()
	}
	al := image.NewAlpha(image.Rect(0, 0, w, h))
	r.Draw(al, al.Bounds(), image.Opaque, image.Point{})
	for i, v := range al.Pix {
		aus[i] = float32(v) / 255
	}
	return aus
}

// Weich zeichnet ein Feld mit drei Kastenfiltern weich (≈ Gauß mit Radius r).
func Weich(f []float32, w, h int, r float32) []float32 {
	if r < 0.4 {
		return f
	}
	k := kern(r)
	n := len(k) / 2
	tmp, aus := make([]float32, len(f)), make([]float32, len(f))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			var s float32
			for i, g := range k {
				s += g * f[y*w+min(max(x+i-n, 0), w-1)]
			}
			tmp[y*w+x] = s
		}
	}
	for y := 0; y < h; y++ {
		z := aus[y*w : y*w+w]
		for i, g := range k {
			q := tmp[min(max(y+i-n, 0), h-1)*w:]
			for x := range z {
				z[x] += g * q[x]
			}
		}
	}
	return aus
}

func kern(s float32) []float32 {
	n := int(math.Ceil(float64(s) * 2.6))
	k := make([]float32, 2*n+1)
	var su float32
	for i := range k {
		d := float32(i-n) / s
		k[i] = float32(math.Exp(float64(-d * d / 2)))
		su += k[i]
	}
	for i := range k {
		k[i] /= su
	}
	return k
}

// Weite vergrößert eine 0/1-Fläche um r Pixel (r<0 verkleinert).
func Weite(f []float32, w, h int, r float32) []float32 {
	aus := make([]float32, len(f))
	if r >= 0 {
		d := Abstand(f, w, h, true)
		for i := range aus {
			if d[i] <= r {
				aus[i] = 1
			}
		}
		return aus
	}
	d := Abstand(f, w, h, false)
	for i := range aus {
		if d[i] > -r {
			aus[i] = 1
		}
	}
	return aus
}

// Abstand liefert je Pixel den Abstand zur nächsten Innenfläche (innen=true)
// oder zur nächsten Außenfläche.
func Abstand(f []float32, w, h int, innen bool) []float32 {
	d := make([]float32, w*h)
	for i, v := range f {
		if (v >= 0.5) != innen {
			d[i] = 1e6
		}
	}
	const g, q = 1, 1.41421
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			i := y*w + x
			if x > 0 {
				d[i] = min(d[i], d[i-1]+g)
			}
			if y > 0 {
				d[i] = min(d[i], d[i-w]+g)
				if x > 0 {
					d[i] = min(d[i], d[i-w-1]+q)
				}
				if x < w-1 {
					d[i] = min(d[i], d[i-w+1]+q)
				}
			}
		}
	}
	for y := h - 1; y >= 0; y-- {
		for x := w - 1; x >= 0; x-- {
			i := y*w + x
			if x < w-1 {
				d[i] = min(d[i], d[i+1]+g)
			}
			if y < h-1 {
				d[i] = min(d[i], d[i+w]+g)
				if x < w-1 {
					d[i] = min(d[i], d[i+w+1]+q)
				}
				if x > 0 {
					d[i] = min(d[i], d[i+w-1]+q)
				}
			}
		}
	}
	return d
}

// Umriss zieht aus einem Feld die Linie bei 0,5 nach (Marching Squares) und
// vereinfacht sie. Innen liegt links der Laufrichtung, Löcher laufen andersherum.
func Umriss(f []float32, w, h int, ox, oy, s, genau float32) []Polygon {
	wert := func(x, y int) float32 {
		if x < 0 || y < 0 || x >= w || y >= h {
			return 0
		}
		return f[y*w+x]
	}
	type pt [2]int32 // Kantenschlüssel: doppelte Koordinaten der Kantenmitte
	weiter := map[pt]pt{}
	ort := map[pt][2]float32{}
	kante := func(x0, y0, x1, y1 int) pt {
		k := pt{int32(x0 + x1), int32(y0 + y1)}
		if _, ok := ort[k]; !ok {
			a, b := wert(x0, y0), wert(x1, y1)
			t := float32(0.5)
			if a != b {
				t = (0.5 - a) / (b - a)
			}
			ort[k] = [2]float32{(float32(x0)+t*float32(x1-x0)+0.5)/s + ox, (float32(y0)+t*float32(y1-y0)+0.5)/s + oy}
		}
		return k
	}
	for y := -1; y < h; y++ {
		for x := -1; x < w; x++ {
			c := 0
			if wert(x, y) >= 0.5 {
				c |= 1
			}
			if wert(x+1, y) >= 0.5 {
				c |= 2
			}
			if wert(x+1, y+1) >= 0.5 {
				c |= 4
			}
			if wert(x, y+1) >= 0.5 {
				c |= 8
			}
			if c == 0 || c == 15 {
				continue
			}
			o := func() pt { return kante(x, y, x+1, y) }
			r := func() pt { return kante(x+1, y, x+1, y+1) }
			u := func() pt { return kante(x, y+1, x+1, y+1) }
			l := func() pt { return kante(x, y, x, y+1) }
			switch c {
			case 1:
				weiter[l()] = o()
			case 2:
				weiter[o()] = r()
			case 3:
				weiter[l()] = r()
			case 4:
				weiter[r()] = u()
			case 5:
				weiter[l()] = o()
				weiter[r()] = u()
			case 6:
				weiter[o()] = u()
			case 7:
				weiter[l()] = u()
			case 8:
				weiter[u()] = l()
			case 9:
				weiter[u()] = o()
			case 10:
				weiter[o()] = r()
				weiter[u()] = l()
			case 11:
				weiter[u()] = r()
			case 12:
				weiter[r()] = l()
			case 13:
				weiter[r()] = o()
			case 14:
				weiter[o()] = l()
			}
		}
	}
	var aus []Polygon
	for len(weiter) > 0 {
		// festen Startpunkt wählen, damit das Ergebnis wiederholbar ist
		var start pt
		erst := true
		if len(weiter) < 4096 {
			for k := range weiter {
				if erst || k[1] < start[1] || k[1] == start[1] && k[0] < start[0] {
					start, erst = k, false
				}
			}
		} else {
			for k := range weiter {
				start = k
				break
			}
		}
		var p Polygon
		for k := start; ; {
			n, ok := weiter[k]
			if !ok {
				break
			}
			delete(weiter, k)
			p = append(p, ort[k])
			k = n
		}
		if len(p) >= 3 {
			if q := vereinfache(p, genau); len(q) >= 3 && math.Abs(float64(flaeche(q))) > 4 {
				aus = append(aus, q)
			}
		}
	}
	return aus
}

func flaeche(p Polygon) float32 {
	var a float32
	for i := range p {
		j := (i + 1) % len(p)
		a += p[i][0]*p[j][1] - p[j][0]*p[i][1]
	}
	return a / 2
}

func vereinfache(p Polygon, eps float32) Polygon {
	if len(p) < 4 {
		return p
	}
	// an der vom Start entferntesten Stelle teilen
	weit, wi := float32(-1), 0
	for i, q := range p {
		dx, dy := q[0]-p[0][0], q[1]-p[0][1]
		if d := dx*dx + dy*dy; d > weit {
			weit, wi = d, i
		}
	}
	halb := func(q Polygon) Polygon {
		behalte := make([]bool, len(q))
		behalte[0], behalte[len(q)-1] = true, true
		stapel := [][2]int{{0, len(q) - 1}}
		for len(stapel) > 0 {
			s := stapel[len(stapel)-1]
			stapel = stapel[:len(stapel)-1]
			a, b := q[s[0]], q[s[1]]
			dx, dy := b[0]-a[0], b[1]-a[1]
			l := float32(math.Hypot(float64(dx), float64(dy)))
			mx, mi := float32(0), -1
			for i := s[0] + 1; i < s[1]; i++ {
				var d float32
				if l < 1e-6 {
					d = float32(math.Hypot(float64(q[i][0]-a[0]), float64(q[i][1]-a[1])))
				} else {
					d = float32(math.Abs(float64((q[i][0]-a[0])*dy-(q[i][1]-a[1])*dx))) / l
				}
				if d > mx {
					mx, mi = d, i
				}
			}
			if mi >= 0 && mx > eps {
				behalte[mi] = true
				stapel = append(stapel, [2]int{s[0], mi}, [2]int{mi, s[1]})
			}
		}
		var r Polygon
		for i, b := range behalte {
			if b {
				r = append(r, q[i])
			}
		}
		return r
	}
	a := halb(p[:wi+1])
	b := halb(append(append(Polygon{}, p[wi:]...), p[0]))
	return append(a[:len(a)-1], b[:len(b)-1]...)
}
