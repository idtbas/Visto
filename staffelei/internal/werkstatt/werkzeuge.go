package werkstatt

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"

	"staffelei/internal/atelier"
	"staffelei/internal/pinsel"
	"staffelei/internal/schablone"
)

// Bereich nimmt [x0,y0,x1,y1], [[x,y],…] oder [[[x,y],…],…] entgegen.
type Bereich []schablone.Polygon

// UnmarshalJSON liest alle drei Schreibweisen.
func (b *Bereich) UnmarshalJSON(p []byte) error {
	*b = nil
	if string(p) == "null" || string(p) == `""` {
		return nil
	}
	if len(p) > 1 && p[0] == '"' { // manche Modelle schicken Listen als Text
		var t string
		if err := json.Unmarshal(p, &t); err != nil {
			return err
		}
		p = []byte(t)
	}
	var r []float32
	if json.Unmarshal(p, &r) == nil {
		if len(r) == 0 {
			return nil
		}
		if len(r) != 4 {
			return errors.New("Ein Bereich ist [x0,y0,x1,y1] oder ein Polygon [[x,y],…]")
		}
		x0, y0, x1, y1 := min(r[0], r[2]), min(r[1], r[3]), max(r[0], r[2]), max(r[1], r[3])
		*b = Bereich{{{x0, y0}, {x1, y0}, {x1, y1}, {x0, y1}}}
		return nil
	}
	var eins [][]float32
	if json.Unmarshal(p, &eins) == nil {
		q, err := polygon(eins)
		if err == nil && len(q) > 0 {
			*b = Bereich{q}
		}
		return err
	}
	var viele [][][]float32
	if err := json.Unmarshal(p, &viele); err != nil {
		return errors.New("Ein Bereich ist [x0,y0,x1,y1] oder ein Polygon [[x,y],…]")
	}
	for _, v := range viele {
		q, err := polygon(v)
		if err != nil {
			return err
		}
		*b = append(*b, q)
	}
	return nil
}

func polygon(p [][]float32) (schablone.Polygon, error) {
	var q schablone.Polygon
	for _, v := range p {
		if len(v) != 2 {
			return nil, errors.New("Jeder Punkt braucht genau x und y")
		}
		q = append(q, [2]float32{v[0], v[1]})
	}
	if len(q) == 2 { // zwei Ecken meinen ein Rechteck
		a, b := q[0], q[1]
		q = schablone.Polygon{a, {b[0], a[1]}, b, {a[0], b[1]}}
	}
	if len(q) > 0 && len(q) < 3 {
		return nil, errors.New("Ein Polygon braucht mindestens 3 Punkte")
	}
	return q, nil
}

func (b Bereich) rahmen(rand int) pinsel.Rahmen {
	if len(b) == 0 {
		return pinsel.Rahmen{}
	}
	x0, y0, x1, y1 := schablone.Rahmen(b)
	return pinsel.Rahmen{X0: int(x0) - rand, Y0: int(y0) - rand, X1: int(x1) + rand + 1, Y1: int(y1) + rand + 1}
}

func farbe(t string) ([3]uint8, error) {
	t = strings.TrimPrefix(strings.TrimSpace(t), "#")
	if len(t) == 3 {
		t = string([]byte{t[0], t[0], t[1], t[1], t[2], t[2]})
	}
	v, err := strconv.ParseUint(t, 16, 32)
	if err != nil || len(t) != 6 {
		return [3]uint8{}, fmt.Errorf("%q ist keine Farbe (erwartet #rrggbb)", t)
	}
	return [3]uint8{uint8(v >> 16), uint8(v >> 8), uint8(v)}, nil
}

func bildTeil(im image.Image, guete int) Teil {
	var b bytes.Buffer
	jpeg.Encode(&b, im, &jpeg.Options{Quality: guete})
	return Teil{Type: "image", Data: base64.StdEncoding.EncodeToString(b.Bytes()), MimeType: "image/jpeg"}
}

const malerFeld = `"maler":{"type":"string","description":"Name des Pinsels, der dabei zu sehen ist, z. B. \"Frida · Augen\". Jeder Agent nimmt immer denselben eigenen Namen."}`
const bereichText = `[x0,y0,x1,y1] oder Polygon [[x,y],…] in Leinwandpixeln`

