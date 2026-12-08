# Lessons (every mistake already made, so it is not made again)

## Pictures
- ChatGPT drifts into anime without "adult animated short film" and "not anime, no glossy highlights" in the style.
- One chat per short keeps faces consistent; send the style and the whole cast with frame 01.
- Driving ChatGPT from a script: send one frame, wait until the composer shows "Start Voice" again (the Stop button
  is gone) AND a new "Generated image" exists, then save it. Keep the frame list as an ordered array: in JavaScript an
  object with keys "03" ... "38" lists "10" to "38" first (they look like integers), so frames went out of order.
- ChatGPT's page only keeps the messages near the scroll position in the DOM: scroll the chat to the bottom before
  counting images.
- Dec 2026: ChatGPT keeps a hidden Stop button in the page, so "a Stop button exists" read as busy forever. Only a
  visible one counts (offsetParent not null). It also sometimes shows two pictures and asks "Which image do you like
  more?": those have an empty alt, so big blob pictures count as new pictures too. Pick one, then the queue goes on.
- Keep the ChatGPT tab in front. When Claude opened a second ChatGPT tab, the first one went to the background and
  stopped drawing for 40 minutes; it went on the moment it was in front again. One chat, one tab, at a time.

- ChatGPT refuses a child firing a gun ("guardrails"), and may answer "I can make it without him firing" with no
  picture. Imply it: the cans flying, a puff of smoke, the child seen from behind or watching. The script loop answers
  an offer with "Yes, please draw that version" once, then stops for a human.

## Layers
- Real-ESRGAN crashes (SIGSEGV) unless its model folder is given as an absolute path and it runs from its own folder.
- OpenCV inpainting turns the hole behind a character into streaky smears that show the moment the camera moves.
  LaMa (lama.onnx, 512x512) paints back walls, windows and grass that hold up. Keep OpenCV only as the fallback.
- `flat` is a reserved word in GLSL: a uniform named `flat` breaks the shader (use flatK).

## The camera
- A cut-out with its own depth map stretches like rubber where a hand reaches toward the camera. The cast is a flat
  card at its depth (castDepth 0) by default; that is also closer to how hand-made 2.5D animation looks.
- The set could be drawn over the cast where its depth map came closer than the character (a porch post, a sleeve
  area). The cast now draws with depth test off: it is always the front layer.
- Edge pixels repeated past the picture make streaks on shakes and pushes; they are now mirrored, a shake crops in
  5%, and dolly travel stays under 1.5.
- The low angle preset first used y and pitch and framed the rider's belt. It now aims the lens at the face.
- `projectionMatrix` must be shifted after `updateProjectionMatrix()`, or the shift is overwritten.
- Orbits of 10 degrees tore faces; 3.5 degrees reads as a real camera move and holds.

- "Face = 13% down the cut-out" only works for full bodies: it put Mose's close-up on his hat brim. YuNet (a 230 KB
  face detector for photos) finds these drawn faces in most frames, both people in a two-shot too; extreme close-ups
  find none and aim at the upper middle. An aimed zoom is capped so a face fills at most about 60% of the width:
  a 2x zoom on an eye close-up showed only skin.
- A person lying along the floor breaks as a flat card (a ghosted body, grass floating in the air). Split such a
  frame with `--no-char` and give its shots `{"noChar":true}`.
- Cranes (rise, drop) tear the nearest foreground (grass in front of steps) away from what is behind it. Keep them
  small (y 0.35, pitch 1.2) and avoid them on frames with big foreground objects.
- The mesh must reach well past the picture (30 to 35% each side, mirrored): a crane on a 12% mesh showed black.

## Sync
- cut.py starts the words LEAD (0.25 s) late, so the first frame is not a caption; the voice must start LEAD late
  too (cut.json "lead"), in the preview and in the mix.

