package werkstatt

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"
)

// LiesLaufzeit findet eine laufende App. nil heißt: Es läuft keine.
func LiesLaufzeit(daten string) *Laufzeit {
	b, err := os.ReadFile(filepath.Join(daten, "laufzeit.json"))
	if err != nil {
		return nil
	}
	var l Laufzeit
	if json.Unmarshal(b, &l) != nil || l.Adresse == "" {
		return nil
	}
	if _, err := l.Rufe("/mcp", []byte(`{"jsonrpc":"2.0","id":1,"method":"ping"}`), "", 3*time.Second); err != nil {
		return nil
	}
	return &l
}

var direkt = &http.Client{Transport: &http.Transport{Proxy: nil, MaxIdleConnsPerHost: 32}}

// Rufe schickt eine Anfrage an die laufende App.
func (l *Laufzeit) Rufe(pfad string, inhalt []byte, kunde string, frist time.Duration) ([]byte, error) {
	ctx, ende := context.WithTimeout(context.Background(), frist)
	defer ende()
	q, err := http.NewRequestWithContext(ctx, "POST", l.Adresse+pfad, bytes.NewReader(inhalt))
	if err != nil {
		return nil, err
	}
	q.Header.Set("Authorization", "Bearer "+l.Token)
	q.Header.Set("Content-Type", "application/json")
	q.Header.Set("Accept", "application/json, text/event-stream")
	if kunde != "" {
		q.Header.Set("X-Staffelei-Kunde", kunde)
	}
	a, err := direkt.Do(q)
	if err != nil {
		return nil, err
	}
	defer a.Body.Close()
	b, err := io.ReadAll(a.Body)
	if err == nil && a.StatusCode >= 300 {
		err = fmt.Errorf("Antwort %d", a.StatusCode)
	}
	return b, err
}

// Bruecke verbindet ein Programm wie Claude Desktop (Standardein- und -ausgabe)
// mit der App. Vorstellung und Werkzeugliste beantwortet sie selbst; die App
// startet erst, wenn Claude wirklich malen will.
func Bruecke(daten string, ein io.Reader, aus io.Writer) error {
	s := Neu("", "")
	var ausMu sync.Mutex
	schreibe := func(b []byte) {
		ausMu.Lock()
		defer ausMu.Unlock()
		aus.Write(append(bytes.TrimSpace(b), '\n'))
	}
	var mu sync.Mutex
	var app *Laufzeit
	kunde := "Claude"
	hole := func() (*Laufzeit, error) {
		mu.Lock()
		defer mu.Unlock()
		if app != nil {
			if _, err := app.Rufe("/mcp", []byte(`{"jsonrpc":"2.0","id":1,"method":"ping"}`), "", 3*time.Second); err == nil {
				return app, nil
			}
		}
		if app = LiesLaufzeit(daten); app != nil {
			return app, nil
		}
		exe, err := os.Executable()
		if err != nil {
			return nil, err
		}
		c := exec.Command(exe)
		losgeloest(c)
		if err := c.Start(); err != nil {
			return nil, fmt.Errorf("Staffelei ließ sich nicht starten: %w", err)
		}
		c.Process.Release()
		for i := 0; i < 80; i++ {
			time.Sleep(250 * time.Millisecond)
			if app = LiesLaufzeit(daten); app != nil {
				return app, nil
			}
		}
		return nil, errors.New("Staffelei startet nicht. Bitte die App einmal von Hand öffnen")
	}
	sc := bufio.NewScanner(ein)
	sc.Buffer(make([]byte, 1<<20), 64<<20)
	var wg sync.WaitGroup
	for sc.Scan() {
		z := bytes.Clone(bytes.TrimSpace(sc.Bytes()))
		if len(z) == 0 {
			continue
		}
		var a rpcAnfrage
		if json.Unmarshal(z, &a) != nil || len(a.ID) == 0 {
			continue
		}
		if a.Method == "initialize" {
			var p struct {
				ClientInfo struct{ Name string }
			}
			json.Unmarshal(a.Params, &p)
			if p.ClientInfo.Name != "" {
				kunde = p.ClientInfo.Name
			}
		}
		if a.Method != "tools/call" {
			b, _ := json.Marshal(s.rpc(context.Background(), a))
			schreibe(b)
			continue
		}
		wg.Add(1)
		go func(k string) {
			defer wg.Done()
			l, err := hole()
			var b []byte
			if err == nil {
				b, err = l.Rufe("/mcp", z, k, 20*time.Minute)
			}
			if err != nil {
				b, _ = json.Marshal(rpcAntwort{JSONRPC: "2.0", ID: a.ID, Result: map[string]any{"content": []Teil{text("%v", err)}, "isError": true}})
			}
			schreibe(b)
		}(kunde)
	}
	wg.Wait()
	return sc.Err()
}