func liesArg(roh json.RawMessage, v any) error {
	if err := json.Unmarshal(roh, v); err != nil {
		return fmt.Errorf("Angaben nicht verstanden: %w", err)
	}
	return nil
}

func (s *Staffelei) baueWerkzeuge() {
	s.werkzeuge = []Werkzeug{
		{
			Name: "status", Titel: "Stand der Dinge", NurLesen: true,
			Beschreibung: "Leinwandgröße, Ebenen von unten nach oben, Maler, Ähnlichkeit zur Vorlage und der letzte Auftrag der Person aus der App. Am Anfang aufrufen, wenn du die Leinwand noch nicht kennst.",
			Schema:       `{"type":"object","properties":{}}`,
			Tu:           s.wStatus,
		},
		{
			Name: "ansehen", Titel: "Hinschauen", NurLesen: true,
			Beschreibung: "Zeigt Vorlage, gemaltes Bild, beide nebeneinander oder die Abweichung, auf Wunsch als vergrößerter Ausschnitt. Am Rand stehen Leinwandkoordinaten; genau diese Zahlen verwendest du in allen Werkzeugen. Für Details klein ausschneiden (z. B. ein Auge). Mit punkte misst du Farben.",
			Schema: `{"type":"object","properties":{
"ansicht":{"type":"string","enum":["vergleich","vorlage","bild","fehler"],"description":"Standard: vergleich (Vorlage neben Gemaltem)"},
"ausschnitt":{"type":"array","items":{"type":"number"},"description":"[x0,y0,x1,y1] in Leinwandpixeln, sonst alles"},
"ebene":{"type":"string","description":"nur diese Ebene zeigen"},
"umrisse":{"type":"boolean","description":"Schablonen der Ebenen einzeichnen"},
"gross":{"type":"boolean","description":"größer rendern (kostet mehr)"},
"punkte":{"type":"array","items":{"type":"array","items":{"type":"number"}},"description":"[[x,y],…]: Farben dort messen. Ohne ansicht kommt nur Text zurück."}}}`,
			Tu: s.wAnsehen,
		},
		{
			Name: "ebene_anlegen", Titel: "Ebenen anlegen",
			Beschreibung: "Schneidet Schablonen: Jede Ebene bekommt einen Teil der Vorlage (z. B. Haare, Gesicht, Augen, Kleidung), damit man ihn später einzeln bearbeiten kann. Umreiße grob mit 8–25 Punkten knapp außen herum, der Umriss legt sich selbst an die Kanten an. Reihenfolge: von unten nach oben. Schon Gemaltes wird übernommen. Zurück kommt ein Bild mit den Umrissen.",
			Schema: `{"type":"object","required":["ebenen"],"properties":{"ebenen":{"type":"array","items":{"type":"object","required":["name","umriss"],"properties":{
"name":{"type":"string"},
"umriss":{"type":"array","description":"Polygon [[x,y],…] oder mehrere [[[x,y],…],…] (z. B. zwei Augen)"},
"genau":{"type":"boolean","description":"true: Umriss exakt so nehmen, nicht anlegen"},
"weich":{"type":"number","description":"Kante weichzeichnen in Pixeln"}}}},` + malerFeld + `}}`,
			Tu: s.wEbeneAnlegen,
		},
		{
			Name: "malen", Titel: "Malen",
			Beschreibung: "Das Hauptwerkzeug. Der Pinsel malt eine Ebene oder einen Bereich der Vorlage nach: vom großen zum feinen Pinsel, tausende Striche in Sekunden, immer dort, wo es noch abweicht. Schon Genaues bleibt unberührt, mehrfaches Malen verbessert also nur. Alle Aufträge eines Aufrufs laufen gleichzeitig; packe sie in einen Aufruf. Zurück kommen Ähnlichkeit und die schwächsten Stellen.",
			Schema: `{"type":"object","required":["auftraege"],"properties":{"auftraege":{"type":"array","items":{"type":"object","properties":{
"ebene":{"type":"string","description":"weglassen = alle Ebenen, die eine Vorlage haben"},
"bereich":{"type":"array","description":"` + bereichText + `; weglassen = ganz"},
"detail":{"type":"integer","minimum":1,"maximum":10,"description":"1–3 Untermalung, 5 locker gemalt, 7 fein, 8 sehr nah am Original (üblich), 9–10 kaum zu unterscheiden (Augen, Lippen, Gesicht)"},
"maler":{"type":"string","description":"eigener Pinselname für diesen Auftrag"}}}},` + malerFeld + `}}`,
			Tu: s.wMalen,
		},
		{
			Name: "entwurf", Titel: "Eigenes entwerfen",
			Beschreibung: "Für alles, was nicht in der Vorlage ist (Brille, Hut, neuer Hintergrund, Schrift, Bart …): Du beschreibst es als SVG, der Pinsel malt es Strich für Strich auf eine neue Ebene. Koordinaten = Leinwandpixel, viewBox=\"0 0 Breite Höhe\" der Leinwand. Verläufe, Weichzeichner (filter), Masken und Transparenz funktionieren; nutze sie für Licht, Schatten und Material, damit es zum Bild passt. Derselbe Name ersetzt den bisherigen Entwurf. Zurück kommt eine Ansicht des Ergebnisses.",
			Schema: `{"type":"object","required":["name","svg"],"properties":{"name":{"type":"string"},"svg":{"type":"string","description":"vollständiges <svg …>…</svg>, ohne externe Bilder oder Schriften"},
"ueber":{"type":"string","description":"Name der Ebene, über der es liegen soll; weglassen = ganz oben. Ein Hintergrund gehört über \"Leinwand\"."},
"detail":{"type":"integer","minimum":1,"maximum":10,"description":"Standard 8"},` + malerFeld + `}}`,
			Tu: s.wEntwurf,
		},
		{
			Name: "striche", Titel: "Freie Striche",
			Beschreibung: "Einzelne Striche von Hand, z. B. Glanzpunkt, Strähne, Sommersprossen, Korrektur. Eine Zeile je Strich: Farbe, dann Angaben, dann Punkte. Beispiel:\n#f3e2d0 b3 w0.5 d0.8 412,300 418,305 426,306\n#a03040>#702030 b12>4 100,200 140,230 190,235\nradieren b20 w1 50,50 80,60\nb = Breite in Pixeln (b12>4 läuft aus), w = Weichheit 0–1, d = Deckkraft 0–1; Farbe>Farbe = Verlauf. Weggelassene Angaben gelten von der Zeile davor weiter. Punkte werden zu einer glatten Kurve verbunden. Ohne passende Ebene entsteht eine freie Ebene.",
			Schema:       `{"type":"object","required":["ebene","striche"],"properties":{"ebene":{"type":"string"},"striche":{"type":"string"},` + malerFeld + `}}`,
			Tu:           s.wStriche,
		},
		{
			Name: "bearbeiten", Titel: "Bearbeiten",
			Beschreibung: `Verändert Gemaltes. aktion:
umfaerben (ebene, bereich?, farbe? = neuer Grundton bei gleicher Schattierung, drehen? = Farbton in Grad, saettigung?/kontrast? = Faktor, helligkeit? -1..1, staerke? 0..1)
bewegen (ebene, dx?, dy?, faktor?, grad?, spiegeln?; auffuellen? malt den Platz dahinter weiter)
verformen (zuege: [{x,y,dx,dy,radius}], ebene? sonst alle) – zieht Farbe mit, z. B. Mundwinkel heben, Haare länger
entfernen (ebene) – löscht die Ebene und malt den Hintergrund dahinter weiter
loeschen (ebene) – löscht nur die Ebene
retuschieren (ebene?, bereich) – lässt etwas verschwinden, indem aus der Umgebung weitergemalt wird
weichzeichnen (ebene, radius, bereich?) – z. B. unscharfer Hintergrund
verdoppeln (ebene, name?)
setzen (ebene, name?, sichtbar?, deckkraft? 0..1, stelle? 1 = direkt über der Leinwand)
zurueck (schritte?) – nimmt die letzten Schritte zurück
Zurück kommt eine Ansicht des Ergebnisses.`,
			Schema: `{"type":"object","required":["aktion"],"properties":{
"aktion":{"type":"string","enum":["umfaerben","bewegen","verformen","entfernen","loeschen","retuschieren","weichzeichnen","verdoppeln","setzen","zurueck"]},
"ebene":{"type":"string"},"bereich":{"type":"array","description":"` + bereichText + `"},
"farbe":{"type":"string"},"drehen":{"type":"number"},"saettigung":{"type":"number"},"helligkeit":{"type":"number"},"kontrast":{"type":"number"},"staerke":{"type":"number"},
"dx":{"type":"number"},"dy":{"type":"number"},"faktor":{"type":"number"},"grad":{"type":"number"},"spiegeln":{"type":"boolean"},"auffuellen":{"type":"boolean"},
"zuege":{"type":"array","items":{"type":"object","properties":{"x":{"type":"number"},"y":{"type":"number"},"dx":{"type":"number"},"dy":{"type":"number"},"radius":{"type":"number"}}}},
"radius":{"type":"number"},"name":{"type":"string"},"sichtbar":{"type":"boolean"},"deckkraft":{"type":"number"},"stelle":{"type":"integer"},"schritte":{"type":"integer"},` + malerFeld + `}}`,
			Tu: s.wBearbeiten,
		},
	}
}

