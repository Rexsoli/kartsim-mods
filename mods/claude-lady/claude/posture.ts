// How she sits. The game's driving motions were made for its own riders: while boosting they throw chest and head far back with some karts (the head by 39 degrees, for more than half of a race) and fold the chest
// far forward with others (55 degrees). Hers stay near a posture of their own, upright with the chin in, and keep only a small part of that movement. Turning and leaning to the sides stay as they are.
// So do the hands: they stay where the game puts them, and the arms are bent anew between shoulder and hand.
import { inverse, times, turnVector } from "./matrix.ts";
/** degrees forward. rest: where she holds it. give: how far the game's motion may take it from there. soft: the movement that uses up three quarters of that */
export interface Hold { rest: number; give: number; soft: number }
export interface Posture { chest: Hold; head: Hold; /** share (0..1) of the forward bend that is made at the waist (joint 2, the hips stay where they are) and not at the chest */ waist?: number; /** degrees of sideways head tilt (about the forward axis) */ roll?: number }
export const POSTURE: Posture = { chest: { rest: 4, give: 12, soft: 25 }, head: { rest: 9, give: 3, soft: 20 } };
/** on the motorcycle (kart 1449): bent well forward over the tank, the game's own motion (boosting, turning) may still press her lower or lift her a little; the head follows, with the face turned back up to look ahead */
export const BIKE: Posture = { chest: { rest: 30, give: 8, soft: 25 }, head: { rest: 7, give: 3, soft: 20 }, waist: .55 };
/** joints of the game's skeleton: the chest and everything on it; shoulder, elbow and hand of both arms */
const WAIST = 2, CHEST = 3, HEAD = 5, ABOVE = [3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14], ARMS = [[7, 8, 9], [12, 13, 14]] as const, DEG = Math.PI / 180;
const D = new Float64Array(12), E = new Float64Array(12), M = new Float64Array(12), T = new Float64Array(12), v = [0, 0, 0], old = new Float64Array(24 * 12);
const held = (h: Hold, x: number): number => h.rest + h.give * Math.tanh((x - h.rest) / h.soft);
/** globals: where the joints are; inverses: of their rest position; rest: the rest position */
export function sit(globals: Float64Array, inverses: Float64Array, rest: Float64Array, posture: Posture): void {
  const G = globals, forward = (i: number): number => { times(D, 0, G, i * 12, inverses, i * 12); turnVector(D, v); return v[0]! / DEG; };
  /** bends joint i, with the joints in the list, forward by so many degrees about its own cross axis */
  const bend = (i: number, by: number, list: readonly number[]): void => {
    times(D, 0, G, i * 12, inverses, i * 12); const c = Math.cos(by * DEG), s = Math.sin(by * DEG), y = rest[i * 12 + 7]!, z = rest[i * 12 + 11]!; T.set([1, 0, 0, 0, 0, c, -s, y - c * y + s * z, 0, s, c, z - s * y - c * z]);
    times(E, 0, D, 0, T, 0); times(M, 0, E, 0, inverse(D), 0); for (const k of list) { times(T, 0, M, 0, G, k * 12); G.set(T, k * 12); }
  };
  old.set(G.subarray(0, 24 * 12)); const chest = forward(CHEST), head = forward(HEAD), by = held(posture.chest, chest) - chest, w = posture.waist ?? 0; if (w) bend(WAIST, by * w, [WAIST, ...ABOVE]); bend(CHEST, by * (1 - w), ABOVE); bend(HEAD, held(posture.head, head) - forward(HEAD), [HEAD]);
  if (posture.roll) { const by2 = posture.roll, c = Math.cos(by2 * DEG), s = Math.sin(by2 * DEG), x = rest[HEAD * 12 + 3]!, z = rest[HEAD * 12 + 11]!; times(D, 0, G, HEAD * 12, inverses, HEAD * 12); T.set([c, 0, s, x - c * x - s * z, 0, 1, 0, 0, -s, 0, c, z + s * x - c * z]); times(E, 0, D, 0, T, 0); times(M, 0, E, 0, inverse(D), 0); times(T, 0, M, 0, G, HEAD * 12); G.set(T, HEAD * 12); }
  for (const [a, b, c] of ARMS) arm(G, a, b, c);
}
const place = (m: ArrayLike<number>, i: number): number[] => [m[i * 12 + 3]!, m[i * 12 + 7]!, m[i * 12 + 11]!], sub = (a: number[], b: number[]): number[] => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!], mad = (a: number[], b: number[], k: number): number[] => [a[0]! + b[0]! * k, a[1]! + b[1]! * k, a[2]! + b[2]! * k], dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!, unit = (a: number[]): number[] => { const l = Math.hypot(a[0]!, a[1]!, a[2]!) || 1; return [a[0]! / l, a[1]! / l, a[2]! / l]; };
/** joint i as it was, turned the shortest way from direction a to direction b (both of length 1), at p */
function aim(G: Float64Array, i: number, a: number[], b: number[], p: number[]): void {
  const x = a[1]! * b[2]! - a[2]! * b[1]!, y = a[2]! * b[0]! - a[0]! * b[2]!, z = a[0]! * b[1]! - a[1]! * b[0]!, c = dot(a, b), k = 1 / (1 + Math.max(c, -.999));
  T.set([c + x * x * k, x * y * k - z, x * z * k + y, 0, x * y * k + z, c + y * y * k, y * z * k - x, 0, x * z * k - y, y * z * k + x, c + z * z * k, 0]); times(D, 0, T, 0, old, i * 12); G.set(D, i * 12); for (let r = 0; r < 3; r++) G[i * 12 + r * 4 + 3] = p[r]!;
}
/** the shoulder has moved with the chest; the hand goes back to where it was, and the elbow finds its place between them */
function arm(G: Float64Array, a: number, b: number, c: number): void {
  const S0 = place(old, a), E0 = place(old, b), H0 = place(old, c), S = place(G, a), upper = Math.hypot(...sub(E0, S0)), lower = Math.hypot(...sub(H0, E0)), way = sub(H0, S), u = unit(way), d = Math.min(Math.hypot(...way), (upper + lower) * .995), H = mad(S, u, d);
  const x = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - x * x)), out = sub(E0, S), side = unit(mad(out, u, -dot(out, u))), E = mad(mad(S, u, x), side, h);
  aim(G, a, unit(sub(E0, S0)), unit(sub(E, S)), S); aim(G, b, unit(sub(H0, E0)), unit(sub(H, E)), E); G.set(old.subarray(c * 12, c * 12 + 12), c * 12); for (let r = 0; r < 3; r++) G[c * 12 + r * 4 + 3] = H[r]!;
}
/** Arms crossed over the chest (the finish of a race). w: 0..1 how far the arms have gone from where the game puts them. Forearms across each other in front of the chest (the left one over the right), low (below the chin and the mouth), elbows forward and down; the arms are short, so the hands reach about to the middle of the chest only; done after sit() */
const FOLD = [{ shoulder: 7, elbow: 8, hand: 9, at: [-.10, -.175, .575], pole: [.6, -.8, -1.1] }, { shoulder: 12, elbow: 13, hand: 14, at: [.10, -.125, .545], pole: [-.6, -.8, -1.1] }] as const;
const R = new Float64Array(12), before = new Float64Array(24 * 12);
const mix = (a: number[], b: number[], k: number): number[] => [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k];
/** joint i turned (about p) so that direction a becomes direction b, from its present matrix, and its position set to p */
function turn(G: Float64Array, i: number, a: number[], b: number[], p: number[], length = 1, thin = 1, axis?: number[]): void {
  const x = a[1]! * b[2]! - a[2]! * b[1]!, y = a[2]! * b[0]! - a[0]! * b[2]!, z = a[0]! * b[1]! - a[1]! * b[0]!, c = dot(a, b), k = 1 / (1 + Math.max(c, -.999));
  T.set([c + x * x * k, x * y * k - z, x * z * k + y, 0, x * y * k + z, c + y * y * k, y * z * k - x, 0, x * z * k - y, y * z * k + x, c + z * z * k, 0]); times(D, 0, T, 0, before, i * 12); G.set(D, i * 12); if (axis && (length !== 1 || thin !== 1)) { const q = axis, S = [0, 1, 2].map(r => [0, 1, 2].map(c => thin * (r === c ? 1 : 0) + (length - thin) * q[r]! * q[c]!)); for (let r = 0; r < 3; r++) { const x = G[i * 12 + r * 4]!, y = G[i * 12 + r * 4 + 1]!, z = G[i * 12 + r * 4 + 2]!; for (let c = 0; c < 3; c++) G[i * 12 + r * 4 + c] = x * S[0]![c]! + y * S[1]![c]! + z * S[2]![c]!; } } for (let r = 0; r < 3; r++) G[i * 12 + r * 4 + 3] = p[r]!;
}
/** her arms are short and the head is big: while folded they are drawn this much longer (share), so that the forearms can lie across each other */
const LONGER = .42;
/** direction (model axes, length 1) from joint a to joint b at rest, in the local axes of joint a */
const along = (rest: Float64Array, inverses: Float64Array, a: number, b: number): number[] => { const d = unit(sub(place(rest, b), place(rest, a))), m = inverses; return unit([m[a * 12]! * d[0]! + m[a * 12 + 1]! * d[1]! + m[a * 12 + 2]! * d[2]!, m[a * 12 + 4]! * d[0]! + m[a * 12 + 5]! * d[1]! + m[a * 12 + 6]! * d[2]!, m[a * 12 + 8]! * d[0]! + m[a * 12 + 9]! * d[1]! + m[a * 12 + 10]! * d[2]!]); };
/** the sleeve is drawn a little slimmer than the game's while folded: a tube that gets thinner towards the wrist */
const SLIM_UPPER = .86, SLIM_LOWER = .7;
/** Another finish: the hands go where the callback says (points in the model's axes) instead of folding the arms. chest/head: points of the chest's and the head's rest frame brought to where the chest and the head are now; chestVec: a direction of the chest; R: the chest's movement (3x4) */
export type Tea = (chest: (p: readonly number[]) => number[], chestVec: (p: readonly number[]) => number[], head: (p: readonly number[]) => number[], R: Float64Array, current: Record<number, number[]>) => { hands: Record<number, number[]>; poles: Record<number, number[]> };
const RH = new Float64Array(12);
export function embrace(G: Float64Array, inverses: Float64Array, rest: Float64Array, w: number, reach = 1, tea?: Tea, stretch = 0): void {
  if (w <= 0) return; before.set(G.subarray(0, 24 * 12)); times(R, 0, G, 3 * 12, inverses, 3 * 12);
  const point = (p: readonly number[]): number[] => [R[0]! * p[0]! + R[1]! * p[1]! + R[2]! * p[2]! + R[3]!, R[4]! * p[0]! + R[5]! * p[1]! + R[6]! * p[2]! + R[7]!, R[8]! * p[0]! + R[9]! * p[1]! + R[10]! * p[2]! + R[11]!];
  const vec = (p: readonly number[]): number[] => [R[0]! * p[0]! + R[1]! * p[1]! + R[2]! * p[2]!, R[4]! * p[0]! + R[5]! * p[1]! + R[6]! * p[2]!, R[8]! * p[0]! + R[9]! * p[1]! + R[10]! * p[2]!];
  const k = w * w * (3 - 2 * w), grow = 1 + LONGER * k;
  let given: ReturnType<Tea> | undefined; if (tea) { times(RH, 0, G, 5 * 12, inverses, 5 * 12); const head = (p: readonly number[]): number[] => [RH[0]! * p[0]! + RH[1]! * p[1]! + RH[2]! * p[2]! + RH[3]!, RH[4]! * p[0]! + RH[5]! * p[1]! + RH[6]! * p[2]! + RH[7]!, RH[8]! * p[0]! + RH[9]! * p[1]! + RH[10]! * p[2]! + RH[11]!]; given = tea(point, vec, head, R, { 9: place(before, 9), 14: place(before, 14) }); }
  for (const a of FOLD) {
    const S = place(before, a.shoulder), E0 = place(before, a.elbow), H0 = place(before, a.hand), up0 = Math.hypot(...sub(E0, S)) * grow, lo0 = Math.hypot(...sub(H0, E0)) * grow;
    const u0 = unit(sub(H0, S)), side0 = unit(mad(sub(E0, S), u0, -dot(sub(E0, S), u0))), H = mix(H0, given ? given.hands[a.hand]! : point([a.at[0] * reach, a.at[1], a.at[2]]), k), way = sub(H, S), u = unit(way), more = given && stretch ? Math.min(stretch, Math.max(1, Math.hypot(...way) / ((up0 + lo0) * .995))) : 1, upper = up0 * more, lower = lo0 * more, d = Math.min(Math.hypot(...way), (upper + lower) * .995);
    const want = unit(given ? given.poles[a.hand]! : vec(a.pole)), side1 = unit(mad(want, u, -dot(want, u))), side = unit(mix(side0, side1, k)), x = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - x * x)), E = mad(mad(S, u, x), side, h), Hp = mad(S, u, d);
    turn(G, a.shoulder, unit(sub(E0, S)), unit(sub(E, S)), S, grow * more, 1 + (SLIM_UPPER - 1) * k, along(rest, inverses, a.shoulder, a.elbow)); turn(G, a.elbow, unit(sub(H0, E0)), unit(sub(Hp, E)), E, grow * more, 1 + (SLIM_LOWER - 1) * k, along(rest, inverses, a.elbow, a.hand)); turn(G, a.hand, unit(sub(H0, E0)), unit(sub(Hp, E)), Hp);
  }
}

