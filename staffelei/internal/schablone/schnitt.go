package schablone

import "math"

// Anlegen legt grobe Umrisse an die Kanten im Bild an. bild ist RGB 0..1 mit
// w×h Pixeln, band der Bereich um den Umriss (in Pixeln), in dem die echte Kante gesucht
// wird. nicht markiert Stellen, die sicher nicht dazugehören (darf nil sein).
func Anlegen(bild []float32, w, h int, grob []Polygon, band float32, nicht []float32) []Polygon {
	x0, y0, x1, y1 := Rahmen(grob)
	rand := band*3 + 4
	ax, ay := max(0, int(x0-rand)), max(0, int(y0-rand))
	bx, by := min(w, int(x1+rand)+1), min(h, int(y1+rand)+1)
	if bx-ax < 8 || by-ay < 8 {
		return grob
	}
	lang := max(bx-ax, by-ay)
	stufe := func(ziel int) (s float32, sw, sh int, b, n []float32) {
		s = min(1, float32(ziel)/float32(lang))
		sw, sh = max(4, int(float32(bx-ax)*s)), max(4, int(float32(by-ay)*s))
		b = make([]float32, sw*sh*3)
		if nicht != nil {
			n = make([]float32, sw*sh)
		}
		k := max(1, int(1/s))
		for y := 0; y < sh; y++ {
			for x := 0; x < sw; x++ {
				u0, v0 := ax+int(float32(x)/s), ay+int(float32(y)/s)
				var c [3]float32
				var m float32
				for v := v0; v < v0+k; v++ {
					for u := u0; u < u0+k; u++ {
						i := min(v, h-1)*w + min(u, w-1)
						c[0] += bild[i*3]
						c[1] += bild[i*3+1]
						c[2] += bild[i*3+2]
					}
				}
				g := 1 / float32(k*k)
				i := y*sw + x
				// Helligkeit und Farbton getrennt: Haut und Haar unterscheiden
				// sich oft nur im Farbton.
				rr, gg, bb := c[0]*g, c[1]*g, c[2]*g
				b[i*3], b[i*3+1], b[i*3+2] = (rr+gg+bb)/3, (rr-gg)*1.6, ((rr+gg)/2-bb)*1.2
				if n != nil {
					m = nicht[min(v0, h-1)*w+min(u0, w-1)]
					n[i] = m
				}
			}
		}
		return
	}
	// 1. grob
	s, sw, sh, b, n := stufe(320)
	innen := Fuelle(grob, sw, sh, float32(ax), float32(ay), s)
	f, vorn, hinten := teile(b, sw, sh, innen, innen, max(2, band*s), n, nil, nil)
	if f == nil {
		return grob
	}
	// Farben am ersten Ergebnis nachlernen und noch einmal schneiden
	if g, v, hi := teile(b, sw, sh, f, innen, max(2, band*s*0.6), n, nil, nil); g != nil {
		f, vorn, hinten = g, v, hi
	}
	// 2. fein, in schmalem Band um das Ergebnis der ersten Stufe
	if s < 0.999 {
		s2, sw2, sh2, b2, n2 := stufe(1100)
		in2 := make([]float32, sw2*sh2)
		fw := Weich(f, sw, sh, 0.8)
		for y := 0; y < sh2; y++ {
			for x := 0; x < sw2; x++ {
				in2[y*sw2+x] = bilinear(fw, sw, sh, (float32(x)+0.5)/s2*s-0.5, (float32(y)+0.5)/s2*s-0.5)
			}
		}
		if g, _, _ := teile(b2, sw2, sh2, in2, nil, 2.5*s2/s, n2, vorn, hinten); g != nil {
			f, sw, sh, s = g, sw2, sh2, s2
		}
	}
	saeubere(f, sw, sh)
	ps := Umriss(Weich(f, sw, sh, 0.9), sw, sh, float32(ax), float32(ay), s, 0.4/max(s, 0.3)*0.8)
	if len(ps) == 0 {
		return grob
	}
	return ps
}

func bilinear(f []float32, w, h int, x, y float32) float32 {
	x, y = min(max(x, 0), float32(w-1)), min(max(y, 0), float32(h-1))
	u, v := int(x), int(y)
	fx, fy := x-float32(u), y-float32(v)
	u1, v1 := min(u+1, w-1), min(v+1, h-1)
	return (f[v*w+u]*(1-fx)+f[v*w+u1]*fx)*(1-fy) + (f[v1*w+u]*(1-fx)+f[v1*w+u1]*fx)*fy
}

type mischung struct {
	m  [][3]float32
	iv [][3]float32
	lg []float32
}