func prozent(v float64) string {
	return strings.Replace(strconv.FormatFloat(math.Floor(v*1000)/10, 'f', 1, 64), ".", ",", 1) + " %"
}

func (s *Staffelei) braucheAtelier() (*atelier.Atelier, error) {
	if a := s.Atelier(); a != nil {
		return a, nil
	}
	return nil, errors.New("In der App ist noch kein Bild geöffnet. Bitte die Person, ein Bild in Staffelei einzufügen oder eine leere Leinwand anzulegen")
}

func (s *Staffelei) wStatus(_ context.Context, _ json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	return []Teil{text("%s", s.beschreibe(a, true))}, nil
}

func (s *Staffelei) beschreibe(a *atelier.Atelier, auftrag bool) string {
	var b strings.Builder
	fmt.Fprintf(&b, "Leinwand %d×%d Pixel", a.W, a.H)
	if a.Vorlage == nil {
		b.WriteString(", ohne Vorlage (frei malen mit entwurf und striche)")
	}
	b.WriteString("\nEbenen von unten nach oben:\n")
	for _, e := range a.Uebersicht() {
		fmt.Fprintf(&b, "- %s (%s, %d Striche, Bereich %d,%d–%d,%d", e.Name, e.Art, e.Striche, e.X, e.Y, e.X+e.W, e.Y+e.H)
		if !e.Sichtbar {
			b.WriteString(", ausgeblendet")
		}
		if e.Deckkraft < 1 {
			fmt.Fprintf(&b, ", Deckkraft %.2f", e.Deckkraft)
		}
		b.WriteString(")\n")
	}
	if g, ok := a.Vergleiche(a.Ganz()); ok && !a.Veraendert() {
		fmt.Fprintf(&b, "Ähnlichkeit zur Vorlage: %s\n", prozent(g.SSIM))
	} else if a.Veraendert() {
		b.WriteString("Das Bild wurde bewusst verändert und weicht deshalb von der Vorlage ab.\n")
	}
	var aktiv []string
	for _, m := range a.MalerListe() {
		if m.Malt > 0 {
			aktiv = append(aktiv, m.Name+" ("+m.Aufgabe+")")
		}
	}
	if len(aktiv) > 0 {
		b.WriteString("Malen gerade: " + strings.Join(aktiv, ", ") + "\n")
	}
	if auftrag {
		s.mu.Lock()
		t := s.letzterAuftrag
		s.mu.Unlock()
		if t != "" {
			b.WriteString("Letzter Auftrag der Person in der App: " + t + "\n")
		}
	}
	return b.String()
}

