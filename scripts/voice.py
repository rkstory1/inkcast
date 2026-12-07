"""voice.py [voice/take.mp3] -> voice/voice.mp3 (paced) + voice/words.json (every script word with its time).
Run in the short's folder. The pace: lead-in silence cut, every pause over PAUSE s (default 0.32) shortened to it,
then TEMPO (default 1.06, pitch kept). Word times come from faster-whisper on this computer, then the script's own
words (voice/script.txt) are matched onto them, so captions keep the script's spelling ("1868", "Mose Beaman").
Env: TEMPO, PAUSE, MODEL (small.en), WLANG (for other languages, with MODEL=large-v3-turbo)."""
import sys, os, json, re, subprocess, difflib
import numpy as np
src = sys.argv[1] if len(sys.argv) > 1 else 'voice/take.mp3'
TEMPO, PAUSE = os.environ.get('TEMPO', '1.06'), os.environ.get('PAUSE', '0.32')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af',
  f'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,silenceremove=stop_periods=-1:stop_duration={PAUSE}:stop_threshold=-42dB,atempo={TEMPO},apad=pad_dur=0.1',
  '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', 'voice/voice.mp3'], check=True)
from faster_whisper import WhisperModel
m = WhisperModel(os.environ.get('MODEL', 'small.en'), device='cpu', compute_type='int8')
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'voice/voice.mp3', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).copy()
segs, _ = m.transcribe(a, word_timestamps=True, beam_size=5, language=os.environ.get('WLANG') or None)
ww = [{'t': w.word.strip(), 's': w.start, 'e': w.end} for s in segs for w in s.words if w.end > w.start]
sw = open('voice/script.txt').read().split()
def norm(w): return re.sub(r"[^a-z0-9]", '', w.lower().replace('’', "'"))
A, B = [norm(w) for w in sw], [norm(w['t']) for w in ww]
out = [None] * len(sw)
sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == 'equal':
        for q in range(i2 - i1): out[i1 + q] = (ww[j1 + q]['s'], ww[j1 + q]['e'])
    elif i2 > i1:
        if j2 > j1: s, e = ww[j1]['s'], ww[j2 - 1]['e']
        else: s = ww[j1 - 1]['e'] if j1 else 0; e = ww[j1]['s'] if j1 < len(ww) else s + .3
        st = (e - s) / (i2 - i1)
        for q in range(i2 - i1): out[i1 + q] = (s + q * st, s + (q + 1) * st)
words = [{'w': w, 's': round(t[0], 3), 'e': round(t[1], 3)} for w, t in zip(sw, out)]
json.dump(words, open('voice/words.json', 'w'))
d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'voice/voice.mp3'], capture_output=True, text=True).stdout)
bad = [(' '.join(sw[i1:i2]), ' '.join(w['t'] for w in ww[j1:j2])) for t, i1, i2, j1, j2 in sm.get_opcodes() if t != 'equal']
print(f'voice.mp3 {d:.1f} s, {len(sw)} words, {len(sw) / d * 60:.0f} words a minute')
print('not matched (check these by ear):', bad or '-')
