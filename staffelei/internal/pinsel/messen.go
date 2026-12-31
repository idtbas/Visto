package pinsel

import "math"

// Guete beschreibt, wie nah das Gemalte am Ziel ist.
type Guete struct {
	PSNR       float64 // Dezibel, höher ist besser
	SSIM       float64 // Strukturähnlichkeit 0..1
	Abweichung float64 // mittlerer Farbunterschied je Kanal, 0..255
}

// Messe vergleicht zwei RGB-Puffer (0..1) in einem Bereich, an den Stellen, wo g gilt (nil = überall).
func Messe(ziel, ist []float32, g []bool, w, h int, b Rahmen) Guete {
	b = b.Schnitt(Rahmen{0, 0, w, h})
	var se, ae, n float64
	for y := b.Y0; y < b.Y1; y++ {
		for x := b.X0; x < b.X1; x++ {
			i := y*w + x
			if g != nil && !g[i] {
				continue
			}
			for k := 0; k < 3; k++ {
				d := float64(ziel[i*3+k] - ist[i*3+k])
				se += d * d
				ae += math.Abs(d)
			}
			n += 3
		}
	}
	if n == 0 {
		return Guete{99, 1, 0}
	}
	return Guete{PSNR: 10 * math.Log10(1/math.Max(se/n, 1e-10)), SSIM: ssim(ziel, ist, g, w, b), Abweichung: ae / n * 255}
}

// ssim auf der Helligkeit mit gleitendem 8×8-Fenster (Schritt 4).
func ssim(p, q []float32, g []bool, w int, b Rahmen) float64 {
	const c1, c2 = 0.01 * 0.01, 0.03 * 0.03
	hell := func(v []float32, i int) float64 {
		return float64(v[i*3])*0.299 + float64(v[i*3+1])*0.587 + float64(v[i*3+2])*0.114
	}
	var summe, anz float64
	for y := b.Y0; y+8 <= b.Y1; y += 4 {
		for x := b.X0; x+8 <= b.X1; x += 4 {
			if g != nil && !g[(y+4)*w+x+4] {
				continue
			}
			var sp, sq, pp, qq, pq float64
			for v := 0; v < 8; v++ {
				for u := 0; u < 8; u++ {
					i := (y+v)*w + x + u
					a, c := hell(p, i), hell(q, i)
					sp += a
					sq += c
					pp += a * a
					qq += c * c
					pq += a * c
				}
			}
			mp, mq := sp/64, sq/64
			vp, vq, cv := pp/64-mp*mp, qq/64-mq*mq, pq/64-mp*mq
			summe += (2*mp*mq + c1) * (2*cv + c2) / ((mp*mp + mq*mq + c1) * (vp + vq + c2))
			anz++
		}
	}
	if anz == 0 {
		return 1
	}
	return summe / anz
}
