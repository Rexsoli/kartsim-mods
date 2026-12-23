import { LOGO_PATH } from "./logo-path.ts";
// The ChatGPT mark on the kart's body panels. Places were found with ?carskin=grid (16 px cells of the 512x512 texture).
// The side panels use the same texture area on both sides of the kart (mirrored on one of them), so one mark there shows on both sides.

/** the mark: the ChatGPT logo as a vector path (see logo-path.ts), filled, centred at (cx, cy), diameter d (px). sx < 1 draws it narrower where the texture is stretched wide. Never mirrored. */
export function blossom(g: OffscreenCanvasRenderingContext2D, cx: number, cy: number, d: number, color: string, turn = 0, sx = 1, _sym = false): void {
  g.save(); g.translate(cx, cy); g.scale(sx, 1); g.rotate(turn); g.scale(d / 24, d / 24); g.translate(-12, -12); g.fillStyle = color; g.fill(new Path2D(LOGO_PATH)); g.restore();
}

/** sx: the texture is stretched on the kart (about 2.9 times wider than tall on the side panels, which also end about 15 texture px above the mark), so the mark is drawn narrower to look round */
/** disc: a filled round backing of this colour, a little larger than the mark (covers the kart's own round emblem) */
type Place = { x: number; y: number; d: number; sx?: number; turn?: number; sym?: boolean; color?: string; disc?: string; discR?: number; bare?: boolean };
/** per kart: the marks, in texture pixels */
const PLACES: Record<number, Place[]> = {
  1636: [],
  1449: [
  ],
  51501: [
    { x: 240, y: 19, d: 17, disc: "#f7f3ea", discR: 13.5, color: "#151515" },          // the wheel hubs
  ],
};

/** draws the marks on the (enlarged) texture; scale = its size / 512 */
export function decals(g: OffscreenCanvasRenderingContext2D, itemId: number, scale: number): void {
  for (const p of PLACES[itemId] ?? []) {
    if (p.disc) { g.fillStyle = p.disc; g.beginPath(); g.ellipse(p.x * scale, p.y * scale, (p.discR ?? p.d * .62) * scale * (p.sx ?? 1), (p.discR ?? p.d * .62) * scale, 0, 0, 7); g.fill(); }
    if (!p.bare) blossom(g, p.x * scale, p.y * scale, p.d * scale, p.color ?? "#151515", p.turn ?? 0, p.sx ?? 1, p.sym);
  }
}

/** ?carskin=test: a round disc with a cross and a blue notch at its top, as wide as the mark's d, at every place, to read how the kart's surface stretches and slants the texture there */
export function testDiscs(g: OffscreenCanvasRenderingContext2D, itemId: number, scale: number): void {
  (PLACES[itemId] ?? []).forEach((p, i) => {
    const r = p.d / 2 * scale; g.save(); g.translate(p.x * scale, p.y * scale); g.fillStyle = ["#e11", "#1c1", "#fd0", "#e0e"][i % 4]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = r / 6; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke(); g.fillStyle = "#06f"; g.fillRect(-r / 4, -r, r / 2, r / 2); g.restore();
  });
}