## ChatGPT drifts to landscape halfway through a long chat
In the demo, frames 1 to 12 came back tall, then 14 of the next 19 came back 1536x1024 or 1199x1312, though every
message said "vertical 9:16". A wide picture in a vertical Short crops away most of it (one of two targets, the
hero at the edge). Check every download's size before splitting: `layers.py` warns when width > 0.75 x height. Fix:
"Redraw Frame NN as a tall vertical portrait image (2:3), same scene, same style." Put "tall vertical portrait
image" at the start of each frame message, not only in the style paragraph.

## Colour: match the soft pastel look, not raw ChatGPT orange
Side by side with the big channel, raw ChatGPT frames read too orange and too contrasty. The big channel's look is
peach-pink light, lifted indigo shadows, pink skin and low contrast. The engine's default GRADE now does that
(`lift` 0.14 raises the shadows toward indigo, `pink` 1.0 turns orange light toward peach-pink, sat 0.9, contrast
0.88). Judge colour first, on a contact sheet next to a few stills of the style you are matching. Set `pink: 0,
lift: 0` in a shot's grade to keep a real fire or lamp orange.

## Captions: sentence case, smaller, low
Big all-caps captions read as a meme edit. The style uses golden yellow sentence case with a dark outline, about
74 px at 1080 wide, at 76% down, two or three words. A chunk ends at punctuation even when a closing quote follows
(`father."`), so two sentences never share a caption.

## Long chats drift: start a new chat every 12 to 15 frames, with reference pictures
After about 15 pictures in one chat, ChatGPT first slid to landscape, then (asked to redraw tall) slid into a
realistic oil-painting look with a brown-haired boy. The fix that worked: a new chat whose first message attaches two
of the best frames so far (a close-up of the hero and a two-shot), says "match their drawing style exactly", then
repeats the STYLE and CAST paragraphs. Every later message starts "Same style as the attached pictures and same cast.
Tall vertical portrait image. Frame NN: ...". Check each batch on a contact sheet next to an early frame.

## Small figures against bright skies: the fast cut-out misses them
The last shot of the demo (a small boy on a porch against a sunset) came out with only scraps of the boy kept, so the
set showed a faint ghost where he had been and the boy was gone. `layers.py` now measures how solid the cut-out is
(the share of the cut region that is fully opaque) and, below 0.6, runs BiRefNet and keeps the better one (0.01 vs
0.97 here). Force it with `LAYER_ARGS="--model birefnet"`.

## Crowds and close props have no subject
A crowd close-up came back with the cut-out covering the whole picture, and the filled set behind it was mush.
`layers.py` warns when the cut-out covers more than 80% of the frame. A big face close-up is fine; a crowd shows smears between the people: split it with `--no-char` and add
`{"noChar":true}` to its shots.

## Black first frame at a cut: premount every shot
Each shot loads its own pictures. On a cold cache the first frame of a shot was captured before its textures reached
the GPU: a black frame, then a frame without the character. `Video.tsx` mounts each shot one second early
(`premountFor={FPS}`), so its pictures are loaded before it is on screen. Always run flicker.py on the final file;
render.mjs warns when it cannot find flicker.py instead of passing silently.
render.mjs leaves the planned flashes and shakes out of its count, so a segment with a real glitch is retried up to
4 times. flicker.py on the final file still lists the planned shakes: compare the times with the shake lines in cut.txt.

## First independent run (Frisbee short, Dec 2026): what a newcomer tripped on
- A voice-only short: finish.sh now delays the voice by the cut's lead when there is no mix.wav. Before, the voice
  ran 0.25 s ahead of the captions.
- `setup.sh new` now starts every file empty with the demo in `example/`. Before, the demo's sfx.txt broke mix.py
  and its cut.txt or script could be used by mistake.
- Driving ChatGPT: counting pictures stops working after about 3 (older ones leave the page). scripts/chatgpt.js
  spots new pictures by address and has amStop() so two loops never save under the wrong name.
- A cue word matched an earlier "he": use a rarer word or `he#2`.
- A thrown disc against the sky smeared into a streak on a crane: `{"depth":0.4}` or a small move.
- YuNet found faces in 1 of 8 drawn frames there: aim `face` with `{"at":[x,y]}` when layers.py says no face.
- OpenCV printed a WARN line per frame that hid layers.py's own warnings: it is quiet now.
