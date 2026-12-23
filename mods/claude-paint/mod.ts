// Kart paint, switched on by the address: ?carskin=claude. Without it this file does nothing and the game's own kart is drawn.
// Only the picture of the kart changes (its texture (512x512, or 256x128 on 等離子 FXT-R)): the model, the physics and the race never look at the texture.
//   ?carskin=claude   克劳德大小姐的配色，车身带 ChatGPT 标志
//   ?carskin=grid     numbered grid instead of the texture, to find where a part of the texture sits on the kart (for work on the skin)
//   ?carskin=off      the original paint
import { recolor } from "./paint.ts";
import * as THREE from "three";
import { blossom, decals, testDiscs } from "./decals.ts";

const wanted = new URLSearchParams(location.search).get("carskin") ?? "claude";
/** the karts this skin knows: 光明骑士 迅 (白色骑士) , 等離子 FXT-R and 低音炮 V1 (a motorcycle) */
const KARTS = new Set([1636, 51501, 1449]);

/** Called by the kart loader once the kart is assembled and before the first frame. */
export async function dressedKart(imported: any, kartItem: any): Promise<void> {
  (globalThis as any).__kartIsBike = Number(kartItem.itemId) === 1449;  // the rider sits bent forward on the motorcycle (read by the rider skin)
  if (!wanted || wanted === "off" || !KARTS.has(Number(kartItem.itemId))) return;
  const seen = new Set<any>();
  imported.object.traverse((o: any) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const t = m.uniforms?.baseMap?.value;
      const W: number = t?.image?.width, H: number = t?.image?.height;
      if (!t || seen.has(t) || !/^kart:/.test(t.name ?? "") || ![256, 512].includes(W) || ![W, W / 2].includes(H)) continue;
      seen.add(t);
      const image = t.image, original: Uint8Array = (t.userData.carOriginal ??= image.data.slice());
      const out = wanted === "grid" ? grid(W, H) : paint(original, Number(kartItem.itemId), W, H);
      // the texture is made larger (the mark is drawn sharp on it; the game's own picture is only smoothed), swapped in before the first frame
      image.data = out.data; image.width = out.width; image.height = out.height; t.needsUpdate = true;
    }
  });
  if (wanted !== "grid" && wanted !== "test") patchMarks(imported, Number(kartItem.itemId));
  (globalThis as any).__carSkin = { wanted, textures: seen.size, itemId: kartItem.itemId };
}

