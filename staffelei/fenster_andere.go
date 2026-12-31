//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"

	"staffelei/internal/werkstatt"
)

// Außerhalb von Windows läuft die App im Browser; das ist für die Entwicklung.
func fenster(_ *werkstatt.Staffelei, adresse, _ string) {
	fmt.Println("Staffelei:", adresse)
	exec.Command("xdg-open", adresse).Start()
	c := make(chan os.Signal, 1)
	signal.Notify(c, os.Interrupt)
	<-c
}

func bilderOrdner(heim string) string { return filepath.Join(heim, "Pictures") }
func zeigeFehler(t string)            { fmt.Fprintln(os.Stderr, t) }
func erlaubeVordergrund(int)          {}
