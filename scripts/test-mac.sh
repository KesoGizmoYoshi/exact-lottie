#!/bin/bash
# Presses every button of the built Mac app and prints what it shows. Opens a window for about 12 seconds.
cd "$(dirname "$0")/.." || exit 1
set -- .exact/build/macos/ExactLottie.app/Contents/MacOS/ExactLottie "$(mktemp -d)" --visible
bin=$1; out=$2; mkdir -p "$out"; sock=/tmp/lottie-$$.sock; mode=--exact-background; [ "$3" = --visible ] && mode=
"$bin" $mode --exact-control-socket "$sock" 2> "$out/stderr.txt" & app=$!
ask() { printf '%s\n' "$1" | nc -U "$sock"; }
for i in $(seq 1 100); do ask '{"op":"ping"}' >/dev/null 2>&1 && break; sleep .1; done
texts() { ask '{"op":"show"}' | python3 -I -c 'import json,sys; d=json.load(sys.stdin); print(sys.argv[1],"|"," | ".join(d.get("texts",[])))' "$1"; }
press() { ask "{\"op\":\"press\",\"testId\":\"$1\"}" >/dev/null; }
snap() { ask "{\"op\":\"snapshot\",\"path\":\"$out/$1.png\"}" >/dev/null; }
sleep 1; texts "1 fresh        "; snap 1a; sleep .4; snap 1b
press play; sleep .3; texts "2 pause pressed"; snap 2a; sleep .7; snap 2b
press play; sleep .4; texts "3 play pressed "; snap 3
press loop; sleep 2.4; texts "4 loop off, end"; snap 4
press play; sleep .3; texts "5 play again   "; sleep 2.1; texts "6 end again    "
press speed; press play; sleep .7; texts "7 2x, mid      "; sleep .6; texts "8 2x, end      "
press loop; press play; sleep .4; texts "9 loop on      "
ask '{"op":"close"}' >/dev/null; for i in 1 2 3 4 5 6 7 8 9 10; do kill -0 $app 2>/dev/null || break; sleep .2; done; kill -0 $app 2>/dev/null && { echo 'did not close; stopping it'; kill $app; }
echo '--- stderr'; tail -5 "$out/stderr.txt"
