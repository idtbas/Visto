package main

import (
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"

	"staffelei/internal/werkstatt"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")
	dwmapi   = windows.NewLazySystemDLL("dwmapi.dll")

	pSetProcessDpiAwarenessContext = user32.NewProc("SetProcessDpiAwarenessContext")
	pRegisterClassEx               = user32.NewProc("RegisterClassExW")
	pCreateWindowEx                = user32.NewProc("CreateWindowExW")
	pDefWindowProc                 = user32.NewProc("DefWindowProcW")
	pShowWindow                    = user32.NewProc("ShowWindow")
	pIsIconic                      = user32.NewProc("IsIconic")
	pSetForegroundWindow           = user32.NewProc("SetForegroundWindow")
	pAllowSetForegroundWindow      = user32.NewProc("AllowSetForegroundWindow")
	pGetMessage                    = user32.NewProc("GetMessageW")
	pTranslateMessage              = user32.NewProc("TranslateMessage")
	pDispatchMessage               = user32.NewProc("DispatchMessageW")
	pPostMessage                   = user32.NewProc("PostMessageW")
	pPostQuitMessage               = user32.NewProc("PostQuitMessage")
	pDestroyWindow                 = user32.NewProc("DestroyWindow")
	pGetClientRect                 = user32.NewProc("GetClientRect")
	pSetWindowPos                  = user32.NewProc("SetWindowPos")
	pGetWindowPlacement            = user32.NewProc("GetWindowPlacement")
	pSetWindowPlacement            = user32.NewProc("SetWindowPlacement")
	pMonitorFromRect               = user32.NewProc("MonitorFromRect")
	pSystemParametersInfo          = user32.NewProc("SystemParametersInfoW")
	pGetDpiForWindow               = user32.NewProc("GetDpiForWindow")
	pLoadImage                     = user32.NewProc("LoadImageW")
	pLoadCursor                    = user32.NewProc("LoadCursorW")
	pGetModuleHandle               = kernel32.NewProc("GetModuleHandleW")
	pDwmSetWindowAttribute         = dwmapi.NewProc("DwmSetWindowAttribute")
	pCreateSolidBrush              = windows.NewLazySystemDLL("gdi32.dll").NewProc("CreateSolidBrush")
)

const (
	wmDestroy       = 0x0002
	wmMove          = 0x0003
	wmSize          = 0x0005
	wmSetFocus      = 0x0007
	wmClose         = 0x0010
	wmEndSession    = 0x0016
	wmGetMinMaxInfo = 0x0024
	wmDpiChanged    = 0x02E0
	wmZeigen        = 0x8001
)

type rechteck struct{ Links, Oben, Rechts, Unten int32 }

type fensterklasse struct {
	Groesse, Stil         uint32
	Prozedur              uintptr
	ExtraK, ExtraF        int32
	Instanz, Symbol, Zeig uintptr
	Hinten                uintptr
	Menue, Name           *uint16
	SymbolKlein           uintptr
}

type stellung struct {
	Laenge, Flaggen, Zeige uint32
	MinX, MinY             int32
	MaxX, MaxY             int32
	R                      rechteck
}

func bilderOrdner(heim string) string {
	if d, err := windows.KnownFolderPath(windows.FOLDERID_Pictures, 0); err == nil && d != "" {
		return d
	}
	return filepath.Join(heim, "Pictures")
}

func zeigeFehler(t string) {
	a, _ := windows.UTF16PtrFromString(t)
	b, _ := windows.UTF16PtrFromString("Staffelei")
	windows.MessageBox(0, a, b, windows.MB_ICONERROR|windows.MB_SETFOREGROUND)
}

func erlaubeVordergrund(pid int) { pAllowSetForegroundWindow.Call(uintptr(pid)) }

