package atelier

import (
	"bytes"
	"fmt"
	"image/png"
	"math"
	"os"
	"slices"
	"sync"
	"testing"
	"time"

	"staffelei/internal/schablone"
)

func kasten(x0, y0, x1, y1 float32) []schablone.Polygon {
	return []schablone.Polygon{{{x0, y0}, {x1, y0}, {x1, y1}, {x0, y1}}}
}

// szene ist ein künstliches Portrait, damit die Tests ohne fremde Bilder laufen.
func szene(w, h int) []uint8 {
	p := make([]uint8, w*h*3)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			fx, fy := float64(x)/float64(w), float64(y)/float64(h)
			c := [3]float64{120 + 60*fy + 12*math.Sin(fx*40), 150 + 40*fx, 180 - 50*fy + 10*math.Sin(fy*50)}
			if math.Hypot((fx-0.5)/0.24, (fy-0.45)/0.3) < 1 { // Haar
				s := 25 * math.Sin(fx*160+fy*30)
				c = [3]float64{110 + s, 72 + s, 38 + s*0.6}
			}
			if math.Hypot((fx-0.5)/0.17, (fy-0.5)/0.22) < 1 { // Gesicht
				l := 30 * (0.5 - fx) * 2
				c = [3]float64{224 + l, 178 + l, 150 + l}
				for _, ax := range []float64{0.43, 0.57} {
					if math.Hypot((fx-ax)/0.03, (fy-0.46)/0.016) < 1 {
						c = [3]float64{245, 245, 245}
					}
					if math.Hypot(fx-ax, (fy-0.46)*float64(h)/float64(w)) < 0.012 {
						c = [3]float64{40, 70, 60}
					}
				}
				if math.Hypot((fx-0.5)/0.06, (fy-0.6)/0.018) < 1 {
					c = [3]float64{176, 66, 72}
				}
			}
			for k := 0; k < 3; k++ {
				p[(y*w+x)*3+k] = uint8(math.Max(0, math.Min(255, c[k])))
			}
		}
	}
	return p
}

func zeige(t testing.TB, a *Atelier, name string) {
	if d := os.Getenv("STAFFELEI_AUS"); d != "" {
		f, _ := os.Create(d + "_" + name + ".png")
		png.Encode(f, a.Fertigbild())
		f.Close()
	}
}

