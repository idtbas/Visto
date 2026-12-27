#!/bin/sh
# Übersetzt raum.c zweimal: mit und ohne SIMD (ältere iPhones). Braucht clang und wasm-ld.
cd "$(dirname "$0")"
for v in "raum -msimd128" "raum-alt -mno-simd128"; do set -- $v
  clang --target=wasm32 -O3 -ffast-math -fno-builtin-memcpy -fno-builtin-memset $2 -mbulk-memory -nostdlib -Wall -Wno-unused-value -Wl,--no-entry -Wl,--export=__heap_base -Wl,--export-memory -Wl,--initial-memory=16777216 -Wl,-z,stack-size=131072 -Wl,--strip-all -o ../klang/$1.wasm raum.c || exit 1
done; ls -la ../klang
