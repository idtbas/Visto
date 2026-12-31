package atelier

import (
	"math/rand"
	"runtime"
	"sync"
	"sync/atomic"
)

func parallel(n int, f func(i int)) {
	k := min(runtime.GOMAXPROCS(0), n)
	if k <= 1 {
		for i := 0; i < n; i++ {
			f(i)
		}
		return
	}
	var naechste int64 = -1
	block := int64(max(1, n/(k*8)))
	var wg sync.WaitGroup
	for w := 0; w < k; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for {
				b := atomic.AddInt64(&naechste, 1) * block
				if b >= int64(n) {
					return
				}
				for i := b; i < min(b+block, int64(n)); i++ {
					f(int(i))
				}
			}
		}()
	}
	wg.Wait()
}

type stufe struct {
	w, h   int
	bild   []float32 // RGB
	weg    []bool    // wird ergänzt
	quelle []bool    // darf als Vorbild dienen
}

// ergaenze denkt sich aus, was an den Stellen weg zu sehen wäre: Es sucht für
// jeden Fleck ein passendes Stück aus der Umgebung (PatchMatch, grob nach
// fein). Das Ergebnis ist nur ein Ziel, gemalt wird es mit Strichen.
func ergaenze(ziel []uint8, w, h int, weg, quelle []bool) ([]uint8, bool) {
	// Ausschnitt um den Bereich, damit große Bilder schnell bleiben
	x0, y0, x1, y1 := w, h, 0, 0
	nq := 0
	for i := range weg {
		if weg[i] {
			x, y := i%w, i/w
			x0, y0, x1, y1 = min(x0, x), min(y0, y), max(x1, x+1), max(y1, y+1)
		}
	}
	rand_ := max(48, max(x1-x0, y1-y0)*3/4)
	x0, y0, x1, y1 = max(0, x0-rand_), max(0, y0-rand_), min(w, x1+rand_), min(h, y1+rand_)
	cw, ch := x1-x0, y1-y0
	s := &stufe{w: cw, h: ch, bild: make([]float32, cw*ch*3), weg: make([]bool, cw*ch), quelle: make([]bool, cw*ch)}
	for y := 0; y < ch; y++ {
		for x := 0; x < cw; x++ {
			i, j := (y+y0)*w+x+x0, y*cw+x
			s.weg[j], s.quelle[j] = weg[i], quelle[i]
			if quelle[i] {
				nq++
			}
			for k := 0; k < 3; k++ {
				s.bild[j*3+k] = float32(ziel[i*3+k]) / 255
			}
		}
	}
	if nq < 60 {
		return nil, false
	}
	// sehr große Bereiche werden etwas gröber ausgedacht
	st := []*stufe{s}
	for max(st[len(st)-1].w, st[len(st)-1].h) > 40 && len(st) < 9 {
		n := halbiere(st[len(st)-1])
		q := 0
		for _, v := range n.quelle {
			if v {
				q++
			}
		}
		if q < 40 {
			break
		}
		st = append(st, n)
	}
	rnd := rand.New(rand.NewSource(5))
	var nn []int32
	for k := len(st) - 1; k >= 0; k-- {
		t := st[k]
		var quellen []int32
		for i, q := range t.quelle {
			if q {
				quellen = append(quellen, int32(i))
			}
		}
		neu := make([]int32, t.w*t.h)
		if k == len(st)-1 {
			fuelleGlatt(t)
			for i := range neu {
				neu[i] = quellen[rnd.Intn(len(quellen))]
			}
		} else {
			g := st[k+1]
			for y := 0; y < t.h; y++ {
				for x := 0; x < t.w; x++ {
					i := y*t.w + x
					j := min(y/2, g.h-1)*g.w + min(x/2, g.w-1)
					q := nn[j]
					u, v := int(q)%g.w*2+x%2, int(q)/g.w*2+y%2
					if u < t.w && v < t.h && t.quelle[v*t.w+u] {
						neu[i] = int32(v*t.w + u)
					} else {
						neu[i] = quellen[rnd.Intn(len(quellen))]
					}
					if t.weg[i] {
						copy(t.bild[i*3:i*3+3], g.bild[j*3:j*3+3])
					}
				}
			}
		}
		nn = neu
		runden := 3
		if k >= len(st)-2 {
			runden = 8
		} else if k == 0 && t.w*t.h > 700*700 {
			runden = 1
		}
		for r := 0; r < runden; r++ {
			suche(t, nn, quellen, int64(k*100+r))
			stimmeAb(t, nn)
		}
	}
	aus := make([]uint8, len(ziel))
	copy(aus, ziel)
	for y := 0; y < ch; y++ {
		for x := 0; x < cw; x++ {
			if j := y*cw + x; s.weg[j] {
				for k := 0; k < 3; k++ {
					aus[((y+y0)*w+x+x0)*3+k] = byte8(s.bild[j*3+k])
				}
			}
		}
	}
	return aus, true
}

