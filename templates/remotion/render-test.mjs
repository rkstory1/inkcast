// node render-test.mjs -> ../test.mp4: the Test composition (4 camera moves on one picture), for setup.sh demo
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'path';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const bx = { chromiumOptions: { gl: process.env.GL || 'angle' } };
const composition = await selectComposition({ serveUrl, id: 'Test', ...bx });
await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: '../test.mp4', scale: 0.5, concurrency: 2, logLevel: 'error', ...bx });
console.log('rendered ../test.mp4');
