// Named camera moves for cut.json. Dolly (z) stays under about 1.5: the nearest grass sits about 3 units away, and
// a camera that travels through it smears the frame edges into streaks. For more punch, add lens zoom instead.
// Each is [from, to, ease]. Orbits stay small (3 to 4 degrees): past about 5 the
// depth trick shows (faces stretch like rubber). Tested on the demo; add your own the same way.
import type { Cam } from './shot';
import type { EaseName } from './ease';

export const MOVES: Record<string, [Cam, Cam, EaseName]> = {
  push:      [{}, { z: 1.2, zoom: 1.05 }, 'inOut'],                // slow push toward the character
  pushfast:  [{}, { z: 1.4, zoom: 1.2 }, 'expo'],                 // a hit: something just happened
  pull:      [{ z: 1.3, zoom: 1.06 }, {}, 'inOut'],                // pull back to reveal
  reveal:    [{ z: 1.4, zoom: 1.35, aim: 1 }, {}, 'quint'],      // from the face out to the whole set
  orbitL:    [{ yaw: 3.5 }, { yaw: -3.5, z: .5 }, 'inOut'],      // the camera circles to the left around the character
  orbitR:    [{ yaw: -3.5 }, { yaw: 3.5, z: .5 }, 'inOut'],
  rise:      [{ y: -.35, pitch: -1.2, zoom: 1.06 }, { y: .35, pitch: 1.2, zoom: 1.06 }, 'inOut'],   // crane up (small: big cranes tear the foreground)
  drop:      [{ y: .35, pitch: 1.2, zoom: 1.06 }, { y: -.35, pitch: -1.2, zoom: 1.06 }, 'inOut'],   // crane down
  truckL:    [{ x: .7 }, { x: -.7 }, 'linear'],                  // slide sideways, the layers part
  truckR:    [{ x: -.7 }, { x: .7 }, 'linear'],
  face:      [{ zoom: 1.45, aim: 1 }, { zoom: 1.75, aim: 1, z: .4 }, 'out'],    // close on the face (from the cut-out)
  facein:    [{ zoom: 1.0, aim: 0 }, { zoom: 1.7, aim: 1 }, 'inOut'],         // a slow zoom from the frame into the face
  low:       [{ zoom: 1.1, aim: .9, roll: -1.5 }, { zoom: 1.22, aim: .9, z: .8, roll: 1 }, 'inOut'],  // a heroic slow push with a slight tilt, face kept in frame
  tilt:      [{ roll: -3, zoom: 1.08 }, { roll: 2, zoom: 1.12, z: .8 }, 'inOut'],  // a dutch drift: unease
  hold:      [{}, { z: .5 }, 'linear'],                          // almost still, just alive
};
export type MoveName = keyof typeof MOVES;
