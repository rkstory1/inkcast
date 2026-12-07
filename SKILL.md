---
name: inkcast
description: Make hand-drawn style animated story Shorts (ink-outlined 2D characters in painted cinematic sets, a real 3D camera that pushes, orbits and cranes through every picture, a new shot about every 1.3 seconds, golden yellow captions two or three words at a time), from a true story to a finished 1080x1920 MP4. The pictures come from the user's own image model (ChatGPT or Gemini, driven in their browser); everything after that runs free on their computer - each picture is split into a cut-out character, a filled background and a depth map, then filmed by a three.js camera inside Remotion, so the characters stand in front of a set with real parallax instead of a flat zoom. No paid video model. Guides the user step by step and waits for their OK at every gate - setup, a researched story with titles and the hook, the fact-checked script, the voice (ElevenLabs or their own), the look as stills, all frames, the cut on the spoken words, sound, the render and upload copy. Use it whenever the user asks for an inkcast short, "animated history shorts", "illustrated story shorts", hand-drawn or comic style story Shorts, "shorts like Zelva Studio", "AI animated story shorts with camera movement", turning still images into a moving 3D-camera Short, or a true story told as a 60 to 100 second illustrated film.
---

# inkcast: illustrated story Shorts with a real 3D camera

inkcast turns one true story into a 50 to 100 second vertical Short that looks like a hand-drawn animated film:
thin ink outlines, flat warm skin, painted sets lit orange against deep blue, and a camera that never stops moving.
The trick that makes it feel like animation rather than a slideshow: every picture becomes a small 3D set. The
character is cut out and stands at their own depth, the background is filled in behind them and pushed back pixel by
pixel along a depth map, and a real camera dollies, orbits and cranes through it. Then a soft pastel grade (lifted shadows, peach-pink light), grain and captions.

Who does what: **you (Claude) run the whole pipeline; the user decides.** Never skip a gate. At each gate show the
result, ask one clear question, and wait. If the user says "do it all", merge gates, but still stop before anything
that costs money (voice credits) unless they already said yes to the cost.

Talk in plain, friendly language. Many users have never used a terminal: explain each step in a sentence or two the
first time it comes up, and say what you are about to install or run before you do it.

## The order

```
0. Setup    tools once, prove one picture renders as a moving shot     gate: user OKs the install
1. Pitch    a true story, 3 titles, the first line                     gate: user picks
2. Script   facts checked, the story formula, 170 to 260 words          gate: user approves the script
3. Voice    ElevenLabs (a storyteller voice) or the user's own          gate: user picks the route and the cost
4. Look     style + cast prompt, the first 3 frames                     gate: user OKs the look
5. Frames   all frames (about one per 2 seconds), then layers           (contact sheet)
6. Cut      cut.txt: every shot on a spoken word, a camera move each    (contact sheets after each pass)
7. Sound    music under the voice, effects on the hits                  gate: user provides or OKs the music
8. Render   1080x1920 MP4 and a phone copy
9. Package  title, description, hashtags, pinned comment                gate: user uploads it themselves
```

Paths: `SKILL` = this skill's folder. Shorts live in `$INKCAST_HOME` (default `~/inkcast-videos`), one folder each,
`NNN-short-story`. Commands run from the short's folder unless they say `remotion/`. `PY` = `~/.inkcast/venv/bin/python`.

---

## Step 0. Setup (first time on a computer)

1. `bash SKILL/scripts/setup.sh check` and show the user the list.
2. If anything is missing, say what will be installed and why, then ask "Shall I install these?" and wait:
   - **Node.js 20+, Remotion and three.js**: the video engine (React rendered to frames) and the 3D camera.
   - **ffmpeg**: cuts, mixes and encodes audio and video.
   - **Python 3.9 to 3.13** in `~/.inkcast/venv` with numpy, OpenCV, onnxruntime and faster-whisper.
   - **Free models** in `~/.inkcast/models` (about 1.5 GB, downloaded once): isnet-anime (cuts the character out of
     a drawing), BiRefNet (a sharper cut-out, used by itself when a small figure comes out patchy), Depth Anything V2 small (how far away every pixel is), LaMa (paints the background back in behind the
     character), YuNet (finds faces for close-ups) and Real-ESRGAN anime (sharpens the picture 2x). All run offline.
   Then `bash SKILL/scripts/setup.sh install`. On a Mac without Homebrew the script prints the official command; it
   needs the user's password, so the user runs it in their own terminal. Linux: it prints the apt line. Windows: WSL.
3. Prove it: `bash SKILL/scripts/setup.sh demo` splits the example picture and renders 4 moving test shots to
   `~/.inkcast/demo/test.mp4`. Show it.

