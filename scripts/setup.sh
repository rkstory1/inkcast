#!/bin/bash
# inkcast setup.
#   setup.sh check             what is installed and what is missing (changes nothing)
#   setup.sh install           installs what is missing: Node, ffmpeg, Python packages, the 4 models, Remotion + three.js
#   setup.sh new 001-my-story  a new short in the workspace, with the demo's files as the example
#   setup.sh demo              splits the example picture and renders 4 moving test shots (proves the install works)
#   setup.sh doctor            check, then a one-frame 3D test (finds a broken GPU setting or a stale cache)
# Shared installs live in ~/.inkcast (Python venv, models, Real-ESRGAN, the Remotion kit), installed once for every short.
# Shorts live in $INKCAST_HOME (default ~/inkcast-videos), one folder each.
set -e
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
HOME_DIR="${INKCAST_HOME:-$HOME/inkcast-videos}"
SHARED="${INKCAST_KIT:-$HOME/.inkcast}"
VENV="$SHARED/venv"; KIT="$SHARED/kit"; MOD="$SHARED/models"; BIN="$SHARED/bin"
ok() { printf "  \033[32mOK\033[0m       %s\n" "$1"; }
no() { printf "  \033[31mMISSING\033[0m  %s\n" "$1"; MISSING=1; }
have() { command -v "$1" >/dev/null 2>&1; }
OS="$(uname -s)"
R=https://github.com/danielgatis/rembg/releases/download/v0.0.0
MODELS=(
  "isnet-anime.onnx|$R/isnet-anime.onnx|cuts the character out of a drawing (176 MB)"
  "depth-v2-small.onnx|https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx|how far away every pixel is (99 MB)"
  "yunet.onnx|https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx|finds faces, so close-ups land on them (0.2 MB)"
  "lama.onnx|https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx|paints the background back in behind the character (208 MB)"
  "birefnet.onnx|$R/BiRefNet-general-epoch_244.onnx|a sharper cut-out, used when a small figure gets cut out badly (973 MB)"
)
ESR=https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424

pybin() {
  for p in python3.12 python3.11 python3.10 python3.13 python3; do
    if have $p && $p -c 'import sys; exit(0 if (3,9) <= sys.version_info[:2] <= (3,13) else 1)' 2>/dev/null; then echo $p; return; fi
  done
}

check() {
  MISSING=0
  echo "inkcast check ($OS)"
  if have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]; then ok "node $(node -v)"; else no "node 20 or newer"; fi
  have ffmpeg && ok "ffmpeg" || no "ffmpeg"
  PY=$(pybin); [ -n "$PY" ] && ok "python $($PY -V 2>&1 | cut -d' ' -f2)" || no "python 3.9 to 3.13"
  if [ -x "$VENV/bin/python" ] && "$VENV/bin/python" -c "import numpy, cv2, onnxruntime, PIL, faster_whisper" 2>/dev/null; then ok "python packages (numpy, opencv, onnxruntime, pillow, faster-whisper)"; else no "python packages in $VENV"; fi
  for m in "${MODELS[@]}"; do f="${m%%|*}"; [ -s "$MOD/$f" ] && ok "model $f" || no "model $f"; done
  [ -x "$BIN/realesrgan-ncnn-vulkan" ] && ok "Real-ESRGAN (sharpens pictures 2x)" || no "Real-ESRGAN in $BIN (optional: layers.py --no-upscale works without it)"
  [ -d "$KIT/node_modules/remotion" ] && ok "remotion $(node -p "require('$KIT/node_modules/remotion/package.json').version")" || no "remotion in $KIT"
  [ -d "$KIT/node_modules/three" ] && ok "three.js $(node -p "require('$KIT/node_modules/three/package.json').version")" || no "three.js in $KIT"
  echo "  workspace: $HOME_DIR"
  [ "$MISSING" = 0 ] && echo "Everything is ready." || echo "Run: setup.sh install"
}