func lerne(b []float32, idx []int, k int) *mischung {
	if len(idx) == 0 {
		return nil
	}
	k = min(k, len(idx))
	m := make([][3]float32, k)
	for i := range m { // gleichmäßig verteilte Startfarben
		copy(m[i][:], b[idx[(i*2+1)*len(idx)/(2*k)]*3:])
	}
	zu := make([]int, len(idx))
	st := max(1, len(idx)/6000)
	for it := 0; it < 10; it++ {
		su := make([][4]float32, k)
		for j := 0; j < len(idx); j += st {
			c := b[idx[j]*3 : idx[j]*3+3]
			bd, bi := float32(1e9), 0
			for i := range m {
				d0, d1, d2 := c[0]-m[i][0], c[1]-m[i][1], c[2]-m[i][2]
				if d := d0*d0 + d1*d1 + d2*d2; d < bd {
					bd, bi = d, i
				}
			}
			zu[j] = bi
			for q := 0; q < 3; q++ {
				su[bi][q] += c[q]
			}
			su[bi][3]++
		}
		for i := range m {
			if su[i][3] > 0 {
				for q := 0; q < 3; q++ {
					m[i][q] = su[i][q] / su[i][3]
				}
			}
		}
	}
	g := &mischung{m: m, iv: make([][3]float32, k), lg: make([]float32, k)}
	va := make([][3]float32, k)
	an := make([]float32, k)
	var n float32
	for j := 0; j < len(idx); j += st {
		c := b[idx[j]*3 : idx[j]*3+3]
		i := zu[j]
		for q := 0; q < 3; q++ {
			d := c[q] - m[i][q]
			va[i][q] += d * d
		}
		an[i]++
		n++
	}
	for i := range m {
		var ld float64
		for q := 0; q < 3; q++ {
			v := va[i][q]/max(an[i], 1) + 0.0006
			g.iv[i][q] = 1 / v
			ld += math.Log(float64(v))
		}
		g.lg[i] = float32(math.Log(float64(max(an[i], 0.5)/n)) - ld/2)
	}
	return g
}

func (g *mischung) kosten(c []float32) float32 {
	b := float32(-1e9)
	for i := range g.m {
		d0, d1, d2 := c[0]-g.m[i][0], c[1]-g.m[i][1], c[2]-g.m[i][2]
		b = max(b, g.lg[i]-(d0*d0*g.iv[i][0]+d1*d1*g.iv[i][1]+d2*d2*g.iv[i][2])/2)
	}
	return -b
}

// teile trennt innen und außen mit einem Graphenschnitt im Band um den Umriss.
// Die Farben von innen werden nur dort gelernt, wo auch gezeichnet wurde.
func teile(b []float32, w, h int, innen, gezeichnet []float32, band float32, nicht []float32, vorn, hinten *mischung) ([]float32, *mischung, *mischung) {
	nachAussen, nachInnen := Abstand(innen, w, h, true), Abstand(innen, w, h, false)
	var fi, ha []int
	tief := band
	for ; ; tief /= 2 { // schmale Formen haben keinen tiefen Kern
		fi = fi[:0]
		for i := range innen {
			if nachInnen[i] > tief && (gezeichnet == nil || gezeichnet[i] > 0.5) {
				fi = append(fi, i)
			}
		}
		if len(fi) > 30 || tief < 0.6 {
			break
		}
	}
	for i := range innen {
		if d := nachAussen[i]; d > band && d < band*3+2 || nicht != nil && nicht[i] > 0.5 {
			ha = append(ha, i)
		}
	}
	if vorn == nil {
		vorn, hinten = lerne(b, fi, 8), lerne(b, ha, 8)
	}
	if vorn == nil || hinten == nil {
		return nil, nil, nil
	}
	nr := make([]int32, w*h)
	var kn []int32
	for i := range nr {
		nr[i] = -1
		if nachInnen[i] <= tief && nachAussen[i] <= band && (nicht == nil || nicht[i] <= 0.5) {
			nr[i] = int32(len(kn))
			kn = append(kn, int32(i))
		}
	}
	// Kontrastmaß
	var su float64
	var an float64
	unt := func(i, j int) float32 {
		d0, d1, d2 := b[i*3]-b[j*3], b[i*3+1]-b[j*3+1], b[i*3+2]-b[j*3+2]
		return d0*d0 + d1*d1 + d2*d2
	}
	for _, i := range kn {
		if int(i)%w < w-1 {
			su += float64(unt(int(i), int(i)+1))
			an++
		}
	}
	beta := float32(1 / (2*su/max(an, 1) + 1e-5))
	const la = 9
	g := neuerFluss(len(kn))
	fest := func(j int) bool { return nachInnen[j] > tief } // sicher innen
	for a, i32 := range kn {
		i := int(i32)
		x, y := i%w, i/w
		kv, kh := vorn.kosten(b[i*3:i*3+3]), hinten.kosten(b[i*3:i*3+3])
		// leichter Hang zum gezeichneten Umriss
		neig := (nachInnen[i] - nachAussen[i]) / band * 2.5
		zu, weg := min(max(kh-kv, -8), 8)+neig, float32(0)
		if zu < 0 {
			zu, weg = 0, -zu
		}
		for _, d := range [4][2]int{{1, 0}, {0, 1}, {-1, 0}, {0, -1}} {
			u, v := x+d[0], y+d[1]
			if u < 0 || v < 0 || u >= w || v >= h {
				continue
			}
			j := v*w + u
			c := float32(la)*float32(math.Exp(float64(-beta*unt(i, j)))) + 0.15
			if nr[j] >= 0 {
				if d[0]+d[1] > 0 {
					g.kante(a, int(nr[j]), c)
				}
			} else if fest(j) {
				zu += c
			} else {
				weg += c
			}
		}
		g.quelle[a], g.senke[a] = zu, weg
	}
	s := g.schneide()
	aus := make([]float32, w*h)
	for i := range aus {
		if nr[i] >= 0 {
			if s[nr[i]] {
				aus[i] = 1
			}
		} else if fest(i) {
			aus[i] = 1
		}
	}
	return aus, vorn, hinten
}

