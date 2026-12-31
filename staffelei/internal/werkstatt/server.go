package werkstatt

import (
	"bytes"
	"crypto/subtle"
	"embed"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	_ "image/gif" // Bildformate
	"image/jpeg"
	"image/png"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	_ "golang.org/x/image/bmp"  // Bildformate
	_ "golang.org/x/image/webp" // Bildformate

	"staffelei/internal/atelier"
	"staffelei/internal/pinsel"
)

//go:embed oberflaeche
var oberflaeche embed.FS

const keks = "staffelei"

// Laufzeit steht in laufzeit.json, damit die Brücke die App findet.
type Laufzeit struct {
	Adresse string `json:"adresse"`
	Token   string `json:"token"`
	PID     int    `json:"pid"`
}

// Starte öffnet den Server auf einem freien Port nur für diesen Rechner.
func (s *Staffelei) Starte(port int) error {
	l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		return err
	}
	s.Adresse = "http://" + l.Addr().String()
	b, _ := json.Marshal(Laufzeit{s.Adresse, s.Token, os.Getpid()})
	if err := schreibeSicher(filepath.Join(s.Daten, "laufzeit.json"), b); err != nil {
		return err
	}
	srv := &http.Server{Handler: s.wache(s.wege()), ReadHeaderTimeout: 10 * time.Second}
	go srv.Serve(l)
	go s.claude.Pruefe()
	return nil
}

// Ende räumt beim Schließen auf.
func (s *Staffelei) Ende() {
	s.claude.Beenden()
	if a := s.Atelier(); a != nil {
		a.Anhalten()
	}
	s.SichereJetzt()
	os.Remove(filepath.Join(s.Daten, "laufzeit.json"))
	if s.logDatei != nil {
		s.log.SetOutput(io.Discard)
		s.logDatei.Close()
	}
}