func (s *Staffelei) wAnsehen(_ context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	var p struct {
		Ansicht    string
		Ausschnitt Bereich
		Ebene      string
		Umrisse    bool
		Gross      bool
		Punkte     [][]float64
	}
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	var teile []Teil
	if len(p.Punkte) > 0 {
		var b strings.Builder
		for i, q := range p.Punkte {
			if len(q) != 2 || i >= 60 {
				continue
			}
			v, g, ok := a.Farbe(int(q[0]), int(q[1]))
			if !ok {
				fmt.Fprintf(&b, "%g,%g liegt außerhalb\n", q[0], q[1])
			} else if a.Vorlage != nil {
				fmt.Fprintf(&b, "%g,%g Vorlage #%02x%02x%02x Bild #%02x%02x%02x\n", q[0], q[1], v[0], v[1], v[2], g[0], g[1], g[2])
			} else {
				fmt.Fprintf(&b, "%g,%g #%02x%02x%02x\n", q[0], q[1], g[0], g[1], g[2])
			}
		}
		teile = append(teile, text("%s", b.String()))
		if p.Ansicht == "" {
			return teile, nil
		}
	}
	if p.Ansicht == "" {
		p.Ansicht = "vergleich"
	}
	if a.Vorlage == nil || p.Ebene != "" && p.Ansicht != "vergleich" {
		p.Ansicht = "bild"
	}
	b := atelier.Blick{Art: p.Ansicht, R: p.Ausschnitt.rahmen(0), Umrisse: p.Umrisse, Seite: 900}
	if p.Gross {
		b.Seite = 1500
	}
	if p.Ebene != "" {
		if b.Ebene, err = a.Finde(p.Ebene); err != nil {
			return teile, err
		}
	}
	im, err := a.Ansehen(b)
	if err != nil {
		return teile, err
	}
	teile = append(teile, bildTeil(im, 84))
	if p.Ansicht == "vergleich" || p.Ansicht == "fehler" {
		r := b.R
		if r.Leer() {
			r = a.Ganz()
		}
		if g, ok := a.Vergleiche(r); ok {
			teile = append(teile, text("Ähnlichkeit hier: %s, mittlere Farbabweichung %.1f von 255", prozent(g.SSIM), g.Abweichung))
		}
	}
	return teile, nil
}