/** Standing up on the pegs (the hat salute): the hips have been lifted by `lift` (model units, up) with the root; the feet stay where they were, so each leg is bent anew between hip and foot and, as the legs are short, drawn longer by the share that is needed to reach. Done after embrace() */
export function plant(G: Float64Array, inverses: Float64Array, rest: Float64Array, lift: number): void {
  if (lift <= 1e-4) return; before.set(G.subarray(0, 24 * 12));
  for (const [a, b, c] of [[16, 17, 18], [20, 21, 22]] as const) {
    const S = place(before, a), E0 = place(before, b), F0 = place(before, c), F = [F0[0]!, F0[1]!, F0[2]! - lift], upper0 = Math.hypot(...sub(E0, S)), lower0 = Math.hypot(...sub(F0, E0)), way = sub(F, S), d0 = Math.hypot(...way), grow = Math.max(1, d0 / ((upper0 + lower0) * .995)), upper = upper0 * grow, lower = lower0 * grow;
    const u0 = unit(sub(F0, S)), bend0 = mad(sub(E0, S), u0, -dot(sub(E0, S), u0)), side0 = Math.hypot(...bend0) > 1e-6 ? unit(bend0) : [0, -1, 0], u = unit(way), side1 = mad(side0, u, -dot(side0, u)), side = Math.hypot(...side1) > 1e-6 ? unit(side1) : [0, -1, 0], d = Math.min(d0, (upper + lower) * .995), x = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - x * x)), E = mad(mad(S, u, x), side, h), Fp = mad(S, u, d);
    turn(G, a, unit(sub(E0, S)), unit(sub(E, S)), S, grow, 1, along(rest, inverses, a, b)); turn(G, b, unit(sub(F0, E0)), unit(sub(Fp, E)), E, grow, 1, along(rest, inverses, b, c)); turn(G, c, unit(sub(F0, E0)), unit(sub(Fp, E)), Fp);
  }
}

