package schablone

import (
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
	"testing"
	"time"
)

func TestUmrissKreis(t *testing.T) {
	w, h := 80, 60
	f := make([]float32, w*h)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			d := math.Hypot(float64(x)+0.5-40, float64(y)+0.5-30)
			f[y*w+x] = float32(math.Max(0, math.Min(1, 20.5-d)))
			if d < 8 {
				f[y*w+x] = 0
			}
		}
	}
	ps := Umriss(f, w, h, 0, 0, 1, 0.2)
	if len(ps) != 2 {
		t.Fatalf("erwartet Rand und Loch, bekam %d Umrisse", len(ps))
	}
	z := Fuelle(ps, w, h, 0, 0, 1)
	var d float64
	for i := range z {
		d += math.Abs(float64(z[i] - f[i]))
	}
	if d/float64(w*h) > 0.01 {
		t.Fatalf("Füllung weicht ab: %f", d/float64(w*h))
	}
}

// Ein grob gezeichneter Umriss um eine Ellipse muss sich an die Kante anlegen.
func TestAnlegen(t *testing.T) {
	w, h := 600, 500
	bild := make([]float32, w*h*3)
	wahr := make([]float32, w*h)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			i := y*w + x
			n := float32(math.Sin(float64(x*7+y*13)))*0.03 + float32(x)/3000
			c := [3]float32{0.7 + n, 0.75 + n, 0.8 + n}
			if math.Hypot(float64(x-300)/150, float64(y-250)/180) < 1 {
				c = [3]float32{0.75 + n, 0.55 + n, 0.45 + n}
				wahr[i] = 1
			}
			copy(bild[i*3:], c[:])
		}
	}
	var grob Polygon
	for k := 0; k < 9; k++ {
		a := float64(k) / 9 * 2 * math.Pi
		s := 1 + 0.09*math.Sin(float64(k)*2.3)
		grob = append(grob, [2]float32{300 + float32(150*s*math.Cos(a)), 250 + float32(180*s*math.Sin(a))})
	}
	iou := func(f []float32) float64 {
		var a, b float64
		for i := range f {
			a += float64(min(f[i], wahr[i]))
			b += float64(max(f[i], wahr[i]))
		}
		return a / b
	}
	t0 := time.Now()
	ps := Anlegen(bild, w, h, []Polygon{grob}, 25, nil)
	vor, nach := iou(Fuelle([]Polygon{grob}, w, h, 0, 0, 1)), iou(Fuelle(ps, w, h, 0, 0, 1))
	t.Logf("Überdeckung vorher %.3f, nachher %.3f, %v, %d Punkte", vor, nach, time.Since(t0), len(ps[0]))
	if nach < 0.985 {
		t.Fatal("Schablone liegt nicht an der Kante")
	}
}

func TestAnlegenFoto(t *testing.T) {
	pfad := os.Getenv("STAFFELEI_BILD")
	if pfad == "" {
		t.Skip("STAFFELEI_BILD nicht gesetzt")
	}
	fl, err := os.Open(pfad)
	if err != nil {
		t.Skip(err)
	}
	im, _ := png.Decode(fl)
	w, h := im.Bounds().Dx(), im.Bounds().Dy()
	bild := make([]float32, w*h*3)
	for i := 0; i < w*h; i++ {
		r, g, b, _ := im.At(i%w, i/w).RGBA()
		bild[i*3], bild[i*3+1], bild[i*3+2] = float32(r)/65535, float32(g)/65535, float32(b)/65535
	}
	haar := Polygon{{165, 30}, {210, 12}, {270, 25}, {300, 60}, {298, 100}, {275, 125}, {268, 85}, {240, 75}, {190, 70}, {178, 115}, {155, 85}}
	t0 := time.Now()
	ps := Anlegen(bild, w, h, []Polygon{haar}, 16, nil)
	t.Log(time.Since(t0), len(ps))
	m := Fuelle(ps, w, h, 0, 0, 1)
	g := Fuelle([]Polygon{haar}, w, h, 0, 0, 1)
	o := image.NewRGBA(image.Rect(0, 0, w, h))
	for i := 0; i < w*h; i++ {
		r, gg, b := bild[i*3], bild[i*3+1], bild[i*3+2]
		r = r*(1-m[i]*0.6) + m[i]*0.6
		gg = gg*(1-g[i]*0.3) + g[i]*0.3
		o.Set(i%w, i/w, color.RGBA{uint8(r * 255), uint8(gg * 255), uint8(b * 255), 255})
	}
	fo, _ := os.Create(os.Getenv("STAFFELEI_AUS") + "_maske.png")
	png.Encode(fo, o.SubImage(image.Rect(120, 0, 340, 200)))
	fo.Close()
}
