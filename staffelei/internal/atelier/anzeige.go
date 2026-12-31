package atelier

import (
	"math"
	"slices"
	"sync"
	"time"

	"staffelei/internal/pinsel"
)

// Kachelgröße der Live-Übertragung.
const kachel = 64

// lage ist eine Ebene, fertig zum Übereinanderlegen.
type lage struct {
	x, y, w, h int
	buf        []float32
	maske      []uint8
	deck       float32
}

// legeAuf legt eine Lage auf acc (RGB float, Ausschnitt r der Leinwand).
func (l *lage) legeAuf(acc []float32, r pinsel.Rahmen) {
	s := r.Schnitt(pinsel.Rahmen{X0: l.x, Y0: l.y, X1: l.x + l.w, Y1: l.y + l.h})
	if s.Leer() || l.deck <= 0 {
		return
	}
	rw := r.X1 - r.X0
	for y := s.Y0; y < s.Y1; y++ {
		i := (y-l.y)*l.w + s.X0 - l.x
		o := ((y-r.Y0)*rw + s.X0 - r.X0) * 3
		for x := s.X0; x < s.X1; x++ {
			m := l.deck
			if l.maske != nil {
				k := l.maske[i]
				if k == 0 {
					i++
					o += 3
					continue
				}
				m *= float32(k) / 255
			}
			p := l.buf[i*4 : i*4+4 : i*4+4]
			q := acc[o : o+3 : o+3]
			n := 1 - p[3]*m
			q[0] = q[0]*n + p[0]*m
			q[1] = q[1]*n + p[1]*m
			q[2] = q[2]*n + p[2]*m
			i++
			o += 3
		}
	}
}

type zeigeEbene struct {
	e        *Ebene
	gen, n   int // n: so viele Striche sind gemalt oder eingeplant
	alle     []pinsel.Strich
	plan     []schwung // eingeplant, noch nicht gezeigt
	ungenau  bool      // Reihenfolge wich ab, am Ende abgleichen
	l        lage
	sichtbar bool
}

// schwung ist ein Stück Arbeit eines Malers. Schwünge, die sich nicht in die
// Quere kommen, zeigt die Anzeige gleichzeitig – sonst sähe man auf einer
// Ebene immer nur einen Pinsel, obwohl alle zugleich malen.
type schwung struct {
	a, b  int // Striche a..b, Teil von alle
	maler uint8
	r     pinsel.Rahmen // wo die Striche sitzen (Mittelpunkte)
}

func (z *zeigeEbene) offen() int {
	n := len(z.alle) - z.n
	for _, s := range z.plan {
		n += s.b - s.a
	}
	return n
}

// plane teilt neue Striche in Schwünge.
func (z *zeigeEbene) plane() {
	for z.n < len(z.alle) {
		s := schwung{a: z.n, b: z.n, maler: z.alle[z.n].Maler}
		for s.b < len(z.alle) && z.alle[s.b].Maler == s.maler && s.b-s.a < 6000 {
			b := z.alle[s.b].Rahmen(z.l.w, z.l.h)
			if !b.Leer() {
				x, y := (b.X0+b.X1)/2, (b.Y0+b.Y1)/2
				s.r = s.r.Dazu(pinsel.Rahmen{X0: x, Y0: y, X1: x + 1, Y1: y + 1})
			}
			s.b++
		}
		z.n = s.b
		z.plan = append(z.plan, s)
	}
}

func groesse(r pinsel.Rahmen) int { return max(0, r.X1-r.X0) * max(0, r.Y1-r.Y0) }

// nimm verteilt k Striche auf alle Schwünge, die gerade dran sein können, und
// meldet sie stückweise.
func (z *zeigeEbene) nimm(k int, f func(a, b int)) {
	z.plane()
	rest := map[uint8]int{}
	alle := 0
	for _, s := range z.plan {
		rest[s.maler] += s.b - s.a
		alle += s.b - s.a
	}
	n := min(len(z.plan), 500)
	for i := 0; i < n; i++ {
		s := &z.plan[i]
		frei := true
		for j := 0; j < i && frei; j++ {
			v := &z.plan[j]
			if v.a == v.b {
				continue
			}
			frei = v.maler != s.maler && groesse(v.r.Schnitt(s.r))*8 <= min(groesse(v.r), groesse(s.r))
		}
		if !frei {
			continue
		}
		teil := min(s.b-s.a, k*rest[s.maler]/max(1, alle)+1)
		if k >= alle {
			teil = s.b - s.a
		}
		f(s.a, s.a+teil)
		s.a += teil
		if i > 0 {
			z.ungenau = true
		}
	}
	z.plan = slices.DeleteFunc(z.plan, func(s schwung) bool { return s.a == s.b })
}

