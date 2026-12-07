// Captions: two or three words at a time, sentence case (upper for capitals), golden yellow with a dark outline, low in the frame, a small pop on
// each new chunk. Chunks break at punctuation and after 3 words (or 2 when the words are long).
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { clamp } from './ease';

export type Word = { w: string; s: number; e: number };
export const chunk = (words: Word[]) => {
  const out: { text: string; s: number; e: number }[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ text: cur.map((w) => w.w).join(' '), s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  for (const w of words) {
    cur.push(w);
    const chars = cur.map((x) => x.w).join(' ').length;
    if (/[.,!?;:]["'”’)]*$/.test(w.w) || cur.length >= 3 || chars > 13) flush();
  }
  flush();
  return out;
};

export const Captions: React.FC<{ words: Word[]; y?: number; size?: number; color?: string; upper?: boolean }> = ({ words, y = 0.76, size = 74, color = '#ffd23a', upper = false }) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig(), t = f / fps;
  const cs = React.useMemo(() => chunk(words), [words]);
  let i = -1;
  for (let k = 0; k < cs.length; k++) { const nx = cs[k + 1]; if (t >= cs[k].s - .03 && t < (nx ? Math.min(nx.s - .03, cs[k].e + .5) : cs[k].e + .5)) i = k; }
  if (i < 0) return null;
  const c = cs[i], k = clamp((t - c.s) / .1);
  const plain = c.text.replace(/[,;:]$/, '');
  const text = upper ? plain.replace(/[.]$/, '').toUpperCase() : plain;
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', top: `${y * 100}%`, left: 60, right: 60, textAlign: 'center',
      transform: `translateY(-50%) scale(${interpolate(k, [0, 1], [.86, 1])})`, fontFamily: 'Lilita One, Arial Black, sans-serif',
      fontSize: size, lineHeight: 1.05, color, letterSpacing: 1, WebkitTextStroke: `${size * .15}px #1a0f08`, paintOrder: 'stroke fill',
      textShadow: '0 7px 0 rgba(0,0,0,.45)' }}>{text}</div>
  </AbsoluteFill>;
};