// saeubere entfernt Krümel und füllt winzige Löcher.
func saeubere(f []float32, w, h int) {
	for _, innen := range []bool{true, false} {
		gesehen := make([]bool, len(f))
		var gruppen [][]int32
		groesste := 0
		for i := range f {
			if gesehen[i] || (f[i] >= 0.5) != innen {
				continue
			}
			g := []int32{int32(i)}
			gesehen[i] = true
			for k := 0; k < len(g); k++ {
				p := int(g[k])
				x, y := p%w, p/w
				for _, d := range [4][2]int{{1, 0}, {0, 1}, {-1, 0}, {0, -1}} {
					u, v := x+d[0], y+d[1]
					if u < 0 || v < 0 || u >= w || v >= h {
						continue
					}
					j := v*w + u
					if !gesehen[j] && (f[j] >= 0.5) == innen {
						gesehen[j] = true
						g = append(g, int32(j))
					}
				}
			}
			gruppen = append(gruppen, g)
			groesste = max(groesste, len(g))
		}
		for _, g := range gruppen {
			if len(g) < max(12, groesste/60) {
				v := float32(1)
				if innen {
					v = 0
				}
				for _, i := range g {
					f[i] = v
				}
			}
		}
	}
}

// fluss ist ein kleiner Dinic-Maximalfluss mit Quelle und Senke je Knoten.
type fluss struct {
	kopf          []int32
	nach, naechst []int32
	rest          []float32
	quelle, senke []float32
}

func neuerFluss(n int) *fluss {
	k := make([]int32, n)
	for i := range k {
		k[i] = -1
	}
	return &fluss{kopf: k, quelle: make([]float32, n), senke: make([]float32, n)}
}

func (g *fluss) kante(a, b int, c float32) {
	g.nach = append(g.nach, int32(b), int32(a))
	g.rest = append(g.rest, c, c)
	g.naechst = append(g.naechst, g.kopf[a], g.kopf[b])
	g.kopf[a], g.kopf[b] = int32(len(g.nach)-2), int32(len(g.nach)-1)
}

// schneide liefert je Knoten, ob er auf der Quellenseite (innen) liegt.
func (g *fluss) schneide() []bool {
	const eps = 1e-4
	n := len(g.kopf)
	for i := range g.quelle { // direkter Fluss Quelle→Senke
		m := min(g.quelle[i], g.senke[i])
		g.quelle[i] -= m
		g.senke[i] -= m
	}
	hoehe := make([]int32, n)
	zeiger := make([]int32, n)
	schlange := make([]int32, 0, n)
	weg := make([]int32, 0, 1024)
	for {
		schlange = schlange[:0]
		for i := range hoehe {
			hoehe[i] = -1
			if g.quelle[i] > eps {
				hoehe[i] = 0
				schlange = append(schlange, int32(i))
			}
		}
		erreicht := false
		for k := 0; k < len(schlange); k++ {
			u := schlange[k]
			if g.senke[u] > eps {
				erreicht = true
			}
			for e := g.kopf[u]; e >= 0; e = g.naechst[e] {
				if v := g.nach[e]; g.rest[e] > eps && hoehe[v] < 0 {
					hoehe[v] = hoehe[u] + 1
					schlange = append(schlange, v)
				}
			}
		}
		if !erreicht {
			aus := make([]bool, n)
			for i := range aus {
				aus[i] = hoehe[i] >= 0
			}
			return aus
		}
		copy(zeiger, g.kopf)
		for s := 0; s < n; s++ {
			for g.quelle[s] > eps {
				// Tiefensuche entlang steigender Höhe
				weg = weg[:0]
				u := int32(s)
				for g.senke[u] <= eps {
					e := zeiger[u]
					for e >= 0 && !(g.rest[e] > eps && hoehe[g.nach[e]] == hoehe[u]+1) {
						e = g.naechst[e]
					}
					zeiger[u] = e
					if e >= 0 {
						weg = append(weg, e)
						u = g.nach[e]
						continue
					}
					if len(weg) == 0 {
						break
					}
					l := weg[len(weg)-1]
					weg = weg[:len(weg)-1]
					u = g.nach[l^1]
					zeiger[u] = g.naechst[zeiger[u]]
				}
				if g.senke[u] <= eps {
					break
				}
				m := min(g.quelle[s], g.senke[u])
				for _, e := range weg {
					m = min(m, g.rest[e])
				}
				g.quelle[s] -= m
				g.senke[u] -= m
				for _, e := range weg {
					g.rest[e] -= m
					g.rest[e^1] += m
				}
			}
		}
	}
}