func muss[T any](t testing.TB) func(T, error) T {
	return func(v T, err error) T {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
}

func TestAlles(t *testing.T) {
	w, h := 360, 420
	v := szene(w, h)
	a := Neu(w, h, v)
	defer a.Schliessen()
	W, H := float32(w), float32(h)
	grund := a.Ebenen[0]
	muss[Bericht](t)(a.Male(grund, nil, 3, "Claude", "Untermalung", nil))
	vor := slices.Clone(a.Fertigbild().Pix)
	kopf := muss[*Ebene](t)(a.NeueEbene("Kopf", []schablone.Polygon{{{W * .27, H * .35}, {W * .5, H * .13}, {W * .74, H * .4}, {W * .66, H * .68}, {W * .5, H * .77}, {W * .35, H * .7}}}, true, 0, "Claude"))
	if !bytes.Equal(vor, a.Fertigbild().Pix) {
		t.Fatal("Eine neue Ebene darf das Bild nicht verändern, sie übernimmt nur die Striche")
	}
	// zwölf Maler gleichzeitig, auf zwei Ebenen
	t0 := time.Now()
	var wg sync.WaitGroup
	for i := 0; i < 12; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			e, x := grund, float32(i%6)
			if i >= 6 {
				e = kopf
			}
			b := kasten(W*x/6, 0, W*(x+1)/6, H)
			if i >= 6 {
				b = kasten(W*(.26+x*.08), H*.1, W*(.26+(x+1)*.08), H*.8)
			}
			if _, err := a.Male(e, b, 8, fmt.Sprintf("Maler %d", i+1), "", nil); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	g, _ := a.Vergleiche(a.Ganz())
	n := 0
	for _, e := range a.Ebenen {
		n += len(e.Striche)
	}
	t.Logf("12 Maler: %v, %d Striche, SSIM %.4f, PSNR %.1f dB", time.Since(t0).Round(time.Millisecond), n, g.SSIM, g.PSNR)
	if g.SSIM < 0.95 || g.PSNR < 33 {
		t.Error("zu weit von der Vorlage weg")
	}
	zeige(t, a, "1_gemalt")
	gemalt := slices.Clone(a.Fertigbild().Pix)

	// Speichern und Öffnen: allein aus Strichen muss exakt dasselbe Bild entstehen.
	var b bytes.Buffer
	if err := a.Speichere(&b, map[string]int{"x": 1}); err != nil {
		t.Fatal(err)
	}
	o, _, err := Oeffne(b.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(o.Fertigbild().Pix, gemalt) {
		t.Error("Geöffnetes Bild ist nicht identisch")
	}
	t.Logf("Datei: %d kB", b.Len()/1024)
	o.Schliessen()

	rot := [3]uint8{150, 40, 90}
	if err := a.Umfaerben(kopf, Farbwandel{Farbe: &rot, Saettigung: 1, Kontrast: 1}, kasten(W*.27, H*.13, W*.73, H*.33), "Claude", nil); err != nil {
		t.Fatal(err)
	}
	zeige(t, a, "2_umgefaerbt")
	if err := a.Verforme(nil, []Zug{{W * .44, H * .6, -6, -8, 40}, {W * .56, H * .6, 6, -8, 40}}, "Claude", nil); err != nil {
		t.Fatal(err)
	}
	zeige(t, a, "3_verformt")
	if err := a.Bewege(kopf, Lage{DX: W * .2, DY: H * .1, Faktor: 0.7, Grad: 10}, "Claude"); err != nil {
		t.Fatal(err)
	}
	zeige(t, a, "4_bewegt")
	muss[string](t)(a.Zurueck(1))
	t0 = time.Now()
	if err := a.Loesche(kopf, true, "Claude", nil); err != nil {
		t.Fatal(err)
	}
	t.Logf("Entfernen mit Auffüllen: %v", time.Since(t0).Round(time.Millisecond))
	zeige(t, a, "5_entfernt")
	if err := a.WeichZeichnen(grund, 6, nil, "Claude", nil); err != nil {
		t.Fatal(err)
	}
	zeige(t, a, "6_weich")
	for a.pos > 0 {
		s := a.verlauf[a.pos].titel
		if bytes.Equal(a.Fertigbild().Pix, gemalt) {
			t.Logf("zurück bis „%s“: Bild wieder exakt wie gemalt", s)
			// Anzeige muss dasselbe zeigen wie das Atelier
			a.Anzeige.SetzeTempo(50)
			pruefeAnzeige(t, a)
			return
		}
		muss[string](t)(a.Zurueck(1))
	}
	t.Error("Zurücknehmen führt nicht zum gemalten Bild")
}

func pruefeAnzeige(t *testing.T, a *Atelier) {
	frist := time.Now().Add(10 * time.Second)
	bild := make([]uint8, a.W*a.H*4)
	var seit uint64
	for time.Now().Before(frist) {
		b := a.Anzeige.Naechstes(seit, 300*time.Millisecond)
		seit = b.Version
		for _, k := range b.Kacheln {
			for y := 0; y < k.H; y++ {
				copy(bild[((k.Y+y)*a.W+k.X)*4:], k.Pix[y*k.W*4:(y+1)*k.W*4])
			}
		}
		if len(b.Kacheln) == 0 && bytes.Equal(bild, a.Fertigbild().Pix) {
			return
		}
	}
	t.Error("Die Live-Anzeige kommt nicht beim fertigen Bild an")
}
