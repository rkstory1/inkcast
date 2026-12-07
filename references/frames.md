# The frames (prompts for the user's image model)

## The style paragraph that works (ChatGPT image, Dec 2026)
"A still from a hand-drawn adult animated short film. Characters: thin uneven black ink outlines, short scratchy
hatching strokes on skin, wrinkles and cloth, flat cel colours with one soft shadow tone, warm flushed pink skin,
rosy cheeks, big round white eyes with small dot pupils, simple rounded noses. Not anime, no glossy highlights, no
realistic rendering on the people. Backgrounds: painted cinematic sets with real depth and atmosphere, clean simple
shapes, strong light: warm orange sunset or lamp light against deep blue shadows, soft lens blur on far things,
sometimes a blurred foreground object. Rich saturated colour. Vertical 9:16, full bleed. No text, no letters, no
numbers, no captions, no logos, no borders, no watermark."

Without "adult animated short film" and "not anime" the model drifts into anime or children's-book art.

## The cast
Before frame 01, list every recurring person with a NAME TAG, age, hair, and the same 3 or 4 clothing items, and
older versions as separate tags (BOY, TEEN, MAN, OLD). Use the tags in every frame line. One chat for the whole
short; if it starts to drift (it usually does after 30 to 40 images), open a new chat and send the style, the cast
and one of the good frames as a reference picture.

## One line per frame
`Same style and same cast. Tall vertical portrait image. Frame NN: <shot size>: <who> <does what>, <where>, <light>.`
- Mix shot sizes like a film: a wide to open each place, then medium, close-up, extreme close-up (eyes, hands, a
  badge), an over-the-shoulder with a big blurred foreground, a low angle for power, a silhouette for time passing.
- One clear subject per frame, with room around it: the camera crops in, so do not put faces at the very edge.
- Montage frames repeat a composition with one change (the same field in sunrise, snow, sunset).
- Violence is implied: the muzzle flash, the fallen hat, the face away, no blood.
- About one frame per 2 seconds of voice: a 70 second short needs 35 to 40 frames.

## Saving
Save each as `frames/NN.png` at full size (about 940x1670 from ChatGPT; layers.py sharpens it 2x). With Claude in
Chrome, paste `scripts/chatgpt.js` into the chat's tab with the JavaScript tool (paste the text; the page blocks
eval). Then for each frame: `amSend("Same style and same cast. Tall vertical portrait image. Frame NN: ...")`, then
`await amNext("NN")`, which waits for a picture the page has not seen and saves `~/Downloads/ink-NN.png`. Move it to
`frames/NN.png`. One frame at a time, one loop only: call `amStop()` before restarting, or an old loop that was
waiting saves the next picture under its own name. ChatGPT keeps only about three pictures in the page, so the
helpers tell pictures apart by address, never by counting. A refusal or a question back comes as text: read the chat.
Check every 6 to 8 frames on a sheet: faces, ages and clothes the same, no text, no extra fingers on close-up hands.
Regenerate a broken frame in the same chat ("Frame NN again: ..."). Check the size of every download: a wide or square one goes back with "Redraw Frame NN as a tall vertical portrait image (2:3), same scene, same style."

New chat every 12 to 15 frames: attach two of the best frames so far, say "match their drawing style exactly", paste STYLE and CAST again, then go on. A long chat drifts to landscape and to a painted, realistic look (see lessons.md).
