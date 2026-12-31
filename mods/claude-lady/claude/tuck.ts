// The dress on a four-wheeled kart: the wide skirt would hang out over the sides and under the body of the car, so its lower part is gathered towards the legs and lifted. Motorcycles and the standing pose keep the skirt as it is made.
import type { RiderData } from "./format.ts";
/** the parts of the model that are the skirt (everything else is not moved) */
const SKIRT = new Set(["petticoat", "frill", "satin", "trim", "coatskirt", "pocket", "loop", "button"]);
const s = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export interface Tuck { top: number; bottom: number; narrow: number; lift: number; /** the part behind her (y > 0): its own narrowing, and how far it is pushed further back (the long coat spreads over the seat) */ narrowBack?: number; push?: number; backLift?: number; /** the riding hem (part "ridetail") is drawn only where this is set; elsewhere it is folded away inside the body. flat: the hanging back of the coat is flattened against the waist */ ride?: boolean; flat?: boolean }
/** from z = top (the skirt starts to gather) down to z = bottom (fully gathered): its width becomes `narrow` times, and it is lifted by `lift` metres */
export const TUCK: Tuck = { top: .46, bottom: .18, narrow: .50, lift: .10 };
/** the model's positions as they were made. The mesh draws straight from data.position, so every tuck written into the mesh also changes data.position; the first time a model comes here it is still untouched, and this copy is the one every later tuck starts from (otherwise a skirt gathered for the bike is gathered again when she stands) */
const MADE = new WeakMap<object, Float32Array>();
export const made = (data: RiderData): Float32Array => { let m = MADE.get(data); if (!m) { m = Float32Array.from(data.position); MADE.set(data, m); } return m; };
/** a gathered copy of the positions; the original is kept */
export function tucked(data: RiderData, o: Tuck = TUCK): Float32Array {
  const out = Float32Array.from(made(data));
  for (const g of data.groups) if (g.name === "ridetail" && !o.ride) for (let v = g.start; v < g.start + g.count; v++) { out[v * 3] = 0; out[v * 3 + 1] = 0; out[v * 3 + 2] = .5; }
  for (const g of data.groups) if (SKIRT.has(g.name)) for (let v = g.start; v < g.start + g.count; v++) {
    const z = out[v * 3 + 2]!, t = s(o.top, o.bottom, z); if (t <= 0) continue;
    if (o.flat && out[v * 3 + 1]! > -.04) { out[v * 3 + 1] = out[v * 3 + 1]! * (1 - .7 * t); out[v * 3 + 2] = z + (o.top - z) * t; continue; }
    const k = 1 - (1 - o.narrow) * t, y = out[v * 3 + 1]!; out[v * 3] = out[v * 3]! * k; out[v * 3 + 1] = y < 0 ? y * k : y * (1 - (1 - (o.narrowBack ?? o.narrow)) * t) + (o.push ?? 0) * t; out[v * 3 + 2] = z + (y > 0 ? (o.backLift ?? o.lift) : o.lift) * t;
  }
  return out;
}
/** the skirt on a motorcycle while she celebrates: it hangs closer to the legs instead of spreading to both sides of the front. k: 0 = as made, 1 = gathered. Written into `out` (same length as data.position). */
export const TUCK_BIKE: Tuck = { top: .46, bottom: .15, narrow: .4, lift: 0 };
export function tuckInto(out: Float32Array, data: RiderData, o: Tuck, k: number): void {
  out.set(made(data)); if (k <= 0) return;
  for (const g of data.groups) if (SKIRT.has(g.name)) for (let v = g.start; v < g.start + g.count; v++) {
    const z = out[v * 3 + 2]!, t = s(o.top, o.bottom, z) * k; if (t <= 0) continue;
    const w = 1 - (1 - o.narrow) * t; out[v * 3] = out[v * 3]! * w; out[v * 3 + 1] = out[v * 3 + 1]! * w; out[v * 3 + 2] = z + o.lift * t;
  }
}

/** the captain's long coat: a little gathered in a kart, much more on the motorcycle (the hem would go through the bodywork) */
export const COAT_CAR: Tuck = { top: .46, bottom: .20, narrow: .78, lift: .04, ride: false }, COAT_BIKE: Tuck = { top: .46, bottom: .20, narrow: .50, lift: .10, narrowBack: 1.0, push: .30, backLift: .42, ride: true, flat: true };
/** standing on the ground: the coat keeps its full shape (the same as the workshop pictures); only the riding hem is folded away */
export const COAT_STAND: Tuck = { top: .46, bottom: .20, narrow: 1, lift: 0, ride: false };
