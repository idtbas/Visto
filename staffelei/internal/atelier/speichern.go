package atelier

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"io"

	"golang.org/x/image/draw"

	"staffelei/internal/pinsel"
)

type dateiEbene struct {
	Name      string   `json:"name"`
	Art       string   `json:"art"`
	X         int      `json:"x"`
	Y         int      `json:"y"`
	W         int      `json:"w"`
	H         int      `json:"h"`
	Sichtbar  bool     `json:"sichtbar"`
	Deckkraft float32  `json:"deckkraft"`
	Grund     [4]uint8 `json:"grund"`
	Maske     bool     `json:"maske"`
	Ziel      string   `json:"ziel"` // "", "vorlage" oder "eigen"
	Striche   int      `json:"striche"`
}

type datei struct {
	Format     int             `json:"format"`
	Titel      string          `json:"titel"`
	W          int             `json:"w"`
	H          int             `json:"h"`
	Vorlage    bool            `json:"vorlage"`
	Veraendert bool            `json:"veraendert"`
	Maler      []string        `json:"maler"`
	Ebenen     []dateiEbene    `json:"ebenen"`
	Extra      json.RawMessage `json:"extra,omitempty"`
}

func rgbBild(p []uint8, w, h int) image.Image {
	im := image.NewRGBA(image.Rect(0, 0, w, h))
	for i, j := 0, 0; j < len(im.Pix); i, j = i+3, j+4 {
		im.Pix[j], im.Pix[j+1], im.Pix[j+2], im.Pix[j+3] = p[i], p[i+1], p[i+2], 255
	}
	return im
}

// RGBAus wandelt ein Bild in RGB-Bytes; Durchsichtiges kommt auf Weiß.
func RGBAus(im image.Image) ([]uint8, int, int) {
	b := im.Bounds()
	w, h := b.Dx(), b.Dy()
	t := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(t, t.Bounds(), image.NewUniform(color.White), image.Point{}, draw.Src)
	draw.Draw(t, t.Bounds(), im, b.Min, draw.Over)
	p := make([]uint8, w*h*3)
	for i, j := 0, 0; i < len(p); i, j = i+3, j+4 {
		p[i], p[i+1], p[i+2] = t.Pix[j], t.Pix[j+1], t.Pix[j+2]
	}
	return p, w, h
}

// Speichere schreibt das Bild als Datei: Striche und Schablonen je Ebene. Die
// Vorlage liegt zum Weitermalen bei; das Bild selbst entsteht beim Öffnen
// wieder allein aus den Strichen.
func (a *Atelier) Speichere(w io.Writer, extra any) error {
	z := zip.NewWriter(w)
	a.mu.RLock()
	d := datei{Format: 1, Titel: a.Titel, W: a.W, H: a.H, Vorlage: a.Vorlage != nil, Veraendert: a.veraendert.Load()}
	type inhalt struct {
		st    []pinsel.Strich
		maske []uint8
		ziel  []uint8
	}
	var in []inhalt
	for _, e := range a.Ebenen {
		e.mu.Lock()
		de := dateiEbene{e.Name, e.Art, e.X, e.Y, e.W, e.H, e.Sichtbar, e.Deckkraft, e.Grund, e.Maske != nil, "", len(e.Striche)}
		i := inhalt{st: e.Striche[:len(e.Striche):len(e.Striche)], maske: e.Maske}
		if e.Ziel != nil {
			de.Ziel = "vorlage"
			if e.ZielEigen {
				de.Ziel, i.ziel = "eigen", e.Ziel
			}
		}
		e.mu.Unlock()
		d.Ebenen = append(d.Ebenen, de)
		in = append(in, i)
	}
	a.mu.RUnlock()
	for _, m := range a.MalerListe() {
		d.Maler = append(d.Maler, m.Name)
	}
	if extra != nil {
		var err error
		if d.Extra, err = json.Marshal(extra); err != nil {
			return err
		}
	}
	teil := func(name string, f func(io.Writer) error) error {
		t, err := z.Create(name)
		if err == nil {
			err = f(t)
		}
		return err
	}
	if err := teil("bild.json", func(t io.Writer) error { return json.NewEncoder(t).Encode(d) }); err != nil {
		return err
	}
	roh := func(name string, p []byte) error {
		return teil(name, func(t io.Writer) error { _, err := t.Write(p); return err })
	}
	png_ := func(name string, p []uint8, w, h int) error {
		return teil(name, func(t io.Writer) error { return png.Encode(t, rgbBild(p, w, h)) })
	}
	if a.Vorlage != nil {
		if err := png_("vorlage.png", a.Vorlage, a.W, a.H); err != nil {
			return err
		}
	}
	for i, x := range in {
		var b bytes.Buffer
		if err := binary.Write(&b, binary.LittleEndian, x.st); err != nil {
			return err
		}
		if err := roh(fmt.Sprintf("ebene-%d.striche", i), b.Bytes()); err != nil {
			return err
		}
		if x.maske != nil {
			if err := roh(fmt.Sprintf("ebene-%d.schablone", i), x.maske); err != nil {
				return err
			}
		}
		if x.ziel != nil {
			if err := png_(fmt.Sprintf("ebene-%d.ziel.png", i), x.ziel, d.Ebenen[i].W, d.Ebenen[i].H); err != nil {
				return err
			}
		}
	}
	if err := teil("vorschau.jpg", func(t io.Writer) error { return jpeg.Encode(t, a.Vorschau(480), &jpeg.Options{Quality: 82}) }); err != nil {
		return err
	}
	return z.Close()
}

