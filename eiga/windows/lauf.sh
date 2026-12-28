# startet das Programm unter Linux: bash pro/lauf.sh [argumente]  (Daten in pro/test/daten, Bildschirm :77)
S=/tmp/claude-0/s/361816611995/scratchpad; pgrep -f "Xvfb :77" >/dev/null || (setsid Xvfb :77 -screen 0 ${SCH:-1920x1080}x24 +extension GLX >/dev/null 2>&1 &) ; sleep .6
export DISPLAY=:77 EIGA_TEST=1 EIGA_DATEN=$S/pro/test/daten EIGA_ORDNER=$S/pro/test/ordner; cd $S/pro; (setsid ./e/linux/electron ./app --no-sandbox --software "$@" > test/lauf.log 2>&1 & echo $! > test/lauf.pid); 