func (s *Staffelei) wEbeneAnlegen(_ context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	var p struct {
		Ebenen []struct {
			Name   string
			Umriss Bereich
			Genau  bool
			Weich  float32
		}
		Maler string
	}
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	if len(p.Ebenen) == 0 {
		return nil, errors.New("Keine Ebenen angegeben")
	}
	var b strings.Builder
	gut := 0
	for _, e := range p.Ebenen {
		n, err := a.NeueEbene(e.Name, e.Umriss, !e.Genau, e.Weich, p.Maler)
		if err != nil {
			fmt.Fprintf(&b, "%s: %v\n", e.Name, err)
			continue
		}
		gut++
		fmt.Fprintf(&b, "%s: Bereich %d,%d–%d,%d\n", n.Name, n.X, n.Y, n.X+n.W, n.Y+n.H)
	}
	if gut == 0 {
		return nil, errors.New(b.String())
	}
	im, err := a.Ansehen(atelier.Blick{Art: "vorlage", Umrisse: true, Seite: 760})
	if err != nil {
		return nil, err
	}
	return []Teil{text("%d Ebenen angelegt.\n%s", gut, b.String()), bildTeil(im, 80)}, nil
}

func (s *Staffelei) wMalen(ctx context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	type auftrag struct {
		Ebene   string
		Bereich Bereich
		Detail  int
		Maler   string
	}
	var p struct {
		Auftraege []auftrag
		Maler     string
	}
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	if len(p.Auftraege) == 0 {
		p.Auftraege = []auftrag{{}}
	}
	type einzeln struct {
		e       *atelier.Ebene
		bereich Bereich
		detail  int
		maler   string
	}
	var liste []einzeln
	for _, q := range p.Auftraege {
		if q.Detail == 0 {
			q.Detail = 8
		}
		if q.Maler == "" {
			q.Maler = p.Maler
		}
		if q.Ebene != "" && !strings.EqualFold(q.Ebene, "alle") {
			e, err := a.Finde(q.Ebene)
			if err != nil {
				return nil, err
			}
			liste = append(liste, einzeln{e, q.Bereich, q.Detail, q.Maler})
			continue
		}
		for _, e := range a.MitZiel(q.Bereich.rahmen(0)) {
			liste = append(liste, einzeln{e, q.Bereich, q.Detail, q.Maler})
		}
	}
	if len(liste) == 0 {
		return nil, errors.New("Hier gibt es nichts nachzumalen. Ohne Vorlage malst du mit entwurf oder striche")
	}
	berichte := make([]atelier.Bericht, len(liste))
	fehler := make([]error, len(liste))
	t0 := time.Now()
	var wg sync.WaitGroup
	for i, l := range liste {
		wg.Add(1)
		go func() {
			defer wg.Done()
			berichte[i], fehler[i] = a.Male(l.e, l.bereich, l.detail, l.maler, "", func() bool { return ctx.Err() != nil })
		}()
	}
	wg.Wait()
	var b strings.Builder
	gut, n := 0, 0
	for i, r := range berichte {
		if fehler[i] != nil {
			fmt.Fprintf(&b, "%s: %v\n", liste[i].e.Name, fehler[i])
			continue
		}
		gut++
		n += r.Striche
		fmt.Fprintf(&b, "%s (Detail %d): %d Striche, Ähnlichkeit %s → %s", liste[i].e.Name, liste[i].detail, r.Striche, prozent(r.Vorher.SSIM), prozent(r.Nachher.SSIM))
		if r.Abgebrochen {
			b.WriteString(", unterbrochen")
		} else if liste[i].detail >= 6 {
			for k, w := range r.Schwach {
				if w.Fehler < 2.2 || k > 1 {
					break
				}
				if k == 0 {
					b.WriteString("; am schwächsten")
				}
				fmt.Fprintf(&b, " [%d,%d,%d,%d]", w.R.X0, w.R.Y0, w.R.X1, w.R.Y1)
			}
		}
		b.WriteString("\n")
	}
	if gut == 0 {
		return nil, errors.New(b.String())
	}
	fmt.Fprintf(&b, "Zusammen %d Striche in %.1f s", n, time.Since(t0).Seconds())
	if g, ok := a.Vergleiche(a.Ganz()); ok && !a.Veraendert() {
		fmt.Fprintf(&b, ", ganzes Bild %s ähnlich", prozent(g.SSIM))
	}
	return []Teil{text("%s", b.String())}, nil
}

