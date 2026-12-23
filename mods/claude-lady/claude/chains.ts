// Hair, bow tails and ear pendants move with the air and the turns of the kart. Every added joint has a turn against its rest direction that a damped spring pulls to a target.
// Only pictures depend on this: it reads where the rider is drawn and the time of the picture, and gives nothing back. Same pictures at the same times = same hair.
import type { Matrix4 } from "three";
import type { RiderData } from "./format.ts";
import { outside, outwards } from "./head-ruler.ts";
interface Way { spring: [first: number, last: number]; ease: number; share: number[]; level: number; lag: number; slip: number; droop: number; rise: number; follow: number; back: number; flutter: [side: number, up: number]; limit: number; thick?: [first: number, last: number]; most?: [joint: number, all: number] }
const WAYS: Record<string, Way> = {
  // spring strength, damping, how the joints share a turn, how much stays level when the head nods, and of that how much when it looks aside, inertia, following the slip angle, sinking at rest, lifting in a fall, pushed back by the air, waves, largest turn, how far the hair or cloth reaches below its joints, how far the kart may lift one joint and all of them (radians)
  hair: { spring: [150, 62], ease: .46, share: [.30, .24, .20, .15, .11], level: .80, follow: .40, lag: .010, slip: .62, droop: -.24, rise: .12, back: 0, flutter: [.038, .050], limit: .62, thick: [.30, .22], most: [.50, 1.2] },
  side: { spring: [170, 110], ease: .55, share: [.6, .4], level: .45, follow: .5, lag: .008, slip: .20, droop: 0, rise: .15, back: .10, flutter: [.030, .030], limit: .35 },
  tail: { spring: [120, 55], ease: .40, share: [.34, .26, .22, .18], level: 1.1, follow: .3, lag: .009, slip: .38, droop: 0, rise: .20, back: 0, flutter: [.060, .085], limit: .40, thick: [.045, .035], most: [.95, 1.9] },
  tuft: { spring: [150, 90], ease: .22, share: [.52, .28, .20], level: .10, lag: .006, slip: .10, droop: 0, rise: 0, follow: .3, back: .03, flutter: [.028, .034], limit: .24 },
  pendant: { spring: [120, 120], ease: .16, share: [1], level: 1, follow: 0, lag: .010, slip: 0, droop: 0, rise: 0, back: .26, flutter: [.02, .03], limit: .42 },
};
const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x, smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** turn vector -> 3x3, row by row */
export function rotation(x: number, y: number, z: number, out: Float64Array, o: number): void { const a = Math.hypot(x, y, z), s = a < 1e-6 ? 1 : Math.sin(a) / a, c = a < 1e-6 ? .5 : (1 - Math.cos(a)) / (a * a), k = Math.cos(a); out[o] = k + c * x * x; out[o + 1] = c * x * y - s * z; out[o + 2] = c * x * z + s * y; out[o + 3] = c * x * y + s * z; out[o + 4] = k + c * y * y; out[o + 5] = c * y * z - s * x; out[o + 6] = c * x * z - s * y; out[o + 7] = c * y * z + s * x; out[o + 8] = k + c * z * z; }
/** what hangs beside the face: its joints (one or two), and its points, seven numbers each: place at rest, share of the head and of the joints, room to keep to the skin */
interface Hanging { joints: number[]; points: Float64Array }
const ROOM = .010;
export class Strands {
  readonly turns: Float64Array; private readonly at: Float64Array; private readonly speed: Float64Array; private readonly way: (Way & { side: number })[]; private time = NaN; private p = [0, 0, 0]; private v = [0, 0, 0]; private vs = [0, 0, 0]; private as = [0, 0, 0]; private fresh = 0; private dt = 0; private readonly lift: Float64Array; private readonly D = new Float64Array(12); private readonly r = new Float64Array(9); private readonly hanging: Hanging[];
  constructor(private readonly data: RiderData, private readonly first: number) { const n = data.bones.length; this.turns = new Float64Array(n * 9); this.at = new Float64Array(n * 3); this.speed = new Float64Array(n * 3); this.lift = new Float64Array(n); this.way = data.chains.map((c, i) => ({ ...WAYS[/^[a-z]+/.exec(c.name)![0]]!, side: i * .7 })); this.hanging = this.beside(); this.reset(); }
  reset(): void { this.time = NaN; this.at.fill(0); this.speed.fill(0); this.lift.fill(0); this.fresh = 0; for (let i = 0; i < this.data.bones.length; i++) rotation(0, 0, 0, this.turns, i * 9); }
  /** time in ms; world: where the model is drawn; head, chest: how far they have turned since the rest position, as turn vectors in the model's axes */
  step(time: number, world: Matrix4, head: ArrayLike<number>, chest: ArrayLike<number> = [0, 0, 0]): void {
    const e = world.elements, here = [e[12]!, e[13]!, e[14]!], size = Math.hypot(e[0]!, e[1]!, e[2]!) || 1, dt = (time - this.time) / 1000, jump = Math.hypot(here[0]! - this.p[0]!, here[1]! - this.p[1]!, here[2]! - this.p[2]!);
    if (!(dt >= 0) || dt > .5 || jump > 9) { this.reset(); this.time = time; this.dt = 0; this.p = here; this.v = [0, 0, 0]; this.vs = [0, 0, 0]; this.as = [0, 0, 0]; this.solve(0, head, chest, true, 0); return; }
    this.dt = dt; if (dt === 0) return; this.time = time; this.fresh++; const local = (x: number[]): number[] => [0, 1, 2].map(k => (e[k * 4]! * x[0]! + e[k * 4 + 1]! * x[1]! + e[k * 4 + 2]! * x[2]!) / size);
    const v = [0, 1, 2].map(k => (here[k]! - this.p[k]!) / dt), a = v.map((x, k) => this.fresh < 3 ? 0 : clamp((x - this.v[k]!) / dt, -90, 90)), kv = 1 - Math.exp(-dt / .07), ka = 1 - Math.exp(-dt / .06), lv = local(v), la = local(a); if (this.fresh === 1) this.vs = lv; for (let k = 0; k < 3; k++) { this.vs[k]! += (lv[k]! - this.vs[k]!) * kv; this.as[k]! += (la[k]! - this.as[k]!) * ka; } this.v = v; this.p = here; this.solve(dt, head, chest, this.fresh === 1, time / 1000);
  }
  private beside(): Hanging[] {
    const { position: P, bone, weight } = this.data; return this.data.chains.filter(c => /^(side|pendant)/.test(c.name)).map(c => { const points: number[] = [];
      for (let i = 0; i < this.data.count; i++) { const share = [0, 0, 0]; let own = 0; for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k]! / 255, j = c.bones.indexOf(bone[i * 4 + k]!); if (j >= 0) { share[j + 1]! += w; own += w; } else share[0]! += w; } if (own < .15) continue;
        const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, room = outside(x, y, z); if (room > .003 && room < .14) points.push(x, y, z, share[0]!, share[1]!, share[2]!, Math.min(room, ROOM)); }
      return { joints: c.bones.map(b => b - this.first), points: new Float64Array(points) }; });
  }
  /** Keeps the side locks and the pendants outside the head: joint by joint, each turns away from it just far enough for the point that needs it most. */
  private aside(): void {
    const T = this.turns, r = this.r, bones = this.data.bones; for (const h of this.hanging) { const P = h.points, a = h.joints[0]! * 9, b = (h.joints[1] ?? h.joints[0]!) * 9, two = h.joints.length > 1, A = bones[h.joints[0]!]!.head, B = bones[h.joints[1] ?? h.joints[0]!]!.head;
      for (let round = 0; round < 3; round++) { let still = true; for (let k = 0; k < h.joints.length; k++) {
        const q = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = T[a + i * 3]! * T[b + j]! + T[a + i * 3 + 1]! * T[b + 3 + j]! + T[a + i * 3 + 2]! * T[b + 6 + j]!;
        const ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], bx = A[0] + T[a]! * ex + T[a + 1]! * ey + T[a + 2]! * ez, by = A[1] + T[a + 3]! * ex + T[a + 4]! * ey + T[a + 5]! * ez, bz = A[2] + T[a + 6]! * ex + T[a + 7]! * ey + T[a + 8]! * ez, jx = k ? bx : A[0], jy = k ? by : A[1], jz = k ? bz : A[2]; let most = 0, ux = 0, uy = 0, uz = 0;
        for (let o = 0; o < P.length; o += 7) { const w1 = P[o + 4]!, w2 = P[o + 5]!; if (two && (k ? w2 <= w1 : w2 > w1)) continue; const x = P[o]!, y = P[o + 1]!, z = P[o + 2]!, w0 = P[o + 3]!, cx = x - A[0], cy = y - A[1], cz = z - A[2], dx = x - B[0], dy = y - B[1], dz = z - B[2];
          const px = w0 * x + w1 * (A[0] + T[a]! * cx + T[a + 1]! * cy + T[a + 2]! * cz) + w2 * (bx + q[0]! * dx + q[1]! * dy + q[2]! * dz), py = w0 * y + w1 * (A[1] + T[a + 3]! * cx + T[a + 4]! * cy + T[a + 5]! * cz) + w2 * (by + q[3]! * dx + q[4]! * dy + q[5]! * dz), pz = w0 * z + w1 * (A[2] + T[a + 6]! * cx + T[a + 7]! * cy + T[a + 8]! * cz) + w2 * (bz + q[6]! * dx + q[7]! * dy + q[8]! * dz);
          const need = P[o + 6]! - outside(px, py, pz); if (need < 2e-4) continue; const [nx, ny] = outwards(px, py), lx = px - jx, ly = py - jy, lz = pz - jz, vx = -lz * ny, vy = lz * nx, vz = lx * ny - ly * nx, arm = Math.hypot(vx, vy, vz); if (arm < .045) continue; const turn = need / arm / (w1 + w2); if (turn > most) { most = turn; ux = vx / arm; uy = vy / arm; uz = vz / arm; } }
        if (!most) continue; still = false; most = Math.min(most, .30); if (k) [ux, uy, uz] = [T[a]! * ux + T[a + 3]! * uy + T[a + 6]! * uz, T[a + 1]! * ux + T[a + 4]! * uy + T[a + 7]! * uz, T[a + 2]! * ux + T[a + 5]! * uy + T[a + 8]! * uz]; rotation(ux * most, uy * most, uz * most, r, 0);
        const o = k ? b : a, t = T.slice(o, o + 9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) T[o + i * 3 + j] = r[i * 3]! * t[j]! + r[i * 3 + 1]! * t[3 + j]! + r[i * 3 + 2]! * t[6 + j]!; } if (still) break; } }
  }
  /** Lifts the strands off the kart: joint by joint, wherever the end of a piece would be lower than the surface there plus the thickness of what hangs on it. Neighbours are lifted together, and no lift comes at once. */
  settle(look: { since(i: number, out: Float64Array): void }, floor: { at(x: number, y: number): number }): void {
    const soft = this.fresh ? 1 - Math.exp(-this.dt / .09) : 1, chains = this.data.chains, wish = chains.map(c => WAYS[/^[a-z]+/.exec(c.name)![0]]!.thick ? this.walk(c, look, floor) : null);
    chains.forEach((c, i) => { const own = wish[i]; if (!own) return; const kin = (j: number): number[] => chains[j]?.name.slice(0, 4) === c.name.slice(0, 4) && wish[j] && c.name.startsWith("hair") ? wish[j]! : own, a = kin(i - 1), b = kin(i + 1); this.walk(c, look, floor, own.map((x, k) => { const o = c.bones[k]! - this.first; return this.lift[o]! += ((a[k]! + 2 * x + b[k]!) / 4 - this.lift[o]!) * soft; })); });
  }
  /** follows one chain from the head outwards. Without `lifts`: how much every joint should rise (nothing is changed); with them: turns the joints by that much */
  private walk(c: RiderData["chains"][number], look: { since(i: number, out: Float64Array): void }, floor: { at(x: number, y: number): number }, lifts?: number[]): number[] {
    const D = this.D, r = this.r, way = WAYS[/^[a-z]+/.exec(c.name)![0]]!, n = c.bones.length, out: number[] = []; let left = way.most![1]; look.since(this.data.bones[c.bones[0]! - this.first]!.parent, D);
    for (let k = 0; k < n; k++) { const b = c.bones[k]! - this.first, o = b * 9, h = this.data.bones[b]!.head, end = k + 1 < n ? this.data.bones[c.bones[k + 1]! - this.first]!.head : c.tip, sx = end[0] - h[0], sy = end[1] - h[1], sz = end[2] - h[2]; let t = this.turns.slice(o, o + 9), q: number[] = [];
      const turn = (): void => { q = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) q.push(D[i * 4]! * t[j]! + D[i * 4 + 1]! * t[3 + j]! + D[i * 4 + 2]! * t[6 + j]!); }; turn();
      const px = D[0]! * h[0] + D[1]! * h[1] + D[2]! * h[2] + D[3]!, py = D[4]! * h[0] + D[5]! * h[1] + D[6]! * h[2] + D[7]!, pz = D[8]! * h[0] + D[9]! * h[1] + D[10]! * h[2] + D[11]!, dx = q[0]! * sx + q[1]! * sy + q[2]! * sz, dy = q[3]! * sx + q[4]! * sy + q[5]! * sz, dz = q[6]! * sx + q[7]! * sy + q[8]! * sz, L = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dy); let a = lifts?.[k] ?? 0;
      if (!lifts) { const thick = way.thick![0] + (way.thick![1] - way.thick![0]) * (n > 1 ? k / (n - 1) : 0), need = Math.max(floor.at(px + dx, py + dy), floor.at(px + dx * .5, py + dy * .5)) + thick - (pz + dz); if (need > 0) a = clamp(Math.asin(clamp((dz + need) / L, -.98, .93)) - Math.asin(clamp(dz / L, -1, 1)), 0, Math.min(way.most![0], left)); left -= a; }
      if (a > 1e-4 && flat > 1e-4) { const ux = dy / flat, uy = -dx / flat; rotation((D[0]! * ux + D[4]! * uy) * a, (D[1]! * ux + D[5]! * uy) * a, (D[2]! * ux + D[6]! * uy) * a, r, 0); const w = new Float64Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) w[i * 3 + j] = r[i * 3]! * t[j]! + r[i * 3 + 1]! * t[3 + j]! + r[i * 3 + 2]! * t[6 + j]!; t = w; turn(); if (lifts) this.turns.set(t, o); }
      out.push(a); D[0] = q[0]!; D[1] = q[1]!; D[2] = q[2]!; D[4] = q[3]!; D[5] = q[4]!; D[6] = q[5]!; D[8] = q[6]!; D[9] = q[7]!; D[10] = q[8]!; D[3] = px - (q[0]! * h[0] + q[1]! * h[1] + q[2]! * h[2]); D[7] = py - (q[3]! * h[0] + q[4]! * h[1] + q[5]! * h[2]); D[11] = pz - (q[6]! * h[0] + q[7]! * h[1] + q[8]! * h[2]); }
    return out;
  }
  private solve(dt: number, skull: ArrayLike<number>, chest: ArrayLike<number>, snap: boolean, t: number): void {
    const [vx, vy, vz] = this.vs as [number, number, number], [ax, ay, az] = this.as as [number, number, number], go = Math.hypot(vx, vy), fast = smooth(2, 24, go), slip = go > 1 ? clamp(Math.atan2(vx, Math.max(-vy, .3 * Math.abs(vx))), -1.1, 1.1) * smooth(3, 12, go) : 0, fall = clamp(Math.atan2(-vz, Math.max(go, 8)), -.7, .7), parts = Math.max(1, Math.ceil(dt / .004)), h = dt / parts;
    this.data.chains.forEach((c, i) => { const w = this.way[i]!, n = c.bones.length, tail = c.name.startsWith("tail"), head = tail ? chest : skull; for (let k = 0; k < n; k++) { const b = c.bones[k]! - this.first, o = b * 3, share = w.share[k] ?? 1 / n, lvl = (k === 0 ? (n > 1 ? .62 : 1) : k === 1 ? .38 : 0) * w.level, ph = w.side - k * .95, breeze = .25 + .75 * fast;
      let x = (w.droop * (1 - fast) + w.rise * fall + w.back * fast) * share, y = 0, z = w.slip * slip * share; const wave1 = Math.sin(t * 13.1 + ph) * .7 + Math.sin(t * 21.7 + ph * 1.7 + 1) * .3, wave2 = Math.sin(t * 10.3 + ph * 1.2 + 2) * .7 + Math.sin(t * 17.9 + ph * .8) * .3; z += w.flutter[0] * wave1 * breeze; x += w.flutter[1] * wave2 * breeze;
      if (c.name.startsWith("pendant") || c.name.startsWith("side")) { x += clamp(-ay * w.lag, -.4, .4) * share; y += clamp(ax * w.lag, -.4, .4) * share; } else if (c.name.startsWith("tuft")) { /* stands up and forward: bows when the kart lands, leans back when it speeds up, sways to the outside in a turn */ x += clamp((az * .7 + ay * .5) * w.lag, -.14, .20) * share; y -= clamp(ax * w.lag, -.22, .22) * share; z += clamp(ax * w.lag, -.22, .22) * share; } else { x += clamp(-az * w.lag, -.30, .09) * share; z += clamp(ax * w.lag, -.45, .45) * share; }
      const goal = [x - head[0]! * lvl * (head[0]! < 0 && n > 2 && !tail ? .72 : 1), y - head[1]! * lvl, z - clamp(head[2]!, -.7, .7) * lvl * w.follow], K = w.spring[0] + (w.spring[1] - w.spring[0]) * (n > 1 ? k / (n - 1) : 0), D = 2 * w.ease * Math.sqrt(K);
      for (let q = 0; q < 3; q++) { const g = clamp(goal[q]!, -w.limit - Math.abs(head[q]! * lvl), w.limit + Math.abs(head[q]! * lvl)); if (snap) { this.at[o + q] = g; this.speed[o + q] = 0; } else for (let s = 0; s < parts; s++) { this.speed[o + q]! += ((g - this.at[o + q]!) * K - this.speed[o + q]! * D) * h; this.at[o + q]! += this.speed[o + q]! * h; } }
      rotation(this.at[o]!, this.at[o + 1]!, this.at[o + 2]!, this.turns, b * 9); } });
    this.aside();
  }
}