// Vorschau ist ein kleines Bild des Gemalten.
func (a *Atelier) Vorschau(seite int) image.Image {
	g := a.Fertigbild()
	s := min(1, float64(seite)/float64(max(a.W, a.H)))
	v := image.NewRGBA(image.Rect(0, 0, max(1, int(float64(a.W)*s)), max(1, int(float64(a.H)*s))))
	draw.ApproxBiLinear.Scale(v, v.Bounds(), g, g.Bounds(), draw.Src, nil)
	return v
}

// Oeffne liest eine gespeicherte Datei und malt sie aus den Strichen neu.
func Oeffne(p []byte) (*Atelier, json.RawMessage, error) {
	z, err := zip.NewReader(bytes.NewReader(p), int64(len(p)))
	if err != nil {
		return nil, nil, errors.New("Das ist keine Staffelei-Datei")
	}
	lies := func(name string) ([]byte, error) {
		f, err := z.Open(name)
		if err != nil {
			return nil, err
		}
		defer f.Close()
		return io.ReadAll(io.LimitReader(f, 1<<30))
	}
	kopf, err := lies("bild.json")
	if err != nil {
		return nil, nil, errors.New("Das ist keine Staffelei-Datei")
	}
	var d datei
	if err := json.Unmarshal(kopf, &d); err != nil {
		return nil, nil, err
	}
	if d.Format != 1 || d.W < 1 || d.H < 1 || d.W > 8192 || d.H > 8192 || len(d.Ebenen) == 0 || len(d.Ebenen) > 500 {
		return nil, nil, errors.New("Diese Datei stammt aus einer anderen Version oder ist beschädigt")
	}
	liesBild := func(name string, w, h int) ([]uint8, error) {
		b, err := lies(name)
		if err != nil {
			return nil, err
		}
		im, err := png.Decode(bytes.NewReader(b))
		if err != nil {
			return nil, err
		}
		q, iw, ih := RGBAus(im)
		if iw != w || ih != h {
			return nil, errors.New("Bildgröße passt nicht")
		}
		return q, nil
	}
	var vorlage []uint8
	if d.Vorlage {
		if vorlage, err = liesBild("vorlage.png", d.W, d.H); err != nil {
			return nil, nil, err
		}
	}
	a := Neu(d.W, d.H, vorlage)
	a.Titel = d.Titel
	a.veraendert.Store(d.Veraendert)
	for _, n := range d.Maler {
		a.MalerNr(n)
	}
	a.mu.Lock()
	a.Ebenen, a.naechst = nil, 1
	for i, q := range d.Ebenen {
		if q.W < 1 || q.H < 1 || q.W > 16384 || q.H > 16384 || q.Striche < 0 || q.Striche > 50_000_000 {
			a.mu.Unlock()
			return nil, nil, errors.New("Die Datei ist beschädigt")
		}
		e := &Ebene{Name: q.Name, Art: q.Art, X: q.X, Y: q.Y, W: q.W, H: q.H, Sichtbar: q.Sichtbar, Deckkraft: q.Deckkraft, Grund: q.Grund}
		b, err := lies(fmt.Sprintf("ebene-%d.striche", i))
		if err == nil {
			e.Striche = make([]pinsel.Strich, q.Striche)
			err = binary.Read(bytes.NewReader(b), binary.LittleEndian, e.Striche)
		}
		if err == nil && q.Maske {
			if e.Maske, err = lies(fmt.Sprintf("ebene-%d.schablone", i)); err == nil && len(e.Maske) != q.W*q.H {
				err = errors.New("Schablone passt nicht")
			}
		}
		if err == nil && q.Ziel == "eigen" {
			e.ZielEigen = true
			e.Ziel, err = liesBild(fmt.Sprintf("ebene-%d.ziel.png", i), q.W, q.H)
		}
		if err != nil {
			a.mu.Unlock()
			return nil, nil, fmt.Errorf("Die Datei ist beschädigt: %w", err)
		}
		if q.Ziel == "vorlage" && vorlage != nil {
			if q.X == 0 && q.Y == 0 && q.W == d.W && q.H == d.H {
				e.Ziel = vorlage
			} else if q.X >= 0 && q.Y >= 0 && q.X+q.W <= d.W && q.Y+q.H <= d.H {
				e.Ziel = make([]uint8, q.W*q.H*3)
				for y := 0; y < q.H; y++ {
					copy(e.Ziel[y*q.W*3:(y+1)*q.W*3], vorlage[((y+q.Y)*d.W+q.X)*3:])
				}
			}
		}
		for k := range e.Striche {
			if n := e.Striche[k].N; n < 1 || n > pinsel.MaxPunkte {
				a.mu.Unlock()
				return nil, nil, errors.New("Die Datei enthält ungültige Striche")
			}
		}
		e.neuMalen()
		e.stricheAlt = len(e.Striche)
		a.fuegeEin(e, -1)
	}
	a.verlauf, a.pos = nil, 0
	a.merkeOhneSperre("Geöffnet", "")
	a.mu.Unlock()
	a.Anzeige.wecke()
	return a, d.Extra, nil
}
