package werkstatt

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"runtime/debug"
	"slices"
)

// Der MCP-Server von Staffelei: JSON-RPC über „Streamable HTTP“. Jede Anfrage
// wird für sich beantwortet, beliebig viele gleichzeitig – so können viele
// Agenten parallel malen.

type rpcAnfrage struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcFehler struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcAntwort struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcFehler      `json:"error,omitempty"`
}

// Teil ist ein Stück Werkzeugantwort: Text oder Bild.
type Teil struct {
	Type     string `json:"type"`
	Text     string `json:"text,omitempty"`
	Data     string `json:"data,omitempty"`
	MimeType string `json:"mimeType,omitempty"`
}

func text(f string, a ...any) Teil { return Teil{Type: "text", Text: fmt.Sprintf(f, a...)} }

// Werkzeug ist ein MCP-Werkzeug.
type Werkzeug struct {
	Name         string
	Titel        string
	Beschreibung string
	Schema       string
	NurLesen     bool
	Tu           func(ctx context.Context, roh json.RawMessage) ([]Teil, error)
}

var mcpVersionen = []string{"2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"}

func (s *Staffelei) mcpHTTP(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
	case http.MethodDelete:
		w.WriteHeader(http.StatusOK)
		return
	default:
		w.Header().Set("Allow", "POST, DELETE")
		http.Error(w, "nur POST", http.StatusMethodNotAllowed)
		return
	}
	roh, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 16<<20))
	if err != nil {
		http.Error(w, "zu groß", http.StatusRequestEntityTooLarge)
		return
	}
	var viele []rpcAnfrage
	stapel := len(roh) > 0 && roh[0] == '['
	if stapel {
		err = json.Unmarshal(roh, &viele)
	} else {
		var eine rpcAnfrage
		err = json.Unmarshal(roh, &eine)
		viele = []rpcAnfrage{eine}
	}
	if k := r.Header.Get("X-Staffelei-Kunde"); k != "" {
		s.mcpVerbunden(k)
	}
	w.Header().Set("Content-Type", "application/json")
	if err != nil {
		json.NewEncoder(w).Encode(rpcAntwort{JSONRPC: "2.0", ID: json.RawMessage("null"), Error: &rpcFehler{-32700, "kein gültiges JSON"}})
		return
	}
	var antworten []rpcAntwort
	for _, a := range viele {
		if len(a.ID) == 0 || string(a.ID) == "null" {
			continue // Mitteilung, keine Antwort nötig
		}
		antworten = append(antworten, s.rpc(r.Context(), a))
	}
	if len(antworten) == 0 {
		w.WriteHeader(http.StatusAccepted)
		return
	}
	if stapel {
		json.NewEncoder(w).Encode(antworten)
	} else {
		json.NewEncoder(w).Encode(antworten[0])
	}
}

func (s *Staffelei) rpc(ctx context.Context, a rpcAnfrage) (o rpcAntwort) {
	o = rpcAntwort{JSONRPC: "2.0", ID: a.ID}
	defer func() {
		if p := recover(); p != nil {
			s.protokoll("Absturz in %s: %v\n%s", a.Method, p, debug.Stack())
			o.Result, o.Error = nil, &rpcFehler{-32603, fmt.Sprint("interner Fehler: ", p)}
		}
	}()
	switch a.Method {
	case "initialize":
		var p struct {
			ProtocolVersion string `json:"protocolVersion"`
			ClientInfo      struct {
				Name string `json:"name"`
			} `json:"clientInfo"`
		}
		json.Unmarshal(a.Params, &p)
		v := mcpVersionen[0]
		if slices.Contains(mcpVersionen, p.ProtocolVersion) {
			v = p.ProtocolVersion
		}
		s.mcpVerbunden(p.ClientInfo.Name)
		o.Result = map[string]any{
			"protocolVersion": v,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": "staffelei", "title": "Staffelei", "version": Version},
			"instructions":    anleitungMCP,
		}
	case "ping":
		o.Result = map[string]any{}
	case "tools/list":
		var l []map[string]any
		for _, w := range s.werkzeuge {
			l = append(l, map[string]any{"name": w.Name, "title": w.Titel, "description": w.Beschreibung, "inputSchema": json.RawMessage(w.Schema),
				"annotations": map[string]any{"title": w.Titel, "readOnlyHint": w.NurLesen, "destructiveHint": false, "openWorldHint": false}})
		}
		o.Result = map[string]any{"tools": l}
	case "tools/call":
		var p struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(a.Params, &p); err != nil {
			o.Error = &rpcFehler{-32602, err.Error()}
			return
		}
		i := slices.IndexFunc(s.werkzeuge, func(w Werkzeug) bool { return w.Name == p.Name })
		if i < 0 {
			o.Error = &rpcFehler{-32602, "unbekanntes Werkzeug " + p.Name}
			return
		}
		if len(p.Arguments) == 0 {
			p.Arguments = json.RawMessage("{}")
		}
		fertig := s.schritt(p.Name, p.Arguments)
		teile, err := s.werkzeuge[i].Tu(ctx, p.Arguments)
		fertig(err)
		if err != nil {
			s.protokoll("%s: %v", p.Name, err)
			o.Result = map[string]any{"content": append([]Teil{text("Das ging nicht: %v", err)}, teile...), "isError": true}
			return
		}
		o.Result = map[string]any{"content": teile}
	case "resources/list":
		o.Result = map[string]any{"resources": []any{}}
	case "prompts/list":
		o.Result = map[string]any{"prompts": []any{}}
	default:
		o.Error = &rpcFehler{-32601, "unbekannte Methode " + a.Method}
	}
	return
}
