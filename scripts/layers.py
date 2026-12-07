"""Turn one illustrated frame into layers a 3D camera can film.

    py layers.py <image> <out_dir> [--no-upscale] [--model isnet|birefnet] [--keep-mask mask.png]

Writes into out_dir:
  full.png    the frame, upscaled 2x with Real-ESRGAN (anime model, keeps ink lines crisp)
  char.png    the characters cut out (RGBA, soft 2 px edge)
  plate.png   the empty set: the characters removed and the hole filled
  depth.png   16-bit depth of the full frame (white = near), from Depth Anything V2 Small
  pdepth.png  16-bit depth of the empty set (the character's hole filled from around it)
  layers.json sizes, the character's box and depth, for the engine

Everything runs offline on the CPU: about 20 to 40 s a frame on an M-series Mac.
"""
import json, os, subprocess, sys, argparse
os.environ.setdefault("OPENCV_LOG_LEVEL", "ERROR")   # OpenCV's per-frame WARN lines hid our own warnings
import numpy as np, cv2, onnxruntime as ort

HOME = os.path.expanduser(os.environ.get('INKCAST_KIT', '~/.inkcast'))
M = os.path.join(HOME, 'models')
_S = {}

def sess(name):
    if name not in _S:
        _S[name] = ort.InferenceSession(os.path.join(M, name + '.onnx'), providers=['CPUExecutionProvider'])
    return _S[name]