func halbiere(s *stufe) *stufe {
	n := &stufe{w: (s.w + 1) / 2, h: (s.h + 1) / 2}
	n.bild, n.weg, n.quelle = make([]float32, n.w*n.h*3), make([]bool, n.w*n.h), make([]bool, n.w*n.h)
	for y := 0; y < n.h; y++ {
		for x := 0; x < n.w; x++ {
			i := y*n.w + x
			var c [3]float32
			var m float32
			q := true
			for v := 2 * y; v < min(2*y+2, s.h); v++ {
				for u := 2 * x; u < min(2*x+2, s.w); u++ {
					j := v*s.w + u
					if s.weg[j] {
						n.weg[i] = true
					}
					if !s.quelle[j] {
						q = false
						if s.weg[j] {
							continue
						}
					}
					c[0] += s.bild[j*3]
					c[1] += s.bild[j*3+1]
					c[2] += s.bild[j*3+2]
					m++
				}
			}
			n.quelle[i] = q && !n.weg[i]
			if m > 0 {
				n.bild[i*3], n.bild[i*3+1], n.bild[i*3+2] = c[0]/m, c[1]/m, c[2]/m
			}
		}
	}
	return n
}

// fuelleGlatt füllt die Lücke mit einem glatten Verlauf als Anfang.
func fuelleGlatt(s *stufe) {
	da := make([]bool, len(s.quelle))
	copy(da, s.quelle)
	for lauf := 0; lauf < s.w+s.h; lauf++ {
		offen := false
		neu := make([]bool, len(da))
		copy(neu, da)
		for y := 0; y < s.h; y++ {
			for x := 0; x < s.w; x++ {
				i := y*s.w + x
				if da[i] || !s.weg[i] {
					continue
				}
				var c [3]float32
				var n float32
				for _, d := range [8][2]int{{1, 0}, {0, 1}, {-1, 0}, {0, -1}, {1, 1}, {-1, 1}, {1, -1}, {-1, -1}} {
					u, v := x+d[0], y+d[1]
					if u < 0 || v < 0 || u >= s.w || v >= s.h || !da[v*s.w+u] {
						continue
					}
					for k := 0; k < 3; k++ {
						c[k] += s.bild[(v*s.w+u)*3+k]
					}
					n++
				}
				if n > 0 {
					for k := 0; k < 3; k++ {
						s.bild[i*3+k] = c[k] / n
					}
					neu[i] = true
				} else {
					offen = true
				}
			}
		}
		da = neu
		if !offen {
			break
		}
	}
}

const fleck = 3 // halbe Kantenlänge der Vergleichsflecken

func (s *stufe) unterschied(p, q int32, grenze float32) float32 {
	px, py, qx, qy := int(p)%s.w, int(p)/s.w, int(q)%s.w, int(q)/s.w
	var d, n float32
	for v := -fleck; v <= fleck; v++ {
		for u := -fleck; u <= fleck; u++ {
			ax, ay, bx, by := px+u, py+v, qx+u, qy+v
			if ax < 0 || ay < 0 || ax >= s.w || ay >= s.h {
				continue
			}
			if bx < 0 || by < 0 || bx >= s.w || by >= s.h || !s.quelle[by*s.w+bx] {
				d += 0.3
				n++
				continue
			}
			i, j := ay*s.w+ax, by*s.w+bx
			if !s.weg[i] && !s.quelle[i] {
				continue // gehört zu einer anderen Ebene, sagt hier nichts aus
			}
			g := float32(1)
			if !s.weg[i] {
				g = 2.5
			}
			for k := 0; k < 3; k++ {
				e := s.bild[i*3+k] - s.bild[j*3+k]
				d += e * e * g
			}
			n += g
		}
		if d > grenze*49*2.5 {
			return 1e9
		}
	}
	if n == 0 {
		return 1e9
	}
	return d / n
}

