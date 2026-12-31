package pinsel

import (
	"fmt"
	"image"
	_ "image/jpeg"
	"image/png"
	"os"
	"testing"
	"time"
)

func lade(t testing.TB, pfad string) ([]float32, int, int) {
	f, err := os.Open(pfad)
	if err != nil {
		t.Skip("kein Testbild: ", err)
	}
	defer f.Close()
	im, _, err := image.Decode(f)
	if err != nil {
		t.Fatal(err)
	}
	b := im.Bounds()
	z := make([]float32, b.Dx()*b.Dy()*3)
	for y := 0; y < b.Dy(); y++ {
		for x := 0; x < b.Dx(); x++ {
			r, g, bl, _ := im.At(b.Min.X+x, b.Min.Y+y).RGBA()
			i := (y*b.Dx() + x) * 3
			z[i], z[i+1], z[i+2] = float32(r)/65535, float32(g)/65535, float32(bl)/65535
		}
	}
	return z, b.Dx(), b.Dy()
}

func rgb(buf []float32) []float32 {
	o := make([]float32, len(buf)/4*3)
	for i := 0; i < len(buf)/4; i++ {
		copy(o[i*3:i*3+3], buf[i*4:i*4+3])
	}
	return o
}

func speichere(pfad string, buf []float32, w, h int) {
	im := image.NewNRGBA(image.Rect(0, 0, w, h))
	for i := 0; i < w*h; i++ {
		for k := 0; k < 3; k++ {
			im.Pix[i*4+k] = rundeByte(buf[i*4+k])
		}
		im.Pix[i*4+3] = 255
	}
	f, _ := os.Create(pfad)
	png.Encode(f, im)
	f.Close()
}

func TestNachmalen(t *testing.T) {
	pfad := os.Getenv("STAFFELEI_BILD")
	if pfad == "" {
		t.Skip("STAFFELEI_BILD nicht gesetzt")
	}
	ziel, w, h := lade(t, pfad)
	for _, v := range []struct {
		fein, tol float32
		runden    int
	}{{2, 0.03, 1}, {1, 0.02, 2}, {0.6, 0.012, 3}, {0.5, 0.006, 4}} {
		buf := make([]float32, w*h*4)
		for i := range buf {
			buf[i] = 1
		}
		g, hier := make([]float32, w*h), make([]bool, w*h)
		for i := range g {
			g[i], hier[i] = 1, true
		}
		var alle []Strich
		a := &Auftrag{W: w, H: h, Ziel: ziel, Buf: buf, Gewicht: g, Hier: hier, Bereich: Rahmen{0, 0, w, h}, Grob: float32(max(w, h)) / 16, Fein: v.fein, Toleranz: v.tol, Runden: v.runden,
			Fertig: func(s []Strich) { alle = append(alle, s...) }}
		t0 := time.Now()
		n := a.Male()
		d := time.Since(t0)
		q := Messe(ziel, rgb(buf), nil, w, h, Rahmen{0, 0, w, h})
		fmt.Printf("fein %.1f tol %.3f runden %d: %6d Striche %6.2fs  PSNR %.1f dB  SSIM %.4f  Abw %.2f/255  Pixel/Strich %.1f\n", v.fein, v.tol, v.runden, n, d.Seconds(), q.PSNR, q.SSIM, q.Abweichung, float64(w*h)/float64(n))
		if o := os.Getenv("STAFFELEI_AUS"); o != "" {
			speichere(fmt.Sprintf("%s_%.1f.png", o, v.fein), buf, w, h)
		}
		// Nur aus den Strichen noch einmal gemalt muss exakt dasselbe entstehen.
		neu := make([]float32, w*h*4)
		for i := range neu {
			neu[i] = 1
		}
		for i := range alle {
			alle[i].Zeichnen(neu, w, h)
		}
		for i := range neu {
			if neu[i] != buf[i] {
				t.Fatalf("Wiederholung weicht ab bei %d: %v %v", i, neu[i], buf[i])
			}
		}
	}
}