// Pinselstand ist der sichtbare Pinsel eines Malers.
type Pinselstand struct {
	Nr    uint8        `json:"nr"`
	X     float32      `json:"x"`
	Y     float32      `json:"y"`
	R     float32      `json:"r"`
	Farbe [3]uint8     `json:"farbe"`
	Spur  [][2]float32 `json:"spur,omitempty"`
}

// Anzeige spielt die gemalten Striche in einem Tempo ab, bei dem man zusehen
// kann. Claude muss darauf nicht warten: Das Atelier ist schon weiter, die
// Anzeige holt auf.
type Anzeige struct {
	a       *Atelier
	mu      sync.Mutex
	c       *sync.Cond
	ebenen  []*zeigeEbene
	kw, kh  int
	stand   []uint64
	sanft   []bool
	version uint64
	wellen  []welle
	pinsel  map[uint8]*Pinselstand
	offen   int
	wach    chan struct{}
	zu      chan struct{}
	einmal  sync.Once
	tempo   float64
	film    *film
}

type welle struct {
	wann time.Time
	k    int
}

type film struct {
	start time.Time
	dauer time.Duration
	pause bool
}

func neueAnzeige(a *Atelier) *Anzeige {
	d := &Anzeige{a: a, kw: (a.W + kachel - 1) / kachel, kh: (a.H + kachel - 1) / kachel, pinsel: map[uint8]*Pinselstand{},
		wach: make(chan struct{}, 1), zu: make(chan struct{}), tempo: 1}
	d.c = sync.NewCond(&d.mu)
	d.stand = make([]uint64, d.kw*d.kh)
	d.sanft = make([]bool, d.kw*d.kh)
	d.version = 1
	for i := range d.stand {
		d.stand[i] = 1
	}
	go d.lauf()
	return d
}

func (d *Anzeige) wecke() {
	select {
	case d.wach <- struct{}{}:
	default:
	}
}

func (d *Anzeige) schliesse() {
	d.einmal.Do(func() { close(d.zu) })
	d.c.Broadcast()
}

// SetzeTempo: 0,2 = gemütlich, 1 = normal, 10 = sofort.
func (d *Anzeige) SetzeTempo(t float64) {
	d.mu.Lock()
	d.tempo = math.Max(0.05, math.Min(50, t))
	d.mu.Unlock()
	d.wecke()
}

func (d *Anzeige) lauf() {
	const takt = 33 * time.Millisecond
	letzte := time.Now()
	for {
		select {
		case <-d.zu:
			return
		default:
		}
		jetzt := time.Now()
		dt := min(jetzt.Sub(letzte).Seconds(), 0.1)
		letzte = jetzt
		if d.schritt(jetzt, dt) {
			if r := takt - time.Since(jetzt); r > 0 {
				time.Sleep(r)
			}
			continue
		}
		select {
		case <-d.zu:
			return
		case <-d.wach:
			letzte = time.Now()
		}
	}
}

