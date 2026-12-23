// The top of the kart behind the driver, so that hair and bow tails lie on it instead of going through it. Read from the kart that is really on the track (any kart, and the engine that comes out while
// boosting), in the driver's own axes: x = her left, y = back, z = up. Only looked at, never changed.
import type { Object3D } from "three";
import { Matrix4 } from "three";
const CELL = .04, X0 = -.88, Y0 = .12, NX = 45, NY = 43, GROUND = -.24, EVERY = 6;
export class Floor {
  private readonly map = new Float32Array(NX * NY).fill(GROUND); private readonly raw = new Float32Array(NX * NY); private readonly wide = new Float32Array(NX * NY); private count = 0; private known = false; private readonly to = new Matrix4(); private readonly m = new Matrix4(); private points = new Float32Array(0);
  constructor(private readonly rider: Object3D) {}
  /** call once per picture: every 6th time it looks at the kart again */
  refresh(): void {
    if (this.count++ % EVERY) return; let kart: Object3D | null = this.rider; while (kart.parent && !(kart.parent as any).isScene && kart.name !== "player-kart") kart = kart.parent; if (kart === this.rider) return;
    this.raw.fill(-9); this.to.copy(this.rider.matrixWorld).invert(); this.visit(kart); if (!this.raw.some(z => z > -9)) return;
    const at = (a: Float32Array, i: number, j: number): number => a[Math.min(NY - 1, Math.max(0, j)) * NX + Math.min(NX - 1, Math.max(0, i))]!;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let z = GROUND; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) z = Math.max(z, at(this.raw, i + a, j + b)); this.wide[j * NX + i] = z; }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let z = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) z += at(this.wide, i + a, j + b) / 9; const k = j * NX + i; this.map[k] = this.known ? this.map[k]! + (z - this.map[k]!) * .5 : z; } this.known = true;
  }
  at(x: number, y: number): number { const u = (x - X0) / CELL, v = (y - Y0) / CELL; if (!this.known || u < 0 || v < 0 || u >= NX - 1 || v >= NY - 1) return GROUND; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, M = this.map, k = j * NX + i; return (M[k]! * (1 - a) + M[k + 1]! * a) * (1 - b) + (M[k + NX]! * (1 - a) + M[k + NX + 1]! * a) * b; }
  private put(x: number, y: number, z: number): void { const i = Math.round((x - X0) / CELL), j = Math.round((y - Y0) / CELL); if (i >= 0 && j >= 0 && i < NX && j < NY) { const k = j * NX + i; if (z > this.raw[k]!) this.raw[k] = z; } }
  private visit(o: any): void {
    if (!o.visible || o === this.rider) return; const g = o.geometry, P = o.isMesh ? g?.attributes?.position : null;
    if (P && P.count > 20 && P.count < 40000 && g.drawRange.count !== 0 && !o.material?.transparent) {
      const e = this.m.multiplyMatrices(this.to, o.matrixWorld).elements, I = g.index, n = I ? I.count : P.count; if (this.points.length < P.count * 3) this.points = new Float32Array(P.count * 3); const v = this.points;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = i * 3; v[q] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!; v[q + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; v[q + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!; this.put(v[q]!, v[q + 1]!, v[q + 2]!); }
      for (let t = 0; t + 2 < n; t += 3) { const a = (I ? I.getX(t) : t) * 3, b = (I ? I.getX(t + 1) : t + 1) * 3, c = (I ? I.getX(t + 2) : t + 2) * 3, ax = v[a]!, ay = v[a + 1]!, bx = v[b]!, by = v[b + 1]!, cx = v[c]!, cy = v[c + 1]!; if (Math.max(ay, by, cy) < Y0 || Math.max(Math.abs(ax), Math.abs(bx), Math.abs(cx)) > 1.3) continue; const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-9) continue;
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - X0) / CELL)), i1 = Math.min(NX - 1, Math.ceil((Math.max(ax, bx, cx) - X0) / CELL)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - Y0) / CELL)), j1 = Math.min(NY - 1, Math.ceil((Math.max(ay, by, cy) - Y0) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * CELL, y = Y0 + j * CELL, u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det, w = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det; if (u >= 0 && w >= 0 && u + w <= 1) this.put(x, y, u * v[a + 2]! + w * v[b + 2]! + (1 - u - w) * v[c + 2]!); } } }
    for (const c of o.children) this.visit(c);
  }
}
