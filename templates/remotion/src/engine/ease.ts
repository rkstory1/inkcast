// Small math helpers shared by the engine.
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeIn = (x: number) => x * x * x;
export const quint = (x: number) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2);
export const expoOut = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const linear = (x: number) => x;
export const EASES = { inOut: easeInOut, out: easeOut, in: easeIn, quint, expo: expoOut, linear } as const;
export type EaseName = keyof typeof EASES;
/** smooth seeded noise in -1..1 (for handheld drift and shake) */
export const noise = (t: number, seed = 0) => {
  const f = (x: number) => Math.sin(x * 1.37 + seed * 12.9) * 0.5 + Math.sin(x * 2.71 + seed * 4.1) * 0.3 + Math.sin(x * 5.13 + seed * 7.7) * 0.2;
  return f(t);
};