func gleich(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// wache lässt nur die eigene Oberfläche und Programme mit Schlüssel herein.
func (s *Staffelei) wache(h http.Handler) http.Handler {
	host := strings.TrimPrefix(s.Adresse, "http://")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host {
			http.Error(w, "falscher Host", http.StatusMisdirectedRequest)
			return
		}
		if o := r.Header.Get("Origin"); o != "" && o != s.Adresse {
			http.Error(w, "fremde Seite", http.StatusForbidden)
			return
		}
		if r.URL.Path == "/" && gleich(r.URL.Query().Get("schluessel"), s.Token) {
			http.SetCookie(w, &http.Cookie{Name: keks, Value: s.Token, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
			// Eine kleine Seite statt Weiterleitung, damit der strenge Keks gleich gilt.
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			io.WriteString(w, `<!doctype html><html style="background:#191d1f"><script>location.replace("/")</script></html>`)
			return
		}
		ok := gleich(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "), s.Token)
		if c, err := r.Cookie(keks); err == nil && gleich(c.Value, s.Token) {
			ok = true
		}
		if !ok {
			http.Error(w, "Kein Zutritt. Bitte die App Staffelei benutzen.", http.StatusUnauthorized)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
		h.ServeHTTP(w, r)
	})
}

func antworte(w http.ResponseWriter, v any, err error) {
	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		w.WriteHeader(http.StatusUnprocessableEntity)
		json.NewEncoder(w).Encode(map[string]string{"fehler": err.Error()})
		return
	}
	if v == nil {
		v = map[string]any{}
	}
	json.NewEncoder(w).Encode(v)
}

func (s *Staffelei) wege() http.Handler {
	m := http.NewServeMux()
	dateien, _ := fs.Sub(oberflaeche, "oberflaeche")
	m.Handle("/", http.FileServerFS(dateien))
	m.HandleFunc("/mcp", s.mcpHTTP)

	// tu verdrahtet einen Befehl mit JSON-Angaben.
	tu := func(pfad string, f func(roh json.RawMessage, r *http.Request) (any, error)) {
		m.HandleFunc("POST "+pfad, func(w http.ResponseWriter, r *http.Request) {
			b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<20))
			if err != nil {
				antworte(w, nil, err)
				return
			}
			if len(bytes.TrimSpace(b)) == 0 {
				b = []byte("{}")
			}
			v, err := f(b, r)
			antworte(w, v, err)
		})
	}

	m.HandleFunc("GET /api/ereignisse", s.ereignisse)
	m.HandleFunc("GET /api/bild", s.liveBild)
	m.HandleFunc("GET /api/vorlage", func(w http.ResponseWriter, r *http.Request) {
		a := s.Atelier()
		if a == nil || a.Vorlage == nil {
			http.NotFound(w, r)
			return
		}
		im := image.NewRGBA(image.Rect(0, 0, a.W, a.H))
		for i, j := 0, 0; j < len(im.Pix); i, j = i+3, j+4 {
			im.Pix[j], im.Pix[j+1], im.Pix[j+2], im.Pix[j+3] = a.Vorlage[i], a.Vorlage[i+1], a.Vorlage[i+2], 255
		}
		w.Header().Set("Content-Type", "image/png")
		(&png.Encoder{CompressionLevel: png.BestSpeed}).Encode(w, im)
	})
	m.HandleFunc("GET /api/ebene/{id}", func(w http.ResponseWriter, r *http.Request) {
		a := s.Atelier()
		id, _ := strconv.Atoi(r.PathValue("id"))
		seite, _ := strconv.Atoi(r.URL.Query().Get("seite"))
		if a != nil {
			if im, o := a.Miniatur(id, min(max(seite, 48), 900), r.URL.Query().Has("sicht")); im != nil {
				w.Header().Set("Content-Type", "image/png")
				w.Header().Set("X-Rahmen", fmt.Sprintf("%d,%d,%d,%d", o.X0, o.Y0, o.X1-o.X0, o.Y1-o.Y0))
				png.Encode(w, im)
				return
			}
		}
		http.NotFound(w, r)
	})
	m.HandleFunc("GET /api/galerie", func(w http.ResponseWriter, r *http.Request) { antworte(w, s.galerie(), nil) })
	m.HandleFunc("GET /api/galerie/{k}", func(w http.ResponseWriter, r *http.Request) {
		k := r.PathValue("k")
		if !kennungOK.MatchString(k) {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, filepath.Join(s.Daten, "Bilder", k+".jpg"))
	})
	m.HandleFunc("POST /api/neu", s.neuesBild)
	m.HandleFunc("POST /api/raster/{id}", s.rasterAntwort)
	m.HandleFunc("POST /api/film", s.filmSpeichern)

	tu("/api/leer", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct{ W, H int }
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		return nil, s.LeereLeinwand(p.W, p.H)
	})
	tu("/api/auftrag", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct {
			Text    string
			Bereich Bereich
			Ebene   string
			Bilder  []string
		}
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		if len(p.Bilder) > 4 {
			return nil, errors.New("Höchstens vier Bilder auf einmal")
		}
		return nil, s.claude.Auftrag(wartend{p.Text, p.Bereich, p.Ebene, p.Bilder})
	})
	tu("/api/desktopauftrag", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct{ Text string }
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		return nil, s.desktopAuftrag(p.Text)
	})
	tu("/api/anhalten", func(json.RawMessage, *http.Request) (any, error) {
		s.claude.Anhalten()
		if a := s.Atelier(); a != nil {
			a.Anhalten()
		}
		return nil, nil
	})
	tu("/api/werkzeug/{name}", func(roh json.RawMessage, r *http.Request) (any, error) {
		// Die Knöpfe der Oberfläche benutzen dieselben Werkzeuge wie Claude.
		for _, w := range s.werkzeuge {
			if w.Name == r.PathValue("name") {
				t, err := w.Tu(r.Context(), roh)
				if err != nil || len(t) == 0 {
					return nil, err
				}
				return map[string]string{"text": t[0].Text}, nil
			}
		}
		return nil, errors.New("Dieses Werkzeug gibt es nicht")
	})
	tu("/api/zurueck", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct{ N int }
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		a, err := s.braucheAtelier()
		if err != nil {
			return nil, err
		}
		t, err := a.Zurueck(p.N)
		return map[string]string{"text": t}, err
	})
	tu("/api/zeitraffer", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct{ Sekunden float64 }
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		a, err := s.braucheAtelier()
		if err != nil {
			return nil, err
		}
		a.Anzeige.Zeitraffer(time.Duration(min(max(p.Sekunden, 1), 120) * float64(time.Second)))
		return nil, nil
	})
	tu("/api/einstellungen", func(roh json.RawMessage, _ *http.Request) (any, error) {
		e := s.Einst()
		alt := e
		if err := liesArg(roh, &e); err != nil {
			return nil, err
		}
		s.setzeEinst(e)
		if e.Desktop != alt.Desktop {
			return nil, s.VerbindeDesktop()
		}
		if e.Claude != alt.Claude {
			go s.claude.Pruefe()
		}
		return nil, nil
	})
	tu("/api/titel", func(roh json.RawMessage, _ *http.Request) (any, error) {
		var p struct{ Titel string }
		if err := liesArg(roh, &p); err != nil {
			return nil, err
		}
		a, err := s.braucheAtelier()
		if err != nil {
			return nil, err
		}
		a.SetzeTitel(dateiname(p.Titel))
		return nil, nil
	})
	tu("/api/exportieren", func(json.RawMessage, *http.Request) (any, error) {
		p, err := s.exportiere()
		return map[string]string{"pfad": p}, err
	})
	tu("/api/ordner", func(json.RawMessage, *http.Request) (any, error) {
		os.MkdirAll(s.Bilder, 0o755)
		return nil, oeffneOrdner(s.Bilder)
	})
	tu("/api/galerie/{k}/{was}", func(_ json.RawMessage, r *http.Request) (any, error) {
		switch r.PathValue("was") {
		case "oeffnen":
			return nil, s.galerieOeffnen(r.PathValue("k"))
		case "loeschen":
			return nil, s.galerieLoeschen(r.PathValue("k"))
		}
		return nil, errors.New("Unbekannter Befehl")
	})
	tu("/api/claude/{was}", func(_ json.RawMessage, r *http.Request) (any, error) {
		switch r.PathValue("was") {
		case "pruefen":
			s.claude.Pruefe()
			return s.claude.Stand(), nil
		case "installieren":
			return nil, s.claude.Installiere()
		case "anmelden":
			return nil, s.claude.MeldeAn()
		}
		return nil, errors.New("Unbekannter Befehl")
	})
	tu("/api/zeigen", func(json.RawMessage, *http.Request) (any, error) {
		if s.ZeigeFenster != nil {
			s.ZeigeFenster()
		}
		return nil, nil
	})
	return m
}

