package werkstatt

import (
	"bufio"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"staffelei/internal/pinsel"
)

func itoa(n int) string { return strconv.Itoa(n) }

// Agent ist ein Maler, den Claude gestartet hat.
type Agent struct {
	Name  string `json:"name"`
	Malt  bool   `json:"malt"`
	Start int64  `json:"start"`
	id    string
}

// ClaudeStand beschreibt die Verbindung für die Oberfläche.
type ClaudeStand struct {
	Lage     string  `json:"lage"` // prueft, fehlt, abgemeldet, bereit, malt, installiert, meldetan
	Version  string  `json:"version,omitempty"`
	Konto    string  `json:"konto,omitempty"`
	Agenten  []Agent `json:"agenten"`
	Seit     int64   `json:"seit,omitempty"`
	Wartend  int     `json:"wartend,omitempty"`
	Meldung  string  `json:"meldung,omitempty"`
	Desktop  bool    `json:"desktop"`  // Claude Desktop gefunden
	Eintrag  bool    `json:"eintrag"`  // Staffelei ist dort eingetragen
	DesktopT string  `json:"desktopT"` // Hinweis dazu
}

type wartend struct {
	text    string
	bereich Bereich
	ebene   string
	zusatz  []string // weitere Bilder als JPEG in Base64
}

// Runde steuert das Claude Code der Person: ein Prozess je Bild, der offen
// bleibt, damit man weiterreden kann.
//
// Sperrregel: Unter r.mu wird nie etwas von Staffelei aufgerufen.
type Runde struct {
	s  *Staffelei
	mu sync.Mutex

	pfad     string
	lage     string // ohne "malt", das ergibt sich aus laeuft
	version  string
	konto    string
	meldung  string
	desktop  bool
	eintrag  bool
	desktopT string

	prozess  *prozess
	sitzung  string // zum Fortsetzen
	laeuft   bool
	seit     time.Time
	agenten  []Agent
	schlange []wartend
}

type prozess struct {
	cmd    *exec.Cmd
	ein    io.WriteCloser
	einMu  sync.Mutex
	stopp  bool // wird absichtlich beendet
	gang   string
	maler  int
	text   int // laufender Eintrag im Gespräch
	inhalt string
	fehler bytes.Buffer
	fertig chan struct{}
}

func neueRunde(s *Staffelei) *Runde { return &Runde{s: s, lage: "prueft"} }

// Stand fasst die Verbindung zusammen.
func (r *Runde) Stand() ClaudeStand {
	r.mu.Lock()
	defer r.mu.Unlock()
	c := ClaudeStand{Lage: r.lage, Version: r.version, Konto: r.konto, Agenten: append([]Agent{}, r.agenten...), Wartend: len(r.schlange), Meldung: r.meldung,
		Desktop: r.desktop, Eintrag: r.eintrag, DesktopT: r.desktopT}
	if r.laeuft {
		c.Lage = "malt"
		c.Seit = r.seit.UnixMilli()
	}
	return c
}

// Sitzung ist die Kennung des Gesprächs in Claude Code.
func (r *Runde) Sitzung() string {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.sitzung
}

// Weiter setzt ein gespeichertes Gespräch fort.
func (r *Runde) Weiter(sitzung string) {
	r.mu.Lock()
	r.sitzung = sitzung
	r.agenten, r.schlange = nil, nil
	r.mu.Unlock()
}

// ---- Claude Code finden, installieren, anmelden ----

