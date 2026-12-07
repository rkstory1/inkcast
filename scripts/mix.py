"""mix.py music.mp3 [sfx.txt] -> remotion/public/mix.wav: the voice, the music far under it, effects on cue words.
Run in the short's folder after cut.py (it reads remotion/src/cut.json for the length and the word times).
Voice: levelled to -16 LUFS, high-pass, light compression. Music: levelled to MUSIC_LUFS (default -26), looped to the
length, faded in 1 s and out 3 s, ducked under the voice (sidechain, ratio 4, release 700 ms: no pumping).
sfx.txt, one effect per line:   <file> <cue word> [offset s] [gain dB]     e.g.  sfx/gunshot.wav shoot 0.3 -4
(the cue is the next time that word is spoken after the previous effect's cue). Effects sit at -22 LUFS before gain:
quiet. Master: static gain to -14 LUFS and a limiter near -1.5 dBTP. Then re-run cut.py so the preview plays the mix."""
import os, sys, json, re, subprocess
CUT = json.load(open('remotion/src/cut.json')); END = CUT['end']; words = CUT['words']
music = sys.argv[1] if len(sys.argv) > 1 else None
sfxf = sys.argv[2] if len(sys.argv) > 2 else ('sfx.txt' if os.path.exists('sfx.txt') else None)
ML = float(os.environ.get('MUSIC_LUFS', -26))
def lufs(p):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
def norm(w): return re.sub(r"[^a-z0-9]", '', w.lower())
lead = CUT.get('lead', 0)
ins, f = ['-i', 'voice/voice.mp3'], []
ms = int(round(lead * 1000))
f.append(f'[0:a]aresample=48000,aformat=channel_layouts=stereo,volume={-16 - lufs("voice/voice.mp3"):.2f}dB,highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,adelay={ms}|{ms},apad=whole_dur={END}[vox]')
f.append('[vox]asplit=2[vm][vs]'); bus = ['[vm]']
if music:
    ins += ['-i', music]
    f.append(f'[1:a]aresample=48000,aformat=channel_layouts=stereo,volume={ML - lufs(music):.2f}dB,aloop=loop=-1:size=2147483647,atrim=0:{END},afade=t=in:st=0:d=1,afade=t=out:st={END - 3:.2f}:d=3[mu]')
    f.append('[mu][vs]sidechaincompress=threshold=0.02:ratio=4:attack=20:release=700:makeup=1[duck]'); bus.append('[duck]')
else: f.append('[vs]anullsink')
if sfxf:
    wi = 0
    for ln, line in enumerate(open(sfxf), 1):
        line = line.split('#')[0].strip()
        if not line: continue
        p = line.split(); fn, cue = p[0], p[1]; off = float(p[2]) if len(p) > 2 else 0; g = float(p[3]) if len(p) > 3 else 0
        k = next((i for i in range(wi, len(words)) if norm(words[i]['w']) == norm(cue)), None)
        if k is None: sys.exit(f'{sfxf} line {ln}: "{cue}" not spoken after word {wi}')
        wi = k + 1; t = max(0, words[k]['s'] + off); j = len(ins) // 2; ins += ['-i', fn]; d = int(t * 1000)
        f.append(f'[{j}:a]aresample=48000,aformat=channel_layouts=stereo,volume={-22 - lufs(fn) + g:.2f}dB,adelay={d}|{d},apad=whole_dur={END}[s{j}]'); bus.append(f'[s{j}]')
f.append(f"{''.join(bus)}amix=inputs={len(bus)}:normalize=0,atrim=0:{END}[pre]")
os.makedirs('out', exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(f), '-map', '[pre]', 'out/mix-pre.wav'], check=True)
g = -14 - lufs('out/mix-pre.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'out/mix-pre.wav', '-af', f'volume={g:.2f}dB,aresample=192000,alimiter=limit=0.84:level=false,aresample=48000', 'remotion/public/mix.wav'], check=True)
print('mix', lufs('remotion/public/mix.wav'), 'LUFS,', f'{END:.1f} s -> remotion/public/mix.wav (re-run cut.py to use it in the preview)')