Works in Claude Code (the terminal, the desktop app's Code tab, or an IDE). It does **not** run in the claude.ai chat
or the phone app. The image model is the user's own: a ChatGPT or Gemini account in their browser (Claude in Chrome
drives it), or any image tool they paste results from. A short needs 30 to 45 pictures.

## Step 1. Pitch (gate)

Read `references/story.md`. In short:
1. `bash SKILL/scripts/setup.sh new 001-short-story` makes the folder. Its files start empty; the demo's filled-in
   versions sit in `example/` to copy the format from. Write every file fresh: nothing of the demo's is used.
2. The story: one real person, one terrible or impossible moment, a long build (training, waiting, planning), a
   payoff, and a modern twist the viewer can check today. History, crime, war, sport, survival.
   `PY SKILL/scripts/ytsearch.py "topic"` shows whether big channels told it recently; pick another if so.
3. Show: the story in two lines, **3 titles** (searched for copies), and **the first spoken line**. Wait.
   A title gives the answer away when it states the twist or the outcome ("The man buried in a Frisbee"): name the
   situation or the question instead ("He invented the Frisbee. Then he became one.").

## Step 2. Script (gate)

Read `references/script.md`. The shape that holds viewers: **cold open** (place and year, then the shocking act, in
the first 6 seconds) - the **wound** (who saw it, how young) - the **vow or mentor** (one real quote if it exists) -
the **grind** (short sentences, "Every day. For years.") - the **test** in public - the **name** (the reveal of who
they became) - the **hunt or payoff** - **the honest line** ("That's his story. Historians never found the proof.",
whenever the record is thin) - the **twist** that lands in the present - the last line calls back to the first image.
170 to 260 words for a 60 to 90 s short (a 20 to 35 s short: 60 to 90 words, see script.md), numbers written as spoken, every fact checked at a source and logged in `brief.md`. Write
`script.md` and `voice/script.txt` (the spoken words only). Show it; ask for the user's edits.

## Step 3. Voice (gate)