func (s *Staffelei) neuesBild(w http.ResponseWriter, r *http.Request) {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 400<<20))
	if err != nil {
		antworte(w, nil, errors.New("Das Bild ist zu groß"))
		return
	}
	q := r.URL.Query()
	var im image.Image
	if q.Get("w") != "" { // rohe RGBA-Pixel, vom Browser fertig gedreht und entpackt
		bw, _ := strconv.Atoi(q.Get("w"))
		bh, _ := strconv.Atoi(q.Get("h"))
		if bw < 1 || bh < 1 || bw > 16384 || bh > 16384 || len(b) != bw*bh*4 {
			antworte(w, nil, errors.New("Das Bild kam unvollständig an"))
			return
		}
		im = &image.NRGBA{Pix: b, Stride: bw * 4, Rect: image.Rect(0, 0, bw, bh)}
	} else if im, _, err = image.Decode(bytes.NewReader(b)); err != nil {
		antworte(w, nil, errors.New("Dieses Bildformat kenne ich nicht"))
		return
	}
	titel := q.Get("titel")
	if i := strings.LastIndexByte(titel, '.'); i > 0 {
		titel = titel[:i]
	}
	antworte(w, nil, s.NeuesBild(im, dateiname(titel)))
}

func (s *Staffelei) rasterAntwort(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	c := s.raster[r.PathValue("id")]
	delete(s.raster, r.PathValue("id"))
	s.mu.Unlock()
	if c == nil {
		antworte(w, nil, nil)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 100<<20))
	e := rasterErgebnis{err: err}
	q := r.URL.Query()
	bw, _ := strconv.Atoi(q.Get("w"))
	bh, _ := strconv.Atoi(q.Get("h"))
	switch {
	case err != nil:
	case q.Get("fehler") != "":
		e.err = errors.New(q.Get("fehler"))
	case bw < 1 || bh < 1 || len(b) != bw*bh*4:
		e.err = errors.New("Der Entwurf kam unvollständig an")
	default:
		e.im = &image.NRGBA{Pix: b, Stride: bw * 4, Rect: image.Rect(0, 0, bw, bh)}
	}
	c <- e
	antworte(w, nil, nil)
}

func (s *Staffelei) filmSpeichern(w http.ResponseWriter, r *http.Request) {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<30))
	if err != nil {
		antworte(w, nil, err)
		return
	}
	a, err := s.braucheAtelier()
	if err != nil {
		antworte(w, nil, err)
		return
	}
	endung := ".webm"
	if strings.Contains(r.Header.Get("Content-Type"), "mp4") {
		endung = ".mp4"
	}
	p, err := s.ablage(a.Titel+" Zeitraffer", endung, b)
	antworte(w, map[string]string{"pfad": p}, err)
}

