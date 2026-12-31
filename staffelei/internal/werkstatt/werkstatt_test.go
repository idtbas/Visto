package werkstatt

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"io"
	"math"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"
)

// szene ist ein künstliches Porträt.
func szene(w, h int) image.Image {
	im := image.NewNRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			u, v := float64(x)/float64(w)-0.5, float64(y)/float64(h)-0.45
			c := [3]float64{70 + 90*v, 110 + 60*u, 140 - 50*v}
			if d := math.Hypot(u*1.1, v+0.05); d < 0.3 {
				c = [3]float64{75 + 20*math.Sin(u*150), 45, 30}
			}
			if d := math.Hypot(u*1.35, v); d < 0.25 {
				l := 1 - d*1.5 + 0.4*u
				c = [3]float64{225 * l, 175 * l, 150 * l}
			}
			for _, a := range []float64{-0.08, 0.08} {
				if math.Hypot(u-a, (v+0.04)*1.6) < 0.028 {
					c = [3]float64{40, 60, 70}
				}
			}
			im.SetNRGBA(x, y, color.NRGBA{uint8(max(0, min(255, c[0]))), uint8(max(0, min(255, c[1]))), uint8(max(0, min(255, c[2]))), 255})
		}
	}
	return im
}

func warte(t *testing.T, was string, f func() bool) {
	t.Helper()
	for i := 0; i < 600; i++ {
		if f() {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Fatalf("Vergeblich gewartet auf: %s", was)
}

func neueApp(t *testing.T) (*Staffelei, string) {
	t.Helper()
	d := t.TempDir()
	t.Setenv("APPDATA", filepath.Join(d, "Roaming"))
	t.Setenv("LOCALAPPDATA", filepath.Join(d, "Local"))
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(d, "Roaming"))
	desktop := filepath.Join(d, "Roaming", "Claude")
	os.MkdirAll(desktop, 0o755)
	os.WriteFile(filepath.Join(desktop, "claude_desktop_config.json"), []byte("\xef\xbb\xbf{\"globalShortcut\":\"x\",\"mcpServers\":{\"anderer\":{\"command\":\"y\"}}}"), 0o600)
	exe := filepath.Join(d, "claude")
	if runtime.GOOS == "windows" {
		exe += ".exe"
	}
	if b, err := exec.Command("go", "build", "-o", exe, "./testdata/claude").CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, b)
	}
	s := Neu(filepath.Join(d, "daten"), filepath.Join(d, "bilder"))
	s.einst.Claude = exe
	if err := s.Starte(0); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Ende)
	warte(t, "Verbindung", func() bool { return s.claude.Stand().Lage == "bereit" })
	return s, d
}

func (s *Staffelei) texte(art string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	var l []string
	for _, e := range s.gespraech {
		if e.Art == art {
			l = append(l, e.Text)
		}
	}
	return strings.Join(l, "|")
}

