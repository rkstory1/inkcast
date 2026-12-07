// node render.mjs [scale] -> out/master-<scale>x.mp4   (1 = 1080x1920, the upload size; 2 = 2160x3840; 0.5 = a quick preview)
// Renders 20 s segments, each checked for one-frame flashes (flicker.py) and retried up to TRIES times, keeping the
// cleanest. Segments already done are skipped, so it can be re-run after a stop. Joined without re-encoding.
// Env: CONC (parallel frames, default 2), TRIES (default 2), GL (angle; swangle if the GPU path fails), ONLY=<start frame>.
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { readdirSync, statSync } from 'fs';
const CUT = JSON.parse(readFileSync('src/cut.json', 'utf8'));
const scale = +(process.argv[2] || 1), SEG = 600, total = Math.ceil(CUT.end * 30);
const dir = `out/seg-${scale}x`;
// a stamp of everything a frame depends on: the cut, the engine code, every shot's layers. When it changes, old
// segments are thrown away so a fix is never hidden by a segment rendered before it.
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
const stampOf = () => { const h = createHash('sha1');
  for (const f of walk('src').sort()) h.update(f + readFileSync(f));
  for (const f of walk('public').sort()) h.update(f + statSync(f).mtimeMs);
  return h.digest('hex'); };
const stamp = stampOf(), stampFile = `${dir}/stamp.txt`;
if (existsSync(dir) && (!existsSync(stampFile) || readFileSync(stampFile, 'utf8') !== stamp)) { rmSync(dir, { recursive: true, force: true }); console.log('changes since the last render: re-rendering every segment'); }
mkdirSync(dir, { recursive: true }); writeFileSync(stampFile, stamp);
const pad = (n) => String(n).padStart(5, '0');
const PY = process.env.PY || path.join(process.env.HOME, '.inkcast/venv/bin/python');
const FLICK = process.env.FLICKER || (existsSync('.flicker') && readFileSync('.flicker', 'utf8').trim()) || path.join(process.env.HOME, '.claude/skills/inkcast/scripts/flicker.py');
if (!process.env.NOFLASH && !existsSync(FLICK)) console.warn(`WARNING flash check is OFF: ${FLICK} not found. Install the skill or set FLICKER=/path/to/flicker.py`);
// planned hits (muzzle flashes and camera shakes from cut.txt) are not glitches: their frames are left out of the count
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const planned = new Set((CUT.shots || []).flatMap((sh) => [
  ...(sh.flash || []).flatMap((t) => { const c = Math.round((sh.s + t) * 30); return range(c - 2, c + 8); }),
  ...(sh.shake || []).flatMap(([t, d]) => range(Math.round((sh.s + t) * 30) - 2, Math.round((sh.s + t + d) * 30) + 2)),
]));
const flashes = (f, s0 = 0) => {
  if (process.env.NOFLASH || !existsSync(FLICK)) return 0;
  const lines = execFileSync(PY, [FLICK, f]).toString().trim().split('\n').slice(1);
  return lines.filter((l) => !planned.has(s0 + +l.replace(/[()]/g, '').split(',')[0])).length;
};
const segs = []; for (let s = 0; s < total; s += SEG) segs.push([s, Math.min(s + SEG, total) - 1]);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const bx = { chromiumOptions: { gl: process.env.GL || 'angle' } };
const composition = await selectComposition({ serveUrl, id: process.env.ID || 'Video', ...bx });
const only = process.env.ONLY ? +process.env.ONLY : null;
for (const [s, e] of segs) {
  if (only !== null && s !== only) continue;
  const f = `${dir}/s${pad(s)}-${pad(e)}.mp4`, mark = f.replace('.mp4', '.flashes');
  if (existsSync(f) && existsSync(mark)) continue;
  let best = Infinity;
  for (let t = 0; t < +(process.env.TRIES || 4) && best > 0; t++) {
    const tmp = f.replace('.mp4', '.try.mp4');
    await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: tmp, frameRange: [s, e], scale, crf: scale >= 2 ? 16 : 15,
      muted: true, concurrency: +(process.env.CONC || 2), logLevel: 'error', overwrite: true, timeoutInMilliseconds: 120000, ...bx });
    const n = flashes(tmp, s);
    console.log(`frames ${s}-${e} try ${t + 1}: ${n} flashes`);
    if (n < best) { best = n; renameSync(tmp, f); } else rmSync(tmp);
  }
  writeFileSync(mark, String(best));
}
if (only !== null) process.exit(0);
writeFileSync('out/segs.txt', segs.map(([s, e]) => `file '${path.resolve(`${dir}/s${pad(s)}-${pad(e)}.mp4`)}'`).join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'out/segs.txt', '-c', 'copy', `out/master-${scale}x.mp4`], { stdio: 'inherit' });
console.log('done', `out/master-${scale}x.mp4`);
