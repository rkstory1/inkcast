# inkcast

A free Claude Code skill that makes hand-drawn style story Shorts: ink-outlined characters in painted cinematic
sets, filmed by a real 3D camera that pushes, orbits and cranes through every picture, a new shot about every 1.3
seconds, and golden yellow captions two or three words at a time.

![Frames from the demo short](docs/demo.jpg)

**How it works.** You draw the pictures with your own image model (ChatGPT or Gemini; Claude can drive it in your
browser). Everything after that runs free on your own computer: each picture is split into a **cut-out character**,
a **background painted back in behind them** and a **depth map**, then filmed by a three.js camera inside Remotion.
The character stands in front of the set with real parallax, the set turns in 3D, the character breathes and sways.
It looks like animation, not a slideshow with a zoom. No paid video model.

Claude guides you through every step and waits for your OK:

1. **Setup**: Node, ffmpeg, Python packages, six free models (two cut-outs, depth, inpainting, faces, sharpening), Remotion and three.js.
2. **Pitch**: a true story with a shocking start and a twist in the present, checked against YouTube for copies, 3 titles.
3. **Script**: cold open, the wound, the vow, the grind, the test, the name, the payoff, the twist. Facts checked;
   legends are called legends.
4. **Voice**: ElevenLabs (a storyteller voice) or your own recording; every word gets its time.
5. **Frames**: one style paragraph and one cast list in one chat, so faces stay the same in all 35 to 45 pictures.
6. **Cut**: one line per shot, `07 face sees`, a camera move on a spoken word. Contact sheets before any render.
7. **Sound**: your music far under the voice, a few quiet effects on the hits, -14 LUFS.
8. **Render**: 1080x1920 (or 2160x3840), flash-checked, plus a phone copy, then titles and a description.

## Install

Open Claude Code (the terminal, the Claude desktop app's Code tab, or VS Code) and say:
```
Install the inkcast skill from https://github.com/rkstory1/inkcast into ~/.claude/skills/inkcast, then run its setup.
```
or by hand:
```
git clone https://github.com/rkstory1/inkcast.git ~/.claude/skills/inkcast
bash ~/.claude/skills/inkcast/scripts/setup.sh install
bash ~/.claude/skills/inkcast/scripts/setup.sh demo      # one picture becomes 4 moving shots: proves it works
```
Then tell Claude: **"Make an inkcast short about the boy who became Pistol Pete"** (any true story), or just
**"Make an inkcast short. Find me a story."**

Something not working? `bash ~/.claude/skills/inkcast/scripts/setup.sh doctor`.

## The camera moves

`push pushfast pull reveal orbitL orbitR rise drop truckL truckR face facein low tilt hold`, plus shake, muzzle
flash, tint and grade per shot. `face` finds the face in the picture by itself. Add your own in
`templates/remotion/src/engine/moves.ts`.

## Needs

macOS or Linux (Windows through WSL), Claude Code on any paid plan (the claude.ai chat and phone apps cannot run
programs), an image model you can use (a ChatGPT or Gemini account), about 2 GB of disk. For the voice: an ElevenLabs
account, or your own recording. Bring your own music; none ships with the skill.

Tell your own stories. Do not feed another channel's frames, scripts or characters to the image model.