// schritt bringt die Anzeige ein Bild weiter und sagt, ob noch etwas aussteht.
func (d *Anzeige) schritt(jetzt time.Time, dt float64) bool {
	d.abgleichen(jetzt)
	d.mu.Lock()
	defer d.mu.Unlock()
	d.version++
	neu := false
	markiere := func(r pinsel.Rahmen) {
		r = r.Schnitt(pinsel.Rahmen{X0: 0, Y0: 0, X1: d.a.W, Y1: d.a.H})
		if r.Leer() {
			return
		}
		for y := r.Y0 / kachel; y <= (r.Y1-1)/kachel; y++ {
			for x := r.X0 / kachel; x <= (r.X1-1)/kachel; x++ {
				d.stand[y*d.kw+x], d.sanft[y*d.kw+x] = d.version, false
			}
		}
		neu = true
	}
	sanft := func(l []int) {
		for _, k := range l {
			d.stand[k], d.sanft[k] = d.version, true
			neu = true
		}
	}
	aktiv := false
	rest := d.wellen[:0]
	for _, w := range d.wellen {
		if jetzt.Before(w.wann) {
			rest = append(rest, w)
			aktiv = true
		} else {
			d.stand[w.k], d.sanft[w.k] = d.version, true
			neu = true
		}
	}
	d.wellen = rest
	for _, p := range d.pinsel {
		p.Spur = p.Spur[:0:0]
	}
	d.offen = 0
	filmEnde := true
	for _, z := range d.ebenen {
		offen := z.offen()
		if offen <= 0 {
			if z.ungenau {
				if r, ok := d.gleicheAb(z); ok {
					sanft(r)
				} else {
					aktiv = true
				}
			}
			continue
		}
		var k int
		if f := d.film; f != nil {
			// Zeitraffer: Anfangs wenige große, am Ende viele feine Striche.
			t := math.Min(1, jetzt.Sub(f.start).Seconds()/f.dauer.Seconds())
			k = int(math.Pow(t, 2.6)*float64(len(z.alle))+0.999) - (len(z.alle) - offen)
			if t >= 1 {
				k = offen
			}
			filmEnde = filmEnde && t >= 1
		} else {
			anteil := 1 - math.Exp(-dt*d.tempo/1.6)
			k = int(math.Max(float64(offen)*anteil, 90*dt*d.tempo)) + 1
		}
		if k = min(k, offen); k <= 0 {
			d.offen += offen
			aktiv = true
			continue
		}
		var st []pinsel.Strich
		z.nimm(k, func(a, b int) {
			neu := z.alle[a:b]
			st = append(st, neu...)
			if !z.sichtbar {
				return
			}
			schritt := max(1, len(neu)/10)
			for i := len(neu) - 1; i >= 0; i -= schritt {
				d.fuehre(&neu[len(neu)-1-i], z)
			}
		})
		maleAlle(z.l.buf, z.l.w, z.l.h, st)
		if z.sichtbar {
			var r pinsel.Rahmen
			for i := range st {
				b := st[i].Rahmen(z.l.w, z.l.h)
				if b.Leer() {
					continue
				}
				b = pinsel.Rahmen{X0: b.X0 + z.l.x, Y0: b.Y0 + z.l.y, X1: b.X1 + z.l.x, Y1: b.Y1 + z.l.y}
				if len(st) < 3000 {
					markiere(b)
				} else {
					r = r.Dazu(b)
				}
			}
			markiere(r)
		}
		offen = z.offen()
		if offen > 0 || z.ungenau {
			aktiv = true
		}
		d.offen += offen
	}
	if d.film != nil {
		if filmEnde {
			d.film = nil
		}
		aktiv = aktiv || d.film != nil
	}
	if neu {
		d.c.Broadcast()
	}
	return aktiv
}

// gleicheAb übernimmt den genauen Stand der Ebene, wenn die Anzeige Schwünge
// in anderer Reihenfolge gezeigt hat: An den Rändern zweier Maler kann das
// Übereinander der Striche sonst leicht abweichen. Liefert geänderte Kacheln.
func (d *Anzeige) gleicheAb(z *zeigeEbene) ([]int, bool) {
	if d.a.beschaeftigt() {
		return nil, false
	}
	z.e.sperre.sperren(alles)
	defer z.e.sperre.freigeben(alles)
	z.e.mu.Lock()
	passt := z.e.gen == z.gen && len(z.e.Striche) == z.n
	buf := z.e.buf
	z.e.mu.Unlock()
	if !passt {
		return nil, false
	}
	z.ungenau = false
	var l []int
	for ky := 0; ky < d.kh; ky++ {
		for kx := 0; kx < d.kw; kx++ {
			x0, x1 := max(0, kx*kachel-z.l.x), min(z.l.w, (kx+1)*kachel-z.l.x)
			for y := max(0, ky*kachel-z.l.y); x0 < x1 && y < min(z.l.h, (ky+1)*kachel-z.l.y); y++ {
				if i, j := (y*z.l.w+x0)*4, (y*z.l.w+x1)*4; !slices.Equal(z.l.buf[i:j], buf[i:j]) {
					l = append(l, ky*d.kw+kx)
					break
				}
			}
		}
	}
	copy(z.l.buf, buf)
	return l, true
}

