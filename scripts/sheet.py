"""sheet.py out.jpg img1 img2 ... [--cols 6] [--w 260]: a contact sheet with each file's name under it."""
import sys
from PIL import Image, ImageDraw
a = sys.argv[1:]; cols, w = 6, 260
if '--cols' in a: i = a.index('--cols'); cols = int(a[i + 1]); del a[i:i + 2]
if '--w' in a: i = a.index('--w'); w = int(a[i + 1]); del a[i:i + 2]
out, files = a[0], a[1:]
h = int(w * 16 / 9); rows = (len(files) + cols - 1) // cols
S = Image.new('RGB', (cols * (w + 6), rows * (h + 26)), (20, 20, 20)); d = ImageDraw.Draw(S)
for k, f in enumerate(files):
    im = Image.open(f).convert('RGB'); im.thumbnail((w, h))
    x, y = (k % cols) * (w + 6), (k // cols) * (h + 26)
    S.paste(im, (x + (w - im.width) // 2, y)); d.text((x + 4, y + h + 6), f.split('/')[-1][:40], fill=(230, 230, 230))
S.save(out, quality=88)