// fenster zeigt die App in einem eigenen Fenster und kehrt zurück, wenn es
// geschlossen wird.
func fenster(s *werkstatt.Staffelei, adresse, daten string) {
	runtime.LockOSThread()
	pSetProcessDpiAwarenessContext.Call(^uintptr(3)) // je Bildschirm, Version 2

	if v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString(""); err != nil || v == "" {
		ersatz(adresse, daten)
		return
	}
	var ansicht *edge.Chromium
	merk := filepath.Join(daten, "fenster.json")

	passeAn := func(h uintptr) {
		if ansicht == nil || ansicht.GetController() == nil {
			return
		}
		var r rechteck
		pGetClientRect.Call(h, uintptr(unsafe.Pointer(&r)))
		if r.Rechts > 0 && r.Unten > 0 {
			ansicht.ResizeWithBounds(&edge.Rect{Left: r.Links, Top: r.Oben, Right: r.Rechts, Bottom: r.Unten})
		}
	}
	prozedur := syscall.NewCallback(func(h, m, w, l uintptr) uintptr {
		switch m {
		case wmSize:
			passeAn(h)
			return 0
		case wmMove:
			if ansicht != nil && ansicht.GetController() != nil {
				ansicht.NotifyParentWindowPositionChanged()
			}
		case wmSetFocus:
			if ansicht != nil && ansicht.GetController() != nil {
				ansicht.GetController().MoveFocus(edge.COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)
			}
			return 0
		case wmGetMinMaxInfo:
			dpi, _, _ := pGetDpiForWindow.Call(h)
			if dpi == 0 {
				dpi = 96
			}
			p := (*[10]int32)(unsafe.Add(unsafe.Pointer(nil), l))
			p[6], p[7] = int32(900*dpi/96), int32(600*dpi/96)
			return 0
		case wmDpiChanged:
			r := (*rechteck)(unsafe.Add(unsafe.Pointer(nil), l))
			pSetWindowPos.Call(h, 0, uintptr(r.Links), uintptr(r.Oben), uintptr(r.Rechts-r.Links), uintptr(r.Unten-r.Oben), 0x14)
			return 0
		case wmZeigen:
			if v, _, _ := pIsIconic.Call(h); v != 0 {
				pShowWindow.Call(h, 9)
			}
			pSetForegroundWindow.Call(h)
			return 0
		case wmClose:
			p := stellung{}
			p.Laenge = uint32(unsafe.Sizeof(p))
			if v, _, _ := pGetWindowPlacement.Call(h, uintptr(unsafe.Pointer(&p))); v != 0 {
				if b, err := json.Marshal(p); err == nil {
					os.WriteFile(merk, b, 0o600)
				}
			}
			if ansicht != nil {
				ansicht.ShuttingDown()
			}
			pDestroyWindow.Call(h)
			return 0
		case wmEndSession: // Windows fährt herunter
			if w != 0 {
				s.Ende()
			}
			return 0
		case wmDestroy:
			pPostQuitMessage.Call(0)
			return 0
		}
		v, _, _ := pDefWindowProc.Call(h, m, w, l)
		return v
	})

	inst, _, _ := pGetModuleHandle.Call(0)
	name, _ := windows.UTF16PtrFromString("StaffeleiFenster")
	titel, _ := windows.UTF16PtrFromString("Staffelei")
	symbol := func(px uintptr) uintptr {
		v, _, _ := pLoadImage.Call(inst, 1, 1, px, px, 0)
		return v
	}
	zeiger, _, _ := pLoadCursor.Call(0, 32512)
	wand, _, _ := pCreateSolidBrush.Call(0x7b7c7b)
	k := fensterklasse{Prozedur: prozedur, Instanz: inst, Symbol: symbol(256), SymbolKlein: symbol(32), Zeig: zeiger, Hinten: wand, Name: name}
	k.Groesse = uint32(unsafe.Sizeof(k))
	pRegisterClassEx.Call(uintptr(unsafe.Pointer(&k)))

	// Beim ersten Mal füllt das Fenster den größten Teil des Bildschirms.
	var platz rechteck
	pSystemParametersInfo.Call(0x30, 0, uintptr(unsafe.Pointer(&platz)), 0)
	b, h := platz.Rechts-platz.Links, platz.Unten-platz.Oben
	fb, fh := b*88/100, h*90/100
	x, y := platz.Links+(b-fb)/2, platz.Oben+(h-fh)/2
	hwnd, _, err := pCreateWindowEx.Call(0, uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(titel)), 0x00CF0000|0x02000000,
		uintptr(x), uintptr(y), uintptr(fb), uintptr(fh), 0, 0, inst, 0)
	if hwnd == 0 {
		zeigeFehler("Das Fenster ließ sich nicht öffnen: " + err.Error())
		return
	}
	for _, a := range [][2]uint32{{35, 0xf1f3f3}, {36, 0x1c1c1b}} { // Titelleiste wie die Oberfläche (Windows 11)
		pDwmSetWindowAttribute.Call(hwnd, uintptr(a[0]), uintptr(unsafe.Pointer(&a[1])), 4)
	}
	gezeigt := false
	if b, err := os.ReadFile(merk); err == nil {
		var p stellung
		if json.Unmarshal(b, &p) == nil && p.R.Rechts-p.R.Links > 300 {
			if m, _, _ := pMonitorFromRect.Call(uintptr(unsafe.Pointer(&p.R)), 0); m != 0 {
				p.Laenge = uint32(unsafe.Sizeof(p))
				if p.Zeige != 3 {
					p.Zeige = 1
				}
				v, _, _ := pSetWindowPlacement.Call(hwnd, uintptr(unsafe.Pointer(&p)))
				gezeigt = v != 0
			}
		}
	}
	if !gezeigt {
		pShowWindow.Call(hwnd, 1)
	}

	bereit := false
	c := edge.NewChromium()
	c.DataPath = filepath.Join(daten, "WebView")
	// Auch hinter anderen Fenstern weitermalen.
	c.AdditionalBrowserArgs = []string{"--disable-features=CalculateNativeWinOcclusion", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"}
	if a := os.Getenv("STAFFELEI_WEBVIEW"); a != "" {
		c.AdditionalBrowserArgs = append(c.AdditionalBrowserArgs, strings.Fields(a)...)
	}
	c.SetErrorCallback(func(e error) {
		// Die Bibliothek beendet das Programm nach dieser Funktion.
		if !bereit {
			pShowWindow.Call(hwnd, 0)
			ersatz(adresse, daten)
		} else {
			zeigeFehler("Die Anzeige ist abgestürzt: " + e.Error() + "\nDein Bild ist gesichert, starte Staffelei einfach neu.")
		}
		s.Ende()
		os.Exit(0)
	})
	c.ProcessFailedCallback = func(*edge.ICoreWebView2, *edge.ICoreWebView2ProcessFailedEventArgs) {
		time.AfterFunc(700*time.Millisecond, func() { pPostMessage.Call(hwnd, wmZeigen+1, 0, 0) })
	}
	c.Embed(hwnd)
	bereit = true
	ansicht = c
	if e, err := c.GetSettings(); err == nil {
		e.PutAreDevToolsEnabled(os.Getenv("STAFFELEI_WEBVIEW") != "")
		e.PutIsStatusBarEnabled(false)
		e.PutIsZoomControlEnabled(false)
		e.PutAreBrowserAcceleratorKeysEnabled(false)
	}
	c.PutIsSwipeNavigationEnabled(false)
	if c3 := c.GetController().GetICoreWebView2Controller3(); c3 != nil {
		c3.PutShouldDetectMonitorScaleChanges(true)
	}
	c.SetBackgroundColour(0x7b, 0x7c, 0x7b, 255)
	passeAn(hwnd)
	c.Navigate(adresse)
	c.GetController().MoveFocus(edge.COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)
	s.ZeigeFenster = func() { pPostMessage.Call(hwnd, wmZeigen, 0, 0) }

	var n struct {
		H       uintptr
		M       uint32
		W, L    uintptr
		Zeit    uint32
		X, Y    int32
		Privat_ uint32
	}
	for {
		v, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&n)), 0, 0, 0)
		if int32(v) <= 0 {
			return
		}
		if n.H == hwnd && n.M == wmZeigen+1 { // Anzeigeprozess neu laden
			c.Navigate(adresse)
			continue
		}
		pTranslateMessage.Call(uintptr(unsafe.Pointer(&n)))
		pDispatchMessage.Call(uintptr(unsafe.Pointer(&n)))
	}
}

