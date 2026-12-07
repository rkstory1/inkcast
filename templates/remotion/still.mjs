// node still.mjs <id> <out dir> <seconds...>   quick stills at 1080x1920
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'fs';
import path from 'path';
const [id, out, ...ts] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const bx = { chromiumOptions: { gl: process.env.GL || 'angle' } };
const composition = await selectComposition({ serveUrl, id, ...bx });
for (const t of ts) {
  const frame = Math.round(+t * composition.fps);
  await renderStill({ composition, serveUrl, output: `${out}/t${(+t).toFixed(2).padStart(7, '0')}.jpg`, frame, imageFormat: 'jpeg', jpegQuality: 92, scale: +(process.env.SCALE || 1), ...bx });
  console.log('still', t);
}