Say the cost first: about 1 ElevenLabs credit per character (a short is 1,000 to 1,500). Use a deep, warm history
storyteller voice, one generation of the whole of voice/script.txt with `eleven_v4` (the connector's default; v3 is
fine too). One generation is enough; make a second only if the first stumbles, and keep the tighter one. Or the
user's own recording. Save it as `voice/take.mp3`, then:
```
PY SKILL/scripts/voice.py          # -> voice/voice.mp3 (pauses tightened, 1.06x) + voice/words.json (every word's time)
cp voice/voice.mp3 remotion/public/voice.mp3
```
Check the "not matched" list it prints: names Whisper misheard are fine (the script's spelling is kept).

## Step 4 and 5. Look, then frames

Read `references/frames.md`. Write `frames.md`: one STYLE paragraph, one CAST list (every recurring person with
fixed hair, clothes and age), then one line per frame. In the user's image model, open **one new chat**, send the
style, the cast and frame 01 together, then each next frame as `Same style and same cast. Frame NN: ...`. One chat
keeps faces and colours consistent. Save each picture as `frames/NN.png` (9:16). In ChatGPT with Claude in Chrome,
paste `scripts/chatgpt.js` into the page once (it sends a frame, waits, and saves `ink-NN.png` to Downloads), then
drive one frame at a time; frames.md says how.
- **Look gate:** frames 01 to 03, shown as a sheet (`PY SKILL/scripts/sheet.py out.jpg frames/*.png`). "Is this
  the look?" Fix the STYLE paragraph, not single frames, until it is.
- Plan about one frame per 2 seconds of voice; the cut uses most frames twice (a wide, then its face).
- Each frame: one clear subject, room around them (the camera will crop), light from one side, a blurred foreground
  object in about one frame of four, no text in the picture.
Then split every frame into layers (about 10 s a frame on an Apple Silicon Mac, longer when it falls back to BiRefNet):
```
bash SKILL/scripts/layers.sh       # frames/NN.png -> remotion/public/shots/NN/ (cut-out, filled set, depth maps)
```
A frame with no person to cut out (a landscape, a book, hats on a fence): `LAYER_ARGS=--no-char bash SKILL/scripts/layers.sh NN`
and give that shot `{"noChar":true}` in cut.txt. Read what layers.sh prints: a WARNING line (a wide picture, a
cut-out that covers most of the frame, a patchy cut-out) means that frame needs a fix before the cut.

## Step 6. Cut

Read `references/camera.md`. The cut is `cut.txt`, one shot per line, placed on the voice:
```
01 push      ^                                   frame 01 from the very start, a slow push-in
04 pushfast  And  {"shake":[[0.55,1.6]],"flash":[0.55]}   a hit: shake and muzzle flash 0.55 s into the shot
07 face      sees   {"to":{"zoom":2.1}}           close on the face from the cut-out, tighter than default
```
Moves: `push pushfast pull reveal orbitL orbitR rise drop truckL truckR face facein low tilt hold`. Rules: a new shot
every 1 to 2.5 s (about 1.3 s on average), a different move than the shot before, `pushfast` + shake on every hit
word, `face` or `facein` on emotion words, a wide (`pull`, `rise`) to open each new place.
The cue is the **next** time that word is spoken, so a short word can land too early: "He" after "So he works"
matches that "he". Pick a rarer word, or write `he#2` for the second time it is spoken from there.
```
PY SKILL/scripts/cut.py                                 # -> remotion/src/cut.json; prints each shot's length
END=$(PY -c "import json;print(json.load(open('remotion/src/cut.json'))['end'])")   # the short's length
cd remotion && node still.mjs Video out/s $(seq 0.3 1.3 $END) && PY SKILL/scripts/sheet.py out/s.jpg out/s/*.jpg --cols 8
```
Read every sheet at full size. Fix: a face cut by the frame edge, a stretched or smeared edge, the blurry fill behind a
character showing too long (use a smaller move), a caption over a face, two shots in a row that look the same.
Live preview: `cd remotion && npx remotion studio`.

## Step 7. Sound (gate)

Read `references/sound.md`. One cinematic track (tense strings or a western/epic bed, whatever fits), far under the
voice (-14 LUFS overall, music about -24), plus a few effects only on hits: a gunshot, a whoosh on a fast push, a
crowd roar. Quiet: viewers complain loudly about harsh effects. No audio ships with the skill; ask the user for
tracks they have the rights to (their library, Epidemic Sound, YouTube Audio Library). If they have none, the gate is
"voice only, OK?", and the short still runs mix.py with no music (it levels the voice to -14 LUFS).
`PY SKILL/scripts/mix.py [music.mp3] [sfx.txt]` writes `remotion/public/mix.wav` (sfx.txt is read by itself when it
has uncommented lines); re-run cut.py so the preview plays the mix.

## Step 8. Render

```
cd remotion && node render.mjs 1      # out/master-1x.mp4, 1080x1920 (2 = 2160x3840)
cd .. && bash SKILL/scripts/finish.sh # out/<slug>.mp4 with the audio, and a phone copy
```
About 2 to 4 minutes per minute of video at 1080x1920 on an Apple Silicon Mac. Run it in the background and say how
long. Then take stills every 2 s from the final file and read them once more.

## Step 9. Package (gate)

Fill `upload.md`: 3 titles (under 60 characters, the question the story answers, never the answer), a two-line
description with sources and 3 hashtags, a pinned comment asking one easy question. The user watches the phone copy
and uploads it. Settings: not made for kids; altered or synthetic content: yes (AI images and voice).

---

## Rules that protect the channel

- YouTube does not pay for mass-produced, repetitive content. Every short gets its own story, script, frames and cut,
  and the user's own pass on the script. Never copy another channel's script, characters, titles or thumbnails, and
  never feed their frames to the image model. Study what works; make everything new.
- Facts from sources, logged in brief.md. When a legend is unproven, the script says so in one line. A real quote is
  quoted as said; never invent words for a real person.
- Real living people, brands and team mascots are not drawn as themselves: describe a generic look.
- Never store API keys or passwords in any file. Never sign in or upload for the user.

## Files

| File | Does |
|---|---|
| `scripts/setup.sh` | `check`, `install`, `new NNN-story`, `demo`, `doctor` |
| `scripts/layers.py`, `layers.sh` | one picture -> cut-out character, LaMa-filled set, depth maps, layers.json |
| `scripts/voice.py` | the paced voice + every script word's time (faster-whisper) |
| `scripts/cut.py` | cut.txt on the spoken words -> remotion/src/cut.json |
| `scripts/chatgpt.js` | page helpers to send frames to ChatGPT and save each picture (Claude in Chrome) |
| `scripts/sheet.py`, `mix.py`, `finish.sh`, `ytsearch.py` | contact sheets; the ducked mix; final files; YouTube search |
| `templates/remotion/src/engine/shot.tsx` | the 3D shot: set and cast meshes on their depth maps, the camera, aim, shake, flash, grade, grain |
| `templates/remotion/src/engine/moves.ts` | the named camera moves (add your own) |
| `templates/remotion/src/engine/caption.tsx` | yellow captions, 2 or 3 words at a time |
| `templates/project/` | per-short files: script.md, frames.md, cut.txt, brief.md, upload.md (the demo's, as the example) |
| `references/` | story, script, frames (prompts), camera, sound, lessons |

Read `references/lessons.md` before the first render: every mistake already made with this pipeline.
