// Rider skins, switched on by the address: ?skin=claude. Without ?skin= this file does nothing and the game's own rider is loaded.
// Only the picture of the driver changes: the kart, the physics and the race never look at the rider's model, and nothing here writes anything they read.
//   ?skin=claude            克劳德大小姐
//   ?skin=base:<archive>    another rider of the game as it is, for checking, e.g. ?skin=base:elizabeth
//   ?skin=off               the original rider
import { SphereGeometry, CircleGeometry, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Texture } from "three";

import { decode } from "./claude/format.ts";
import { RiderLook } from "./claude/look.ts";
import { Hat } from "./claude/hat.ts";
import { BIKE, feet, POSTURE, type Posture, type Tea } from "./claude/posture.ts";
import { setPinch, setRide, Strands } from "./claude/chains.ts";
import { Floor } from "./claude/floor.ts";
import { outside } from "./claude/head-ruler.ts";
import { COAT_BIKE, COAT_CAR, COAT_STAND, tucked, tuckInto, TUCK_BIKE } from "./claude/tuck.ts";
type Load = (...args: any[]) => Promise<any>;
import { TeaSet, CUP_R, CUP_RIM, CUP_SCALE } from "./claude/tea.ts";
import { mineStyle } from "./claude/mine.ts";


export function createRider(mods?: { id: string; slot?: string; data?: string[] }[]) {
const query = new URLSearchParams(location.search), wanted = query.get("skin") ?? (mods ? "claude" : "");

/** how much higher than the game's own riders she sits (m), so that the collar and the bow show above the body of the kart */
const RAISE = Number(query.get("raise") ?? .10);

/** the archive of one of the game's own riders: its skeleton and its driving motions carry the skin */
async function baseRider(library: any, name: string): Promise<{ path: string; item: any }> {
  const file = library.files.find((f: any) => f.sourceName.toLowerCase() === `character_${name}.rho` && /(^|[\\/])model\.1s$/i.test(f.canonicalPath ?? f.virtualPath) && !/costume/i.test(f.canonicalPath ?? f.virtualPath));
  const item = (await library.itemTableGarageDefinitions()).find((i: any) => i.kind === "character" && i.internalId.toLowerCase() === name);
  if (!file || !item) throw new Error(`车手皮肤：游戏资源里没有角色 ${name}。`);
  return { path: file.virtualPath, item: { itemId: item.itemId, internalId: item.internalId, uniform: item.uniform ?? "1", goggleType: item.goggleType ?? "" } };
}
const place = (name: string): string => {
  const owner = mods?.find(m => m.id.startsWith("claude-lady-") && m.slot === "outfit" && m.data?.includes(name));
  const prefix = !mods ? "skin/claude/" : owner ? "mods/" + owner.id + "/" : "mods/claude-lady/claude/";
  return new URL(prefix + name, document.baseURI).href;
};

async function bytes(name: string): Promise<ArrayBuffer> { const r = await fetch(place(name)); if (!r.ok) throw new Error(`车手皮肤：读不到 ${name}（${r.status}）。`); return r.arrayBuffer(); }
async function picture(name: string, repeat = false): Promise<Texture> {
  const pack = name.startsWith("face-") && mods?.find(m => m.slot === "faces" && m.data?.includes(name));
  if (pack) {
    try {
      const response = await fetch(new URL("mods/" + pack.id + "/" + name, document.baseURI));
      if (response.ok) return await texture(await response.arrayBuffer(), false);
    } catch { /* Keep the bundled face if the override is missing or corrupt. */ }
  }
  return texture(await bytes(name), repeat);
}
async function texture(buffer: ArrayBuffer, repeat: boolean): Promise<Texture> {
  const image = await createImageBitmap(new Blob([buffer]), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), t = new Texture(image as any);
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
async function skinnedRider(load: Load, args: any[]): Promise<any | undefined> {
  if (!wanted || wanted === "off" || wanted === "gpt") return undefined;
  const [owner, , , motionSource, animationType, includeF54, environment, stageBinding, linkMode, profile, outlineBatch, award, ops] = args;
  if (linkMode || profile !== owner.assetHost.userProfile) return undefined;  // a kart with a driver of its own, or a ghost
  const asIs = wanted.startsWith("base:"), base = await baseRider(owner.assetHost.getLibrary(), asIs ? wanted.slice(5).toLowerCase() : "elizabeth");
  const dressed = asIs ? ops : { ...ops, parseModel: (b: Uint8Array) => hollow(ops.parseModel(b)), createScene: (model: any, body: any, faces: any, controller: any, env: any, stage: any, options: any) => dress(ops, model, body, faces, controller, env, stage, options) };
  const rider = await load(owner, base.path, base.item, motionSource, animationType, includeF54, environment, stageBinding, linkMode, { ...profile }, asIs ? outlineBatch : undefined, award, dressed);
  (globalThis as any).__rider = rider; return rider;
}

/** Motorcycles: she lies forward over the tank there and sits upright in every other kart. 1449 = 低音炮 V1 */
/** ?outfit=dress | racing picks skin/claude/rider-<outfit>.bin; without it, the classic coat */
const enabled = mods?.filter(m => m.slot === "outfit" && m.id.startsWith("claude-lady-"))
  .map(m => m.id.slice("claude-lady-".length))
  .filter(id => id !== "captain" || mods.some(m => m.id === "claude-lady-pirate"));
const selected = query.get("outfit") ?? enabled?.[0] ?? "";
const OUTFIT = enabled && selected !== "classic" && !enabled.includes(selected) ? "" : selected;
if (selected && selected !== "classic" && !OUTFIT) console.warn("Outfit unavailable, using classic:", selected);
const finish = !mods || mods.some(m => m.id === "claude-lady-finish" && m.data?.includes("finish.json"));
// The optional pack may only select built-in actions, never provide executable code.
let presets: Promise<{ celebrate?: string[]; drive?: string[]; finishCam?: string[]; card?: string[] }> | undefined;
async function motionOptions() {
  if (!finish) return {};
  if (!mods) return { celebrate: ["tea"], drive: ["tea"], finishCam: ["on"] };
  return presets ??= fetch(new URL("mods/claude-lady-finish/finish.json", document.baseURI))
    .then(r => r.ok ? r.json() : {}).then(p => p ?? {}).catch(() => ({}));
}

const drive = ((globalThis as any).__drive ??= { ver: 1, sway: 3, period: 5600, hz: 1.5, zeta: .25, bob: .004, hold: [-.22, -.40, .98] }) as { ver: number; sway: number; period: number; hz: number; zeta: number; bob: number; hold: number[] };
/** the tea finish, in ms from the moment the result is in ; with ?teaStart=<seconds from the finish> the cup is lifted only then (default: 0.7 s), and until then she sits still with the happy laugh of the finish (the body is held still from the result on). Numbers that can be changed while the page runs: window.__tea (mouth: where the lips are, in the head's rest frame; hold: the cup at the lips, in the chest's frame; debug: show a red dot at the mouth) */
const TEA_LIFT = 700, TEA_UP = 1250, TEA_SIP = 800, TEA_DOWN = 1000, TILT = 24, HEAD_DOWN = 12, DEG_ = Math.PI / 180, teaEase = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const tune = ((globalThis as any).__tea ??= { ver: 7, delay: query.has("teaStart") ? Math.max(0, Number(query.get("teaStart")) * 1000 - TEA_LIFT) : 0, calm: true /* the big laugh of the finish (face 11) is kept from the line until the cup is at the mouth; the game itself drops it to the proud smile after 2.6 s */, lift: Number(query.get("lift") ?? .17), rest: Number(query.get("rest") ?? .6), smile: Number(query.get("smile") ?? 4000) /* ms after the result before the arms start towards the tea (the cup is at the mouth 0.7 + 1.25 s later; 3800 = tea from about 4.5 s after the line); ?smile=<ms> or window.__tea.smile */, mouth: [0, -.40, .93], hold: [0, 0, 0], debug: 0 }) as { ver: number; rest: number; lift: number; smile: number; delay: number; calm: boolean; mouth: number[]; hold: number[]; debug: number };
const TEA_PERIOD = TEA_LIFT + TEA_UP + TEA_SIP + TEA_DOWN + 900, loopT = (T: number): number => T;
const teaLift = (T0: number): number => { const T = loopT(T0); return teaLift1(T); };
const teaLift1 = (T: number): number => T < TEA_LIFT ? 0 : T < TEA_LIFT + TEA_UP ? teaEase((T - TEA_LIFT) / TEA_UP) : T < TEA_LIFT + TEA_UP + TEA_SIP ? 1 : T < TEA_LIFT + TEA_UP + TEA_SIP + TEA_DOWN ? 1 - teaEase((T - TEA_LIFT - TEA_UP - TEA_SIP) / TEA_DOWN) : 0;
/** her face during the tea: the finish laugh at first, then the eyes close for the sip, then open into a content smile that stays */
const teaFace = (T: number, calm = false): number | undefined => T < 1500 ? (calm ? 11 : undefined) : T < 1750 ? 9 : T < 2550 ? 10 : T < 2800 ? 9 : 1;
/** ?celebrate=bow: the court bow beside the kart (window.__bow holds the pose: root = hip in the rider's frame, yaw degrees, fR/fL = foot targets, lean/head = degrees forward, hr/hl = hand targets in the chest's rest axes) */

/** the dismount and the court bow: key poses over time (s); between two keys the numbers are eased (smoothstep). Driven by bow.u (set by the film script). */
const BX = 1.22, BZ = -.71, YW = 20;
const stand = { root: [BX, 0, -.39], yaw: YW, fR: [BX - .07, -.02, BZ], fL: [BX + .09, -.02, BZ], lean: 2, head: 5, hr: [-.38, -.05, .28], hl: [.38, -.05, .28], pr: [-.6, .3, -1], pl: [.6, .3, -1], waist: .4 };
const step = { root: [BX + .02, .04, -.40], yaw: YW + 8, fR: [BX + .14, .40, BZ + .04], fL: [BX + .06, -.12, BZ], lean: 6, head: 8, hr: [-.12, -.22, .62], hl: [.50, -.10, .32], pr: [-.6, .3, -1], pl: [1, .2, -.6], waist: .4 };
const KEYS0: { u: number; p: any }[] = [
  { u: .8, p: { on: 1, root: [0, 0, 0], yaw: 0, fR: [-.149, -.175, .042], fL: [.149, -.175, .042], lean: 3, head: 9, hr: [-.6, -.1, .5], hl: [.6, -.1, .5], pr: [-1, 0, -.3], pl: [1, 0, -.3], waist: .4 } },
  { u: 1.0, p: { on: 1, root: [.45, 0, .05], yaw: 0, fR: [.2, -.10, -.20], fL: [.4, -.05, -.30], lean: 10, head: 6, hr: [-.6, -.1, .5], hl: [.6, -.1, .5], pr: [-1, 0, -.3], pl: [1, 0, -.3], waist: .4 } },
  { u: 1.2, p: { on: 1, root: [.9, 0, -.10], yaw: YW, fR: [.82, -.10, -.45], fL: [1.02, .05, -.55], lean: 12, head: 8, hr: [-.7, -.05, .5], hl: [.7, -.05, .5], pr: [-1, 0, -.3], pl: [1, 0, -.3], waist: .4 } },
  { u: 1.4, p: { on: 1, root: [BX, 0, -.52], yaw: YW, fR: [BX - .09, -.02, BZ], fL: [BX + .09, -.02, BZ], lean: 14, head: 6, hr: [-.9, -.05, .4], hl: [.9, -.05, .4], pr: [-1, .3, -.5], pl: [1, .3, -.5], waist: .4 } },
  { u: 1.9, p: stand },
  { u: 2.4, p: { ...step, root: [BX + .01, .02, -.395], yaw: YW + 4, fR: [BX + .08, .22, BZ + .02], fL: [BX + .06, -.08, BZ], lean: 3, head: 6, hr: [-.3, -.18, .45], hl: [.46, -.08, .30] } },
  { u: 2.9, p: { ...step, root: [BX + .02, .08, -.45], lean: 40, head: 34 } },
  { u: 3.7, p: { ...step, root: [BX + .02, .08, -.45], lean: 40, head: 34 } },
  { u: 4.5, p: { ...step, lean: 4, head: 4 } },
  { u: 6.3, p: { ...step, lean: 3, head: 0 } },
];

/** standing: the long coat's lower part is drawn down towards the calves (z below the waist is stretched about z = .5 by hemF) and opened a little to the sides */
function longHem(data: any, base: Float32Array): Float32Array { const out = Float32Array.from(base), F = (globalThis as any).__bow?.hemF ?? 1, W = (globalThis as any).__bow?.hemW ?? 1; if (F === 1 && W === 1) return out; for (const g of data.groups) if (g.name === "coatskirt" || g.name === "pocket" || g.name === "seam") for (let v = g.start; v < g.start + g.count; v++) { const z = out[v * 3 + 2]!; if (z >= .55) continue; const t = Math.min(1, (.55 - z) / .19); out[v * 3 + 2] = .55 - (.55 - z) * (1 + (F - 1) * t); out[v * 3] = out[v * 3]! * (1 + (W - 1) * t); } return out; }

/** getting off the kart: weight to her left, the left foot (chain 16-18 is on her left) is lowered, the right leg swings over the tail, the body slides down the kart's side, then she stands with the right hand on the hip. Feet are given in the rider frame; fR is the LEFT foot (chain 16), fL the right one (chain 20). `auto` lets the left foot hang as low as its leg allows until it touches the ground. */
const GRIP = { hr: [-.35, -.45, .65], hl: [.35, -.45, .65], pr: [-1, .2, .3], pl: [1, .2, .3] }, HIP = { hr: [-.22, -.12, .53], hl: [.40, -.12, .40], pr: [-1, .5, .3], pl: [.5, .5, 0] }; /* these targets are in the rest model's own axes (x: her left, y: back, z: up; hip z .407, shoulder z .727, foot z .089), carried by the chest's move from rest */
const KEYS_D: { u: number; p: any }[] = [
  { u: .8, p: { on: 1, root: [0, 0, 0], yaw: 0, fR: [.149, -.175, .042], fL: [-.149, -.175, .042], lean: 3, head: 9, waist: .4, ...GRIP } },
  { u: 1.2, p: { on: 1, root: [.62, 0, -.20], yaw: 0, fR: [1.10, -.06, BZ], fL: [.10, -.12, -.10], lean: 5, head: 8, waist: .4, ...GRIP } },
  { u: 1.5, p: { on: 1, root: [.92, 0, -.22], yaw: 3, fR: [1.10, -.06, BZ], fL: [.78, .22, -.20], lean: 6, head: 8, waist: .4, ...GRIP } },
  { u: 1.8, p: { on: 1, root: [1.02, .04, -.22], yaw: 8, fR: [1.10, -.06, BZ], fL: [.92, .22, -.42], lean: 4, head: 6, waist: .4, ...GRIP } },
  { u: 2.1, p: { on: 1, root: [1.02, .05, -.22], yaw: 12, fR: [1.10, -.06, BZ], fL: [.94, .12, BZ], lean: 2, head: 4, waist: .4, ...GRIP, hr: [-.30, -.20, -.40], hl: [.30, -.20, .40] } },
  { u: 2.7, p: { on: 1, root: [1.02, .05, -.22], yaw: 20, fR: [1.10, -.06, BZ], fL: [.94, .12, BZ], lean: 1, head: 3, waist: .4, roll: 3, ...HIP } },
  { u: 6.3, p: { on: 1, root: [1.02, .05, -.22], yaw: 20, fR: [1.10, -.06, BZ], fL: [.94, .12, BZ], lean: 1, head: 3, waist: .4, roll: 3, ...HIP } },
];
for (const k of KEYS_D) k.u = .8 + (k.u - .8) * 1.5; /* slower: the dismount takes 3.5 s */
const ease = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: any, b: any, t: number): any => Array.isArray(a) ? a.map((x: number, i: number) => x + (b[i] - x) * t) : typeof a === "number" ? a + (b - a) * t : b;
function bowAt(u: number, KEYS: { u: number; p: any }[] = KEYS0): any { if (u < KEYS[0]!.u) return { on: 0 }; let i = 0; while (i < KEYS.length - 2 && u > KEYS[i + 1]!.u) i++; const A = KEYS[i]!, B = KEYS[i + 1]!, t = ease(Math.min(1, Math.max(0, (u - A.u) / (B.u - A.u)))), out: any = { on: 1 }; for (const k of Object.keys(A.p)) if (k !== "on") out[k] = mix(A.p[k], B.p[k], t); return out; }
const filmBow = !mods && query.get("celebrate") === "bow", bow = ((globalThis as any).__bow ??= { on: 0, root: [0, 0, 0], yaw: 0, fR: [0, 0, -1], fL: [0, 0, -1], kr: [0, -1, 0], kl: [0, -1, 0], lean: 4, head: 9, waist: .4, roll: 0, hr: [-.10, -.22, .52], hl: [.62, -.2, .15], pr: [-.6, .3, -1], pl: [.8, .1, -1], stretch: 1 }) as any;
/** outfits with a picture for fine patterns: skin/claude/atlas-<outfit>.png. Only these names are asked for, so the other outfits never send a request; a missing file falls back to plain white. */
const ATLAS_OUTFITS = new Set(["dress"]);
const atlasOf = async (): Promise<Texture> => { if (ATLAS_OUTFITS.has(OUTFIT)) { try { return await picture(`atlas-${OUTFIT}.png`); } catch { /* fall back */ } } return white(); };
/** outfits with a hat: a part of its own, skin/claude/hat-<outfit>.bin with its picture hat-<outfit>.jpg (claude/hat.ts) */
const HATS = new Set(["pirate", "captain"]), HAT_FILE = (o: string): string => o === "captain" ? "pirate" : o;
const MOTORCYCLES = new Set([1449]), looks = new WeakMap<object, RiderLook>(), seated = new WeakMap<object, Posture>();
/** Told by the race loader (hook in game/vite.skin.config.ts) which kart this rider has been put on, before the first frame. A new race loads a new rider, so changing the kart changes the posture too. */
const mounted = new WeakMap<object, number>();

function onKart(rider: { scene: object }, kart: number): void { const look = looks.get(rider.scene); if (look) { const bike = MOTORCYCLES.has(Number(kart)), p = bike ? BIKE : POSTURE; mounted.set(rider.scene, Number(kart));  setRide(bike && OUTFIT === "captain" ? 1 : 0); look.posture = p; seated.set(rider.scene, p); if ((OUTFIT === "dress" && !bike) || OUTFIT === "captain") { const g = look.mesh.geometry, pos = g.getAttribute("position"); (pos.array as Float32Array).set(OUTFIT === "captain" ? tucked(look.data, bike ? COAT_BIKE : COAT_CAR) : tucked(look.data)); pos.needsUpdate = true; g.computeBoundingSphere(); } } }

/** The game asks for the surprised face through every boost, and boosting fills most of a race. She keeps her everyday face then and blinks as on the straight; the surprised one is left for hitting something and for landing. */
const BOOSTING = 14, SURPRISED = 2, EVERYDAY = 0, HALF = 9, CLOSED = 10;
/** The end of a race: with a new record she laughs first and is proud of it then, without one she is sad. The kart often rolls into something right after the line and the game breaks the cheer off; her face stays with the result all the same. */
const keepFinish = new WeakSet<object>();
const RECORD = 11, PROUD = 1, SAD = 3, LAUGH = Number(query.get("laugh") ?? 2600), /* ?laugh=<ms>: how long the record laugh (face 11) lasts before the content smile; 0 = the content smile from the line on */  RESULT = 5240, results = new WeakMap<object, { face: number; since: number }>();
/** the result is in (she has laughed or is sad): from then on her arms are folded over the chest, low, and her head is lifted to the front so that the face shows. Eased in and out (ms) */
const FOLD_IN = 700, FOLD_OUT = 500, LIFT_HEAD = 12, LIFT_CHEST = 16, UP = .11, UP_BIKE = OUTFIT ? .05 : .14, LEAN = .02, BREATH = 1.1;
/** for films: once the result is in she stays in the finish for good (the game drops the result after 5.2 s and she would jump back to the driving pose) */
const latched = new WeakMap<object, number>();
const ended = (controller: any): boolean => results.has(controller) || latched.has(controller);
function faceOf(controller: any, time: number): number {
  if (filmBow && bow.face != null) return bow.face;
  const face = controller.face(); let end = results.get(controller); if (end && time < end.since) { results.delete(controller); latched.delete(controller); end = undefined; } else if (end && time - end.since > RESULT && face !== end.face) { results.delete(controller); end = undefined; }
  if (!end && (face === RECORD || face === SAD)) { results.set(controller, end = { face, since: time }); if (keepFinish.has(controller)) latched.set(controller, face); } if (!end && latched.has(controller)) return latched.get(controller) === SAD ? SAD : PROUD; if (end) return end.face === SAD ? SAD : time - end.since < LAUGH ? RECORD : PROUD;
  if (face !== SURPRISED || (controller.currentState ?? controller.baseState) !== BOOSTING) return face;
  const t = time % 2660; return t >= 1690 && t < 1790 ? CLOSED : t >= 1590 && t < 1890 ? HALF : EVERYDAY;
}

async function dress(ops: any, model: any, body: any, faces: any, controller: any, environment: any, stageBinding: any, options: any): Promise<any> {
  const lift = { up: 0, side: 0 }; let pose: any[] | undefined; const bones = model.root.value.children[0].value.geometry.value.bones;
  const optionsForFinish = await motionOptions();

  const TEA_MODE = optionsForFinish.celebrate?.includes("tea") && query.get("celebrate") === "tea";
  const action = query.get("celebrate") ?? "arms";
  const autoOff = !!mods && optionsForFinish.celebrate?.includes(action) &&
    OUTFIT === "captain" && ["dismount", "opening", "bow"].includes(action);
  const DRIVE = !autoOff && !filmBow && optionsForFinish.drive?.includes("tea") && query.get("drive") === "tea";
  if (TEA_MODE || DRIVE) keepFinish.add(controller);
  let finished: number | undefined, BOW = filmBow;
  const tea = TEA_MODE || DRIVE ? new TeaSet(DRIVE ? 1 : -1) : null, teaEnd = DRIVE && TEA_MODE ? new TeaSet(-1) : null, mark = new Mesh(new SphereGeometry(.005, 8, 6), new MeshBasicMaterial({ color: 0xff0000, depthTest: false })); const root: [number, number[]][] = []; let frozen: number[][] | undefined, teaStart: number | undefined, teaT = -1, teaL = 0; const chestR = new Float64Array(12), saucerAt = [0, 0, 0], cupAt = [0, 0, 0]; let cupTilt = 0;
  let mountedScene: object | undefined;
  const seat = Object.create(controller); seat.update = (time: number, context: unknown) => {
    const raw = controller.update(time, context);
    const p: number[][] = tea ? raw.map((m: number[]) => [...m]) : raw;
    // The opening script starts at the line, before the result panel or a later face change.
    const life = autoOff && (globalThis as any).__kartRenderQaApp?.session?.lifecycle;
    if (autoOff && mountedScene && mounted.get(mountedScene) === 1449 &&
        (finished != null || (life ? life.finishAtMs > 0 : results.has(controller)))) {
      finished ??= life ? time : results.get(controller)!.since;
      const seconds = Math.max(0, (time - finished) / 1000);
      const u = .8 + Math.max(0, seconds - (action === "opening" ? 3.2 : 3.42));
      const rise = teaEase(seconds / (action === "opening" ? .5 : 1.22));
      BOW = true;
      Object.assign(bow, { dis: 1, hemOff: 0, hemF: 1, hemW: 1, stand: 0, u,
        rise: .17 * rise, headTurn: [-35 * rise * (1 - teaEase((u - .8) / .5)), 2] });
    }
    if (TEA_MODE) { /* the body stops swaying as soon as the result is in: the joints are held where they were then (eased in over 250 ms), the kart carries her on */ /* the game's own finish jolt lifts the hip for a moment right at the line (up to .1 m): the hip is held where it was half a second before the result, from the first frame (Yixuan, 2026-12-24: she must not stand up) */ if (teaStart === undefined) { root.push([time, Array.from(p[0]) as number[]]); while (root.length > 2 && root[1]![0] < time - 1500) root.shift(); } const end = results.get(controller); if (end && teaStart === undefined) teaStart = end.since; if (teaStart !== undefined && time >= teaStart) { if (!frozen) { frozen = p.map((m: any) => Array.from(m) as number[]); let r = root[0]; for (const e of root) if (e[0] <= teaStart - 500) r = e; if (r) frozen[0] = r[1]; } const w = teaEase((time - teaStart) / 250); if (w > 0) for (let i = 0; i < p.length; i++) for (let j = 0; j < p[i].length; j++) p[i][j] = frozen[i]![j]! + (p[i][j] - frozen[i]![j]!) * (i ? 1 - w : 0); } else if (teaStart === undefined) frozen = undefined; }
    const first = [...p[0]]; first[11] += RAISE + lift.up; first[3] += lift.side; if (BOW && bow.on) { const c = Math.cos((bow.yaw + (bow.yawOff ?? 0)) * Math.PI / 180), n = Math.sin((bow.yaw + (bow.yawOff ?? 0)) * Math.PI / 180); for (let k = 0; k < 4; k++) { const a = first[k]!, b = first[4 + k]!; first[k] = c * a - n * b; first[4 + k] = n * a + c * b; } bow.frzP ??= p.map((m: any) => [...m]); /* the game also sways her back, shoulders and head; the whole pose stays as it was */ const frz = (bow.frz ??= [p[0][3], p[0][7], p[0][11]]); /* the game rocks the rider's hip while she sits; the hip stays where it was when this started */ first[3] = frz[0] + lift.side + bow.root[0]; first[7] = frz[1] + bow.root[1]; { const breath = (bow.breath ?? .012) * Math.sin(time / (bow.breathMs ?? 3400) * 2 * Math.PI), game = frz[2] + RAISE + lift.up + breath + (bow.rise ?? 0), m = bow.u == null ? 1 : ease(Math.min(1, Math.max(0, (bow.u - .8) / .5))); bow.feetUp = (game - .1) * (1 - m); first[11] = .1 + (game - .1) * (1 - m) + bow.root[2]; } if (bow.stand) first[11] = (bow.ground ?? -.71) + (bow.legRest ?? .28) * (bow.standK ?? .99); /* the hip's height on the seat once the kart has stopped: the game lifts the rider for the first seconds after the finish, which would stretch the legs */ } const src: number[][] = (BOW && bow.on && bow.frzP ? bow.frzP : p); pose = src.map((m: any, i: number) => i ? m : first); const ht = BOW && bow.on ? bow.headTurn : null; if (ht && ht[0]) { /* the head turns about one of its own axes (ht[1]) by ht[0] degrees: towards the camera */ const a = ht[0] * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), q = ht[1] as number, o = [...pose[5]], R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; const i1 = (q + 1) % 3, i2 = (q + 2) % 3; R[i1]![i1] = c; R[i1]![i2] = -n; R[i2]![i1] = n; R[i2]![i2] = c; const m = new Array(12); for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) m[r * 4 + k] = o[r * 4]! * R[0]![k]! + o[r * 4 + 1]! * R[1]![k]! + o[r * 4 + 2]! * R[2]![k]!; m[r * 4 + 3] = o[r * 4 + 3]; } pose[5] = m; } return pose; };  seat.face = () => controller.face(); seat.reset = () => controller.reset();
  const [data, strand, atlas, ...pictures] = await Promise.all([
    bytes(/^[a-z]+$/.test(OUTFIT) && OUTFIT !== "classic" ? `rider-${OUTFIT}.bin` : "rider.bin").then(decode),
    picture("strand.png", true), atlasOf(),
    ...([0, 1, 2, 3, 9, 10, 11]).map(async i => [i, await picture(`face-${i}.png`)] as const)]);

  const cap = HATS.has(OUTFIT) ? await Promise.all([bytes(`hat-${HAT_FILE(OUTFIT)}.bin`).then(decode), picture(`hat-${HAT_FILE(OUTFIT)}.jpg`)]) : undefined;
  const scene = await ops.createScene(model, body, faces, seat, environment, stageBinding, { ...options, primaryColor: 0, highColor: 0, highTextureBytes: undefined, outlineBatch: undefined });
  mountedScene = scene;
  const look = new RiderLook(data, bones, { atlas, faces: new Map(pictures as any), strand, white: white() }), strands = new Strands(data, bones.length), floor = new Floor(look.object), stub = scene.rootMaterialBindings[0].mesh, light = stub.material.uniforms, mine = look.material.uniforms as any;
  scene.object.traverse((o: any) => { o.geometry?.setDrawRange?.(0, 0); }); scene.getDecorationOwner().add(look.object); look.mesh.renderOrder = stub.renderOrder; look.lines.renderOrder = stub.renderOrder; look.brows.visible = false;  /* the hair may cover the brows (Yixuan, 2026-12-22, 20:37) */ mine.uToon.value = 1;
  const hat = cap ? new Hat(cap[0], cap[1], look) : undefined, nod = new Float64Array(12); if (hat) { for (const part of hat.group.children) part.renderOrder = stub.renderOrder; look.object.add(hat.group); look.hair(1); }  // the hat sits on her head, the hair lies flat under it

  const extras = hat ? undefined : mineStyle(look, query.get("pin"), query.get("locks"));
  looks.set(scene, look); look.posture = POSTURE; seated.set(scene, POSTURE); let fold = 0, was = NaN; const update = scene.update, dispose = scene.dispose, reset = scene.reset, head = [0, 0, 0], chest = [0, 0, 0];
  /** the folding follows the result, and the posture gives way a little: head up, chest straighter (more on the motorcycle) */
  let tucking = 0; const follow = (time: number): void => { const dt = Number.isNaN(was) || time < was ? 0 : time - was; was = time; const goal = ended(controller) ? 1 : 0; fold = goal > fold ? Math.min(goal, fold + dt / FOLD_IN) : Math.max(goal, fold - dt / FOLD_OUT); look.cross = fold; look.reach = OUTFIT === "dress" ? 2.2 : 1; const k0 = fold * fold * (3 - 2 * fold), bike = seated.get(scene) === BIKE; lift.up = (bike ? UP_BIKE : UP) * k0; lift.side = LEAN * k0; if (OUTFIT === "dress" && bike && Math.abs(k0 - tucking) > .01) { tucking = k0; const gm = look.mesh.geometry, ps = gm.getAttribute("position"); tuckInto(ps.array as Float32Array, look.data, TUCK_BIKE, k0); ps.needsUpdate = true; } const p = seated.get(scene) ?? look.posture; if (p) { const k = fold * fold * (3 - 2 * fold); look.posture = fold > 0 ? { ...p, chest: { ...p.chest, rest: p.chest.rest - LIFT_CHEST * k * (p.waist ? 1 : .3) + BREATH * k * Math.sin(time / 1600 * Math.PI) }, head: { ...p.head, rest: p.head.rest - LIFT_HEAD * k } } : p; } };
  if (teaEnd) look.object.add(teaEnd.group); if (tea) { look.object.add(tea.group); look.object.add(mark); mark.visible = false; }
  /** where the hands go in the tea finish: the saucer in the left hand in front of the chest, the cup in the right hand, lifted to the lips on its way up and tipped a little towards the face */
  const teaTargets: Tea = (point, vec, head, R) => {
    chestR.set(R); const s = teaEase(teaL), tm = loopT(teaT), pulse = tm > 2000 && tm < 2900 ? Math.sin((tm - 2000) / 900 * Math.PI) : 0, tilt = -(TILT * s + 4 * pulse) * DEG_, c = Math.cos(tilt), n = Math.sin(tilt), rot = (v: number[]): number[] => [v[0]!, v[1]! * c - v[2]! * n, v[1]! * n + v[2]! * c];
    const mouth = head(tune.mouth), rim = vec(rot([0, CUP_R, CUP_RIM])), hold = vec(tune.hold), mouthBase = [mouth[0]! - rim[0]! + hold[0]!, mouth[1]! - rim[1]! + hold[1]!, mouth[2]! - rim[2]! + hold[2]!];
    const sa = point([0, -.40, .64]), base = point([0, -.40, .64 + .0066 * CUP_SCALE]), sp = (1 - tune.rest) * s + tune.rest * teaEase((teaT - TEA_LIFT) / TEA_UP) /* after the sip the cup stays tune.rest of the way up to the mouth (still above the headlight) instead of going all the way down */, cup = [base[0]! + (mouthBase[0]! - base[0]!) * sp, base[1]! + (mouthBase[1]! - base[1]!) * sp, base[2]! + (mouthBase[2]! - base[2]!) * sp];
    saucerAt[0] = sa[0]!; saucerAt[1] = sa[1]!; saucerAt[2] = sa[2]!; cupAt[0] = cup[0]!; cupAt[1] = cup[1]!; cupAt[2] = cup[2]!; cupTilt = tilt; mark.position.set(mouth[0]!, mouth[1]!, mouth[2]!);
    const grip = vec(rot([.012 * CUP_SCALE, .075 * CUP_SCALE, -.045 * CUP_SCALE])), under = vec([.11, .02, -.065]);
    return { hands: { 14: [cup[0]! + grip[0]!, cup[1]! + grip[1]!, cup[2]! + grip[2]!], 9: [sa[0]! + under[0]!, sa[1]! + under[1]!, sa[2]! + under[2]!] }, poles: { 14: vec([-.5, -.25, -1]), 9: vec([.55, -.3, -1]) } };
  };
  const followTea = (time: number): void => {
    const dt = Number.isNaN(was) || time < was ? 0 : time - was; was = time; const end = results.get(controller); if (end && teaStart === undefined) teaStart = end.since; if (teaStart !== undefined && time < teaStart - 2000) { teaStart = undefined; frozen = undefined; }  /* only a real rewind starts it over: the game drops its result after 5.2 s and a recorder may step the clock back a frame */
    teaT = teaStart === undefined ? -1 : time - teaStart - Math.max(0, tune.delay) - Math.max(0, tune.smile); teaL = teaLift(teaT); const goal = teaT >= 0 ? 1 : 0; fold = goal > fold ? Math.min(goal, fold + dt / FOLD_IN) : Math.max(goal, fold - dt / FOLD_OUT); look.cross = fold; look.tea = teaT >= 0 ? teaTargets : null;
    const k0 = teaEase(fold), bike = seated.get(scene) === BIKE; lift.up = (bike ? 1 : .35) * tune.lift * (teaStart === undefined ? 0 : Math.min(1, Math.max(0, (time - teaStart) / 1500))); lift.side = 0; if (OUTFIT === "dress" && bike && Math.abs(k0 - tucking) > .01) { tucking = k0; const gm = look.mesh.geometry, ps = gm.getAttribute("position"); tuckInto(ps.array as Float32Array, look.data, TUCK_BIKE, k0); ps.needsUpdate = true; } mark.visible = !!tune.debug;
    const p = seated.get(scene) ?? look.posture; if (p) look.posture = fold > 0 ? { ...p, chest: { ...p.chest, rest: p.chest.rest - LIFT_CHEST * k0 * (p.waist ? 1 : .3) }, head: { ...p.head, rest: p.head.rest - LIFT_HEAD * k0 + HEAD_DOWN * teaEase(teaL) } } : p;
  };
  /** driving with tea: where the hands go. The wheel hand stays where the game puts it, a little higher and towards the middle (the top of the wheel); the cup hand carries the cup between a resting place in front of the chest and the mouth, trailing the chest like a spring. */
  const sp = [0, 0, 0], sv = [0, 0, 0], off = [0, 0, 0]; let spInit = false, driveFold = 0, handed = false, driveClock = 0;
  const gripAt = [0, 0, 0];
  const driveLift = (t: number): number => { const P = drive.period, x = t % P, a = P * .16, b = P * .30, c = P * .56, d = P * .72; return x < a ? 0 : x < b ? teaEase((x - a) / (b - a)) : x < c ? 1 : x < d ? 1 - teaEase((x - c) / (d - c)) : 0; };
  const driveTargets: Tea = (point, vec, head, R, current) => {
    chestR.set(R); const k = 1, tilt = -(TILT * .25) * DEG_, c = Math.cos(tilt), n = Math.sin(tilt), rot = (v: number[]): number[] => [v[0]!, v[1]! * c - v[2]! * n, v[1]! * n + v[2]! * c];
    const mouth = head(drive.hold), rim = vec(rot([0, CUP_R, CUP_RIM])), mouthBase = [mouth[0]! - rim[0]!, mouth[1]! - rim[1]!, mouth[2]! - rim[2]!], rest = seated.get(scene) === BIKE ? head([-.22, -.40, .74]) : point([.20, -.42, .30]), base = [rest[0]! + off[0]!, rest[1]! + off[1]!, rest[2]! + off[2]!];
    const cup = [base[0]! + (mouthBase[0]! - base[0]!) * k, base[1]! + (mouthBase[1]! - base[1]!) * k, base[2]! + (mouthBase[2]! - base[2]!) * k]; cupAt[0] = cup[0]!; cupAt[1] = cup[1]!; cupAt[2] = cup[2]!; cupTilt = tilt;
    const grip = vec(rot([.012 * CUP_SCALE, .075 * CUP_SCALE, -.045 * CUP_SCALE])), wheel = current[9]!; gripAt[0] = grip[0]!; gripAt[1] = grip[1]!; gripAt[2] = grip[2]!;
    return { hands: { 14: [cup[0]! + grip[0]!, cup[1]! + grip[1]!, cup[2]! + grip[2]!], 9: [wheel[0]! + .16, wheel[1]! - .10, wheel[2]! + .09] }, poles: { 14: vec([-.5, -.25, -1]), 9: vec([.55, -.3, -1]) } };
  };
  const followDrive = (time: number): void => {
    if (ended(controller)) { if (!handed) { handed = true; fold = driveFold; } if (TEA_MODE) { followTea(time); return; } look.tea = null; teaT = -1; follow(time); return; }
    handed = false; const dt = Number.isNaN(was) || time < was ? 0 : Math.min(50, time - was); was = time; driveClock = time; driveFold = Math.min(1, driveFold + dt / 600); look.cross = driveFold; look.tea = driveTargets; teaT = 1e6; lift.up = 0; lift.side = 0; mark.visible = false; tea!.saucer.visible = false;
    const G = look.globals, ch = [G[3 * 12 + 3]!, G[3 * 12 + 7]!, G[3 * 12 + 11]!]; if (!spInit) { for (let i = 0; i < 3; i++) sp[i] = ch[i]!; spInit = true; }
    const w = 2 * Math.PI * drive.hz, steps = Math.max(1, Math.ceil(dt / 8)), h = dt / 1000 / steps; for (let s = 0; s < steps; s++) for (let i = 0; i < 3; i++) { sv[i] = sv[i]! + (w * w * (ch[i]! - sp[i]!) - 2 * drive.zeta * w * sv[i]!) * h; sp[i] = sp[i]! + sv[i]! * h; }
    for (let i = 0; i < 3; i++) off[i] = Math.max(-.5, Math.min(.5, (sp[i]! - ch[i]!) * drive.sway)); off[2] = off[2]! + drive.bob * Math.sin(time / 330);
  };
  const bowHands: Tea = (point, vec) => ({ hands: { 14: point(bow.hr), 9: point(bow.hl) }, poles: { 14: vec(bow.pr), 9: vec(bow.pl) } });
  { const at0 = floor.at.bind(floor); floor.at = (x: number, y: number): number => bow.on ? (bow.ground ?? -.71) : at0(x, y); } const shadow = (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - n / 2 + .5, y - n / 2 + .5) / (n / 2), a = Math.max(0, 1 - r); const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.round(255 * Math.min(1, a * 1.6) ** 1.5); } const t = new DataTexture(d, n, n); t.needsUpdate = true; t.magFilter = LinearFilter; t.minFilter = LinearFilter; const m = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .5, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = stub.renderOrder + 1; m.visible = false; m.frustumCulled = false; look.object.add(m); return m; })();
  let hemOn = ""; const bowHem = (): void => { const w = bow.on ? 1 : 0, key = w + ":" + bow.hemF + ":" + bow.hemW; if (key === hemOn) return; hemOn = key; setRide(w ? 0 : 1); const g = look.mesh.geometry, pos = g.getAttribute("position"); (pos.array as Float32Array).set(w ? longHem(look.data, tucked(look.data, COAT_STAND)) : tucked(look.data, COAT_BIKE)); pos.needsUpdate = true; g.computeBoundingSphere(); }; const bowStep = (): void => { if (bow.u != null) { Object.assign(bow, bow.dis ? bowAt(bow.u, KEYS_D) : bowAt(bow.u)); bow.auto = 0; bow.flatFeet = bow.dis ? 1 : bow.flatFeet; bow.face = bow.dis ? (bow.u > 3.4 ? 1 : bow.u < 1.0 ? 11 : 0) : bow.u > 4.4 ? 1 : bow.u > 2.6 && bow.u < 4.1 ? 10 : 0; const q = (a: number, b: number): number => ease(Math.min(1, Math.max(0, (bow.u - a) / (b - a)))); bow.pinch = .55 * (q(2.2, 2.9) - q(3.9, 4.6)); } setPinch(1, bow.on ? bow.pinch ?? 0 : 0); bowHem(); shadow.visible = !!bow.on; if (bow.on) { shadow.position.set(bow.stand ? bow.root[0] : (bow.fR[0] + bow.fL[0]) / 2, bow.stand ? bow.root[1] : (bow.fR[1] + bow.fL[1]) / 2, (bow.ground ?? -.71) + (bow.shadowUp ?? .05)); shadow.scale.set(bow.shadowW ?? .42, bow.shadowH ?? .28, 1); (shadow.material as any).opacity = bow.shadowA ?? .8; (shadow.material as any).depthTest = !bow.shadowNoDepth; shadow.renderOrder = bow.shadowOrder ?? 5; } if (!bow.on) { look.cross = 0; look.tea = null; look.after = null; look.stretch = 0; look.legs = 0; return; } look.cross = 1; look.reach = 1; look.tea = bowHands; look.stretch = bow.stretch; look.legs = 0; look.posture = { chest: { rest: bow.lean, give: 0, soft: 25 }, head: { rest: bow.head, give: 0, soft: 20 }, waist: bow.waist, roll: bow.roll } as Posture; look.after = (G, inv, rest) => { const up = bow.feetUp ?? 0; let fR = bow.fR, fL = bow.fL; if (bow.stand) { const a = (bow.yaw + (bow.yawOff ?? 0)) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), hw = bow.hipW ?? .10, st = bow.step ?? .06, put = (x: number, y: number): number[] => [bow.root[0] + c * x - n * y, bow.root[1] + n * x + c * y, bow.ground ?? -.71]; fR = put(hw, -st); fL = put(-hw, st); /* chain 16-18 is on her left (+x), so the first target is the left foot */ } let fz = fR[2]! + up; if (bow.auto) fz = Math.max(bow.ground ?? -.71, G[11]! - .34); let tR = [fR[0]!, fR[1]!, fz], tL = [fL[0]!, fL[1]!, fL[2]! + up]; if (bow.dis && bow.u != null) { const g = (b: number): number[] => [G[b * 12 + 3]!, G[b * 12 + 7]!, G[b * 12 + 11]!], g1 = g(18), g2 = g(22), TOUCH = 1.65, wl = ease(Math.min(1, Math.max(0, (bow.u - .8) / (TOUCH - .8)))); /* the left foot reaches down to the ground by TOUCH, then stays; the legs only grow */ tR = tR.map((x, k) => g1[k]! + (x - g1[k]!) * wl); if (bow.u < 1.4) { const w = ease(Math.min(1, Math.max(0, (bow.u - .8) / .6))); tL = tL.map((x, k) => g2[k]! + (x - g2[k]!) * w); } if (bow.log) bow.log.push([bow.u, G[11]!, g(18)[2]!, g(22)[2]!, tR[2]!]); } bow.grow = feet(G, inv, rest, [tR, tL], [bow.kr, bow.kl]); }; };
  scene.update = (time: number, camera: any, width: number, height: number, context: unknown, lod: any) => {

    update(time, camera, width, height, context, { ...lod, outlines: false }); if (!pose) return; mine.toonEnv.value = light.toonEnv.value ?? look.textures.white; mine.clientWorld.value.copy(light.clientWorld.value); mine.normalUvOffset.value.copy(light.normalUvOffset.value); if (lod?.animate === false) return;
    if (BOW) bowStep(); else (DRIVE ? followDrive : TEA_MODE ? followTea : follow)(time); look.pose(pose); look.turnOf(5, head); look.turnOf(3, chest); look.object.updateWorldMatrix(true, false); strands.step(time, look.object.matrixWorld, head, chest); floor.refresh(); strands.settle(look, floor); look.pose(pose, strands.turns); if (hat || extras) { look.since(5, nod); hat?.wear(nod); extras?.wear(nod); } const f = faceOf(controller, time);
    const mood = BOW && bow.face != null ? bow.face : TEA_MODE && teaStart != null ? teaFace(teaT, tune.calm) ?? f : f;

    look.face(mood);
    if (tea && DRIVE && look.tea === driveTargets) { const G = look.globals; for (let i = 0; i < 3; i++) cupAt[i] = G[14 * 12 + 3 + 4 * i]! - gripAt[i]!; }
    const finishing = !!teaEnd && ended(controller); if (tea) tea.place(chestR, saucerAt, cupAt, cupTilt, finishing ? 0 : teaEase(teaT / 350)); if (teaEnd) teaEnd.place(chestR, saucerAt, cupAt, cupTilt, finishing ? teaEase(teaT / 350) : 0); look.view(width, height);
  };
  scene.reset = () => {


    results.delete(controller); latched.delete(controller);
    teaStart = frozen = finished = undefined;
    root.length = 0; fold = 0; was = NaN; lift.up = lift.side = 0;
    if (autoOff && BOW) {
      BOW = false;
      Object.assign(bow, { on: 0, u: null, face: null, frz: null, frzP: null, headTurn: null });
      bowStep(); look.posture = seated.get(scene) ?? POSTURE;
    }
    strands.reset(); return reset(); }; scene.dispose = () => {


    mark.geometry.dispose(); mark.material.dispose();
    for (const set of [tea,teaEnd]) set?.group.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose(); });
    extras?.dispose(); hat?.dispose(); look.dispose(); return dispose(); }; (globalThis as any).__look = { tea, look, hat, strands, floor, scene, stub, controller, outside }; return scene;
}

return { skinnedRider, onKart };
}