func (s *Staffelei) wEntwurf(ctx context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	var p struct {
		Name, Svg, Ueber, Maler string
		Detail                  int
	}
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	if !strings.Contains(p.Svg, "<svg") {
		return nil, errors.New("svg muss ein vollständiges <svg …>…</svg> sein")
	}
	im, err := s.rastere(ctx, p.Svg, a.W, a.H)
	if err != nil {
		return nil, err
	}
	e, err := a.NeuerEntwurf(p.Name, im, 0, 0, p.Maler, p.Ueber)
	if err != nil {
		return nil, err
	}
	if p.Detail == 0 {
		p.Detail = 8
	}
	grund := len(e.Striche)
	r, err := a.Male(e, nil, p.Detail, p.Maler, "", func() bool { return ctx.Err() != nil })
	if err != nil {
		return nil, err
	}
	return s.mitAnsicht(a, pinsel.Rahmen{X0: e.X, Y0: e.Y, X1: e.X + e.W, Y1: e.Y + e.H}, "„%s“ gemalt: %d Striche", e.Name, grund+r.Striche)
}

// mitAnsicht hängt eine Ansicht der Umgebung an die Antwort.
func (s *Staffelei) mitAnsicht(a *atelier.Atelier, r pinsel.Rahmen, f string, arg ...any) ([]Teil, error) {
	if r.Leer() {
		r = a.Ganz()
	}
	rand := max(20, max(r.X1-r.X0, r.Y1-r.Y0)/3)
	r = pinsel.Rahmen{X0: r.X0 - rand, Y0: r.Y0 - rand, X1: r.X1 + rand, Y1: r.Y1 + rand}
	teile := []Teil{text(f, arg...)}
	if im, err := a.Ansehen(atelier.Blick{Art: "bild", R: r, Seite: 700}); err == nil {
		teile = append(teile, bildTeil(im, 82))
	}
	return teile, nil
}

func (s *Staffelei) wStriche(_ context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	var p struct{ Ebene, Striche, Maler string }
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	st, r, err := LiesStriche(p.Striche)
	if err != nil {
		return nil, err
	}
	e, err := a.NeueFreie(p.Ebene) // gibt eine vorhandene Ebene zurück
	if err != nil {
		return nil, err
	}
	n := len(st)
	if err := a.Freihand(e, st, p.Maler, ""); err != nil {
		return nil, err
	}
	return s.mitAnsicht(a, r, "%d Striche auf „%s“", n, e.Name)
}

