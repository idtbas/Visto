// Staffelei: Claude malt Bilder mit Pinselstrichen nach, und du schaust zu.
package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"syscall"
	"time"

	"staffelei/internal/werkstatt"
)

func ordner() (daten, bilder string) {
	heim, _ := os.UserHomeDir()
	if daten = os.Getenv("STAFFELEI_DATEN"); daten == "" {
		if d := os.Getenv("LOCALAPPDATA"); runtime.GOOS == "windows" && d != "" {
			daten = filepath.Join(d, "Staffelei")
		} else {
			daten = filepath.Join(heim, ".local", "share", "staffelei")
		}
	}
	if bilder = os.Getenv("STAFFELEI_BILDER"); bilder == "" {
		bilder = filepath.Join(bilderOrdner(heim), "Staffelei")
	}
	return
}

func main() {
	daten, bilder := ordner()
	if len(os.Args) > 1 && os.Args[1] == "mcp" {
		if err := werkstatt.Bruecke(daten, os.Stdin, os.Stdout); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	nurServer := flag.Bool("server", false, "nur den Server starten, ohne Fenster")
	port := flag.Int("port", 0, "fester Port")
	flag.Parse()

	if l := werkstatt.LiesLaufzeit(daten); l != nil && !*nurServer {
		// Die App läuft schon: nur ihr Fenster nach vorn holen.
		erlaubeVordergrund(l.PID)
		l.Rufe("/api/zeigen", nil, "", 5*time.Second)
		return
	}
	s := werkstatt.Neu(daten, bilder)
	if err := s.Starte(*port); err != nil {
		zeigeFehler("Staffelei konnte nicht starten: " + err.Error())
		os.Exit(1)
	}
	adresse := s.Adresse + "/?schluessel=" + s.Token
	if *nurServer {
		log.Println("Staffelei:", adresse)
		c := make(chan os.Signal, 1)
		signal.Notify(c, os.Interrupt, syscall.SIGTERM)
		<-c
	} else {
		fenster(s, adresse, daten)
	}
	s.Ende()
}
