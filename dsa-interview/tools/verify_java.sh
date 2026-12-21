#!/usr/bin/env bash
# Compile every class in code/ and run its self-checking main with -ea.
# Exits non-zero if any file fails to compile or any check fails.
set -u
# ROOT=<track folder> runs another track (e.g. ROOT=lld-interview); default: this DSA folder
if [ -n "${ROOT:-}" ]; then cd "$ROOT" || exit 2; else cd "$(dirname "$0")/.."; fi
out="$(mktemp -d)"; pass=0; fail=0
for d in code/*/; do
  [ -d "$d" ] || continue
  o="$out/$(basename "$d")"; mkdir -p "$o"
  if ! javac -d "$o" "$d"*.java; then echo "COMPILE FAIL: $d"; fail=$((fail+1)); continue; fi
  for f in "$d"*.java; do
    c="$(basename "$f" .java)"
    if timeout 30 java -ea -cp "$o" "$c" >/dev/null 2>"$o/$c.err"; then pass=$((pass+1))
    else echo "FAIL: $f"; head -3 "$o/$c.err"; fail=$((fail+1)); fi
  done
done
echo "passed=$pass failed=$fail"
[ "$fail" -eq 0 ]
