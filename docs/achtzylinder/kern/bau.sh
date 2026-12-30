#!/bin/sh
# Baut die beiden Rechenkerne als WebAssembly (clang und wasm-ld nötig) und legt sie als Text in js/ ab: motor.wasm für Verbrenner, strom.wasm für den elektrischen Antrieb
cd "$(dirname "$0")" || exit 1
baue() { clang --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -fno-finite-math-only -nostdlib -fno-builtin-memset -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 $3 -o "$1" motor.c || exit 1
  { printf '// Aus kern/motor.c gebaut mit kern/bau.sh\nexport const KERN = "'; base64 -w0 "$1"; printf '";\n'; } > "../js/$2"; ls -l "$1" | awk '{print $9, $5, "Byte"}'; }
baue motor.wasm kern.js -DELEK=0
baue strom.wasm kernstrom.js -DELEK=1