/** Standing on the ground (the court bow): each leg is bent anew between its hip and a foot target (the model's axes, the rider's frame); the knee goes towards `knee` (a direction); legs are drawn longer by the share that is needed to reach (as in plant). Done after embrace(). Returns how much the longer leg had to grow (1 = not at all) */
export function feet(G: Float64Array, inverses: Float64Array, rest: Float64Array, targets: readonly [number[], number[]], knees: readonly [number[], number[]]): number {
  before.set(G.subarray(0, 24 * 12)); let most = 1; const legs = [[16, 17, 18], [20, 21, 22]] as const;
  for (let l = 0; l < 2; l++) {
    const [a, b, c] = legs[l]!, S = place(before, a), E0 = place(before, b), F0 = place(before, c), F = targets[l]!, upper0 = Math.hypot(...sub(E0, S)), lower0 = Math.hypot(...sub(F0, E0)), way = sub(F, S), d0 = Math.hypot(...way), grow = Math.max(1, d0 / ((upper0 + lower0) * .995)), upper = upper0 * grow, lower = lower0 * grow; most = Math.max(most, grow); if (l === 0 && (globalThis as any).__bow) (globalThis as any).__bow.legRest = upper0 + lower0;
    const u = unit(way), side1 = mad(knees[l]!, u, -dot(knees[l]!, u)), side = Math.hypot(...side1) > 1e-6 ? unit(side1) : [0, -1, 0], d = Math.min(d0, (upper + lower) * .995), x = (upper * upper - lower * lower + d * d) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - x * x)), E = mad(mad(S, u, x), side, h), Fp = mad(S, u, d);
    turn(G, a, unit(sub(E0, S)), unit(sub(E, S)), S, grow, 1, along(rest, inverses, a, b)); turn(G, b, unit(sub(F0, E0)), unit(sub(Fp, E)), E, grow, 1, along(rest, inverses, b, c)); turn(G, c, unit(sub(F0, E0)), unit(sub(Fp, E)), Fp);
  }
  if ((globalThis as any).__bow?.flatFeet) for (const c of [18, 22]) {  // standing: the foot lies flat, turned like the hip (the shin's turn would tip the toe down)
    const r0 = (r: number, k: number): number => rest[r * 4 + k]!, h = (r: number, k: number): number => G[r * 4 + k]!;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { let v = 0; for (let q = 0; q < 3; q++) for (let w = 0; w < 3; w++) v += h(r, q) * r0(w, q) * rest[c * 12 + w * 4 + k]!; G[c * 12 + r * 4 + k] = v; }
  }
  return most;
}
