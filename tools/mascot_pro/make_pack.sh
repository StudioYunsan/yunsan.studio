#!/bin/bash
# Build the whole Yunsan mascot pack.  BPY=path/to/python-with-bpy ./make_pack.sh OUT_DIR [names...]
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
PY="${BPY:-python3}"
OUT="$1"; shift
NAMES="${@:-cat panda rabbit fox}"
BUILD="$OUT/_build"
for n in $NAMES; do
  echo "== $n: model, textures, rig, clips"
  "$PY" "$HERE/build.py" "$n" --out "$BUILD" --tex 2048
  echo "== $n: LODs and exports"
  "$PY" "$HERE/export.py" "$n" --src "$BUILD" --out "$OUT"
  echo "== $n: renders"
  "$PY" "$HERE/render.py" "$n" --pack "$OUT" --samples "${SAMPLES:-96}" --size "${SIZE:-1600}"
  python3 "$HERE/uvsheet.py" "$OUT" "$n"
done