func (s *Staffelei) wBearbeiten(ctx context.Context, roh json.RawMessage) ([]Teil, error) {
	a, err := s.braucheAtelier()
	if err != nil {
		return nil, err
	}
	p := struct {
		Aktion, Ebene, Farbe, Name, Maler        string
		Bereich                                  Bereich
		Drehen, Helligkeit, Dx, Dy, Grad, Radius float32
		Saettigung, Kontrast, Staerke, Faktor    float32
		Spiegeln, Auffuellen                     bool
		Zuege                                    []struct{ X, Y, Dx, Dy, Radius float32 }
		Sichtbar                                 *bool
		Deckkraft                                *float32
		Stelle                                   *int
		Schritte                                 int
	}{Saettigung: 1, Kontrast: 1, Staerke: 1, Faktor: 1}
	if err := liesArg(roh, &p); err != nil {
		return nil, err
	}
	var e *atelier.Ebene
	if p.Ebene != "" && !strings.EqualFold(p.Ebene, "alle") {
		if e, err = a.Finde(p.Ebene); err != nil {
			return nil, err
		}
	}
	if e == nil && p.Aktion != "verformen" && p.Aktion != "zurueck" && p.Aktion != "retuschieren" {
		return nil, errors.New("Welche ebene?")
	}
	ab := func() bool { return ctx.Err() != nil }
	r := p.Bereich.rahmen(0)
	if e != nil && r.Leer() {
		r = pinsel.Rahmen{X0: e.X, Y0: e.Y, X1: e.X + e.W, Y1: e.Y + e.H}
	}
	switch p.Aktion {
	case "umfaerben":
		w := atelier.Farbwandel{Drehen: p.Drehen, Saettigung: p.Saettigung, Helligkeit: p.Helligkeit, Kontrast: p.Kontrast, Staerke: p.Staerke}
		if p.Farbe != "" {
			f, err := farbe(p.Farbe)
			if err != nil {
				return nil, err
			}
			w.Farbe = &f
		}
		err = a.Umfaerben(e, w, p.Bereich, p.Maler, ab)
	case "bewegen":
		if p.Auffuellen {
			if err := a.FuelleUnter(e, p.Maler, ab); err != nil {
				return nil, err
			}
		}
		err = a.Bewege(e, atelier.Lage{DX: p.Dx, DY: p.Dy, Faktor: p.Faktor, Grad: p.Grad, Spiegeln: p.Spiegeln}, p.Maler)
		r = r.Dazu(pinsel.Rahmen{X0: e.X, Y0: e.Y, X1: e.X + e.W, Y1: e.Y + e.H})
	case "verformen":
		var z []atelier.Zug
		r = pinsel.Rahmen{}
		for _, q := range p.Zuege {
			z = append(z, atelier.Zug{X: q.X, Y: q.Y, DX: q.Dx, DY: q.Dy, Radius: q.Radius})
			r = r.Dazu(pinsel.Rahmen{X0: int(q.X - q.Radius), Y0: int(q.Y - q.Radius), X1: int(q.X + q.Radius), Y1: int(q.Y + q.Radius)})
		}
		err = a.Verforme(e, z, p.Maler, ab)
	case "entfernen":
		err = a.Loesche(e, true, p.Maler, ab)
	case "loeschen":
		err = a.Loesche(e, false, p.Maler, ab)
	case "retuschieren":
		if e == nil {
			if e = a.Oberste(p.Bereich); e == nil {
				return nil, errors.New("Der bereich fehlt oder liegt auf keiner nachgemalten Ebene")
			}
		}
		err = a.Retuschiere(e, p.Bereich, p.Maler, ab)
	case "weichzeichnen":
		if p.Radius == 0 {
			p.Radius = 8
		}
		err = a.WeichZeichnen(e, p.Radius, p.Bereich, p.Maler, ab)
	case "verdoppeln":
		_, err = a.Dupliziere(e, p.Name, p.Maler)
	case "setzen":
		w := atelier.Eigenschaften{Sichtbar: p.Sichtbar, Deckkraft: p.Deckkraft, Stelle: p.Stelle}
		if p.Name != "" {
			w.Name = &p.Name
		}
		err = a.Setze(e, w, p.Maler)
	case "zurueck":
		var t string
		if t, err = a.Zurueck(max(1, p.Schritte)); err == nil {
			return s.mitAnsicht(a, pinsel.Rahmen{}, "Zurückgenommen: %s", t)
		}
	default:
		err = fmt.Errorf("Unbekannte aktion %q", p.Aktion)
	}
	if err != nil {
		return nil, err
	}
	return s.mitAnsicht(a, r, "Erledigt (%s).", p.Aktion)
}
