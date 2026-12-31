//go:build !windows

package werkstatt

import "os/exec"

func versteckt(*exec.Cmd)        {}
func sichtbar(*exec.Cmd, string) {}
func losgeloest(*exec.Cmd)       {}

func oeffneOrdner(d string) error  { return exec.Command("xdg-open", d).Start() }
func oeffneAdresse(u string) error { return exec.Command("xdg-open", u).Start() }
