import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Shot } from './engine/shot';

const F = 30;
const S: [number, React.FC<{ t: number }>][] = [
  [2, ({ t }) => <Shot src="test" t={t} dur={2} from={{}} to={{ z: 2.5 }} />],
  [2, ({ t }) => <Shot src="test" t={t} dur={2} from={{ yaw: -10 }} to={{ yaw: 10 }} />],
  [2, ({ t }) => <Shot src="test" t={t} dur={2} from={{ zoom: 1.6, py: .32, px: -.02 }} to={{ zoom: 2.0, py: .36, px: -.03, z: .5 }} ease="out" />],
  [2, ({ t }) => <Shot src="test" t={t} dur={2} from={{ pitch: 6, y: 1 }} to={{ pitch: -4, y: -.6, z: 1 }} shake={[[1, 1.5]]} flash={[1]} />],
];
export const Test: React.FC = () => {
  const f = useCurrentFrame();
  let at = 0;
  return <AbsoluteFill style={{ background: '#000' }}>
    {S.map(([d, C], i) => { const from = Math.round(at * F); at += d; return <Sequence key={i} from={from} durationInFrames={Math.round(d * F)}><C t={(f - from) / F} /></Sequence>; })}
  </AbsoluteFill>;
};
