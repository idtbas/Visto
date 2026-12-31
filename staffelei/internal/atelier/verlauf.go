package atelier

import (
	"errors"
	"time"

	"staffelei/internal/pinsel"
)

type ebenenStand struct {
	e         *Ebene
	name      string
	x, y      int
	w, h      int
	sichtbar  bool
	deckkraft float32
	grund     [4]uint8
	maske     []uint8
	ziel      []uint8
	zielEigen bool
	striche   []pinsel.Strich
	gen       int
}

type stand struct {
	titel   string
	maler   string
	zeit    time.Time
	ebenen  []ebenenStand
	anders  bool
	weitere int // zusammengefasste Schritte
}

const maxVerlauf = 120

func (a *Atelier) merke(titel, maler string) {
	a.mu.Lock()
	a.merkeOhneSperre(titel, maler)
	a.mu.Unlock()
}

func (a *Atelier) merkeOhneSperre(titel, maler string) {
	s := stand{titel: titel, maler: maler, zeit: time.Now(), anders: a.veraendert.Load()}
	for _, e := range a.Ebenen {
		e.mu.Lock()
		s.ebenen = append(s.ebenen, ebenenStand{e: e, name: e.Name, x: e.X, y: e.Y, w: e.W, h: e.H, sichtbar: e.Sichtbar, deckkraft: e.Deckkraft,
			grund: e.Grund, maske: e.Maske, ziel: e.Ziel, zielEigen: e.ZielEigen, striche: e.Striche[:len(e.Striche):len(e.Striche)], gen: e.gen})
		e.mu.Unlock()
	}
	if len(a.verlauf) > 0 {
		a.verlauf = append(a.verlauf[:a.pos+1], s)
	} else {
		a.verlauf = append(a.verlauf, s)
	}
	if n := len(a.verlauf) - maxVerlauf; n > 0 {
		a.verlauf = append([]stand(nil), a.verlauf[n:]...)
	}
	a.pos = len(a.verlauf) - 1
}

// Schritt ist ein Eintrag im Verlauf.
type Schritt struct {
	Titel string `json:"titel"`
	Maler string `json:"maler"`
}

// Verlauf liefert alle Schritte und die aktuelle Stelle.
func (a *Atelier) Verlauf() ([]Schritt, int) {
	a.mu.RLock()
	defer a.mu.RUnlock()
	l := make([]Schritt, len(a.verlauf))
	for i, s := range a.verlauf {
		l[i] = Schritt{s.titel, s.maler}
	}
	return l, a.pos
}

// Zurueck nimmt n Schritte zurück (n<0: wiederholen). Laufende Aufträge enden.
func (a *Atelier) Zurueck(n int) (string, error) {
	a.Anhalten()
	a.mu.Lock()
	defer a.mu.Unlock()
	ziel := a.pos - n
	if ziel < 0 || ziel >= len(a.verlauf) || n == 0 {
		if n > 0 {
			return "", errors.New("Weiter zurück geht es nicht")
		}
		return "", errors.New("Es gibt nichts zu wiederholen")
	}
	titel := a.verlauf[min(a.pos, len(a.verlauf)-1)].titel
	if n < 0 {
		titel = a.verlauf[ziel].titel
	}
	a.pos = ziel
	a.epoche.Add(1)
	s := a.verlauf[ziel]
	for _, e := range a.Ebenen {
		e.stilllegen()
	}
	a.Ebenen = a.Ebenen[:0:0]
	for _, t := range s.ebenen {
		e := t.e
		e.sperre.sperren(alles)
		e.mu.Lock()
		gleich := e.gen == t.gen && len(e.Striche) == len(t.striche) && e.W == t.w && e.H == t.h
		e.weg = false
		e.Name, e.X, e.Y, e.W, e.H = t.name, t.x, t.y, t.w, t.h
		e.Sichtbar, e.Deckkraft, e.Grund = t.sichtbar, t.deckkraft, t.grund
		e.Maske, e.Ziel, e.ZielEigen = t.maske, t.ziel, t.zielEigen
		e.zielF = nil
		if !gleich {
			e.Striche = t.striche
			e.neuMalen()
			// Der Stand im Verlauf soll die neue Fläche wiedererkennen.
			for i := range a.verlauf[ziel].ebenen {
				if a.verlauf[ziel].ebenen[i].e == e {
					a.verlauf[ziel].ebenen[i].gen = e.gen
				}
			}
		}
		e.mu.Unlock()
		e.sperre.freigeben(alles)
		a.Ebenen = append(a.Ebenen, e)
	}
	a.veraendert.Store(s.anders)
	a.Anzeige.wecke()
	go a.melde()
	return titel, nil
}
