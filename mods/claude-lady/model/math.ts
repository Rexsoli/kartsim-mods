// Small vector and curve helpers. Space: the rider's model space in metres, x = her left, y = back (the face looks to -y), z = up.
export type V3 = [number, number, number];
export type Curve = (t: number) => number;
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x));
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const PI = Math.PI, TAU = Math.PI * 2, deg = (d: number): number => d * Math.PI / 180;
/** v turned around the unit axis k */
export const turn = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
/** smooth curve through [t, value] points without overshoot (monotone cubic) */
export function curve(...keys: [number, number][]): Curve {
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[1]); if (n === 1) return () => y[0]!;
  const d = Array.from({ length: n - 1 }, (_, i) => (y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]!)), m = y.map((_, i) => i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2);
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i]! / d[i]!, b = m[i + 1]! / d[i]!, s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]!; m[i + 1] = k * b * d[i]!; } }
  return t => { if (t <= x[0]!) return y[0]!; if (t >= x[n - 1]!) return y[n - 1]!; let i = 0; while (t > x[i + 1]!) i++; const h = x[i + 1]! - x[i]!, u = (t - x[i]!) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y[i]! + (u3 - 2 * u2 + u) * h * m[i]! + (-2 * u3 + 3 * u2) * y[i + 1]! + (u3 - u2) * h * m[i + 1]!; };
}
/** centripetal Catmull-Rom through the points, walked at constant speed: at(0) = first, at(1) = last */
export function path(points: V3[]): { at(t: number): V3; length: number } {
  const p = [sub(mul(points[0]!, 2), points[1]!), ...points, sub(mul(points.at(-1)!, 2), points.at(-2)!)], table: { s: number; q: V3 }[] = []; let s = 0, last: V3 | undefined;
  for (let i = 1; i < p.length - 2; i++) { const [a, b, c, d] = [p[i - 1]!, p[i]!, p[i + 1]!, p[i + 2]!], t0 = 0, t1 = t0 + Math.sqrt(len(sub(b, a))) + 1e-9, t2 = t1 + Math.sqrt(len(sub(c, b))) + 1e-9, t3 = t2 + Math.sqrt(len(sub(d, c))) + 1e-9, steps = 24;
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) { const t = mix(t1, t2, k / steps), A1 = mix3(a, b, (t - t0) / (t1 - t0)), A2 = mix3(b, c, (t - t1) / (t2 - t1)), A3 = mix3(c, d, (t - t2) / (t3 - t2)), B1 = mix3(A1, A2, (t - t0) / (t2 - t0)), B2 = mix3(A2, A3, (t - t1) / (t3 - t1)), q = mix3(B1, B2, (t - t1) / (t2 - t1)); if (last) s += len(sub(q, last)); table.push({ s, q }); last = q; } }
  return { length: s, at(t) { const w = clamp(t) * s; let lo = 0, hi = table.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m]!.s <= w) lo = m; else hi = m; } const a = table[lo]!, b = table[hi]!; return mix3(a.q, b.q, b.s > a.s ? (w - a.s) / (b.s - a.s) : 0); } };
}
/** repeatable random numbers */
export function random(seed: number): { (): number; range(a: number, b: number): number; pick<T>(list: T[]): T } {
  let s = (seed * 2654435761) >>> 0 || 1; const next = (): number => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; for (let i = 0; i < 8; i++) next();
  return Object.assign(next, { range: (a: number, b: number) => a + (b - a) * next(), pick: <T,>(list: T[]): T => list[Math.floor(next() * list.length)]! });
}
