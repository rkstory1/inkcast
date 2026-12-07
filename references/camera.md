# The camera and the cut

## How a picture becomes a shot
`layers.py` makes, from one picture: `char.webp` (the character cut out, isnet-anime), `plate.jpg` (the picture with
the character removed and the hole painted back in by LaMa), `pdepth8.png` (the set's depth, the hole filled from the
far side), `depth8.png` and `layers.json` (the character's box and depth). `shot.tsx` builds two meshes: the set,
every pixel pushed back along its depth, and the cast, a flat card standing at the character's depth, drawn over the
set. At the start of a move the camera sees exactly the picture; as it moves, the cast slides against the set
(parallax), the set itself turns in 3D, and the character sways and breathes a little.

## The moves (engine/moves.ts)
| move | use it for |
|---|---|
| `push` | the default: a slow push-in, tension building |
| `pushfast` | hit words (shoot, killed, outshoots): with `shake` and `flash` |
| `pull` | opening a new place, an ending, loneliness |
| `reveal` | from a face out to the whole set |
| `orbitL` / `orbitR` | two people, a standoff, a moment of decision (3.5 degrees, never more than 5) |
| `rise` / `drop` | crane up for hope or scale, down for defeat |
| `truckL` / `truckR` | a sideways slide: travel, montage, passing time, foreground objects |
| `face` | the close-up on the cut-out's face (YuNet finds a face in some drawings, not all: when layers.py says "no face found", aim it with `{"at":[x,y]}`) |
| `facein` | a slow zoom from the frame into the face: a realisation, a vow |
| `low` | a heroic push with a slight tilt: a reveal of power |
| `tilt` | a dutch drift: unease, weight, fear |
| `hold` | almost still: a sad beat after a hit |

Extras in cut.txt go straight to the shot: `{"shake":[[t,strength]]}` (t in shot seconds; 0.6 a bump, 1.6 a gunshot),
`{"flash":[t]}` (a white-hot frame for a muzzle flash), `{"to":{"zoom":2.1}}` (change one end of the move),
`{"at":[x,y]}` (aim point for `face` when the frame has no person, e.g. a book), `{"grade":{"sat":0.85}}` (a sadder
colour), `{"tint":"#ff8a3c","tintAmt":0.2}` (fire light), `{"noChar":true}` (a frame split with --no-char),
`{"castDepth":0.3}` (a slightly rounded cut-out for slow moves on big faces), `{"depth":0.6}` (a flatter set when
the depth map is wrong), `{"drift":2}` (a nervous hand-held feel).

## The rhythm
- A new shot every 1 to 2.5 s, on a spoken word; the average lands near 1.3 s. cut.py prints every length.
- Never the same move twice in a row. Never two `face` shots of the same frame in a row unless the zoom changes.
- A frame can be used twice: a wide with `push`, then later its `face`. That is how 38 frames make 50 shots.
- Hits: the cut lands a moment before the word (`shoot-.1`), the shake and flash on the word.
- The last shot holds 1 to 2 s after the voice ends (TAIL).

## Limits (learned the hard way, see lessons.md)
- Dolly (`z`) under about 1.5: the nearest grass is about 3 units away and a camera that travels through it smears
  the edges into streaks. Add lens `zoom` for punch instead.
- Orbits under 5 degrees: past that, faces stretch like rubber.
- Long slow moves on a character show the painted-in hole behind them: keep those shots under 2.5 s, or use `face`.
- An object against open sky (a thrown disc, a bird, a plane): `rise`, `drop`, `pull` and big pushes stretch it into a
  dark streak, because the depth map puts it far away with the sky. Give the shot `{"depth":0.4}` (0.3 to 0.5) or a
  small move (`hold`, `push`).
