// Ein falsches Claude Code für Tests: spricht dasselbe Protokoll, startet
// „Maler“ und ruft die Werkzeuge der App wirklich über MCP auf.
package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

var ausMu sync.Mutex

func aus(v any) {
	b, _ := json.Marshal(v)
	ausMu.Lock()
	fmt.Println(string(b))
	ausMu.Unlock()
}

type m = map[string]any

func main() {
	exe, _ := os.Executable()
	weg := func(n string) bool { _, err := os.Stat(filepath.Join(filepath.Dir(exe), n)); return err == nil }
	arg := os.Args[1:]
	if len(arg) > 0 && arg[0] == "--version" {
		fmt.Println("9.9.9 (Claude Code)")
		return
	}
	if len(arg) > 1 && arg[0] == "auth" {
		if weg("abgemeldet") {
			fmt.Println(`{"loggedIn": false}`)
			os.Exit(1)
		}
		fmt.Println(`{"loggedIn": true, "authMethod": "claude.ai", "subscriptionType": "max"}`)
		return
	}
	nach := func(n string) string {
		if i := slices.Index(arg, n); i >= 0 {
			return arg[i+1]
		}
		return ""
	}
	os.WriteFile(filepath.Join(filepath.Dir(exe), "aufruf.txt"), []byte(strings.Join(arg, "\n")), 0o600)
	b, err := os.ReadFile(nach("--mcp-config"))
	if err != nil {
		fmt.Fprintln(os.Stderr, "keine mcp-config:", err)
		os.Exit(1)
	}
	var k struct {
		McpServers map[string]struct {
			URL     string
			Headers map[string]string
		}
	}
	json.Unmarshal(b, &k)
	s := k.McpServers["staffelei"]
	netz := &http.Client{Transport: &http.Transport{Proxy: nil}}
	rufe := func(name string, a any) string {
		b, _ := json.Marshal(m{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": m{"name": name, "arguments": a}})
		q, _ := http.NewRequest("POST", s.URL, bytes.NewReader(b))
		for n, v := range s.Headers {
			q.Header.Set(n, v)
		}
		r, err := netz.Do(q)
		if err != nil {
			return "FEHLER " + err.Error()
		}
		defer r.Body.Close()
		b, _ = io.ReadAll(r.Body)
		return string(b)
	}
	sitzung := "11111111-2222-3333-4444-555555555555"
	if r := nach("--resume"); r != "" {
		sitzung = r
	}
	sc := bufio.NewScanner(os.Stdin)
	sc.Buffer(make([]byte, 1<<20), 64<<20)
	stopp := make(chan bool, 1)
	zeilen := make(chan string)
	go func() {
		for sc.Scan() {
			z := sc.Text()
			if strings.Contains(z, `"interrupt"`) {
				stopp <- true
				continue
			}
			zeilen <- z
		}
		close(zeilen)
	}()
	for z := range zeilen {
		aus(m{"type": "system", "subtype": "init", "session_id": sitzung, "mcp_servers": []m{{"name": "staffelei", "status": "connected"}}})
		fertig := func(t string, fehler bool) {
			aus(m{"type": "assistant", "message": m{"content": []m{{"type": "text", "text": t}}}})
			aus(m{"type": "result", "subtype": "success", "is_error": fehler, "result": t, "session_id": sitzung, "duration_ms": 1000, "total_cost_usd": 0.01})
		}
		switch {
		case strings.Contains(z, "WARTE"):
			select {
			case <-stopp:
				aus(m{"type": "result", "subtype": "error_during_execution", "is_error": true, "result": "", "session_id": sitzung})
			case <-time.After(20 * time.Second):
				fertig("Zu lange gewartet", false)
			}
			continue
		case strings.Contains(z, "RAUS"):
			fertig("Not logged in · Please run /login", true)
			continue
		case strings.Contains(z, "HUT"):
			fertig(rufe("entwurf", m{"name": "Hut", "svg": `<svg viewBox="0 0 10 10"><rect width="5" height="5" fill="red"/></svg>`}), false)
			continue
		case !strings.Contains(z, `"image/jpeg"`):
			fertig("Ich sehe kein Bild", true)
			continue
		}
		for _, t := range []string{"Ich fange ", "an."} {
			aus(m{"type": "stream_event", "event": m{"type": "content_block_delta", "delta": m{"type": "text_delta", "text": t}}})
		}
		aus(m{"type": "assistant", "message": m{"content": []m{{"type": "text", "text": "Ich fange an."}}}})
		rufe("ebene_anlegen", m{"ebenen": []m{{"name": "Kopf", "umriss": [][2]int{{300, 200}, {700, 200}, {700, 700}, {300, 700}}, "genau": true}}})
		var wg sync.WaitGroup
		for i := 0; i < 12; i++ {
			name, id := fmt.Sprintf("Maler %d", i+1), fmt.Sprintf("toolu_%d", i)
			aus(m{"type": "assistant", "message": m{"content": []m{{"type": "tool_use", "id": id, "name": "Agent", "input": m{"description": name, "subagent_type": "maler"}}}}})
			wg.Add(1)
			go func() {
				defer wg.Done()
				x, y := i%4*250, i/4*334
				a := rufe("malen", m{"maler": name, "auftraege": []m{{"bereich": []int{x, y, x + 250, y + 334}, "detail": 7}}})
				rufe("ansehen", m{"maler": name, "ausschnitt": []int{x, y, x + 250, y + 334}})
				aus(m{"type": "user", "message": m{"content": []m{{"type": "tool_result", "tool_use_id": id, "content": a}}}})
			}()
		}
		wg.Wait()
		fertig("Fertig gemalt.", false)
	}
}
