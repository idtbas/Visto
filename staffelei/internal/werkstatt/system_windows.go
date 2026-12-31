package werkstatt

import (
	"os/exec"
	"syscall"

	"golang.org/x/sys/windows"
)

// versteckt startet ein Konsolenprogramm ohne Fenster.
func versteckt(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: windows.CREATE_NO_WINDOW}
}

// sichtbar gibt dem Programm ein eigenes Konsolenfenster.
func sichtbar(c *exec.Cmd, _ string) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.CREATE_NEW_CONSOLE}
}

// losgeloest überlebt das Ende dieses Programms.
func losgeloest(c *exec.Cmd) {
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: windows.DETACHED_PROCESS | windows.CREATE_NEW_PROCESS_GROUP}
}

func oeffne(was string) error {
	p, err := windows.UTF16PtrFromString(was)
	if err != nil {
		return err
	}
	verb, _ := windows.UTF16PtrFromString("open")
	return windows.ShellExecute(0, verb, p, nil, nil, windows.SW_SHOWNORMAL)
}

func oeffneOrdner(d string) error  { return oeffne(d) }
func oeffneAdresse(u string) error { return oeffne(u) }
