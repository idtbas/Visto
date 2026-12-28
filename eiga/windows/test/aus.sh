# beendet nur das eigene Testprogramm
for p in $(pgrep -f "e/linux/electron .*(pro/app|\./app)" ); do kill $p 2>/dev/null; done; sleep 1.5; pgrep -f "e/linux/electron" | wc -l
