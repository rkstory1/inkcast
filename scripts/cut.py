"""cut.py -> remotion/src/cut.json: the shot list (cut.txt) placed on the spoken words (voice/words.json).
cut.txt, one shot per line:   <frame> <move> <cue word> [json extras]
  01 push Kansas                      frame 01 starts on the word "Kansas" with a slow push-in
  04 pushfast shoot {"shake":[[.2,1.4]],"flash":[.2]}     extras go straight to <Shot> (times in shot seconds)
  07 face sees+.4                     "+.4" starts the shot 0.4 s after the word starts (use - for before)
The cue is the next time that word is spoken after the previous shot's cue, so a short word ("he", "the") can
land earlier than meant: "he#2" skips to the second time it is spoken from there. A '#' after a space starts a comment. A frame can be used
by several shots (a wide, then its face). Each shot runs until the next one starts; the last runs TAIL s past the
voice. Prints every shot's length: aim for 1 to 2.5 s (the style cuts about every 1.3 s)."""
import json, re, sys, os, subprocess
words = json.load(open('voice/words.json'))
def norm(w): return re.sub(r"[^a-z0-9]", '', w.lower())
TAIL = float(os.environ.get('TAIL', '1.2')); LEAD = float(os.environ.get('LEAD', '0.25'))
shots, wi = [], 0
for ln, line in enumerate(open('cut.txt'), 1):
    line = re.split(r'(?:^|\s)#', line)[0].strip() if not line.strip().startswith('{') else line.strip()
    if not line: continue
    m = re.match(r'(\S+)\s+(\S+)\s+(\S+)\s*(\{.*\})?$', line)
    if not m: sys.exit(f'cut.txt line {ln}: cannot read "{line}"')
    img, move, cue, extra = m.groups()
    off = 0.0
    mo = re.match(r'(.+?)([+-]\d*\.?\d+)$', cue)
    if mo: cue, off = mo.group(1), float(mo.group(2))
    nth = 1
    mn = re.match(r'(.+)#(\d+)$', cue)
    if mn: cue, nth = mn.group(1), int(mn.group(2))
    if cue == '^': t = 0.0
    else:
        hits = [i for i in range(wi, len(words)) if norm(words[i]['w']) == norm(cue)]
        k = hits[nth - 1] if len(hits) >= nth else None
        if k is None: sys.exit(f'cut.txt line {ln}: "{cue}" is not spoken after word {wi} ({words[wi]["w"] if wi < len(words) else "end"})')
        wi = k + 1; t = words[k]['s'] + LEAD + off
    sh = {'img': img, 'move': move, 's': round(max(0, t), 3)}
    if extra: sh.update(json.loads(extra))
    shots.append(sh)
shots[0]['s'] = 0.0
end = round(words[-1]['e'] + LEAD + TAIL, 3)
for i, sh in enumerate(shots): sh['e'] = shots[i + 1]['s'] if i + 1 < len(shots) else end
for w in words: w['s'] = round(w['s'] + LEAD, 3); w['e'] = round(w['e'] + LEAD, 3)
audio = 'mix' if os.path.exists('remotion/public/mix.wav') else 'voice'
json.dump({'end': end, 'lead': LEAD, 'audio': audio, 'shots': shots, 'words': words}, open('remotion/src/cut.json', 'w'))
lens = [sh['e'] - sh['s'] for sh in shots]
print(f'{len(shots)} shots, {end:.1f} s, average {sum(lens) / len(lens):.2f} s a shot, audio: {audio}')
for sh, d in zip(shots, lens):
    flag = '  <- long' if d > 3 else ('  <- too short' if d < .6 else '')
    print(f"  {sh['s']:6.2f}  {d:4.2f}s  {sh['img']:>4} {sh['move']}{flag}")
missing = sorted({sh['img'] for sh in shots if not os.path.exists(f"remotion/public/shots/{sh['img']}/layers.json")})
if missing: print('frames with no layers yet (run layers.sh):', ' '.join(missing))
