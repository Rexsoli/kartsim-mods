// The shape of her head, volume by volume. Every level section has a middle, a half width, a depth to the front and one to the back, each given as "metres of a ball of this size": a plain ball has the same number at every height.
// From the front the outline is the face line of Yixuan's black-and-white picture (1200 of its pixels = 1 metre); in three-quarter view and from the side the skin only curves outwards from the lower lid to the jaw: there is no separate cheek, so nothing goes in under the eyes.
import { clamp, deg, type V3 } from "./math.ts";
type List = readonly (readonly [height: number, value: number])[];
export const HEAD_LOW = .829, HEAD_HIGH = 1.72;
/** how much the lower face is pressed together: 0 = exactly the drawn face line; .145 = about 14 % shorter from the lower lid to the chin, with a rounder chin (Yixuan's choice of 2026-12-22, version B) */
export const SHORT = .145;
export const SHAPE = {
  // skull and lower jaw: half width and depth to the back; where a section is widest
  wide: [[.829, .2717], [.8623, .2979], [.904, .3342], [.954, .3661], [1.0165, .3726], [1.0957, .3578], [1.1957, .3612], [1.3207, .3833], [1.5503, .4297], [1.72, .4502]] as List,
  back: [[.829, .5787], [.8623, .5257], [.904, .4731], [.954, .44], [1.0165, .426], [1.0957, .43], [1.1957, .4321], [1.3207, .4273], [1.5503, .4412], [1.72, .4818]] as List,
  middle: [[.829, -.2386], [.8623, -.2807], [.904, -.2312], [.954, -.1311], [1.0165, -.0732], [1.0957, -.0464], [1.1957, -.0244], [1.3207, -.0152], [1.5503, -.0044], [1.72, .0152]] as List,
  // front of the face: depth, and how flat it is across (2 = round like a ball, more = flatter in front and fuller beside the mouth)
  front: [[.829, -.0112], [.8623, .1182], [.904, .2503], [.954, .3771], [1.0165, .4034], [1.0957, .3935], [1.1957, .3928], [1.3207, .3957], [1.5503, .4124], [1.72, .4369]] as List,
  flat: [[.829, 3.6], [.8665, 3.6], [.9207, 3.6], [.9957, 3.5], [1.0707, 3.75], [1.179, 3.4], [1.262, 2.9], [1.36, 2.25], [1.5, 1.97], [1.72, 1.95]] as List,
  // shallow forms on the front: x, height, width, reach up, reach down, how far ahead
  forms: [{ name: "nose ridge", x: 0, z: 1.094, w: .043, up: .075, down: .026, a: .0045 }, { name: "nose tip", x: 0, z: 1.0807, w: .021, up: .023, down: .013, a: .008 }],
};
/** natural cubic spline: no jumps in the curvature, so no bands in the shading */
function spline(P: [number, number][]): (t: number) => number {
  const n = P.length, x = P.map(p => p[0]), y = P.map(p => p[1]), a = new Array<number>(n).fill(0), u = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const q = (x[i]! - x[i - 1]!) / (x[i + 1]! - x[i - 1]!), p = q * a[i - 1]! + 2; a[i] = (q - 1) / p; u[i] = (6 * ((y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]!) - (y[i]! - y[i - 1]!) / (x[i]! - x[i - 1]!)) / (x[i + 1]! - x[i - 1]!) - q * u[i - 1]!) / p; }
  a[n - 1] = 0; for (let k = n - 2; k >= 0; k--) a[k] = a[k]! * a[k + 1]! + u[k]!;
  return t => { t = clamp(t, x[0]!, x[n - 1]!); let l = 0, h = n - 1; while (h - l > 1) { const m = (l + h) >> 1; if (x[m]! > t) h = m; else l = m; } const d = x[h]! - x[l]!, A = (x[h]! - t) / d, B = (t - x[l]!) / d; return A * y[l]! + B * y[h]! + ((A * A * A - A) * a[l]! + (B * B * B - B) * a[h]!) * d * d / 6; };
}
const H = HEAD_HIGH - HEAD_LOW;
/** t: the way along the outline from the chin (0) to the crown (1) */
const heightOf = (t: number): number => HEAD_LOW + H * (1 - Math.cos(Math.PI * t)) / 2, wayOf = (z: number): number => Math.acos(1 - 2 * clamp((z - HEAD_LOW) / H)) / Math.PI, over = (L: List) => spline(L.map(([z, v]) => [wayOf(z), v]));
const WIDE = over(SHAPE.wide), BACK = over(SHAPE.back), MIDDLE = over(SHAPE.middle), FRONT = over(SHAPE.front), FLAT = over(SHAPE.flat);
/** the skin at azimuth az (degrees: 0 = front, 90 = her left) and way t */
export function headAt(az: number, t: number): V3 {
  const a = deg(az), q = Math.sin(Math.PI * t), z = heightOf(t), s = Math.sin(a), k = Math.cos(a), ahead = k > 0, n = ahead ? 2 / FLAT(t) : 1, x = WIDE(t) * q * Math.sign(s) * Math.pow(Math.abs(s), n), r = Math.pow(Math.abs(k), n); let y = MIDDLE(t) + (ahead ? -FRONT(t) : BACK(t)) * q * r;
  if (ahead) for (const f of SHAPE.forms) y -= f.a * Math.exp(-(((Math.abs(x) - f.x) / f.w) ** 2) - (((z - f.z) / (z > f.z ? f.up : f.down)) ** 2));
  return [x, y, z];
}
/** the skin at azimuth az and height z */
export function skinAt(az: number, z: number): V3 { let lo = 0, hi = 1, p = headAt(az, wayOf(z)); for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; p = headAt(az, t); if (Math.abs(p[2] - z) < 1e-7) break; if (p[2] < z) lo = t; else hi = t; } return p; }

/** a shorter lower face. Everything between the chin and the lower lid is pressed together by `share`; what lies above comes down with it, so chin and neck stay in their place. down: a height of the head above -> its place on the shorter head; up: the way back; wide: the chin gets broader and rounder by this factor */
export function press(share = SHORT): { slope: (z: number) => number; down: (z: number) => number; up: (z: number) => number; wide: (z: number) => number } {
  const LID = 1.123, STEP = .002, STEPS = 700, ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, slope = (z: number): number => z < HEAD_LOW ? 1 : 1 - share * (1 - ease(LID - .035, LID + .045, z)), table = [HEAD_LOW];
  for (let i = 0; i < STEPS; i++) table.push(table[i]! + STEP * slope(HEAD_LOW + STEP * (i + .5)));
  const down = (z: number): number => { if (z <= HEAD_LOW) return z; const f = Math.min(STEPS - .001, (z - HEAD_LOW) / STEP), i = Math.floor(f); return table[i]! + (table[i + 1]! - table[i]!) * (f - i); };
  return { slope, down, up: z => { if (z <= HEAD_LOW) return z; let lo = 0, hi = STEPS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m]! > z) hi = m; else lo = m; } return HEAD_LOW + STEP * (lo + clamp((z - table[lo]!) / (table[hi]! - table[lo]!))); }, wide: z => share ? 1 + .10 * share / .145 * (1 - ease(.035, .19, z - HEAD_LOW)) : 1 };
}