func TestRundeMitClaude(t *testing.T) {
	s, d := neueApp(t)
	if st := s.claude.Stand(); st.Version != "9.9.9" || st.Konto != "max" || !st.Desktop || !st.Eintrag {
		t.Fatalf("Stand: %+v", st)
	}
	if err := s.claude.Auftrag(wartend{}); err == nil {
		t.Error("Auftrag ohne Bild muss abgelehnt werden")
	}
	if err := s.NeuesBild(szene(1000, 1000), "Porträt"); err != nil {
		t.Fatal(err)
	}
	if err := s.claude.Auftrag(wartend{}); err != nil {
		t.Fatal(err)
	}
	viele := 0
	warte(t, "12 Maler", func() bool {
		n := 0
		for _, a := range s.claude.Stand().Agenten {
			if a.Malt {
				n++
			}
		}
		viele = max(viele, n)
		return s.claude.Stand().Lage == "bereit"
	})
	if viele < 11 {
		t.Errorf("nur %d Maler gleichzeitig", viele)
	}
	g, _ := s.a.Vergleiche(s.a.Ganz())
	t.Logf("%d Maler gleichzeitig, Ähnlichkeit %.3f", viele, g.SSIM)
	if g.SSIM < 0.93 {
		t.Errorf("Ähnlichkeit nur %.3f", g.SSIM)
	}
	if x := s.texte("claude"); x != "Ich fange an.|Fertig gemalt." {
		t.Errorf("Gespräch: %q", x)
	}
	if n := len(s.a.MalerListe()); n < 12 {
		t.Errorf("%d Maler", n)
	}
	auf, _ := os.ReadFile(filepath.Join(d, "aufruf.txt"))
	if strings.Contains(string(auf), "--resume") || !strings.Contains(string(auf), `"maxTurns"`) {
		t.Errorf("Aufruf: %s", auf)
	}

	// Entwurf: die Oberfläche rastert, der Pinsel malt
	ohr, weg := s.hoere()
	go func() {
		for e := range ohr {
			if e.art == "raster" {
				m := e.daten.(map[string]any)
				im := image.NewNRGBA(image.Rect(0, 0, m["w"].(int), m["h"].(int)))
				for y := 100; y < 200; y++ {
					for x := 300; x < 700; x++ {
						im.SetNRGBA(x, y, color.NRGBA{200, 30, 40, 255})
					}
				}
				q, _ := http.NewRequest("POST", s.Adresse+"/api/raster/"+m["id"].(string)+"?w=1000&h=1000", bytes.NewReader(im.Pix))
				q.Header.Set("Authorization", "Bearer "+s.Token)
				if a, err := direkt.Do(q); err == nil {
					a.Body.Close()
				}
			}
		}
	}()
	s.claude.Auftrag(wartend{text: "HUT"})
	warte(t, "Hut", func() bool { return s.claude.Stand().Lage == "bereit" })
	weg()
	if _, f, _ := s.a.Farbe(500, 150); int(f[0]) < 185 || f[1] > 50 {
		t.Errorf("Der Hut ist nicht rot: %v %s", f, s.texte("claude"))
	}

	// Anhalten, Warteschlange
	s.claude.Auftrag(wartend{text: "WARTE"})
	s.claude.Auftrag(wartend{text: "noch etwas"})
	if n := s.claude.Stand().Wartend; n != 1 {
		t.Errorf("%d in der Schlange", n)
	}
	time.Sleep(300 * time.Millisecond)
	s.claude.Anhalten()
	warte(t, "Anhalten", func() bool { return s.claude.Stand().Lage == "bereit" })

	// Sichern, neu öffnen, weiterreden
	s.SichereJetzt()
	l := s.galerie()
	if len(l) != 1 || l[0].Titel != "Porträt" {
		t.Fatalf("Galerie: %+v", l)
	}
	vorher := s.a.Fertigbild().Pix
	if err := s.LeereLeinwand(400, 300); err != nil {
		t.Fatal(err)
	}
	if err := s.galerieOeffnen(l[0].Kennung); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(vorher, s.a.Fertigbild().Pix) {
		t.Error("Nach dem Öffnen sieht das Bild anders aus")
	}
	if !strings.Contains(s.texte("claude"), "Fertig gemalt.") {
		t.Error("Das Gespräch fehlt")
	}
	s.claude.Auftrag(wartend{text: "RAUS"})
	warte(t, "Abmeldung", func() bool { return s.claude.Stand().Lage == "abgemeldet" })
	auf, _ = os.ReadFile(filepath.Join(d, "aufruf.txt"))
	if !strings.Contains(string(auf), "--resume\n11111111-") {
		t.Error("Das Gespräch wurde nicht fortgesetzt")
	}
	if p, err := s.exportiere(); err != nil || filepath.Base(p) != "Porträt gemalt.png" {
		t.Errorf("Export: %s %v", p, err)
	}
}