install() {
  mkdir -p "$SHARED" "$MOD" "$BIN"
  if [ "$OS" = Darwin ]; then
    if ! have brew; then
      echo "Homebrew is needed to install Node, ffmpeg and Python on a Mac. It asks for your Mac password, so run it yourself:"
      echo '  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
      echo "then run setup.sh install again."; exit 1
    fi
    have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || brew install node
    have ffmpeg || brew install ffmpeg
    [ -n "$(pybin)" ] || brew install python@3.12
  else
    NEED=""
    have node && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || NEED="$NEED nodejs npm"
    have ffmpeg || NEED="$NEED ffmpeg"
    [ -n "$(pybin)" ] || NEED="$NEED python3 python3-venv"
    have unzip || NEED="$NEED unzip"
    if [ -n "$NEED" ]; then
      echo "Install these with your package manager (needs your password), then run setup.sh install again:"
      echo "  sudo apt-get update && sudo apt-get install -y$NEED   (Node must be 20 or newer: https://nodejs.org)"; exit 1
    fi
  fi
  PY=$(pybin)
  if ! [ -x "$VENV/bin/python" ]; then echo "creating the Python environment in $VENV"; $PY -m venv "$VENV"; fi
  "$VENV/bin/python" -m pip install -q --upgrade pip
  "$VENV/bin/python" -m pip install -q numpy opencv-python-headless onnxruntime pillow faster-whisper
  for m in "${MODELS[@]}"; do
    IFS='|' read -r f url what <<< "$m"
    if ! [ -s "$MOD/$f" ]; then echo "downloading $f: $what"; curl -fL --progress-bar -o "$MOD/$f.part" "$url" && mv "$MOD/$f.part" "$MOD/$f"; fi
  done
  if ! [ -x "$BIN/realesrgan-ncnn-vulkan" ]; then
    case "$OS" in Darwin) Z=macos ;; Linux) Z=ubuntu ;; *) Z="" ;; esac
    if [ -n "$Z" ]; then
      echo "downloading Real-ESRGAN (sharpens each picture 2x before it is split)"
      curl -fL --progress-bar -o "$BIN/esr.zip" "$ESR-$Z.zip" && (cd "$BIN" && unzip -oq esr.zip && rm -f esr.zip && chmod +x realesrgan-ncnn-vulkan)
      [ "$OS" = Darwin ] && xattr -dr com.apple.quarantine "$BIN" 2>/dev/null || true
    fi
  fi
  mkdir -p "$KIT"; cp "$SKILL/templates/remotion/package.json" "$KIT/package.json"
  echo "installing Remotion and three.js (a few minutes the first time)"
  (cd "$KIT" && npm install --no-fund --no-audit --loglevel=error)
  (cd "$KIT" && npx --yes remotion browser ensure >/dev/null 2>&1 || true)
  check
}

new() {
  NAME="$1"; [ -n "$NAME" ] || { echo "usage: setup.sh new 001-short-story"; exit 1; }
  D="$HOME_DIR/$NAME"; [ -e "$D" ] && { echo "$D already exists"; exit 1; }
  [ -d "$KIT/node_modules/three" ] || { echo "The kit is not installed yet: run setup.sh install"; exit 1; }
  mkdir -p "$D"/{voice,frames,music,sfx,out}
  cp -R "$SKILL/templates/project/." "$D/"
  mkdir -p "$D/remotion"; (cd "$SKILL/templates/remotion" && tar cf - --exclude node_modules --exclude out --exclude public --exclude .remotion --exclude package-lock.json .) | (cd "$D/remotion" && tar xf -)
  ln -s "$KIT/node_modules" "$D/remotion/node_modules"
  mkdir -p "$D/remotion/public/shots"
  echo "$SKILL/scripts/flicker.py" > "$D/remotion/.flicker"   # render.mjs finds the flash check here, wherever the skill lives
  # the demo's files go to example/, and the short starts with empty ones, so no step quietly uses Pistol Pete
  mkdir -p "$D/example/voice"
  for f in brief.md cut.txt frames.md script.md upload.md sfx.txt voice/script.txt; do
    [ -f "$D/$f" ] && mv "$D/$f" "$D/example/$f"
  done
  for f in brief.md frames.md script.md upload.md; do echo "# $NAME: $f (the demo's version is in example/$f)" > "$D/$f"; done
  printf '# one shot per line: <frame> <move> <cue word> [json extras]. The demo cut is in example/cut.txt\n' > "$D/cut.txt"
  cp "$SKILL/templates/project/sfx.txt" "$D/sfx.txt"; : > "$D/voice/script.txt"
  echo "$D"
}

demo() {
  T="$SHARED/demo"; rm -rf "$T"; mkdir -p "$T/frames" "$T/remotion/public/shots"
  (cd "$SKILL/templates/remotion" && tar cf - --exclude node_modules --exclude out --exclude public --exclude package-lock.json .) | (cd "$T/remotion" && tar xf -)
  ln -s "$KIT/node_modules" "$T/remotion/node_modules"
  cp "$SKILL/docs/test.png" "$T/frames/test.png"
  (cd "$T" && INKCAST_PY="$VENV/bin/python" bash "$SKILL/scripts/layers.sh")
  cd "$T/remotion" && node render-test.mjs && echo "demo ready: $T/test.mp4 (4 moving shots made from one picture)"
}

doctor() {
  check || true
  T="$SHARED/demo"
  [ -d "$T/remotion/public/shots/test" ] || { echo "run setup.sh demo first"; exit 1; }
  cd "$T/remotion"
  if node still.mjs Test out/doc 1 2>&1 | grep -q '^still'; then echo "3D render: OK"; else
    echo "3D render failed once; clearing the bundle cache and trying again"; rm -rf node_modules/.cache
    if node still.mjs Test out/doc 1 2>&1 | grep -q '^still'; then echo "3D render: OK after clearing the cache"
    elif GL=swangle node still.mjs Test out/doc 1 2>&1 | grep -q '^still'; then echo "3D render works only with software GL: export GL=swangle (slower)"
    else echo "3D render failed. Open the project in Remotion Studio (npx remotion studio) and read the browser console."; fi
  fi
}

case "$1" in
  check) check ;; install) install ;; new) new "$2" ;; demo) demo ;; doctor) doctor ;;
  *) echo "usage: setup.sh check | install | new 001-story | demo | doctor"; exit 1 ;;
esac
