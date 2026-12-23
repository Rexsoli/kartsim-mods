// The head as a ruler: how far a place lies outside her skin. Made from the same formula as the head itself (tools/model/headshape.ts), in the model's rest position.
import { HEAD_HIGH, HEAD_LOW, press, skinAt } from "../model/headshape.ts";
const { down, up, wide } = press(), AXIS = -.12, LOW = down(HEAD_LOW + .008), HIGH = down(HEAD_HIGH - .005), ROWS = 48, STEPS = 144, RADIUS = new Float64Array(ROWS * STEPS);
for (let j = 0; j < ROWS; j++) {  // every height: the outline of the head as distances from an upright axis through its middle
  const z = up(LOW + (HIGH - LOW) * j / (ROWS - 1)), w = wide(z), ring = Array.from({ length: 721 }, (_, i) => { const p = skinAt(-180 + i / 2, z), x = p[0] * w; return [Math.atan2(x, AXIS - p[1]), Math.hypot(x, p[1] - AXIS)] as const; }).sort((a, b) => a[0] - b[0]);
  for (let i = 0, q = 0; i < STEPS; i++) { const a = (i / STEPS - .5) * 2 * Math.PI; while (q < 719 && ring[q + 1]![0] < a) q++; const [a0, r0] = ring[q]!, [a1, r1] = ring[q + 1]!; RADIUS[j * STEPS + i] = a1 > a0 ? r0 + (r1 - r0) * Math.min(1, Math.max(0, (a - a0) / (a1 - a0))) : r0; }
}
/** metres outside the skin, measured level and away from the axis; less than 0 = inside. Below the chin and above the crown there is no head */
export function outside(x: number, y: number, z: number): number {
  if (z < LOW || z > HIGH) return 1; const u = (Math.atan2(x, AXIS - y) / (2 * Math.PI) + .5) * STEPS, v = (z - LOW) / (HIGH - LOW) * (ROWS - 1), i = Math.floor(u), j = Math.min(ROWS - 2, Math.floor(v)), f = u - i, g = v - j, at = (a: number, b: number): number => RADIUS[b * STEPS + a % STEPS]!;
  return Math.hypot(x, y - AXIS) - ((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g);
}
/** the level direction away from the axis */
export const outwards = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y - AXIS) || 1; return [x / l, (y - AXIS) / l]; };
