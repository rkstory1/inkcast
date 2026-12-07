#!/bin/bash
# layers.sh [NN ...]: split every frames/NN.png (or only the ones named) into layers in remotion/public/shots/NN/.
# Skips frames already done unless FORCE=1. About 5 s a frame on an Apple Silicon Mac.
DIR="$(cd "$(dirname "$0")" && pwd)"; PY="${INKCAST_PY:-$HOME/.inkcast/venv/bin/python}"
cd "${PWD}"
list=("$@"); [ ${#list[@]} -eq 0 ] && list=($(ls frames/*.png | xargs -n1 basename | sed 's/\.png$//'))
for n in "${list[@]}"; do
  out="remotion/public/shots/$n"
  if [ -f "$out/layers.json" ] && [ -z "$FORCE" ]; then continue; fi
  echo "== $n"; "$PY" "$DIR/layers.py" "frames/$n.png" "$out" $LAYER_ARGS || echo "!! $n failed"
done
