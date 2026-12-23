// Rider skins, switched on by the address: ?skin=claude. Without ?skin= this file does nothing and the game's own rider is loaded.
// Only the picture of the driver changes: the kart, the physics and the race never look at the rider's model, and nothing here writes anything they read.
//   ?skin=claude            克劳德大小姐
//   ?skin=base:<archive>    another rider of the game as it is, for checking, e.g. ?skin=base:elizabeth
//   ?skin=off               the original rider
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Texture } from "three";
import { decode } from "./claude/format.ts";
import { RiderLook } from "./claude/look.ts";
import { BIKE, POSTURE, type Posture } from "./claude/posture.ts";
import { Strands } from "./claude/chains.ts";
import { Floor } from "./claude/floor.ts";
import { outside } from "./claude/head-ruler.ts";
import { tucked, tuckInto, TUCK_BIKE } from "./claude/tuck.ts";
type Load = (...args: any[]) => Promise<any>;
const query = new URLSearchParams(location.search), wanted = query.get("skin") ?? "claude";
/** how much higher than the game's own riders she sits (m), so that the collar and the bow show above the body of the kart */
const RAISE = Number(query.get("raise") ?? .10);

/** the archive of one of the game's own riders: its skeleton and its driving motions carry the skin */
async function baseRider(library: any, name: string): Promise<{ path: string; item: any }> {
  const file = library.files.find((f: any) => f.sourceName.toLowerCase() === `character_${name}.rho` && /(^|[\\/])model\.1s$/i.test(f.canonicalPath ?? f.virtualPath) && !/costume/i.test(f.canonicalPath ?? f.virtualPath));
  const item = (await library.itemTableGarageDefinitions()).find((i: any) => i.kind === "character" && i.internalId.toLowerCase() === name);
  if (!file || !item) throw new Error(`车手皮肤：游戏资源里没有角色 ${name}。`);
  return { path: file.virtualPath, item: { itemId: item.itemId, internalId: item.internalId, uniform: item.uniform ?? "1", goggleType: item.goggleType ?? "" } };
}
/** outfit files (rider-<outfit>.bin, atlas-<outfit>.png) live in their own mods, claude-lady-<outfit>; everything else is in this mod */
const place = (name: string): string => { const o = /^(?:rider|atlas)-([a-z]+)\./.exec(name)?.[1]; return new URL(o ? `mods/claude-lady-${o}/${name}` : "mods/claude-lady/claude/" + name, document.baseURI).href; };
async function bytes(name: string): Promise<ArrayBuffer> { const r = await fetch(place(name)); if (!r.ok) throw new Error(`车手皮肤：读不到 ${name}（${r.status}）。`); return r.arrayBuffer(); }
async function picture(name: string, repeat = false): Promise<Texture> { return pictureAt(place(name), repeat, name); }
async function pictureAt(url: string, repeat = false, name = url): Promise<Texture> {
  const r = await fetch(url); if (!r.ok) throw new Error(`车手皮肤：读不到 ${name}（${r.status}）。`);
  const image = await createImageBitmap(new Blob([await r.arrayBuffer()]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), t = new Texture(image as any);
  t.colorSpace = NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.needsUpdate = true; return t;
}
const white = (): DataTexture => { const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };

/** the base rider's model with one hidden triangle: the game's code still moves the bones, the head's places for decorations and the light, but draws and skins nothing */
function hollow(model: any): any {
  const root = model.root.value, body = root.children[0].value.geometry.value, t = body.triangles[0], wedge = body.wedges[t.wedgeIndices[0]], vertex = body.vertices[wedge.skinVertexIndex];
  body.vertices = [vertex, vertex, vertex]; body.wedges = [0, 1, 2].map(i => ({ ...wedge, skinVertexIndex: i })); body.triangles = [{ ...t, wedgeIndices: [0, 1, 2], positionIndices: [0, 1, 2], adjacentTriangleIndices: [65535, 65535, 65535] }];
  const b = root.bounds0, set = (v: any, x: number, y: number, z: number): any => Array.isArray(v) || ArrayBuffer.isView(v) ? [x, y, z] : { ...v, x, y, z }; if (b?.min && b?.max) root.bounds0 = { ...b, min: set(b.min, -1.2, -1, -.6), max: set(b.max, 1.2, 1.9, 2.4) }; return model;
}

/** Asked by the rider loader before it loads anything. undefined = load the original rider. */
export async function skinnedRider(load: Load, args: any[]): Promise<any | undefined> {
  if (!wanted || wanted === "off") return undefined;
  await checkOutfit();
  const [owner, , , motionSource, animationType, includeF54, environment, stageBinding, linkMode, profile, outlineBatch, award, ops] = args;
  if (linkMode || profile !== owner.assetHost.userProfile) return undefined;  // a kart with a driver of its own, or a ghost
  const asIs = wanted.startsWith("base:"), base = await baseRider(owner.assetHost.getLibrary(), asIs ? wanted.slice(5).toLowerCase() : "elizabeth");
  const dressed = asIs ? ops : { ...ops, parseModel: (b: Uint8Array) => hollow(ops.parseModel(b)), createScene: (model: any, body: any, faces: any, controller: any, env: any, stage: any, options: any) => dress(ops, model, body, faces, controller, env, stage, options) };
  const rider = await load(owner, base.path, base.item, motionSource, animationType, includeF54, environment, stageBinding, linkMode, { ...profile }, asIs ? outlineBatch : undefined, award, dressed);
  (globalThis as any).__rider = rider; return rider;
}

/** Motorcycles: she lies forward over the tank there and sits upright in every other kart. 1449 = 低音炮 V1 */
/** ?outfit=dress | racing picks skin/claude/rider-<outfit>.bin; without it, the classic coat */
/** outfit mods enabled next to this mod (the loader lists the enabled mods in globalThis.__kartmods). ?outfit= picks one (classic = none); without it the first enabled outfit mod is used. */
let OUTFITS: string[] = [], OUTFIT = "";
const notice = (text: string): void => { console.warn("[claude-lady] " + text); const d = document.createElement("div"); d.textContent = text; d.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:99999;background:#000c;color:#fff;padding:8px 14px;border-radius:8px;font:14px system-ui;max-width:80vw"; document.body.append(d); setTimeout(() => d.remove(), 8000); };
/** a face pack (a mod with "slot": "faces") may carry its own face-<n>.png; a face it does not have comes from this mod */
async function facePicture(i: number): Promise<Texture> {
  const pack = ((globalThis as any).__kartmods ?? []).find((m: any) => m.slot === "faces");
  if (pack && (pack.data ?? []).includes(`face-${i}.png`)) { try { return await pictureAt(new URL(`mods/${pack.id}/face-${i}.png`, document.baseURI).href); } catch { /* use the default */ } }
  return picture(`face-${i}.png`);
}
let checked = false;
/** once per page: two outfit mods on at the same time, or an outfit that is asked for but not installed, is said out loud and never breaks the rider */
async function checkOutfit(): Promise<void> {
  if (checked) return; checked = true;
  OUTFITS = ((globalThis as any).__kartmods ?? []).filter((m: any) => m.slot === "outfit").map((m: any) => String(m.id).replace(/^claude-lady-/, "")); OUTFIT = query.get("outfit") ?? OUTFITS[0] ?? "";
  if (OUTFITS.length > 1 && !query.get("outfit")) notice(`Two outfit mods are enabled (${OUTFITS.join(", ")}). Using "${OUTFIT}"; add ?outfit=${OUTFITS.find(o => o !== OUTFIT)} to the address for the other. 同时开了两套衣服（${OUTFITS.join("、")}），现在用 ${OUTFIT}。`);
  if (OUTFIT && OUTFIT !== "classic" && /^[a-z]+$/.test(OUTFIT)) { const r = await fetch(place(`rider-${OUTFIT}.bin`), { method: "HEAD" }).catch(() => null); if (!r?.ok) { notice(`Outfit "${OUTFIT}" is not installed (mod claude-lady-${OUTFIT}); the classic coat is used. 没有装 ${OUTFIT} 这套衣服，用原来的礼服。`); OUTFIT = ""; } }
}
/** outfits with a picture for fine patterns: skin/claude/atlas-<outfit>.png. Only these names are asked for, so the other outfits never send a request; a missing file falls back to plain white. */
const ATLAS_OUTFITS = new Set(["dress"]);
const atlasOf = async (): Promise<Texture> => { if (ATLAS_OUTFITS.has(OUTFIT)) { try { return await picture(`atlas-${OUTFIT}.png`); } catch { /* fall back */ } } return white(); };
const MOTORCYCLES = new Set([1449]), looks = new WeakMap<object, RiderLook>(), seated = new WeakMap<object, Posture>();
/** Told by the race loader (hook in game/vite.skin.config.ts) which kart this rider has been put on, before the first frame. A new race loads a new rider, so changing the kart changes the posture too. */
export function onKart(rider: { scene: object }, kart: number): void { const look = looks.get(rider.scene); if (look) { const bike = MOTORCYCLES.has(Number(kart)), p = bike ? BIKE : POSTURE; look.posture = p; seated.set(rider.scene, p); if (OUTFIT === "dress" && !bike) { const g = look.mesh.geometry, pos = g.getAttribute("position"); (pos.array as Float32Array).set(tucked(look.data)); pos.needsUpdate = true; g.computeBoundingSphere(); } } }

/** The game asks for the surprised face through every boost, and boosting fills most of a race. She keeps her everyday face then and blinks as on the straight; the surprised one is left for hitting something and for landing. */
const BOOSTING = 14, SURPRISED = 2, EVERYDAY = 0, HALF = 9, CLOSED = 10;
/** The end of a race: with a new record she laughs first and is proud of it then, without one she is sad. The kart often rolls into something right after the line and the game breaks the cheer off; her face stays with the result all the same. */
const RECORD = 11, PROUD = 1, SAD = 3, LAUGH = 2600, RESULT = 5240, results = new WeakMap<object, { face: number; since: number }>();
/** the result is in (she has laughed or is sad): from then on her arms are folded over the chest, low, and her head is lifted to the front so that the face shows. Eased in and out (ms) */
const FOLD_IN = 700, FOLD_OUT = 500, LIFT_HEAD = 12, LIFT_CHEST = 16, UP = .11, UP_BIKE = OUTFIT ? .05 : .14, LEAN = .02, BREATH = 1.1;
const ended = (controller: any): boolean => results.has(controller);
function faceOf(controller: any, time: number): number {
  const face = controller.face(); let end = results.get(controller); if (end && (time < end.since || (time - end.since > RESULT && face !== end.face))) { results.delete(controller); end = undefined; }
  if (!end && (face === RECORD || face === SAD)) results.set(controller, end = { face, since: time }); if (end) return end.face === SAD ? SAD : time - end.since < LAUGH ? RECORD : PROUD;
  if (face !== SURPRISED || (controller.currentState ?? controller.baseState) !== BOOSTING) return face;
  const t = time % 2660; return t >= 1690 && t < 1790 ? CLOSED : t >= 1590 && t < 1890 ? HALF : EVERYDAY;
}

async function dress(ops: any, model: any, body: any, faces: any, controller: any, environment: any, stageBinding: any, options: any): Promise<any> {
  const lift = { up: 0, side: 0 }; let pose: any[] | undefined; const bones = model.root.value.children[0].value.geometry.value.bones;
  const seat = Object.create(controller); seat.update = (time: number, context: unknown) => { const p = controller.update(time, context); const first = [...p[0]]; first[11] += RAISE + lift.up; first[3] += lift.side; pose = p.map((m: any, i: number) => i ? m : first); return pose; }; seat.face = () => controller.face(); seat.reset = () => controller.reset();
  const [data, strand, atlas, ...pictures] = await Promise.all([bytes(/^[a-z]+$/.test(OUTFIT) && OUTFIT !== "classic" ? `rider-${OUTFIT}.bin` : "rider.bin").then(decode), picture("strand.png", true), atlasOf(), ...[0, 1, 2, 3, 9, 10, 11].map(async i => [i, await facePicture(i)] as const)]);
  const scene = await ops.createScene(model, body, faces, seat, environment, stageBinding, { ...options, primaryColor: 0, highColor: 0, highTextureBytes: undefined, outlineBatch: undefined });
  const look = new RiderLook(data, bones, { atlas, faces: new Map(pictures as any), strand, white: white() }), strands = new Strands(data, bones.length), floor = new Floor(look.object), stub = scene.rootMaterialBindings[0].mesh, light = stub.material.uniforms, mine = look.material.uniforms as any;
  scene.object.traverse((o: any) => { o.geometry?.setDrawRange?.(0, 0); }); scene.getDecorationOwner().add(look.object); look.mesh.renderOrder = stub.renderOrder; look.lines.renderOrder = stub.renderOrder; look.brows.visible = false;  /* the hair may cover the brows (Yixuan, 2026-12-22, 20:37) */ mine.uToon.value = 1;
  looks.set(scene, look); look.posture = POSTURE; seated.set(scene, POSTURE); let fold = 0, was = NaN; const update = scene.update, dispose = scene.dispose, reset = scene.reset, head = [0, 0, 0], chest = [0, 0, 0];
  /** the folding follows the result, and the posture gives way a little: head up, chest straighter (more on the motorcycle) */
  let tucking = 0; const follow = (time: number): void => { const dt = Number.isNaN(was) || time < was ? 0 : time - was; was = time; const goal = ended(controller) ? 1 : 0; fold = goal > fold ? Math.min(goal, fold + dt / FOLD_IN) : Math.max(goal, fold - dt / FOLD_OUT); look.cross = fold; look.reach = OUTFIT === "dress" ? 2.2 : 1; const k0 = fold * fold * (3 - 2 * fold), bike = seated.get(scene) === BIKE; lift.up = (bike ? UP_BIKE : UP) * k0; lift.side = LEAN * k0; if (OUTFIT === "dress" && bike && Math.abs(k0 - tucking) > .01) { tucking = k0; const gm = look.mesh.geometry, ps = gm.getAttribute("position"); tuckInto(ps.array as Float32Array, look.data, TUCK_BIKE, k0); ps.needsUpdate = true; } const p = seated.get(scene) ?? look.posture; if (p) { const k = fold * fold * (3 - 2 * fold); look.posture = fold > 0 ? { ...p, chest: { ...p.chest, rest: p.chest.rest - LIFT_CHEST * k * (p.waist ? 1 : .3) + BREATH * k * Math.sin(time / 1600 * Math.PI) }, head: { ...p.head, rest: p.head.rest - LIFT_HEAD * k } } : p; } };
  scene.update = (time: number, camera: any, width: number, height: number, context: unknown, lod: any) => {
    update(time, camera, width, height, context, { ...lod, outlines: false }); if (!pose) return; mine.toonEnv.value = light.toonEnv.value ?? look.textures.white; mine.clientWorld.value.copy(light.clientWorld.value); mine.normalUvOffset.value.copy(light.normalUvOffset.value); if (lod?.animate === false) return;
    follow(time); look.pose(pose); look.turnOf(5, head); look.turnOf(3, chest); look.object.updateWorldMatrix(true, false); strands.step(time, look.object.matrixWorld, head, chest); floor.refresh(); strands.settle(look, floor); look.pose(pose, strands.turns); look.face(faceOf(controller, time)); look.view(width, height);
  };
  scene.reset = () => { strands.reset(); return reset(); }; scene.dispose = () => { look.dispose(); return dispose(); }; (globalThis as any).__look = { look, strands, floor, scene, stub, controller, outside }; return scene;
}

/** The loader's entry (see docs/format.md). Off with ?mods=off (handled by the loader) or ?skin=off. */
export default {
  rider: ({ load, args }: { load: Load; args: any[] }) => skinnedRider(load, args),
  onKart: ({ ordinary, kartId }: { ordinary: { scene: object }; kartId: number }) => onKart(ordinary, kartId),
};