func (s *Staffelei) ereignisse(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "kein Strom", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	c, weg := s.hoere()
	defer weg()
	schicke := func(art string, v any) bool {
		b, err := json.Marshal(v)
		if err != nil {
			return false
		}
		_, err = fmt.Fprintf(w, "event: %s\ndata: %s\n\n", art, b)
		fl.Flush()
		return err == nil
	}
	alles := func() bool {
		s.mu.Lock()
		g := append([]Eintrag{}, s.gespraech...)
		s.mu.Unlock()
		return schicke("gespraech", g) && schicke("stand", s.stand())
	}
	if !alles() {
		return
	}
	puls := time.NewTicker(15 * time.Second)
	defer puls.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case e, ok := <-c:
			if !ok {
				return
			}
			if e.art == "neu" {
				ok = alles()
			} else {
				ok = schicke(e.art, e.daten)
			}
			if !ok {
				return
			}
		case <-puls.C:
			if !schicke("puls", 0) {
				return
			}
		}
	}
}

// liveBild schickt geänderte Kacheln und Pinsel. Aufbau: Länge des Kopfs
// (uint32), Kopf als JSON, dann die Kacheln als rohe RGBA-Pixel hintereinander.
func (s *Staffelei) liveBild(w http.ResponseWriter, r *http.Request) {
	seit, _ := strconv.ParseUint(r.URL.Query().Get("seit"), 10, 64)
	sitzung, _ := strconv.Atoi(r.URL.Query().Get("sitzung"))
	s.mu.Lock()
	a, jetzt := s.a, s.sitzung
	s.mu.Unlock()
	if a == nil || sitzung != jetzt {
		http.Error(w, "anderes Bild", http.StatusGone)
		return
	}
	b := a.Anzeige.Naechstes(seit, 20*time.Second)
	kacheln := make([][5]int, len(b.Kacheln))
	n := 0
	for i, k := range b.Kacheln {
		sanft := 0
		if k.Sanft {
			sanft = 1
		}
		kacheln[i] = [5]int{k.X, k.Y, k.W, k.H, sanft}
		n += len(k.Pix)
	}
	kopf, _ := json.Marshal(map[string]any{"version": b.Version, "kacheln": kacheln, "pinsel": b.Pinsel, "offen": b.Offen, "film": b.Film})
	for len(kopf)%4 != 0 {
		kopf = append(kopf, ' ')
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Length", strconv.Itoa(4+len(kopf)+n))
	var l [4]byte
	binary.LittleEndian.PutUint32(l[:], uint32(len(kopf)))
	w.Write(l[:])
	w.Write(kopf)
	for _, k := range b.Kacheln {
		w.Write(k.Pix)
	}
}

// bildFuerClaude rendert die Vorlage oder das Bild mit Linealen.
func bildFuerClaude(a *atelier.Atelier, art string, r pinsel.Rahmen, seite int) ([]byte, error) {
	im, err := a.Ansehen(atelier.Blick{Art: art, R: r, Seite: seite})
	if err != nil {
		return nil, err
	}
	var b bytes.Buffer
	err = jpeg.Encode(&b, im, &jpeg.Options{Quality: 88})
	return b.Bytes(), err
}

// desktopAuftrag öffnet Claude Desktop mit vorbereitetem Text.
func (s *Staffelei) desktopAuftrag(t string) error {
	if strings.TrimSpace(t) == "" {
		t = "Male das Bild so nah wie möglich am Original nach."
	}
	if _, err := s.braucheAtelier(); err != nil {
		return err
	}
	s.mu.Lock()
	s.letzterAuftrag = t
	s.mu.Unlock()
	s.schreibe(Eintrag{Art: "du", Text: t})
	s.schreibe(Eintrag{Art: "hinweis", Text: "Claude Desktop öffnet sich mit deinem Auftrag. Drück dort auf Senden, gemalt wird hier."})
	p := "Benutze die Werkzeuge von Staffelei. Fang mit „status“ an, dort findest du die geöffnete Leinwand. Mein Auftrag: " + t
	if len(p) > 6000 {
		p = p[:6000]
	}
	return oeffneAdresse("claude://claude.ai/new?q=" + strings.ReplaceAll(url.QueryEscape(p), "+", "%20"))
}
