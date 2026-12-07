// One shot: an illustrated frame turned into a small 3D set and filmed by a moving camera.
//
// The frame's layers (scripts/layers.py) become two meshes:
//   the set   (plate.jpg on pdepth8.png): every pixel pushed back to its own depth, so the camera sees real parallax
//   the cast  (char.png on depth8.png):   the cut-out characters at their own depth, in front of the set, gently alive
// At the start position the camera sees exactly the picture. Move it and the world turns in 3D.
//
// <Shot src="s07" t={t} dur={1.4} from={{}} to={{ z: .6 }} />            a push-in toward the character
// <Shot src="s12" t={t} dur={1.3} from={{ yaw: -6 }} to={{ yaw: 6 }} />  an orbit around the character
import { ThreeCanvas } from '@remotion/three';
import { useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useMemo, useState } from 'react';
import { continueRender, delayRender, staticFile, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { clamp, EASES, EaseName, lerp, noise } from './ease';

export type Cam = {
  z?: number;      // dolly forward (+) or back (-), in set units (the character stands about 6 to 12 away)
  x?: number;      // truck right (+) / left (-)
  y?: number;      // crane up (+) / down (-)
  yaw?: number;    // orbit around the character, degrees (+ = camera swings to the right)
  pitch?: number;  // orbit up (+) / down (-), degrees
  roll?: number;   // dutch tilt, degrees
  zoom?: number;   // lens zoom: 1 = as drawn, 1.3 = 30% tighter
  px?: number;     // pan the frame horizontally, fraction of the width (use with zoom to land on a face)
  py?: number;     // pan vertically, fraction of the height (+ = up)
  aim?: number;    // 0..1: how far the lens turns to centre the aim point (the face, or the Shot's at)
};
export type ShotProps = {
  src: string;               // folder in public/shots/
  t: number;                 // seconds since this shot started
  dur: number;               // shot length in seconds
  from?: Cam; to?: Cam;      // camera at the start and the end
  ease?: EaseName;           // inOut (default), out, quint, linear, expo
  drift?: number;            // handheld drift amount (0 = locked off, 1 = default, 2 = nervous)
  shake?: [number, number][];// [time, strength] hits: gunshots, slams, falls
  sway?: number;             // how much the character sways (0 still, 1 default, 3 big)
  breath?: number;           // breathing (0 still, 1 default)
  bob?: [number, number][];  // [time, height] hops: a laugh, a flinch, a step
  depth?: number;            // how deep the set feels (1 default, 0.5 flatter, 1.6 deeper)
  flash?: number[];          // seconds of a white-hot flash (muzzle, lightning)
  tint?: string;             // a colour wash over the shot, e.g. '#ff8a3c' for fire light
  tintAmt?: number;
  grade?: Grade;
  noChar?: boolean;          // the frame has no character layer
  castDepth?: number;        // 0 (default) = the cut-out is a flat card at its own depth; 0.3 = a little rounded
  who?: number;              // aim at this face instead of the biggest (0 = biggest, 1 = the next, from layers.json faces)
  at?: [number, number];     // aim point as [x, y] fractions of the picture (0,0 top left); default: the character's face
};
export type Grade = { sat?: number; contrast?: number; bright?: number; warm?: number; vignette?: number; grain?: number; lift?: number; pink?: number };
// lift: raises the shadows toward a soft indigo; pink: turns orange light toward peach-pink. Together they give the soft
// pastel look of the big hand-drawn story channels. Change GRADE here for every shot, or "grade" per shot in cut.txt.
export const GRADE: Required<Grade> = { sat: 0.9, contrast: 0.88, bright: 1.04, warm: 0.0, vignette: 0.16, grain: 0.02, lift: 0.14, pink: 1.0 };

type Layers = { w: number; h: number; faces?: number[][]; char: null | { cx: number; cy: number; depth: number; y0: number; y1: number; face?: [number, number] | null } };
const NEAR = 3.2, FAR = 70, FOV = 40;
const cache = new Map<string, Promise<any>>();
const loadTex = (url: string, srgb = true) => {
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; res(t);
  }, undefined, rej)));
  return cache.get(url)!;
};
const loadJson = (url: string) => { if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.json())); return cache.get(url)!; };

