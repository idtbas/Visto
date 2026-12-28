#!/bin/sh
# Baut den Rechenkern als WebAssembly (clang und wasm-ld nötig) und legt ihn als Text in js/kern.js ab
cd "$(dirname "$0")" && mkdir -p ../js
clang --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -fno-finite-math-only -nostdlib -fno-builtin-memset -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -o motor.wasm motor.c || exit 1
{ printf '// Aus kern/motor.c gebaut mit kern/bau.sh\nexport const KERN = "'; base64 -w0 motor.wasm; printf '";\n'; } > ../js/kern.js
ls -l motor.wasm | awk '{print $5, "Byte"}'