func (d *Anzeige) fuehre(s *pinsel.Strich, z *zeigeEbene) {
	p := d.pinsel[s.Maler]
	if p == nil {
		p = &Pinselstand{Nr: s.Maler}
		d.pinsel[s.Maler] = p
	}
	x, y := s.Ende()
	p.X = max(0, min(float32(d.a.W), x+float32(z.l.x)))
	p.Y = max(0, min(float32(d.a.H), y+float32(z.l.y)))
	p.R = float32(s.R1) / 32
	p.Farbe = s.C1
	if len(p.Spur) < 10 {
		p.Spur = append(p.Spur, [2]float32{p.X, p.Y})
	} else {
		copy(p.Spur[1:], p.Spur[2:])
		p.Spur[len(p.Spur)-1] = [2]float32{p.X, p.Y}
	}
}

// abgleichen übernimmt neue, umgebaute oder verschobene Ebenen.
func (d *Anzeige) abgleichen(jetzt time.Time) {
	type bild struct {
		z     zeigeEbene
		grund [4]uint8
		alt   int
	}
	a := d.a
	a.mu.RLock()
	soll := make([]bild, 0, len(a.Ebenen))
	for _, e := range a.Ebenen {
		e.mu.Lock()
		soll = append(soll, bild{zeigeEbene{e: e, gen: e.gen, alle: e.Striche[:len(e.Striche):len(e.Striche)], sichtbar: e.Sichtbar,
			l: lage{e.X, e.Y, e.W, e.H, nil, e.Maske, e.Deckkraft}}, e.Grund, e.stricheAlt})
		e.mu.Unlock()
	}
	a.mu.RUnlock()

	d.mu.Lock()
	alt := map[*Ebene]*zeigeEbene{}
	stelle := map[*Ebene]int{}
	for i, z := range d.ebenen {
		alt[z.e], stelle[z.e] = z, i
	}
	d.mu.Unlock()
	var wandel pinsel.Rahmen
	rahmen := func(l *lage) pinsel.Rahmen {
		return pinsel.Rahmen{X0: l.x, Y0: l.y, X1: l.x + l.w, Y1: l.y + l.h}
	}
	neu := make([]*zeigeEbene, len(soll))
	for i := range soll {
		s := soll[i].z
		z := alt[s.e]
		if z != nil && z.gen == s.gen && z.l.w == s.l.w && z.l.h == s.l.h && len(s.alle) >= z.n {
			if z.l.x != s.l.x || z.l.y != s.l.y || z.l.deck != s.l.deck || z.sichtbar != s.sichtbar || stelle[s.e] != i {
				wandel = wandel.Dazu(rahmen(&z.l)).Dazu(rahmen(&s.l))
			}
			s.l.buf, s.n, s.plan, s.ungenau = z.l.buf, z.n, z.plan, z.ungenau
			neu[i] = &s
			delete(alt, s.e)
			continue
		}
		s.l.buf = neuerPuffer(s.l.w, s.l.h, soll[i].grund)
		if z == nil {
			// Neue Ebene: Übernommenes ist sofort da, der Rest wird gezeigt.
			s.n = min(soll[i].alt, len(s.alle))
		} else {
			s.n = len(s.alle)
			wandel = wandel.Dazu(rahmen(&z.l))
			delete(alt, s.e)
		}
		maleAlle(s.l.buf, s.l.w, s.l.h, s.alle[:s.n])
		wandel = wandel.Dazu(rahmen(&s.l))
		neu[i] = &s
	}
	for _, z := range alt {
		wandel = wandel.Dazu(rahmen(&z.l))
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	d.ebenen = neu
	wandel = wandel.Schnitt(pinsel.Rahmen{X0: 0, Y0: 0, X1: a.W, Y1: a.H})
	if !wandel.Leer() {
		// Umbauten laufen als Welle durchs Bild.
		cx, cy := float64(wandel.X0+wandel.X1)/2, float64(wandel.Y0)
		weit := math.Hypot(float64(wandel.X1-wandel.X0), float64(wandel.Y1-wandel.Y0)) + 1
		for y := wandel.Y0 / kachel; y <= (wandel.Y1-1)/kachel; y++ {
			for x := wandel.X0 / kachel; x <= (wandel.X1-1)/kachel; x++ {
				w := math.Hypot(float64(x*kachel)-cx, float64(y*kachel)-cy) / weit
				d.wellen = append(d.wellen, welle{jetzt.Add(time.Duration(w * 450 * float64(time.Millisecond))), y*d.kw + x})
			}
		}
	}
}

// Zeitraffer malt das ganze Bild noch einmal vor.
func (d *Anzeige) Zeitraffer(dauer time.Duration) {
	d.mu.Lock()
	d.film = &film{start: time.Now(), dauer: max(dauer, time.Second)}
	for _, z := range d.ebenen {
		z.e.mu.Lock()
		g := z.e.Grund
		z.e.mu.Unlock()
		if z.e.Art == ArtEntwurf {
			g = [4]uint8{}
		}
		z.l.buf = neuerPuffer(z.l.w, z.l.h, g)
		z.n, z.plan, z.ungenau = 0, nil, false
	}
	d.version++
	for i := range d.stand {
		d.stand[i], d.sanft[i] = d.version, false
	}
	d.mu.Unlock()
	d.c.Broadcast()
	d.wecke()
}

// Kachelbild ist ein geändertes Stück der Anzeige.
type Kachelbild struct {
	X, Y, W, H int
	Sanft      bool
	Pix        []uint8 // RGBA
}

// Bild ist, was die Oberfläche als Nächstes zeichnen soll.
type Bild struct {
	Version uint64
	Kacheln []Kachelbild
	Pinsel  []Pinselstand
	Offen   int
	Film    bool
}

// Naechstes wartet, bis sich seit der Version etwas geändert hat.
func (d *Anzeige) Naechstes(seit uint64, warte time.Duration) Bild {
	frist := time.Now().Add(warte)
	t := time.AfterFunc(warte, d.c.Broadcast)
	defer t.Stop()
	d.mu.Lock()
	defer d.mu.Unlock()
	var liste []int
	for {
		for k, v := range d.stand {
			if v > seit {
				liste = append(liste, k)
			}
		}
		select {
		case <-d.zu:
			return Bild{Version: d.version}
		default:
		}
		if len(liste) > 0 || !time.Now().Before(frist) {
			break
		}
		d.c.Wait()
	}
	b := Bild{Version: d.version, Offen: d.offen, Film: d.film != nil}
	for _, p := range d.pinsel {
		q := *p
		q.Spur = append([][2]float32(nil), p.Spur...)
		b.Pinsel = append(b.Pinsel, q)
	}
	b.Kacheln = make([]Kachelbild, len(liste))
	parallel(len(liste), func(i int) {
		k := liste[i]
		x, y := k%d.kw*kachel, k/d.kw*kachel
		r := pinsel.Rahmen{X0: x, Y0: y, X1: min(x+kachel, d.a.W), Y1: min(y+kachel, d.a.H)}
		acc := make([]float32, (r.X1-r.X0)*(r.Y1-r.Y0)*3)
		for _, z := range d.ebenen {
			if z.sichtbar {
				z.l.legeAuf(acc, r)
			}
		}
		b.Kacheln[i] = Kachelbild{r.X0, r.Y0, r.X1 - r.X0, r.Y1 - r.Y0, d.sanft[k], nachRGBA(acc)}
	})
	return b
}

func nachRGBA(acc []float32) []uint8 {
	p := make([]uint8, len(acc)/3*4)
	for i, j := 0, 0; i < len(acc); i, j = i+3, j+4 {
		p[j], p[j+1], p[j+2], p[j+3] = byte8(acc[i]), byte8(acc[i+1]), byte8(acc[i+2]), 255
	}
	return p
}
