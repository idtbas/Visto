; Installer fuer Eiga Atelier. Nur fuer den angemeldeten Benutzer, keine Administratorrechte noetig.
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!include WinVer.nsh
!include x64.nsh
!define NAME "Eiga Atelier"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\EigaAtelier"
Name "${NAME}"
OutFile "${ZIEL}"
RequestExecutionLevel user
!ifdef SCHNELL
SetCompressor zlib
!else
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!endif
InstallDir "$LOCALAPPDATA\Programs\Eiga Atelier"
InstallDirRegKey HKCU "Software\Eiga Atelier" "Ordner"
ManifestDPIAware true
BrandingText "Eiga Atelier ${FASSUNG}"
VIProductVersion "${FASSUNG}.0"
VIAddVersionKey "ProductName" "Eiga Atelier"
VIAddVersionKey "FileDescription" "Eiga Atelier einrichten"
VIAddVersionKey "FileVersion" "${FASSUNG}"
VIAddVersionKey "ProductVersion" "${FASSUNG}"
VIAddVersionKey "CompanyName" "Eiga"
VIAddVersionKey "LegalCopyright" "Siehe LIZENZEN.txt"
!define MUI_ICON "eiga.ico"
!define MUI_UNICON "eiga.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEFINISHPAGE_BITMAP "seite.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "seite.bmp"
!define MUI_WELCOMEPAGE_TITLE "Willkommen bei Eiga Atelier"
!define MUI_WELCOMEPAGE_TEXT "Eiga ist dein Filmstudio für Anime: Figuren, Kulissen, Kamera, echte Physik und gezeichnete Bilder.$\r$\n$\r$\nDie Einrichtung dauert etwa eine Minute und braucht rund 550 MB Platz.$\r$\n$\r$\nAm schönsten läuft Eiga auf einer Grafikkarte mit eigenem Speicher. Auf schwächeren PCs wählt es von selbst eine passende Bildstufe."
!define MUI_FINISHPAGE_TITLE "Eiga ist eingerichtet"
!define MUI_FINISHPAGE_TEXT "Wenn du Claude Filme drehen lassen möchtest: Öffne in Eiga die Einstellungen und klicke bei Claude auf „Verbinden“."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Eiga.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Eiga jetzt öffnen"
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ordnerPruefen
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Eiga wird von diesem PC entfernt. Deine Geschichten und Filme im Ordner „Eiga“ bleiben erhalten."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

; Nie in einen fremden Ordner hinein: es bleibt immer ein eigener Ordner
!macro eigenerOrdner
  ${GetFileName} "$INSTDIR" $R0
  ${If} $R0 != "Eiga Atelier"
    StrCpy $INSTDIR "$INSTDIR\Eiga Atelier"
  ${EndIf}
!macroend
Function ordnerPruefen
  !insertmacro eigenerOrdner
FunctionEnd

; Laeuft Eiga noch (auch im Hintergrund fuer Claude), sind die Dateien gesperrt
!macro schliessen
  ${If} ${FileExists} "$INSTDIR\Eiga.exe"
    nochmal:
    ClearErrors
    FileOpen $R1 "$INSTDIR\Eiga.exe" a
    ${If} ${Errors}
      IfSilent weg
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "Eiga läuft gerade noch, vielleicht unsichtbar für Claude.$\r$\n$\r$\nMit OK schließe ich es. Ungesicherte Änderungen der letzten Sekunden gehen dabei verloren." IDOK weg
      Abort
      weg:
      nsExec::Exec 'taskkill /F /IM Eiga.exe'
      Pop $R2
      Sleep 1200
      IntOp $R3 $R3 + 1
      ${If} $R3 < 4
        Goto nochmal
      ${EndIf}
      SetErrorLevel 3
      Abort "Eiga lässt sich nicht schließen. Bitte beende es von Hand und starte die Einrichtung noch einmal."
    ${Else}
      FileClose $R1
    ${EndIf}
  ${EndIf}
!macroend
; Nur was die Einrichtung selbst angelegt hat
!macro aufraeumen
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\version"
  Delete "$INSTDIR\debug.log"
  Delete "$INSTDIR\LICENSE*"
  Delete "$INSTDIR\LIZENZ*"
  Delete "$INSTDIR\LIESMICH.txt"
  Delete "$INSTDIR\Eiga.exe"
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Eiga braucht ein 64-Bit-Windows."
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "Eiga braucht Windows 10 oder neuer."
    Abort
  ${EndIf}
  StrCpy $R3 0
FunctionEnd

Section
  !insertmacro eigenerOrdner
  SetOutPath "$INSTDIR"
  !insertmacro schliessen
  ${If} ${FileExists} "$INSTDIR\resources\app\main.cjs"
    !insertmacro aufraeumen
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "${QUELLE}"
  WriteUninstaller "$INSTDIR\Entfernen.exe"
  CreateShortCut "$SMPROGRAMS\Eiga Atelier.lnk" "$INSTDIR\Eiga.exe" "" "$INSTDIR\Eiga.exe" 0
  CreateShortCut "$DESKTOP\Eiga Atelier.lnk" "$INSTDIR\Eiga.exe" "" "$INSTDIR\Eiga.exe" 0
  WriteRegStr HKCU "Software\Eiga Atelier" "Ordner" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${FASSUNG}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Eiga.exe"
  WriteRegStr HKCU "${UN}" "Publisher" "Eiga"
  WriteRegStr HKCU "${UN}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Entfernen.exe"'
  WriteRegStr HKCU "${UN}" "QuietUninstallString" '"$INSTDIR\Entfernen.exe" /S'
  WriteRegDWORD HKCU "${UN}" "EstimatedSize" ${GROESSE}
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd

Function un.onInit
  StrCpy $R3 0
FunctionEnd
Section "Uninstall"
  ${If} ${FileExists} "$INSTDIR\resources\app\main.cjs"
    !insertmacro schliessen
    DetailPrint "Verbindung zu Claude lösen"
    nsExec::Exec /TIMEOUT=30000 '"$INSTDIR\Eiga.exe" --trennen'
    Pop $R2
    !insertmacro aufraeumen
    Delete "$INSTDIR\Entfernen.exe"
    SetOutPath "$TEMP"
    RMDir "$INSTDIR"
  ${EndIf}
  Delete "$SMPROGRAMS\Eiga Atelier.lnk"
  Delete "$DESKTOP\Eiga Atelier.lnk"
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "Software\Eiga Atelier"
SectionEnd