/** 低音炮 V1: the mark on the two sides of the tank is not in the body texture (that part of the texture is shared by several faces, which then show bits of it) but a small flat patch on each side, a child of the body mesh so it moves with the kart. Look only, no physics. Positions are in the body mesh's own space (found from its triangles: the tank sides are the faces at x = +-0.22, y -0.14..-0.05, z 0.64-0.75 (this mesh is upside down against the kart)). */
/** flat patches of the mark on the body, per kart: colour, size (m), and where: point on the surface, its outward normal and which way is up (all in the body mesh's own axes). Both sides are placed the same way round, so the mark reads right on each. */
const PATCHES: Record<number, { at: number[]; n: number[]; up: number[]; size: number; color: string; disc?: string }[]> = {
  1449: [
    { at: [.27, -.11, .70], n: [1, 0, 0], up: [0, 0, 1], size: .17, color: "#fffaf0" },       // the tank, right
    { at: [-.27, -.11, .70], n: [-1, 0, 0], up: [0, 0, 1], size: .17, color: "#fffaf0" },     // the tank, left
    { at: [0, .70, .736], n: [0, 0, 1], up: [0, -1, 0], size: .11, color: "#fffaf0" },        // the back of the seat: flat on the tail fender, its top towards the front of the kart
  ],
  1636: [
    { at: [.668, -.111, .457], n: [1, 0, 0], up: [0, 0, 1], size: .14, color: "#17171a" },
    { at: [-.668, -.111, .457], n: [-1, 0, 0], up: [0, 0, 1], size: .14, color: "#17171a" },
  ],
  51501: [
    { at: [-.556, -.53, .522], n: [0, -.127, .992], up: [0, -1, 0], size: .14, color: "#fffaf0" },   // the two front decks, top towards the front
    { at: [.556, -.53, .522], n: [0, -.127, .992], up: [0, -1, 0], size: .14, color: "#fffaf0" },
    { at: [-.024, -.915, .532], n: [0, -.56, .829], up: [0, -1, 0], size: .14, color: "#151515", disc: "#f7f3ea" },   // the emblem of the nose: a round white backing with the mark on it
    { at: [0, 1.013, .324], n: [0, .975, .223], up: [0, 0, 1], size: .18, color: "#151515", disc: "#f7f3ea" },       // the emblem of the rear
  ],
};
function patchMarks(imported: any, itemId: number): void {
  const plan = PATCHES[itemId]; if (!plan) return;
  let body: any = null, most = 0;
  imported.object.traverse((o: any) => { if (o.isMesh && o.geometry?.attributes?.uv) { const t = (Array.isArray(o.material) ? o.material[0] : o.material)?.uniforms?.baseMap?.value; const n = o.geometry.attributes.position.count; if (/^kart:/.test(t?.name ?? "") && n > most) { most = n; body = o; } } });
  if (!body || body.userData.carMarks) return;
  body.userData.carMarks = true;
  // the mark as a picture of its own (the logo's vector path, 1024 px), not part of the shared texture, so nothing of it shows up on other panels
  const pictures = new Map<string, any>();
  const picture = (color: string, disc?: string): any => {
    const key = color + (disc ?? ""); let tex = pictures.get(key); if (tex) return tex;
    const c = new OffscreenCanvas(1024, 1024), g = c.getContext("2d")!; if (disc) { g.fillStyle = disc; g.beginPath(); g.arc(512, 512, 508, 0, 7); g.fill(); } blossom(g, 512, 512, disc ? 640 : 940, color);
    tex = new THREE.CanvasTexture(c as any); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; pictures.set(key, tex); return tex;
  };
  for (const p of plan) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.size, p.size), new THREE.MeshBasicMaterial({ map: picture(p.color, p.disc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.FrontSide, toneMapped: false }));
    const n = new THREE.Vector3(...(p.n as [number, number, number])).normalize(), up = new THREE.Vector3(...(p.up as [number, number, number])); up.addScaledVector(n, -up.dot(n)).normalize();
    const right = new THREE.Vector3().crossVectors(up, n);   // the picture's right, seen from outside: it reads the right way round
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n)); m.position.set(p.at[0]!, p.at[1]!, p.at[2]!); m.name = "carskin-mark"; m.renderOrder = 5; body.add(m);
  }
}

type Picture = { data: Uint8Array; width: number; height: number };

/** the original texture (w x h), repainted and made 2048 wide, with the decals on it */
function paint(original: Uint8Array, itemId: number, w: number, h: number): Picture {
  const WIDE = 2048, k = WIDE / w, small = new OffscreenCanvas(w, h), big = new OffscreenCanvas(WIDE, h * k), g = big.getContext("2d")!;
  small.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(recolor(original, itemId === 1449, w, wanted === "bold").buffer), w, h), 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(small, 0, 0, WIDE, h * k);
  (wanted === "test" ? testDiscs : decals)(g, itemId, k);
  return { data: new Uint8Array(g.getImageData(0, 0, WIDE, h * k).data.buffer), width: WIDE, height: h * k };
}

/** 32 columns of cells (rows as many as fit), each one a colour, labelled with its column,row; drawn 1024 wide so that the labels can be read. A cell is w/32 texture px. */
function grid(w: number, h: number): Picture {
  const S = 1024, q = S / 32, rows = Math.round(h / w * 32), c = new OffscreenCanvas(S, rows * q), g = c.getContext("2d")!;
  for (let y = 0; y < rows; y++) for (let x = 0; x < 32; x++) { g.fillStyle = `hsl(${(x * 11 + y * 37) % 360} 70% ${(x + y) % 2 ? 40 : 55}%)`; g.fillRect(x * q, y * q, q, q); }
  g.fillStyle = "#000"; g.font = "bold 20px sans-serif"; g.textBaseline = "top";
  for (let y = 0; y < rows; y += 2) for (let x = 0; x < 32; x += 4) g.fillText(`${x},${y}`, x * q + 2, y * q + 2);
  return { data: new Uint8Array(g.getImageData(0, 0, S, rows * q).data.buffer.slice(0)), width: S, height: rows * q };
}

/** The loader's entry (see docs/format.md). Off with ?mods=off or ?carskin=off. The kart's own picture is read from the player's game at run time and painted over in memory; no game picture is stored in this mod. */
export default { kart: ({ imported, kartItem }: { imported: any; kartItem: any }) => dressedKart(imported, kartItem) };