func (r *Runde) suche() string {
	if p := r.s.Einst().Claude; p != "" {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	heim, _ := os.UserHomeDir()
	exe := "claude"
	var orte []string
	if runtime.GOOS == "windows" {
		exe = "claude.exe"
	}
	orte = append(orte, filepath.Join(heim, ".local", "bin", exe))
	if p, err := exec.LookPath("claude"); err == nil {
		p, _ = filepath.Abs(p)
		if e := strings.ToLower(filepath.Ext(p)); e == ".cmd" || e == ".ps1" || e == ".bat" {
			// npm legt nur ein Startskript in den Pfad; das Programm liegt daneben.
			orte = append(orte, filepath.Join(filepath.Dir(p), "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe"))
			if e != ".ps1" {
				orte = append(orte, p)
			}
		} else {
			orte = append([]string{p}, orte...)
		}
	}
	if runtime.GOOS == "windows" {
		orte = append(orte, filepath.Join(os.Getenv("APPDATA"), "npm", "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe"),
			filepath.Join(os.Getenv("LOCALAPPDATA"), "Microsoft", "WinGet", "Links", "claude.exe"))
		// Claude Desktop bringt Claude Code ebenfalls mit; neueste Version zuerst.
		var mit []string
		for _, d := range desktopOrdner() {
			m, _ := filepath.Glob(filepath.Join(d, "claude-code", "*", "claude.exe"))
			mit = append(mit, m...)
		}
		sort.Slice(mit, func(i, j int) bool { return aenderung(mit[i]).After(aenderung(mit[j])) })
		orte = append(orte, mit...)
	}
	for _, p := range orte {
		if i, err := os.Stat(p); err == nil && !i.IsDir() {
			return p
		}
	}
	return ""
}

func aenderung(p string) time.Time {
	if i, err := os.Stat(p); err == nil {
		return i.ModTime()
	}
	return time.Time{}
}

func (r *Runde) frage(pfad string, arg ...string) ([]byte, error) {
	ctx, ende := context.WithTimeout(context.Background(), 40*time.Second)
	defer ende()
	c := exec.CommandContext(ctx, pfad, arg...)
	c.Dir = r.arbeitsplatz()
	versteckt(c)
	return c.Output()
}

func (r *Runde) arbeitsplatz() string {
	d := filepath.Join(r.s.Daten, "Arbeitsplatz")
	os.MkdirAll(d, 0o700)
	return d
}

// Pruefe schaut nach, ob Claude Code da und angemeldet ist, und trägt
// Staffelei in Claude Desktop ein.
func (r *Runde) Pruefe() {
	if err := r.s.VerbindeDesktop(); err != nil {
		r.s.protokoll("Claude Desktop: %v", err)
	}
	pfad := r.suche()
	setze := func(lage, version, konto string) {
		r.mu.Lock()
		r.pfad, r.lage, r.version, r.konto = pfad, lage, version, konto
		r.mu.Unlock()
		r.s.meldeStand()
	}
	if pfad == "" {
		setze("fehlt", "", "")
		return
	}
	v, err := r.frage(pfad, "--version")
	if err != nil {
		r.s.protokoll("%s --version: %v", pfad, err)
		setze("fehlt", "", "")
		return
	}
	version, _, _ := strings.Cut(strings.TrimSpace(string(v)), " ")
	// „auth status“ endet mit Fehlercode, wenn niemand angemeldet ist; die
	// Ausgabe stimmt trotzdem.
	b, _ := r.frage(pfad, "auth", "status")
	var a struct {
		LoggedIn         bool   `json:"loggedIn"`
		SubscriptionType string `json:"subscriptionType"`
	}
	if json.Unmarshal(b, &a) == nil && !a.LoggedIn {
		setze("abgemeldet", version, "")
		return
	}
	setze("bereit", version, a.SubscriptionType)
}

// imFenster führt einen sichtbaren Befehl aus und prüft danach neu.
func (r *Runde) imFenster(lage, titel string, danach func(), name string, arg ...string) error {
	r.mu.Lock()
	if r.lage == lage {
		r.mu.Unlock()
		return nil
	}
	r.lage, r.meldung = lage, ""
	r.mu.Unlock()
	r.s.meldeStand()
	c := exec.Command(name, arg...)
	c.Dir = r.arbeitsplatz()
	sichtbar(c, titel)
	if err := c.Start(); err != nil {
		go r.Pruefe()
		return fmt.Errorf("%s ließ sich nicht starten: %w", titel, err)
	}
	fertig := make(chan struct{})
	go func() { c.Wait(); close(fertig) }()
	go func() {
		// Nicht nur auf das Fensterende warten: Manche lassen es offen stehen.
		t := time.NewTicker(4 * time.Second)
		defer t.Stop()
		for i := 0; i < 225; i++ {
			select {
			case <-fertig:
				i = 1000
			case <-t.C:
				p := r.suche()
				if lage == "installiert" || p == "" {
					continue
				}
				b, _ := r.frage(p, "auth", "status")
				var a struct{ LoggedIn bool }
				if json.Unmarshal(b, &a) != nil || !a.LoggedIn {
					continue
				}
				i = 1000
			}
		}
		r.Pruefe()
		if danach != nil {
			danach()
		}
	}()
	return nil
}

// Installiere holt Claude Code mit dem offiziellen Installer von Anthropic und
// öffnet danach gleich die Anmeldung.
func (r *Runde) Installiere() error {
	danach := func() {
		if r.Stand().Lage == "abgemeldet" {
			r.MeldeAn()
		} else if r.Stand().Lage == "fehlt" {
			r.s.schreibe(Eintrag{Art: "fehler", Text: "Claude Code wurde nicht gefunden. Im Installationsfenster steht, was schiefging; du kannst es noch einmal versuchen."})
		}
	}
	if runtime.GOOS == "windows" {
		return r.imFenster("installiert", "Claude Code installieren", danach, "powershell", "-NoProfile", "-Command", "irm https://claude.ai/install.ps1 | iex; Start-Sleep 2")
	}
	return r.imFenster("installiert", "Claude Code installieren", danach, "bash", "-c", "curl -fsSL https://claude.ai/install.sh | bash")
}

// MeldeAn öffnet die Anmeldung von Claude Code (im Browser der Person).
func (r *Runde) MeldeAn() error {
	p := r.suche()
	if p == "" {
		return errors.New("Claude Code ist noch nicht installiert")
	}
	return r.imFenster("meldetan", "Bei Claude anmelden", nil, p, "auth", "login")
}

// ---- Aufträge ----

// Auftrag gibt Claude eine Nachricht der Person, mit Bild.
func (r *Runde) Auftrag(w wartend) error {
	text, bereich, ebene := w.text, w.bereich, w.ebene
	a, err := r.s.braucheAtelier()
	if err != nil {
		return err
	}
	text = strings.TrimSpace(text)
	if len(text) > 20000 {
		return errors.New("Der Text ist sehr lang geworden, bitte kürzer")
	}
	r.mu.Lock()
	lage, laeuft := r.lage, r.laeuft
	r.mu.Unlock()
	switch {
	case lage == "fehlt" || lage == "installiert":
		return errors.New("Claude Code fehlt noch. Ein Klick auf „Claude einrichten“ genügt")
	case lage == "abgemeldet" || lage == "meldetan":
		return errors.New("Du bist noch nicht bei Claude angemeldet")
	}
	zeigen := text
	if text == "" {
		if a.Vorlage == nil {
			return errors.New("Schreib Claude, was auf die leere Leinwand soll")
		}
		text = "Male das Bild so nah wie möglich am Original nach."
		zeigen = "Male das Bild nach."
	}
	if ebene != "" {
		zeigen += "\n(Ebene „" + ebene + "“)"
	}
	if len(bereich) > 0 {
		zeigen += "\n(markierte Stelle)"
	}
	if len(w.zusatz) > 0 {
		zeigen += "\n(mit Bild)"
	}
	r.s.schreibe(Eintrag{Art: "du", Text: zeigen})
	r.s.mu.Lock()
	r.s.letzterAuftrag = text
	r.s.mu.Unlock()
	w.text = text
	if laeuft {
		r.mu.Lock()
		r.schlange = append(r.schlange, w)
		r.mu.Unlock()
		r.s.meldeStand()
		return nil
	}
	return r.schicke(w)
}

func (r *Runde) schicke(w wartend) error {
	a, err := r.s.braucheAtelier()
	if err != nil {
		return err
	}
	r.mu.Lock()
	if r.laeuft { // jemand war schneller
		r.schlange = append(r.schlange, w)
		r.mu.Unlock()
		return nil
	}
	r.laeuft, r.seit, r.agenten, r.meldung = true, time.Now(), nil, ""
	p := r.prozess
	neu := r.sitzung == ""
	r.mu.Unlock()
	aufgeben := func(err error) error {
		r.mu.Lock()
		r.laeuft = false
		r.mu.Unlock()
		r.s.schreibe(Eintrag{Art: "fehler", Text: err.Error()})
		r.s.meldeStand()
		return nil // steht schon im Gespräch
	}
	einst := r.s.Einst()
	if p != nil && (p.gang != einst.Gang || p.maler != einst.Maler) {
		r.beendeProzess()
		p = nil
	}
	if p == nil {
		if p, err = r.starte(einst); err != nil {
			return aufgeben(err)
		}
	}
	r.s.meldeStand()

	// Text und passende Ansicht
	var b strings.Builder
	b.WriteString(w.text)
	b.WriteString("\n\n<leinwand>\n" + r.s.beschreibe(a, false))
	if w.ebene != "" {
		fmt.Fprintf(&b, "Die Person hat die Ebene „%s“ ausgewählt.\n", w.ebene)
	}
	if len(w.bereich) > 0 {
		q, _ := json.Marshal(w.bereich[0])
		if g := w.bereich.rahmen(0); len(q) > 900 {
			q = fmt.Appendf(nil, "[%d,%d,%d,%d]", g.X0, g.Y0, g.X1, g.Y1)
		}
		fmt.Fprintf(&b, "Die Person hat diese Stelle markiert, darauf bezieht sich die Bitte: %s\n", q)
	}
	b.WriteString("</leinwand>")
	art, seite := "bild", 900
	gemalt := 0
	for _, x := range a.Uebersicht() {
		gemalt += x.Striche
	}
	if gemalt == 0 && a.Vorlage != nil {
		art, seite = "vorlage", 1400
	} else if neu && a.Vorlage != nil {
		art, seite = "vergleich", 1100
	}
	inhalt := []map[string]any{}
	if gemalt > 0 || a.Vorlage != nil {
		im, err := bildFuerClaude(a, art, pinsel.Rahmen{}, seite)
		if err != nil {
			return aufgeben(err)
		}
		inhalt = append(inhalt, map[string]any{"type": "image", "source": map[string]string{"type": "base64", "media_type": "image/jpeg", "data": base64.StdEncoding.EncodeToString(im)}})
	}
	for _, z := range w.zusatz {
		inhalt = append(inhalt, map[string]any{"type": "image", "source": map[string]string{"type": "base64", "media_type": "image/jpeg", "data": z}})
	}
	if len(w.zusatz) > 0 {
		b.WriteString("\nDas erste Bild zeigt die Leinwand. Die weiteren hat die Person als Anschauung mitgeschickt; sie liegen nicht auf der Leinwand.")
	}
	inhalt = append(inhalt, map[string]any{"type": "text", "text": b.String()})
	if err := p.schreibe(map[string]any{"type": "user", "message": map[string]any{"role": "user", "content": inhalt}}); err != nil {
		return aufgeben(fmt.Errorf("Claude nimmt gerade nichts an: %w", err))
	}
	return nil
}

func (p *prozess) schreibe(v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	p.einMu.Lock()
	defer p.einMu.Unlock()
	_, err = p.ein.Write(append(b, '\n'))
	return err
}

// modelle übersetzt die Gangart in Modell und Aufwand für Leitung und Maler.
func modelle(gang string) (leitung []string, malerModell, malerAufwand string) {
	switch gang {
	case "flott":
		return []string{"--model", "sonnet", "--effort", "low"}, "haiku", "low"
	case "gruendlich":
		return []string{"--model", "opus", "--effort", "high"}, "opus", "medium"
	}
	return []string{"--effort", "medium"}, "sonnet", "low"
}

func (r *Runde) starte(einst Einstellungen) (*prozess, error) {
	r.mu.Lock()
	pfad, sitzung := r.pfad, r.sitzung
	r.mu.Unlock()
	if pfad == "" {
		if pfad = r.suche(); pfad == "" {
			return nil, errors.New("Claude Code ist nicht installiert")
		}
	}
	ort := r.arbeitsplatz()
	leitung, malerModell, malerAufwand := modelle(einst.Gang)
	anleitung := filepath.Join(ort, "anleitung.txt")
	if err := schreibeSicher(anleitung, []byte(anleitungLeitung(einst.Maler))); err != nil {
		return nil, err
	}
	verbindung := filepath.Join(ort, "verbindung.json")
	b, _ := json.Marshal(map[string]any{"mcpServers": map[string]any{"staffelei": map[string]any{
		"type": "http", "url": r.s.Adresse + "/mcp", "headers": map[string]string{"Authorization": "Bearer " + r.s.Token}}}})
	if err := schreibeSicher(verbindung, b); err != nil {
		return nil, err
	}
	arg := []string{"-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
		"--system-prompt-file", anleitung, "--mcp-config", verbindung, "--strict-mcp-config", "--setting-sources", "",
		"--permission-mode", "dontAsk", "--disable-slash-commands"}
	erlaubt := "mcp__staffelei"
	if einst.Maler > 1 {
		erlaubt += ",Agent"
		m, _ := json.Marshal(map[string]any{"maler": map[string]any{
			"description": "Malt einen Bereich der Leinwand nahezu 1:1 nach. Mehrere gleichzeitig starten.",
			"prompt":      anleitungMaler, "model": malerModell, "effort": malerAufwand, "maxTurns": 14,
			"tools": []string{"mcp__staffelei__malen", "mcp__staffelei__ansehen", "mcp__staffelei__striche"}}})
		arg = append(arg, "--agents", string(m), "--tools", "Agent")
	} else {
		arg = append(arg, "--tools", "")
	}
	arg = append(arg, "--allowedTools", erlaubt)
	arg = append(arg, leitung...)
	if sitzung != "" {
		arg = append(arg, "--resume", sitzung)
	}
	c := exec.Command(pfad, arg...)
	c.Dir = ort
	versteckt(c)
	c.Env = umgebung()
	p := &prozess{cmd: c, gang: einst.Gang, maler: einst.Maler, fertig: make(chan struct{})}
	var err error
	if p.ein, err = c.StdinPipe(); err != nil {
		return nil, err
	}
	aus, err := c.StdoutPipe()
	if err != nil {
		return nil, err
	}
	c.Stderr = &begrenzt{b: &p.fehler, n: 16 << 10}
	if err := c.Start(); err != nil {
		return nil, fmt.Errorf("Claude Code ließ sich nicht starten: %w", err)
	}
	r.mu.Lock()
	r.prozess = p
	r.mu.Unlock()
	go r.lies(p, aus)
	return p, nil
}

// umgebung ist die Umgebung der Person mit ein paar Einstellungen für viele
// gleichzeitige Maler.
func umgebung() []string {
	setzen := map[string]string{
		"CLAUDE_CODE_MAX_TOOL_USE_CONCURRENCY": "24",
		"CLAUDE_CODE_DISABLE_BACKGROUND_TASKS": "1",
		"ENABLE_TOOL_SEARCH":                   "false",
		"MCP_TOOL_TIMEOUT":                     "900000",
		"MAX_MCP_OUTPUT_TOKENS":                "60000",
		"CLAUDE_CODE_DISABLE_AUTO_MEMORY":      "1",
	}
	for _, k := range []string{"NO_PROXY", "no_proxy"} { // die App selbst nie über einen Proxy
		v := os.Getenv(k)
		if v != "" {
			v += ","
		}
		setzen[k] = v + "127.0.0.1,localhost"
	}
	var u []string
	for _, e := range os.Environ() {
		k, _, _ := strings.Cut(e, "=")
		if _, da := setzen[k]; da || k == "CLAUDECODE" || k == "CLAUDE_CODE_ENTRYPOINT" || k == "CLAUDE_CODE_SESSION_ID" {
			continue
		}
		u = append(u, e)
	}
	for k, v := range setzen {
		if runtime.GOOS == "windows" && k == "no_proxy" {
			continue // Windows unterscheidet nicht nach Groß und Klein
		}
		u = append(u, k+"="+v)
	}
	return u
}

type begrenzt struct {
	b *bytes.Buffer
	n int
}

func (b *begrenzt) Write(p []byte) (int, error) {
	if frei := b.n - b.b.Len(); frei > 0 {
		b.b.Write(p[:min(frei, len(p))])
	}
	return len(p), nil
}

// nachricht ist eine Zeile aus dem Ausgabestrom von Claude Code.
type nachricht struct {
	Type      string          `json:"type"`
	Subtype   string          `json:"subtype"`
	SessionID string          `json:"session_id"`
	Eltern    string          `json:"parent_tool_use_id"`
	Message   json.RawMessage `json:"message"`
	Event     *struct {
		Type  string `json:"type"`
		Delta struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"delta"`
		ContentBlock struct {
			Type string `json:"type"`
		} `json:"content_block"`
	} `json:"event"`
	IsError    bool    `json:"is_error"`
	Result     string  `json:"result"`
	Kosten     float64 `json:"total_cost_usd"`
	Dauer      float64 `json:"duration_ms"`
	McpServers []struct {
		Name   string `json:"name"`
		Status string `json:"status"`
	} `json:"mcp_servers"`
}

type block struct {
	Type      string `json:"type"`
	Text      string `json:"text"`
	ID        string `json:"id"`
	Name      string `json:"name"`
	ToolUseID string `json:"tool_use_id"`
	Input     struct {
		Description string `json:"description"`
	} `json:"input"`
}

func (r *Runde) lies(p *prozess, aus io.Reader) {
	sc := bufio.NewScanner(aus)
	sc.Buffer(make([]byte, 1<<20), 256<<20)
	for sc.Scan() {
		var n nachricht
		if json.Unmarshal(sc.Bytes(), &n) == nil {
			r.verarbeite(p, &n)
		}
	}
	p.cmd.Wait()
	close(p.fertig)
	r.mu.Lock()
	aktuell := r.prozess == p
	lief := r.laeuft
	if aktuell {
		r.prozess = nil
		r.laeuft = false
		for i := range r.agenten {
			r.agenten[i].Malt = false
		}
	}
	stopp := p.stopp
	r.mu.Unlock()
	r.textEnde(p, "")
	if aktuell && lief && !stopp {
		m := strings.TrimSpace(p.fehler.String())
		r.s.protokoll("Claude endete unerwartet: %s", m)
		if strings.Contains(m, "No conversation found") {
			// Das alte Gespräch gibt es auf diesem Rechner nicht mehr.
			r.mu.Lock()
			r.sitzung = ""
			r.mu.Unlock()
			r.s.schreibe(Eintrag{Art: "hinweis", Text: "Claude erinnert sich nicht mehr an unser altes Gespräch zu diesem Bild und fängt frisch an. Schick deine Bitte einfach noch einmal."})
		} else {
			if i := strings.LastIndexByte(m, '\n'); i >= 0 {
				m = strings.TrimSpace(m[i:])
			}
			if len(m) > 300 {
				m = m[:300]
			}
			r.s.schreibe(Eintrag{Art: "fehler", Text: strings.TrimSpace("Claude hat sich unerwartet verabschiedet. " + m)})
		}
	}
	r.s.meldeStand()
}

func (r *Runde) textDazu(p *prozess, t string) {
	if p.text == 0 {
		if strings.TrimSpace(t) == "" {
			return
		}
		p.inhalt = ""
		p.text = r.s.schreibe(Eintrag{Art: "claude", Offen: true})
	}
	p.inhalt += t
	r.s.schreibe(Eintrag{ID: p.text, Art: "claude", Text: p.inhalt, Offen: true})
}

func (r *Runde) textEnde(p *prozess, ganz string) {
	if ganz = strings.TrimSpace(ganz); ganz == "" {
		ganz = strings.TrimSpace(p.inhalt)
	}
	if p.text != 0 {
		r.s.schreibe(Eintrag{ID: p.text, Art: "claude", Text: ganz})
	} else if ganz != "" {
		r.s.schreibe(Eintrag{Art: "claude", Text: ganz})
	}
	p.text, p.inhalt = 0, ""
}

func (r *Runde) verarbeite(p *prozess, n *nachricht) {
	switch n.Type {
	case "system":
		if n.Subtype == "init" {
			r.mu.Lock()
			if r.prozess == p {
				r.sitzung = n.SessionID
			}
			r.mu.Unlock()
			for _, m := range n.McpServers {
				if m.Name == "staffelei" && m.Status != "connected" && m.Status != "pending" {
					r.s.schreibe(Eintrag{Art: "fehler", Text: "Claude erreicht die Leinwand nicht (" + m.Status + "). Blockiert ein Virenscanner oder eine Firewall 127.0.0.1?"})
				}
			}
		}
	case "stream_event":
		if n.Eltern == "" && n.Event != nil && n.Event.Type == "content_block_delta" && n.Event.Delta.Type == "text_delta" {
			r.textDazu(p, n.Event.Delta.Text)
		}
	case "assistant", "user":
		var m struct {
			Content json.RawMessage `json:"content"`
		}
		var l []block
		if json.Unmarshal(n.Message, &m) != nil || json.Unmarshal(m.Content, &l) != nil {
			return
		}
		for _, b := range l {
			switch {
			case b.Type == "text" && n.Type == "assistant" && n.Eltern == "":
				r.textEnde(p, b.Text)
			case b.Type == "tool_use" && (b.Name == "Agent" || b.Name == "Task"):
				r.mu.Lock()
				r.agenten = append(r.agenten, Agent{Name: b.Input.Description, Malt: true, Start: time.Now().UnixMilli(), id: b.ID})
				r.mu.Unlock()
				r.s.meldeStand()
			case b.Type == "tool_result":
				r.mu.Lock()
				if i := slices.IndexFunc(r.agenten, func(a Agent) bool { return a.id == b.ToolUseID }); i >= 0 {
					r.agenten[i].Malt = false
				}
				r.mu.Unlock()
				r.s.meldeStand()
			}
		}
	case "result":
		r.textEnde(p, "")
		r.s.protokoll("Runde fertig: %s, %.0f s, %.3f $", n.Subtype, n.Dauer/1000, n.Kosten)
		r.mu.Lock()
		aktuell := r.prozess == p
		stopp := p.stopp
		var naechster *wartend
		if aktuell {
			r.laeuft = false
			for i := range r.agenten {
				r.agenten[i].Malt = false
			}
			if len(r.schlange) > 0 {
				naechster = &r.schlange[0]
				r.schlange = r.schlange[1:]
			}
		}
		p.stopp = false
		r.mu.Unlock()
		if n.IsError && !stopp {
			r.fehlschlag(n.Result, n.Subtype)
		}
		r.s.meldeStand()
		r.s.planeSichern()
		if naechster != nil {
			r.schicke(*naechster)
		}
	}
}

var abgemeldet = regexp.MustCompile(`(?i)not logged in|/login|OAuth token|authentication|invalid api key`)

func (r *Runde) fehlschlag(t, art string) {
	r.s.protokoll("Fehler von Claude: %s (%s)", t, art)
	switch {
	case abgemeldet.MatchString(t):
		t = "Claude ist nicht mehr angemeldet. Melde dich oben einmal neu an, dann geht es weiter."
		r.mu.Lock()
		r.lage = "abgemeldet"
		r.mu.Unlock()
	case strings.Contains(strings.ToLower(t), "limit"):
		t = "Dein Claude-Kontingent ist gerade aufgebraucht: " + t
	case t == "":
		t = "Claude hat abgebrochen (" + art + "). Schick deine Bitte einfach noch einmal."
	}
	r.s.schreibe(Eintrag{Art: "fehler", Text: t})
}

// Anhalten unterbricht Claude, das Gespräch bleibt offen.
func (r *Runde) Anhalten() {
	r.mu.Lock()
	p, laeuft := r.prozess, r.laeuft
	r.schlange = nil
	if p != nil && laeuft {
		p.stopp = true
	}
	r.mu.Unlock()
	if p == nil || !laeuft {
		return
	}
	p.schreibe(map[string]any{"type": "control_request", "request_id": zufall(), "request": map[string]string{"subtype": "interrupt"}})
	r.s.schreibe(Eintrag{Art: "hinweis", Text: "Angehalten."})
	go func() { // falls er nicht hört
		time.Sleep(8 * time.Second)
		r.mu.Lock()
		haengt := r.prozess == p && r.laeuft && p.stopp
		r.mu.Unlock()
		if haengt {
			r.beendeProzess()
		}
	}()
}

func (r *Runde) beendeProzess() {
	r.mu.Lock()
	p := r.prozess
	if p != nil {
		p.stopp = true
	}
	r.prozess = nil
	r.mu.Unlock()
	if p == nil {
		return
	}
	p.ein.Close()
	select {
	case <-p.fertig:
	case <-time.After(1500 * time.Millisecond):
		p.cmd.Process.Kill()
	}
}

// Beenden schließt das Gespräch (Bildwechsel oder Programmende).
func (r *Runde) Beenden() {
	r.beendeProzess()
	r.mu.Lock()
	r.laeuft, r.schlange, r.agenten = false, nil, nil
	r.mu.Unlock()
}