func suche(s *stufe, nn, quellen []int32, same int64) {
	streifen := max(1, min(runtime.GOMAXPROCS(0), s.h/24))
	parallel(streifen, func(k int) {
		rnd := rand.New(rand.NewSource(same*131 + int64(k)))
		y0, y1 := s.h*k/streifen, s.h*(k+1)/streifen
		dist := make([]float32, (y1-y0)*s.w)
		for y := y0; y < y1; y++ {
			for x := 0; x < s.w; x++ {
				if i := y*s.w + x; s.weg[i] {
					dist[i-y0*s.w] = s.unterschied(int32(i), nn[i], 1e9)
				}
			}
		}
		for lauf := 0; lauf < 3; lauf++ {
			schritt, ya, yb, xa, xb := 1, y0, y1, 0, s.w
			if lauf%2 == 1 {
				schritt, ya, yb, xa, xb = -1, y1-1, y0-1, s.w-1, -1
			}
			for y := ya; y != yb; y += schritt {
				for x := xa; x != xb; x += schritt {
					i := y*s.w + x
					if !s.weg[i] {
						continue
					}
					d := &dist[i-y0*s.w]
					probe := func(q int32) {
						if q < 0 || int(q) >= len(nn) || !s.quelle[q] || q == nn[i] {
							return
						}
						if e := s.unterschied(int32(i), q, *d); e < *d {
							*d, nn[i] = e, q
						}
					}
					if u := x - schritt; u >= 0 && u < s.w && s.weg[i-schritt] {
						if q := int(nn[i-schritt]); q%s.w+schritt >= 0 && q%s.w+schritt < s.w {
							probe(int32(q + schritt))
						}
					}
					if v := y - schritt; v >= y0 && v < y1 && s.weg[i-schritt*s.w] {
						probe(nn[i-schritt*s.w] + int32(schritt*s.w))
					}
					for r := max(s.w, s.h); r >= 1; r /= 2 {
						u, v := int(nn[i])%s.w+rnd.Intn(2*r+1)-r, int(nn[i])/s.w+rnd.Intn(2*r+1)-r
						if u >= 0 && v >= 0 && u < s.w && v < s.h {
							probe(int32(v*s.w + u))
						}
					}
				}
			}
		}
	})
}

// stimmeAb mittelt die Vorschläge aller Flecken, die einen Punkt überdecken.
func stimmeAb(s *stufe, nn []int32) {
	neu := make([]float32, len(s.bild))
	copy(neu, s.bild)
	parallel(s.h, func(y int) {
		for x := 0; x < s.w; x++ {
			i := y*s.w + x
			if !s.weg[i] {
				continue
			}
			var c [3]float32
			var n float32
			for v := -fleck; v <= fleck; v++ {
				for u := -fleck; u <= fleck; u++ {
					ax, ay := x+u, y+v
					if ax < 0 || ay < 0 || ax >= s.w || ay >= s.h || !s.weg[ay*s.w+ax] {
						continue
					}
					q := int(nn[ay*s.w+ax])
					bx, by := q%s.w-u, q/s.w-v
					if bx < 0 || by < 0 || bx >= s.w || by >= s.h || !s.quelle[by*s.w+bx] {
						continue
					}
					g := 1 / float32(1+u*u+v*v)
					j := (by*s.w + bx) * 3
					c[0] += s.bild[j] * g
					c[1] += s.bild[j+1] * g
					c[2] += s.bild[j+2] * g
					n += g
				}
			}
			if n > 0 {
				neu[i*3], neu[i*3+1], neu[i*3+2] = c[0]/n, c[1]/n, c[2]/n
			}
		}
	})
	s.bild = neu
}
