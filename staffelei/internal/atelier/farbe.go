package atelier

import "math"

// oklab: ein Farbraum, in dem gleiche Abstände gleich groß aussehen.
func nachLab(r, g, b float32) (l, a, bb float32) {
	f := func(c float32) float64 {
		v := float64(c)
		if v <= 0.04045 {
			return v / 12.92
		}
		return math.Pow((v+0.055)/1.055, 2.4)
	}
	R, G, B := f(r), f(g), f(b)
	x := math.Cbrt(0.4122214708*R + 0.5363325363*G + 0.0514459929*B)
	y := math.Cbrt(0.2119034982*R + 0.6806995451*G + 0.1073969566*B)
	z := math.Cbrt(0.0883024619*R + 0.2817188376*G + 0.6299787005*B)
	return float32(0.2104542553*x + 0.7936177850*y - 0.0040720468*z),
		float32(1.9779984951*x - 2.4285922050*y + 0.4505937099*z),
		float32(0.0259040371*x + 0.7827717662*y - 0.8086757660*z)
}

func vonLab(l, a, b float32) (float32, float32, float32) {
	L, A, B := float64(l), float64(a), float64(b)
	x := L + 0.3963377774*A + 0.2158037573*B
	y := L - 0.1055613458*A - 0.0638541728*B
	z := L - 0.0894841775*A - 1.2914855480*B
	x, y, z = x*x*x, y*y*y, z*z*z
	g := func(v float64) float32 {
		if v <= 0.0031308 {
			v *= 12.92
		} else {
			v = 1.055*math.Pow(v, 1/2.4) - 0.055
		}
		return float32(math.Max(0, math.Min(1, v)))
	}
	return g(4.0767416621*x - 3.3077115913*y + 0.2309699292*z),
		g(-1.2684380046*x + 2.6097574011*y - 0.3413193965*z),
		g(-0.0041960863*x - 0.7034186147*y + 1.7076147010*z)
}

// Farbwandel beschreibt, wie Farben neu gemischt werden.
type Farbwandel struct {
	Farbe      *[3]uint8 // neuer Grundton (Schattierung bleibt), nil = Ton behalten
	Drehen     float32   // Farbton drehen in Grad
	Saettigung float32   // Faktor, 1 = gleich
	Helligkeit float32   // -1..1
	Kontrast   float32   // Faktor, 1 = gleich
	Staerke    float32   // 0..1, wie stark überhaupt
}

// mischer liefert die Farbabbildung; ml, ma, mb ist die mittlere Farbe des Bereichs.
func (f Farbwandel) mischer(ml, ma, mb float32) func(r, g, b float32) (float32, float32, float32) {
	var zl, za, zb float32
	if f.Farbe != nil {
		zl, za, zb = nachLab(float32(f.Farbe[0])/255, float32(f.Farbe[1])/255, float32(f.Farbe[2])/255)
	}
	s, c := math.Sincos(float64(f.Drehen) * math.Pi / 180)
	return func(r, g, b float32) (float32, float32, float32) {
		l, a, bb := nachLab(r, g, b)
		nl, na, nb := l, a, bb
		if f.Farbe != nil {
			// Glanzlichter bleiben eher neutral, Schatten behalten ihre Tiefe.
			k := min(1, max(0, 1-(l-ml)*0.9))
			na = za*k + (a-ma)*0.35
			nb = zb*k + (bb-mb)*0.35
			nl = l + (zl-ml)*0.75*(1-float32(math.Abs(float64(l-0.5)))*0.8)
		}
		na, nb = na*float32(c)-nb*float32(s), na*float32(s)+nb*float32(c)
		na *= f.Saettigung
		nb *= f.Saettigung
		nl = ml + (nl-ml)*f.Kontrast + f.Helligkeit*0.5
		t := f.Staerke
		return vonLab(l+(nl-l)*t, a+(na-a)*t, bb+(nb-bb)*t)
	}
}
