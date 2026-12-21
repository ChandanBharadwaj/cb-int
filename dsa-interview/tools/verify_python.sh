#!/usr/bin/env bash
# Run every Python mirror in code-py/ (standard library only, Python 3.11+).
# Each file checks itself with assert when run as a script; asserts must be on (no -O).
# Exits non-zero if any file fails.
set -u
# ROOT=<track folder> runs another track (e.g. ROOT=lld-interview); default: this DSA folder
if [ -n "${ROOT:-}" ]; then cd "$ROOT" || exit 2; else cd "$(dirname "$0")/.."; fi
pass=0; fail=0
for f in code-py/*/*.py; do
  [ -e "$f" ] || continue
  if err="$(cd "$(dirname "$f")" && timeout 60 python3 -I "$(basename "$f")" 2>&1 >/dev/null)"; then pass=$((pass+1))
  else echo "FAIL: $f"; printf '%s\n' "$err" | tail -3; fail=$((fail+1)); fi
done
echo "passed=$pass failed=$fail"
[ "$fail" -eq 0 ]