def upscale(src, dst):
    exe = os.path.join(HOME, 'bin', 'realesrgan-ncnn-vulkan')
    subprocess.run([exe, '-i', os.path.abspath(src), '-o', os.path.abspath(dst), '-m', os.path.join(HOME, 'bin', 'models'),
                    '-n', 'realesr-animevideov3', '-s', '2', '-f', 'png'],
                   check=True, cwd=os.path.join(HOME, 'bin'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def cut_mask(rgb, model):
    """Soft character mask 0..1 at the image size."""
    h, w = rgb.shape[:2]
    x = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    if model == 'birefnet':
        x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        name, key = 'birefnet', 'input_image'
    else:
        x = (x - [0.485, 0.456, 0.406]) / [1.0, 1.0, 1.0]
        name, key = 'isnet-anime', 'img'
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    m = sess(name).run(None, {key: x})[0][0, 0]
    if model == 'birefnet':
        m = 1 / (1 + np.exp(-m))
    m = (m - m.min()) / max(1e-6, m.max() - m.min())
    m = cv2.resize(m, (w, h), interpolation=cv2.INTER_CUBIC)
    return np.clip(m, 0, 1)

def depth(rgb):
    """Relative depth, 0 far .. 1 near (Depth Anything gives disparity-like values)."""
    h, w = rgb.shape[:2]
    s = 518 / max(h, w)
    W, H = int(round(w * s / 14)) * 14, int(round(h * s / 14)) * 14
    x = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
    d = sess('depth-v2-small').run(None, {'pixel_values': x})[0][0]
    d = cv2.resize(d, (w, h), interpolation=cv2.INTER_CUBIC)
    lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
    return np.clip((d - lo) / max(1e-6, hi - lo), 0, 1)

def fill_cv(img, hole, scale=0.25):
    """Fallback fill: inpaint small with OpenCV, then paste the soft fill into the hole only."""
    h, w = img.shape[:2]
    sw, sh = max(8, int(w * scale)), max(8, int(h * scale))
    small = cv2.resize(img, (sw, sh), interpolation=cv2.INTER_AREA)
    hs = (cv2.resize(hole, (sw, sh), interpolation=cv2.INTER_AREA) > 0.05).astype(np.uint8) * 255
    f = cv2.inpaint(small.astype(np.float32) if small.dtype != np.uint8 else small, hs, 9, cv2.INPAINT_TELEA)
    f = cv2.GaussianBlur(f, (0, 0), 3)
    big = cv2.resize(f, (w, h), interpolation=cv2.INTER_CUBIC)
    a = np.clip(cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 6) * 1.6, 0, 1)
    if img.ndim == 3: a = a[..., None]
    return (img * (1 - a) + big * a).astype(img.dtype)

def fill(img, hole):
    """Fill the hole behind the character with LaMa (models/lama.onnx), which paints in walls, grass and sky that
    continue the picture. The area around the hole is cut out, squeezed to 512x512, filled, and pasted back softly.
    Falls back to OpenCV (a soft smear) when the model is not installed."""
    if not os.path.exists(os.path.join(M, 'lama.onnx')) or img.dtype != np.uint8:
        return fill_cv(img, hole)
    h, w = img.shape[:2]
    ys, xs = np.where(hole > 0.05)
    py, px = int(h * .08), int(w * .12)
    y0, y1 = max(0, ys.min() - py), min(h, ys.max() + py + 1)
    x0, x1 = max(0, xs.min() - px), min(w, xs.max() + px + 1)
    crop, hc = img[y0:y1, x0:x1], hole[y0:y1, x0:x1]
    S = 512
    im = cv2.resize(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB), (S, S), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    mk = (cv2.resize(hc.astype(np.float32), (S, S), interpolation=cv2.INTER_AREA) > 0.02).astype(np.float32)
    s = sess('lama')
    out = s.run(None, {s.get_inputs()[0].name: im.transpose(2, 0, 1)[None], s.get_inputs()[1].name: mk[None, None]})[0][0]
    out = out.transpose(1, 2, 0)
    if out.max() <= 1.5: out = out * 255
    out = cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)
    big = cv2.resize(out, (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    big = cv2.GaussianBlur(big, (0, 0), 1.2)
    a = np.clip(cv2.GaussianBlur(hc.astype(np.float32), (0, 0), 4) * 1.6, 0, 1)[..., None]
    res = img.copy().astype(np.float32)
    res[y0:y1, x0:x1] = crop * (1 - a) + big * a
    return res.astype(np.uint8)

def find_faces(bgr):
    """Every face in the picture, biggest first, as [x, y, size] fractions of the picture (x, y = the face's centre,
    size = its width). YuNet (models/yunet.onnx, 230 KB) was trained on photos and finds some drawn faces, not all (1 in 8 in one test); extreme
    close-ups (one eye, a mouth) find none, and the engine then aims at the upper middle of the cut-out."""
    f = os.path.join(M, 'yunet.onnx')
    if not os.path.exists(f): return []
    h, w = bgr.shape[:2]; s = 640 / max(h, w); sm = cv2.resize(bgr, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    d = cv2.FaceDetectorYN.create(f, '', (sm.shape[1], sm.shape[0]), 0.5, 0.3, 5000)
    _, r = d.detect(sm)
    if r is None: return []
    out = [[float((x + bw / 2) / sm.shape[1]), float((y + bh * .45) / sm.shape[0]), float(bw / sm.shape[1])] for x, y, bw, bh, *_ in r]
    return sorted(out, key=lambda q: -q[2])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('image'); ap.add_argument('out')
    ap.add_argument('--no-upscale', action='store_true')
    ap.add_argument('--model', default='isnet', choices=['isnet', 'birefnet'])
    ap.add_argument('--keep-mask', help='use this mask (white = character) instead of the cut-out model')
    ap.add_argument('--no-char', action='store_true', help='a frame with no character to separate (a wide, a prop)')
    a = ap.parse_args()
    ih, iw = cv2.imread(a.image, cv2.IMREAD_COLOR).shape[:2]
    if iw > ih * 0.75:
        print(f'WARNING {a.image} is {iw}x{ih}, not tall 9:16. The video would crop most of it away. '
              'Ask the image model again: "Redraw Frame NN as a tall vertical portrait image, 2:3 or 9:16."', flush=True)
    os.makedirs(a.out, exist_ok=True)
    full = os.path.join(a.out, 'full.png')
    if a.no_upscale:
        cv2.imwrite(full, cv2.imread(a.image, cv2.IMREAD_COLOR))
    else:
        upscale(a.image, full)
    bgr = cv2.imread(full, cv2.IMREAD_COLOR)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    h, w = rgb.shape[:2]
    d = depth(rgb)
    if a.no_char:
        m = np.zeros((h, w), np.float32)
    elif a.keep_mask:
        m = cv2.resize(cv2.imread(a.keep_mask, cv2.IMREAD_GRAYSCALE), (w, h)).astype(np.float32) / 255
    else:
        m = cut_mask(rgb, 'birefnet' if a.model == 'birefnet' else 'isnet')
        solid = float((m > 0.65).sum()) / max(1.0, float((m > 0.2).sum()))
        if a.model == 'isnet' and solid < 0.6 and os.path.exists(os.path.join(M, 'birefnet.onnx')):
            # a patchy cut-out (small figure, busy or bright background) leaves a ghost in the set: try BiRefNet
            m2 = cut_mask(rgb, 'birefnet')
            s2 = float((m2 > 0.65).sum()) / max(1.0, float((m2 > 0.2).sum()))
            print(f'patchy cut-out ({solid:.2f} solid), BiRefNet gives {s2:.2f}', flush=True)
            if s2 > solid: m = m2
        if (m > 0.5).mean() > 0.8:
            print(f'WARNING the cut-out covers {(m > 0.5).mean():.0%} of {a.image}: a big close-up is fine, '
                  'but a crowd or a close prop is not: if its shots look smeared on the sheet, split it with LAYER_ARGS=--no-char '
                  'and add {"noChar":true} to its shots.', flush=True)
    # character alpha: crisp but anti-aliased edge
    alpha = np.clip((m - 0.35) / 0.3, 0, 1)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.8)
    char = np.dstack([bgr, (alpha * 255).astype(np.uint8)])
    cv2.imwrite(os.path.join(a.out, 'char.png'), char)
    cv2.imwrite(os.path.join(a.out, 'char.webp'), char, [cv2.IMWRITE_WEBP_QUALITY, 94])
    hole = cv2.dilate((m > 0.2).astype(np.float32), np.ones((25, 25), np.uint8))
    plate = fill(bgr, hole) if hole.any() else bgr
    cv2.imwrite(os.path.join(a.out, 'plate.png'), plate)
    cv2.imwrite(os.path.join(a.out, 'depth.png'), (d * 65535).astype(np.uint16))
    if hole.any():
        # the set behind a character: the farther (smaller) depth around the hole, spread smoothly into it
        h2 = cv2.dilate(hole, np.ones((41, 41), np.uint8)) > 0
        far = cv2.erode(d.astype(np.float32), np.ones((61, 61), np.uint8))
        sm = cv2.resize(far, (w // 8, h // 8), interpolation=cv2.INTER_AREA)
        hs = cv2.resize(h2.astype(np.uint8) * 255, (w // 8, h // 8), interpolation=cv2.INTER_NEAREST)
        sm = cv2.inpaint(sm, hs, 7, cv2.INPAINT_NS)
        sm = cv2.resize(cv2.GaussianBlur(sm, (0, 0), 3), (w, h), interpolation=cv2.INTER_CUBIC)
        k = cv2.GaussianBlur(h2.astype(np.float32), (0, 0), 12)
        pd = d * (1 - k) + sm * k
    else:
        pd = d
    cv2.imwrite(os.path.join(a.out, 'pdepth.png'), (np.clip(pd, 0, 1) * 65535).astype(np.uint16))
    # small smooth 8-bit copies for the engine's meshes
    for nm, dd in (('depth8.png', d), ('pdepth8.png', pd)):
        sm = cv2.GaussianBlur(cv2.resize(dd.astype(np.float32), (w // 4, h // 4), interpolation=cv2.INTER_AREA), (0, 0), 1.5)
        cv2.imwrite(os.path.join(a.out, nm), (np.clip(sm, 0, 1) * 255).astype(np.uint8))
    # web copies: jpg for opaque layers keeps the bundle light
    cv2.imwrite(os.path.join(a.out, 'plate.jpg'), plate, [cv2.IMWRITE_JPEG_QUALITY, 93])
    cv2.imwrite(os.path.join(a.out, 'full.jpg'), bgr, [cv2.IMWRITE_JPEG_QUALITY, 93])
    info = {'w': w, 'h': h, 'char': None}
    ys, xs = np.where(alpha > 0.5)
    if len(xs) > 200:
        info['char'] = {'x0': int(xs.min()), 'x1': int(xs.max()), 'y0': int(ys.min()), 'y1': int(ys.max()),
                        'depth': float(np.median(d[alpha > 0.5])), 'cx': float(xs.mean() / w), 'cy': float(ys.mean() / h),
                        'face': None}
        faces = find_faces(bgr)
        info['faces'] = faces
        if faces: info['char']['face'] = faces[0][:2]
        elif (ys.max() - ys.min()) > 0.75 * h: info['char']['face'] = [float(xs.mean() / w), 0.4]
        if not faces: print(f'no face found in {a.image}: `face` and `facein` aim at a guess. If the shot needs the face, '
                            'aim it in cut.txt with {"at":[x,y]} (fractions of the picture).', flush=True)
    json.dump(info, open(os.path.join(a.out, 'layers.json'), 'w'), indent=1)
    print(json.dumps(info))

if __name__ == '__main__':
    main()