func TestZugangUndBruecke(t *testing.T) {
	s, d := neueApp(t)
	s.NeuesBild(szene(600, 600), "x")
	frage := func(kopf map[string]string, pfad, inhalt string) int {
		q, _ := http.NewRequest("POST", s.Adresse+pfad, strings.NewReader(inhalt))
		for k, v := range kopf {
			q.Header.Set(k, v)
			if k == "Host" {
				q.Host = v
			}
		}
		a, err := direkt.Do(q)
		if err != nil {
			t.Fatal(err)
		}
		a.Body.Close()
		return a.StatusCode
	}
	ping := `{"jsonrpc":"2.0","id":1,"method":"ping"}`
	ok := "Bearer " + s.Token
	for _, f := range []struct {
		kopf map[string]string
		soll int
	}{
		{nil, 401}, {map[string]string{"Authorization": "Bearer falsch"}, 401}, {map[string]string{"Authorization": ok}, 200},
		{map[string]string{"Authorization": ok, "Origin": "https://boese.example"}, 403}, {map[string]string{"Authorization": ok, "Host": "boese.example"}, 421},
	} {
		if n := frage(f.kopf, "/mcp", ping); n != f.soll {
			t.Errorf("%v: %d statt %d", f.kopf, n, f.soll)
		}
	}

	r, w := io.Pipe()
	var aus bytes.Buffer
	ende := make(chan error)
	go func() { ende <- Bruecke(filepath.Join(d, "daten"), r, &aus) }()
	for _, z := range []string{
		`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","clientInfo":{"name":"claude-ai"}}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`,
		`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"malen","arguments":{"auftraege":[{"detail":5}],"maler":"Desktop"}}}`,
		`{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"gibtsnicht"}}`,
	} {
		io.WriteString(w, z+"\n")
	}
	w.Close()
	if err := <-ende; err != nil {
		t.Fatal(err)
	}
	antwort := map[string]string{}
	for _, z := range strings.Split(strings.TrimSpace(aus.String()), "\n") {
		var a rpcAntwort
		if err := json.Unmarshal([]byte(z), &a); err != nil {
			t.Fatalf("%v: %s", err, z)
		}
		antwort[string(a.ID)] = z
	}
	for id, soll := range map[string]string{"1": `"protocolVersion":"2025-06-18"`, "2": `"ebene_anlegen"`, "3": "Striche", "4": "unbekanntes Werkzeug"} {
		if !strings.Contains(antwort[id], soll) {
			t.Errorf("Antwort %s: %.300s", id, antwort[id])
		}
	}
	if k := s.stand()["kunden"].([]string); !slices.Contains(k, "claude-ai") {
		t.Errorf("Claude Desktop nicht erkannt: %v", k)
	}
}

func TestDesktopEintrag(t *testing.T) {
	f := filepath.Join(t.TempDir(), "c.json")
	alt := `{"a":{"z":1,"b":[1,2]},"mcpServers":{"anderer":{"command":"x"}}}`
	os.WriteFile(f, []byte(alt), 0o600)
	schritt := func(exe string, an, soll bool) string {
		t.Helper()
		g, err := trageEin(f, exe, an)
		if err != nil || g != soll {
			t.Fatalf("geändert %v, %v", g, err)
		}
		b, _ := os.ReadFile(f)
		return string(b)
	}
	x := schritt(`C:\Pfad mit Leerzeichen\staffelei.exe`, true, true)
	if !strings.Contains(x, "anderer") || !strings.Contains(x, `C:\\Pfad mit`) || !strings.Contains(x, `"z": 1`) {
		t.Error(x)
	}
	schritt(`C:\Pfad mit Leerzeichen\staffelei.exe`, true, false)
	schritt(`D:\neu.exe`, true, true)
	x = schritt("", false, true)
	if strings.Contains(x, "staffelei") || !strings.Contains(x, "anderer") {
		t.Error(x)
	}
	if b, _ := os.ReadFile(f + ".vor-staffelei"); string(b) != alt {
		t.Error("Sicherung fehlt")
	}
	os.WriteFile(f, []byte("{kaputt"), 0o600)
	if _, err := trageEin(f, "x", true); err == nil {
		t.Error("Kaputte Datei muss in Ruhe gelassen werden")
	}
	if b, _ := os.ReadFile(f); string(b) != "{kaputt" {
		t.Error("Kaputte Datei wurde angefasst")
	}
}

func TestLesen(t *testing.T) {
	for _, z := range []string{`[1,2,30,40]`, `[[1,2],[30,40]]`, `[[1,2],[30,2],[30,40]]`, `[[[1,2],[30,2],[30,40]],[[1,1],[2,2],[3,1]]]`, `"[1,2,30,40]"`} {
		var b Bereich
		if err := json.Unmarshal([]byte(z), &b); err != nil || b.rahmen(0).X1 < 30 {
			t.Errorf("%s: %v %v", z, b, err)
		}
	}
	for _, z := range []string{`[1,2,3]`, `[[1],[2]]`, `{"a":1}`} {
		if json.Unmarshal([]byte(z), new(Bereich)) == nil {
			t.Errorf("%s hätte scheitern müssen", z)
		}
	}
	st, r, err := LiesStriche("#f00>#00f b12>4 w0.5 d0.8 100,200 140,230 190,235\nradieren b20 50,50\n\n#abc b2 1,1 2,2; b3 5,5 9,9")
	if err != nil || len(st) != 4 || r.X1 < 190 || st[1].Art != 1 {
		t.Errorf("%d %v %v", len(st), r, err)
	}
	for _, z := range []string{"", "#f00", "#ggg 1,1", "b1e99 1,1", "bNaN 1,1", "x 1,1"} {
		if _, _, err := LiesStriche(z); err == nil {
			t.Errorf("%q hätte scheitern müssen", z)
		}
	}
}
