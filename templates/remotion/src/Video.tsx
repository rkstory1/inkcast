// The short: every shot of cut.json on its spoken word, the captions, the voice (or the final mix).
import { loadFont } from '@remotion/google-fonts/LilitaOne';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Captions } from './engine/caption';
import { MOVES } from './engine/moves';
import { Shot } from './engine/shot';
import CUT from './cut.json';

loadFont();
const FPS = 30;
export const END = (CUT as any).end as number;
type Entry = { img: string; s: number; e: number; move?: string; [k: string]: any };

export const Video: React.FC<{ captions?: boolean }> = ({ captions = true }) => {
  const f = useCurrentFrame();
  const shots = (CUT as any).shots as Entry[];
  return <AbsoluteFill style={{ background: '#000' }}>
    {shots.map((sh, i) => {
      const from = Math.round(sh.s * FPS), to = Math.round(sh.e * FPS);
      const [a, b, ease] = MOVES[sh.move || 'push'] || MOVES.push;
      const { img, s, e, move, ...extra } = sh;
      return <Sequence key={i} from={from} durationInFrames={Math.max(1, to - from)} premountFor={FPS} layout="none">
        <AbsoluteFill><Shot src={img} t={(f - from) / FPS} dur={e - s} from={{ ...a, ...(extra.from || {}) }} to={{ ...b, ...(extra.to || {}) }} ease={ease} {...extra} /></AbsoluteFill>
      </Sequence>;
    })}
    {captions && <Captions words={(CUT as any).words} />}
    {(CUT as any).audio === 'voice' && <Sequence from={Math.round(((CUT as any).lead || 0) * FPS)} layout="none"><Audio src={staticFile('voice.mp3')} /></Sequence>}
    {(CUT as any).audio === 'mix' && <Audio src={staticFile('mix.wav')} />}
  </AbsoluteFill>;
};
