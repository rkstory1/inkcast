# Sound

The voice carries these Shorts. Music is a bed, far under it; effects are rare and quiet.
- **Music**: one cinematic track that fits the era and mood (tense strings, a slow western guitar, an epic build for
  the twist). The user provides it from a library they have rights to (YouTube Audio Library is free; Epidemic
  Sound if they subscribe). `mix.py` puts it at about -26 LUFS and ducks it under the voice.
- **Effects** only on hits, 4 to 8 in a short: a gunshot, a body fall, a whoosh on a fast push, a crowd roar for
  the twist. They sit at -22 LUFS before gain. Viewers of these channels complain loudly about harsh, loud effects
  ("my ears bled"); quiet and few is always right.
- `sfx.txt`: `<file> <cue word> [offset] [gain dB]`, e.g. `sfx/shot.wav shoot 0.3 -2`.
- The final mix is -14 LUFS, peaks under -1.5 dBTP. Listen on a phone speaker before rendering.
