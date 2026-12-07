#!/bin/bash
# finish.sh [slug]: run in the short's folder. remotion/out/master-<2|1>x.mp4 + the audio (remotion/public/mix.wav, or
# the voice alone) -> out/<slug>.mp4 (upload this) and out/<slug>-phone.mp4 (a small copy to watch on a phone).
set -e
SLUG="${1:-$(basename "$PWD")}"; PY="${INKCAST_PY:-$HOME/.inkcast/venv/bin/python}"; DIR="$(cd "$(dirname "$0")" && pwd)"
A=remotion/public/mix.wav; [ -f "$A" ] || A=remotion/public/voice.mp3
V=remotion/out/master-2x.mp4; [ -f "$V" ] || V=remotion/out/master-1x.mp4
mkdir -p out
ffmpeg -v error -y -i "$V" -i "$A" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest "out/$SLUG.mp4"
ffmpeg -v error -y -i "out/$SLUG.mp4" -vf scale=720:1280:flags=lanczos -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "out/$SLUG-phone.mp4"
for f in "out/$SLUG.mp4" "out/$SLUG-phone.mp4"; do echo "$f: $("$PY" "$DIR/flicker.py" "$f" | head -1)"; done
ls -la out/*.mp4
