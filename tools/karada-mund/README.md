# Mund-Erkennung fuer Karada

So ist das Netz in `docs/karada/js/mund.js` entstanden. Daten: EarSet (Montanari u. a. 2023, CC BY 4.0, https://doi.org/10.5281/zenodo.8142332), nicht im Repo.

1. `lade.py`: Messungen im Ohr auf 25 Werte je Sekunde bringen, Schwerkraft abziehen
2. `netz.py`: Netz trainieren (zu, spricht, kaut), dazu zehn Netze ohne die jeweiligen Pruefpersonen
3. `netz.mjs`: Gewichte aus `netz.json` in `mund.src.js` einsetzen
4. `ohr.mjs`: fertiges Modul an allen 30 Personen pruefen, jede nur mit einem Netz, das sie nicht kennt

Die Pfade zeigen auf den Arbeitsordner von damals und muessen angepasst werden.