/** load a shot's layers once (shared by every frame) */
const useLayers = (src: string, noChar?: boolean) => {
  const [v, setV] = useState<any>(null);
  const [h] = useState(() => delayRender(`layers ${src}`, { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    const b = (f: string) => staticFile(`shots/${src}/${f}`);
    Promise.all([loadJson(b('layers.json')), loadTex(b('plate.jpg')), loadTex(b('pdepth8.png')),
      noChar ? null : loadTex(b('char.webp')), noChar ? null : loadTex(b('depth8.png'))])
      .then(([info, plate, pdepth, char, depth]) => { setV({ info, plate, pdepth, char, depth }); continueRender(h); })
      .catch((e) => { console.error(e); throw e; });
  }, [src]);
  return v as null | { info: Layers; plate: THREE.Texture; pdepth: THREE.Texture; char: THREE.Texture | null; depth: THREE.Texture | null };
};

const vert = `
uniform sampler2D dmap; uniform float tanH, aspect, invNear, invFar, flatK, mid, depthK;
uniform float sway, breath, foot, head, time, bobY;
varying vec2 vUv;
void main(){
  vec2 c = 1. - abs(1. - abs(uv));   // past the picture's edge: a mirror of the edge, not a streak
  vUv = c;
  float d = texture2D(dmap, c).r;
  d = mid + (d - mid) * depthK;
  d = mix(d, mid, flatK);
  float iz = invFar + clamp(d, 0., 1.) * (invNear - invFar);
  float Z = 1. / iz;
  vec3 p = vec3((uv.x - .5) * 2. * tanH * aspect * Z, (uv.y - .5) * 2. * tanH * Z, -Z);
  // the cast is alive: a sway that grows toward the head, a breath, a hop
  float k = clamp((uv.y - foot) / max(.001, head - foot), 0., 1.);
  p.x += sway * k * k * Z * .012;
  p.y += breath * k * Z * .004 + bobY * Z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const fragSet = `uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.); }`;
const fragCast = `uniform sampler2D map; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a < .02) discard; gl_FragColor = c; }`;

// a grid much wider than the picture: its outer ring mirrors the picture's edge, so cranes and shakes never show a border
const grid = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 260, 440);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, -0.35 + uv.getX(i) * 1.7, -0.3 + uv.getY(i) * 1.6);
  return g;
})();

// the cast always draws over the set (depthTest off): it is the layer in front, whatever the depth map says
const mkMat = (frag: string, map: THREE.Texture, dmap: THREE.Texture, transparent: boolean) => new THREE.ShaderMaterial({
  vertexShader: vert, fragmentShader: frag, transparent, depthWrite: !transparent, depthTest: !transparent, side: THREE.DoubleSide,
  uniforms: { map: { value: map }, dmap: { value: dmap }, tanH: { value: Math.tan((FOV / 2) * Math.PI / 180) }, aspect: { value: 9 / 16 },
    invNear: { value: 1 / NEAR }, invFar: { value: 1 / FAR }, flatK: { value: 0 }, mid: { value: .5 }, depthK: { value: 1 },
    sway: { value: 0 }, breath: { value: 0 }, foot: { value: 0 }, head: { value: 1 }, time: { value: 0 }, bobY: { value: 0 } },
});

const camAt = (c: Cam) => ({ z: c.z ?? 0, x: c.x ?? 0, y: c.y ?? 0, yaw: c.yaw ?? 0, pitch: c.pitch ?? 0, roll: c.roll ?? 0, zoom: c.zoom ?? 1, px: c.px ?? 0, py: c.py ?? 0, aim: c.aim ?? 0 });

const Stage: React.FC<ShotProps & { L: NonNullable<ReturnType<typeof useLayers>> }> = (p) => {
  const { L } = p;
  const { camera, gl, scene, size } = useThree();
  const info = L.info, ch = info.char;
  const mid = ch ? ch.depth : 0.5;
  const tanH = Math.tan((FOV / 2) * Math.PI / 180);
  const Zc = 1 / (1 / FAR + clamp(mid) * (1 / NEAR - 1 / FAR));
  const pivot = new THREE.Vector3(ch ? (ch.cx - .5) * 2 * tanH * (9 / 16) * Zc : 0, ch ? (.5 - ch.cy) * 2 * tanH * Zc : 0, -Zc);
  const set = useMemo(() => mkMat(fragSet, L.plate, L.pdepth, false), [L]);
  const cast = useMemo(() => (L.char && L.depth ? mkMat(fragCast, L.char, L.depth, true) : null), [L]);
  const post = useMemo(() => makePost(), []);
  useEffect(() => () => { set.dispose(); cast?.dispose(); post.dispose(); }, [set, cast, post]);

  useFrame(() => {
    const k = clamp(p.t / Math.max(0.01, p.dur));
    const e = EASES[p.ease || 'inOut'](k);
    const a = camAt(p.from || {}), b = camAt(p.to || {});
    const c = Object.fromEntries(Object.keys(a).map((n) => [n, lerp((a as any)[n], (b as any)[n], e)])) as ReturnType<typeof camAt>;
    // handheld drift and hits
    const dr = (p.drift ?? 1) * 0.6;
    let sx = noise(p.t * .9, 1) * dr * .04, sy = noise(p.t * .8, 2) * dr * .03, sr = noise(p.t * .7, 3) * dr * .15;
    let hit = 0;
    for (const [ht, s] of p.shake || []) { const u = p.t - ht; if (u >= 0 && u < .5) { const f = s * Math.exp(-u * 9); hit = Math.max(hit, f); sx += Math.sin(u * 90) * f * .09; sy += Math.cos(u * 77) * f * .07; sr += Math.sin(u * 60) * f * 1.0; } }
    const cam = camera as THREE.PerspectiveCamera;
    // orbit around the character, then dolly along the view, truck and crane
    const pos = new THREE.Vector3(0, 0, 0).sub(pivot);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-c.pitch * Math.PI / 180, c.yaw * Math.PI / 180, 0, 'YXZ'));
    pos.applyQuaternion(q).add(pivot);
    cam.position.copy(pos);
    cam.quaternion.copy(q);
    cam.translateZ(-c.z); cam.translateX(c.x + sx); cam.translateY(c.y + sy);
    cam.rotateZ((c.roll + sr) * Math.PI / 180);
    const base = 0.9; // a little tighter than drawn, so edges stay inside the frame
    // an aimed close-up never zooms past the point where the face fills about 60% of the width
    const fw = (p.who !== undefined && info.faces?.[p.who]?.[2]) || info.faces?.[0]?.[2] || (ch && ch.y1 - ch.y0 > .75 * info.h ? .6 : .2);
    const zCap = c.aim > 0 && !p.at ? Math.max(1.12, .54 / fw) : 99;
    const zoomNow = Math.min(c.zoom, zCap) * (1 + hit * .05);   // a shake crops in a touch, so the frame edge never shows
    cam.fov = 2 * Math.atan(tanH * base / zoomNow) * 180 / Math.PI;
    cam.aspect = size.width / size.height; cam.near = 0.5; cam.far = 400;
    // pan the lens (shift) without moving the camera: lands a close-up on a face
    cam.updateProjectionMatrix();
    // aim: slide the lens so the aim point sits in the centre, never past the picture's edge
    const [au, av] = p.at || (p.who !== undefined && info.faces?.[p.who] ? info.faces[p.who] : null) || ch?.face || (ch ? [ch.cx, (ch.y0 + (ch.y1 - ch.y0) * .13) / info.h] : [.5, .5]);
    const lim = Math.max(0, .5 - base / (2 * zoomNow));
    const uc = .5 + clamp(au - .5, -lim, lim), vc = .5 + clamp(av - .5, -lim, lim);
    const ax = (uc - .5) * zoomNow / base, ay = (.5 - vc) * zoomNow / base;
    cam.projectionMatrix.elements[8] = (c.px + ax * c.aim) * 2;   // + pans right
    cam.projectionMatrix.elements[9] = (c.py + ay * c.aim) * 2;   // + pans up
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // the cast lives
    const foot = ch ? 1 - ch.y1 / info.h : 0, head = ch ? 1 - ch.y0 / info.h : 1;
    let bob = 0; for (const [ht, hh] of p.bob || []) { const u = (p.t - ht) / .35; if (u > 0 && u < 1) bob += Math.sin(u * Math.PI) * hh * .02; }
    for (const m of [set, cast]) { if (!m) continue; const u = m.uniforms; u.mid.value = mid; u.depthK.value = p.depth ?? 1; u.time.value = p.t; }
    if (cast) {
      const u = cast.uniforms; u.flatK.value = p.castDepth === undefined ? 1 : 1 - p.castDepth; u.foot.value = foot; u.head.value = head;
      u.sway.value = (p.sway ?? 1) * (Math.sin(p.t * 1.7) * .6 + Math.sin(p.t * 2.9 + 1) * .4);
      u.breath.value = (p.breath ?? 1) * Math.sin(p.t * 2.4); u.bobY.value = bob;
    }
    // render: the scene, then the grade
    const W = Math.round(size.width * gl.getPixelRatio()), H = Math.round(size.height * gl.getPixelRatio());
    post.size(W, H);
    gl.setRenderTarget(post.rt); gl.setClearColor('#000', 1); gl.clear(); gl.render(scene, cam);
    let fl = 0; for (const f of p.flash || []) { const u = p.t - f; if (u >= 0 && u < .25) fl = Math.max(fl, Math.exp(-u * 14)); }
    post.draw(gl, { ...GRADE, ...(p.grade || {}) }, p.t, fl, p.tint || '#000000', p.tint ? (p.tintAmt ?? .25) : 0);
  }, 1);

  return <>
    <mesh geometry={grid} material={set} frustumCulled={false} />
    {cast && <mesh geometry={grid} material={cast} frustumCulled={false} renderOrder={2} />}
  </>;
};

// the finishing pass: saturation, contrast, warm highlights and cool shadows, flash, tint, vignette and fine film grain
function makePost() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.UnsignedByteType });
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 res; uniform float sat, contrast, bright, warm, vignette, grain, time, flash, tintAmt, lift, pink; uniform vec3 tint;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tex, vUv).rgb * bright;
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, sat);
        c = (c - .5) * contrast + .5;
        float wm = smoothstep(.05, .45, c.r - c.b);
        c += pink * wm * vec3(-.02, -.075, .085);
        c *= vec3(1., 1. - .02 * pink, 1. + .03 * pink);
        c = mix(c, vec3(.2, .21, .38), lift * (1. - smoothstep(0., .6, l)));
        c += warm * (vec3(.06, .025, -.03) * smoothstep(.4, 1., l) + vec3(-.02, 0., .045) * (1. - smoothstep(0., .45, l)));
        c = mix(c, c * (1. - tintAmt) + tint * tintAmt * (.5 + l), tintAmt > 0. ? 1. : 0.);
        c += flash * vec3(1., .93, .78) * .85;
        vec2 v = vUv - .5; v.x *= res.x / res.y;
        c *= 1. - vignette * smoothstep(.3, .95, length(v) * 1.1);
        c += (h(vUv * res + fract(time * 24.) * 91.) - .5) * grain;
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
      }`,
    uniforms: { tex: { value: rt.texture }, res: { value: new THREE.Vector2(4, 4) }, sat: { value: 1 }, contrast: { value: 1 }, bright: { value: 1 }, warm: { value: 0 },
      vignette: { value: 0 }, grain: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, tint: { value: new THREE.Color() }, tintAmt: { value: 0 }, lift: { value: 0 }, pink: { value: 0 } },
    depthTest: false, depthWrite: false,
  });
  const qs = new THREE.Scene(); qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    rt,
    size(W: number, H: number) { if (rt.width !== W || rt.height !== H) { rt.setSize(W, H); mat.uniforms.res.value.set(W, H); } },
    draw(gl: THREE.WebGLRenderer, g: Required<Grade>, t: number, flash: number, tint: string, tintAmt: number) {
      const u = mat.uniforms; u.sat.value = g.sat; u.contrast.value = g.contrast; u.bright.value = g.bright; u.warm.value = g.warm;
      u.vignette.value = g.vignette; u.grain.value = g.grain; u.time.value = t; u.flash.value = flash; u.tint.value.set(tint); u.tintAmt.value = tintAmt; u.lift.value = g.lift; u.pink.value = g.pink;
      gl.setRenderTarget(null); gl.render(qs, qc);
    },
    dispose() { rt.dispose(); mat.dispose(); },
  };
}

export const Shot: React.FC<ShotProps> = (p) => {
  const { width, height } = useVideoConfig();
  const L = useLayers(p.src, p.noChar);
  return <ThreeCanvas width={width} height={height} linear flat gl={{ antialias: true, preserveDrawingBuffer: true }}
    camera={{ fov: FOV, near: 0.5, far: 400, position: [0, 0, 0] }} style={{ background: '#000' }}>
    {L && <Stage {...p} L={L} />}
  </ThreeCanvas>;
};
