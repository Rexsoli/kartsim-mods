// The rider model as one file: a line of JSON (what is where), then the arrays. Written by the generator (tools/), read by the game page.
export interface Bone { name: string; parent: number; head: [number, number, number]; /** only in the file of the hat (hat.ts): the axes of its seat and of the places to take hold of it, x, y, z one after the other */ axes?: number[] }  // extra bones only: place of the joint in the model's rest position
export interface Chain { name: string; bones: number[]; tip: [number, number, number]; stiff: number; damp: number; wind: number; weight: number; limit: number }
export interface RiderData {
  count: number; position: Float32Array; normal: Int8Array; tangent: Int8Array; uv: Float32Array; color: Uint8Array; info: Uint8Array; bone: Uint8Array; weight: Uint8Array; line: Uint8Array; index: Uint32Array; /** only in models with a hat: what the hair does under it (tools/model/tricorn.ts, underHat) */ hat?: Int8Array;
  bones: Bone[]; chains: Chain[]; groups: { name: string; start: number; count: number }[];
}
const ARRAYS = ["position", "normal", "tangent", "uv", "color", "info", "bone", "weight", "line", "index", "hat"] as const;
const TYPES: Record<string, any> = { Float32Array, Int8Array, Uint8Array, Uint32Array };
export function encode(data: RiderData): Uint8Array {
  const head: any = { count: data.count, bones: data.bones, chains: data.chains, groups: data.groups, arrays: {} }; let at = 0; const blocks: [number, Uint8Array][] = [];
  for (const name of ARRAYS) { const a = data[name] as any; if (!a) continue; const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); head.arrays[name] = { type: a.constructor.name, at, length: a.length }; blocks.push([at, bytes]); at += Math.ceil(bytes.length / 4) * 4; }
  let text = new TextEncoder().encode(JSON.stringify(head)); const room = Math.ceil((text.length + 8) / 4) * 4, out = new Uint8Array(room + at), view = new DataView(out.buffer);
  out.fill(32, 8, room); view.setUint32(0, 0x3152444b, true); view.setUint32(4, room, true); out.set(text, 8); for (const [where, bytes] of blocks) out.set(bytes, room + where); return out;
}
export function decode(buffer: ArrayBuffer): RiderData {
  const view = new DataView(buffer); if (view.getUint32(0, true) !== 0x3152444b) throw new Error("车手皮肤：模型文件不对。");
  const room = view.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, room - 8))), out: any = { count: head.count, bones: head.bones, chains: head.chains, groups: head.groups };
  for (const name of ARRAYS) { const a = head.arrays[name]; if (a) out[name] = new TYPES[a.type](buffer, room + a.at, a.length); } return out;
}
