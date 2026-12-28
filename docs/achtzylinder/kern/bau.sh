#!/bin/sh
# Baut die Rechenkerne als WebAssembly (clang und wasm-ld nötig) und legt sie als Text in js/kern.js und js/kern_tdi.js ab
cd "$(dirname "$0")" && mkdir -p ../js
bau() {
  clang --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -fno-finite-math-only -nostdlib -fno-builtin-memset -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -o "$1.wasm" "$1.c" || exit 1
  { printf '// Aus kern/%s.c gebaut mit kern/bau.sh\nexport const KERN = "' "$1"; base64 -w0 "$1.wasm"; printf '";\n'; } > "../js/$2.js"
  ls -l "$1.wasm" | awk '{print $9, $5, "Byte"}'
}
bau motor kern
bau tdi kern_tdi
