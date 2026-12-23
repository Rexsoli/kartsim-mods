// Row-major 3x4 matrices, like the game's.
import { Matrix4 } from "three";
/** out = a * b */
export function times(out: Float64Array | number[], o: number, a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number): void {
  for (let r = 0; r < 3; r++) { const x = a[i + r * 4]!, y = a[i + r * 4 + 1]!, z = a[i + r * 4 + 2]!, w = a[i + r * 4 + 3]!; for (let c = 0; c < 4; c++) out[o + r * 4 + c] = x * b[j + c]! + y * b[j + 4 + c]! + z * b[j + 8 + c]! + (c === 3 ? w : 0); }
}
export function inverse(m: ArrayLike<number>): number[] { const e = new Matrix4().set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!, m[9]!, m[10]!, m[11]!, 0, 0, 0, 1).invert().elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; }
/** the turn of a movement as a vector (radians) */
export function turnVector(m: ArrayLike<number>, out: number[]): void { const c = Math.min(1, Math.max(-1, (m[0]! + m[5]! + m[10]! - 1) / 2)), a = Math.acos(c), s = a < 1e-5 ? .5 : a / (2 * Math.sin(a)); out[0] = (m[9]! - m[6]!) * s; out[1] = (m[2]! - m[8]!) * s; out[2] = (m[4]! - m[1]!) * s; }