// ersatz zeigt die App ohne WebView2: in Edge als eigenes Fenster, sonst im
// Browser der Person. Kehrt zurück, wenn sie fertig ist.
func ersatz(adresse, daten string) {
	for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		p := filepath.Join(os.Getenv(v), "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(p); errors.Is(err, os.ErrNotExist) || os.Getenv(v) == "" {
			continue
		}
		c := exec.Command(p, "--app="+adresse, "--user-data-dir="+filepath.Join(daten, "Edge"), "--no-first-run", "--no-default-browser-check", "--window-size=1500,920")
		start := time.Now()
		if c.Run() == nil && time.Since(start) > 5*time.Second {
			return
		}
	}
	u, _ := windows.UTF16PtrFromString(adresse)
	o, _ := windows.UTF16PtrFromString("open")
	windows.ShellExecute(0, o, u, nil, nil, windows.SW_SHOWNORMAL)
	a, _ := windows.UTF16PtrFromString("Staffelei läuft jetzt in deinem Browser, weil auf diesem PC die WebView2-Laufzeit von Microsoft fehlt.\n\nMit OK beendest du Staffelei.")
	b, _ := windows.UTF16PtrFromString("Staffelei")
	windows.MessageBox(0, a, b, windows.MB_ICONINFORMATION|windows.MB_SETFOREGROUND)
}
