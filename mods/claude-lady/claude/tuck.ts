// The dress on a four-wheeled kart: the wide skirt would hang out over the sides and under the body of the car, so its lower part is gathered towards the legs and lifted. Motorcycles and the standing pose keep the skirt as it is made.
import type { RiderData } from "./format.ts";
/** the parts of the model that are the skirt (everything else is not moved) */
const SKIRT = new Set(["petticoat", "frill", "satin", "trim"]);
const s = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export interface Tuck { top: number; bottom: number; narrow: number; lift: number }
/** from z = top (the skirt starts to gather) down to z = bottom (fully gathered): its width becomes `narrow` times, and it is lifted by `lift` metres */
export const TUCK: Tuck = { top: .46, bottom: .18, narrow: .50, lift: .10 };
/** a gathered copy of the positions; the original is kept */
export function tucked(data: RiderData, o: Tuck = TUCK): Float32Array {
  const out = Float32Array.from(data.position);
  for (const g of data.groups) if (SKIRT.has(g.name)) for (let v = g.start; v < g.start + g.count; v++) {
    const z = out[v * 3 + 2]!, t = s(o.top, o.bottom, z); if (t <= 0) continue;
    const k = 1 - (1 - o.narrow) * t; out[v * 3] = out[v * 3]! * k; out[v * 3 + 1] = out[v * 3 + 1]! * k; out[v * 3 + 2] = z + o.lift * t;
  }
  return out;
}
/** the skirt on a motorcycle while she celebrates: it hangs closer to the legs instead of spreading to both sides of the front. k: 0 = as made, 1 = gathered. Written into `out` (same length as data.position). */
export const TUCK_BIKE: Tuck = { top: .46, bottom: .15, narrow: .4, lift: 0 };
export function tuckInto(out: Float32Array, data: RiderData, o: Tuck, k: number): void {
  out.set(data.position); if (k <= 0) return;
  for (const g of data.groups) if (SKIRT.has(g.name)) for (let v = g.start; v < g.start + g.count; v++) {
    const z = out[v * 3 + 2]!, t = s(o.top, o.bottom, z) * k; if (t <= 0) continue;
    const w = 1 - (1 - o.narrow) * t; out[v * 3] = out[v * 3]! * w; out[v * 3 + 1] = out[v * 3 + 1]! * w; out[v * 3 + 2] = z + o.lift * t;
  }
}
