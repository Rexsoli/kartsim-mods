// How the rider is drawn: one mesh, moved by the bones on the graphics card, one shader for skin, cloth, hair, metal and gems, and a second pass for the drawn lines around every shape.
import { BackSide, BufferAttribute, BufferGeometry, Color, FrontSide, Group, Matrix4, Mesh, ShaderMaterial, Vector2, Vector3, type Texture } from "three";
import type { RiderData } from "./format.ts";
import { inverse, times, turnVector } from "./matrix.ts";
import { embrace, plant, sit, type Posture, type Tea } from "./posture.ts";
const SKIN = /* glsl */`
  uniform vec4 uBones[BONES * 3];
  attribute vec4 aBone; attribute vec4 aWeight;
  mat4 bone(float which) { int i = int(which + .5) * 3; vec4 a = uBones[i], b = uBones[i + 1], c = uBones[i + 2]; return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
  #ifdef HAT
  attribute vec4 aHat; uniform float uPress; uniform float uLift; varying float vHide;
  vec3 placed(vec3 p) { vHide = aHat.w * REACH - uLift; return p + aHat.xyz * (REACH * uPress); }
  float drawn() { return 1. - uPress * smoothstep(.02, .06, length(aHat.xyz) * REACH); }  // hair that is pressed flat gets no line of its own
  #else
  vec3 placed(vec3 p) { return p; }
  float drawn() { return 1.; }
  #endif
  mat4 skinning() { return bone(aBone.x) * aWeight.x + bone(aBone.y) * aWeight.y + bone(aBone.z) * aWeight.z + bone(aBone.w) * aWeight.w; }
`;
const VERTEX = /* glsl */`
  #include <fog_pars_vertex>
  ${SKIN}
  attribute vec3 aTangent; attribute vec4 aColor; attribute vec4 aInfo;
  uniform mat4 clientWorld; uniform vec2 normalUvOffset;
  varying vec3 vN; varying vec3 vT; varying vec3 vV; varying vec3 vUp; varying vec4 vColor; varying vec4 vInfo; varying vec2 vUv0; varying vec2 vToon;
  void main() {
    mat4 m = skinning(); vec3 p = (m * vec4(placed(position), 1.)).xyz, n = normalize(mat3(m) * normal), t = normalize(mat3(m) * aTangent);
    vN = normalize(normalMatrix * n); vT = normalize(mat3(modelViewMatrix) * t); vUp = mat3(viewMatrix) * vec3(0., 1., 0.); vColor = aColor; vInfo = aInfo; vUv0 = uv;
    vec3 direction = -vec3(clientWorld[0][2], clientWorld[1][2], clientWorld[2][2]) / max(1e-6, length(clientWorld[0].xyz)); vToon = vec2(.3 * (dot(n, direction) + normalUvOffset.x), normalUvOffset.y);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
/** hair inside the hat is not drawn */
const HIDE = /* glsl */`
  #ifdef HAT
  varying float vHide;
  uniform float uPress;
  void hide() { if (vHide > 0.) discard; }
  float worn(float shade) { return mix(1., shade, uPress); }
  #else
  void hide() {}
  float worn(float shade) { return 1.; }
  #endif
`;
const FRAGMENT = /* glsl */`
  #include <fog_pars_fragment>
  ${HIDE}
  uniform sampler2D uAtlas; uniform sampler2D uFace; uniform sampler2D uStrand; uniform sampler2D toonEnv; uniform float uToon; uniform vec3 uLight; uniform int uDebug;
  varying vec3 vN; varying vec3 vT; varying vec3 vV; varying vec3 vUp; varying vec4 vColor; varying vec4 vInfo; varying vec2 vUv0; varying vec2 vToon;
  void main() {
    hide(); int kind = int(vInfo.x * 255. + .5); float gloss = vInfo.y, rnd = vInfo.z, useMap = vInfo.w; vec3 N = normalize(vN), V = normalize(vV), up = normalize(vUp); if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(up * uLight.y + vec3(uLight.x, 0., 0.) + V * uLight.z), H = normalize(L + V); float ao = vColor.a * worn(vInfo.z), nl = dot(N, L), nv = clamp(dot(N, V), 0., 1.), wrap = nl * .5 + .5; vec3 base = vColor.rgb, c;
    if (kind == 2) {  // hair as on the cover: broad soft light and shade on every mass, a few faint strand lines only in places, one wide highlight that fades at all its edges, a warm rim
      vec4 s = texture2D(uStrand, vUv0); vec3 T = normalize(vT - N * dot(vT, N));
      float lit = smoothstep(.30, .84, wrap + (s.r - .5) * .05); vec3 deep = base * vec3(.76, .52, .46); c = mix(deep, base, lit); c = mix(c * vec3(.50, .28, .27), c, smoothstep(.0, .95, ao)); c = mix(c, c * vec3(.80, .66, .66), s.g * .5 * (1. - gloss));
      float d1 = dot(normalize(T + N * .07), H) + .02 + (s.b - .5) * .13, a = exp(-d1 * d1 / .0085), on = smoothstep(.15, .75, nl) * smoothstep(-.05, .35, dot(N, up)) * ao * ao * (1. - gloss); c += (base * vec3(.12, .30, .80) + .015) * a * on * mix(.45, 1., s.r);
      float rim = pow(1. - nv, 2.3) * smoothstep(-.45, .6, dot(N, up)); c += vec3(1., .60, .30) * rim * .46 * mix(.35, 1., ao);
    } else if (kind == 0) {  // skin
      vec4 f = texture2D(uFace, vUv0); base = mix(base, f.rgb, useMap); float lit = smoothstep(.26, .62, wrap); c = mix(base * vec3(.97, .83, .805), base, lit); c = mix(c * vec3(.84, .60, .56), c, smoothstep(.05, .85, mix(ao, 1., .65 * useMap)));  /* hair must not leave smudges beside the eyes */ float rim = pow(1. - nv, 3.5); c += vec3(1., .72, .62) * rim * .10;
    } else if (kind == 3) {  // gold: a painted-looking metal, light and dark bands by the direction of the surface
      vec3 R = reflect(-V, N); float y = dot(R, up) * .5 + .5, band = smoothstep(.42, .50, y) * (1. - smoothstep(.62, .74, y) * .55) + smoothstep(.86, .93, y); c = mix(base * mix(vec3(.45, .33, .26), vec3(.84, .67, .46), gloss), base * 1.12, clamp(band, 0., 1.)); c += vec3(1., .95, .75) * pow(max(0., dot(N, H)), 40.) * .8; c *= mix(.55, 1., ao);
    } else if (kind == 4) {  // gem
      float f = pow(1. - nv, 1.5); c = mix(base * 1.25 + vec3(.10, .06, .02), base * vec3(.55, .30, .30), f); c += vec3(1., .85, .7) * pow(max(0., dot(N, H)), 60.) + vec3(1., .5, .25) * pow(max(0., dot(N, normalize(-L + V * 1.4))), 8.) * .35;
    } else if (kind == 5) c = base * mix(.75, 1., ao);  // flat colour
    else {  // cloth
      vec4 t = texture2D(uAtlas, vUv0); base = mix(base, t.rgb, useMap); float g = max(gloss, (1. - t.a) * useMap), dark = 1. - max(base.r, max(base.g, base.b)); float lit = smoothstep(.22, .66, wrap); vec3 shade = mix(base * vec3(.76, .72, .86), base * .55, dark); c = mix(shade, base, lit);
      c = mix(c * mix(vec3(.60, .53, .66), vec3(.5), dark), c, smoothstep(.0, .9, ao)); c += vec3(.95, .95, 1.) * pow(max(0., dot(N, H)), mix(14., 60., g)) * g * .55 * ao; c += (vec3(.35, .33, .42) * dark + .05) * pow(1. - nv, 3.) * smoothstep(-.3, .6, dot(N, up)) * .8;
    }
    if (uDebug == 1) c = vec3(ao); else if (uDebug == 2) c = N * .5 + .5; else if (uDebug == 3) c = vColor.rgb;
    vec3 env = mix(vec3(1.), texture2D(toonEnv, vToon).rgb, uToon); gl_FragColor = vec4(clamp(c, 0., 1.) * env, 1.);
    #include <fog_fragment>
  }`;
const LINE_VERTEX = /* glsl */`
  #include <fog_pars_vertex>
  ${SKIN}
  attribute vec4 aLine; uniform vec2 uView; uniform float uWidth; varying vec3 vLine; varying float vWide;
  void main() {
    mat4 m = skinning(); vec3 p = (m * vec4(placed(position), 1.)).xyz, n = normalize(normalMatrix * mat3(m) * normal); vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
    float pixel = projectionMatrix[1][1] * uView.y * .5 / max(.05, -mvPosition.z), unit = uView.y / 1080., w = clamp(uWidth * pixel, .38 * unit, 3.2 * unit) * aLine.w * 2. * drawn(); vec2 d = n.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0.);
    gl_Position.xy += d * w * min(1., l * 4.) * 2. / uView * gl_Position.w; gl_Position.z += .00006 * gl_Position.w; vLine = aLine.rgb; vWide = aLine.w * drawn();
    #include <fog_vertex>
  }`;
const LINE_FRAGMENT = /* glsl */`
  #include <fog_pars_fragment>
  ${HIDE}
  varying vec3 vLine; varying float vWide; void main() { hide(); if (vWide < .004) discard; gl_FragColor = vec4(vLine, 1.);
    #include <fog_fragment>
  }`;
/** the brows once more, seen through the hair in front of them as in Yixuan's black-and-white picture: the painted face around the brows, its depth moved towards the camera; hair further ahead than NEAR metres and everything behind the head still hides them */
const BROW_VERTEX = /* glsl */`
  #include <fog_pars_vertex>
  ${SKIN}
  varying vec2 vUv0;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4((skinning() * vec4(placed(position), 1.)).xyz, 1.), near = projectionMatrix * vec4(mvPosition.xyz * (1. - NEAR / max(NEAR * 2., length(mvPosition.xyz))), 1.); vUv0 = uv; gl_Position = projectionMatrix * mvPosition; gl_Position.z = near.z / near.w * gl_Position.w;
    #include <fog_vertex>
  }`;
const BROW_FRAGMENT = /* glsl */`
  #include <fog_pars_fragment>
  uniform sampler2D uFace; varying vec2 vUv0;
  void main() { vec3 f = texture2D(uFace, vUv0).rgb; float a = 1. - smoothstep(.34, .47, f.g); if (a < .02) discard; gl_FragColor = vec4(f, a * .86);
    #include <fog_fragment>
  }`;
/** heights in the face picture between which brows can lie */
const BROWS = [.371, .517] as const;
export type Pose = ArrayLike<number>[];
export interface Textures { atlas: Texture; faces: Map<number, Texture>; strand: Texture; white: Texture }
export interface BaseBone { localBind: ArrayLike<number>; parentIndex: number; enabled: number | boolean }

export class RiderLook {
  readonly object = new Group(); readonly globals: Float64Array; readonly palette: Float32Array; readonly mesh: Mesh; readonly lines: Mesh; readonly brows: Mesh; readonly material: ShaderMaterial; readonly lineMaterial: ShaderMaterial; readonly browMaterial: ShaderMaterial; private readonly inverses: Float64Array; readonly total: number;
  /** the hair: 1 = pressed under the hat, 0 = free and complete. rise: how far (metres) the hat has been lifted; what it no longer covers is drawn again */
  hair(pressed: number, rise = pressed > 0 ? 0 : 9): void { this.press.value = pressed; this.lift.value = rise; }
  private readonly press = { value: 1 }; private readonly lift = { value: 0 };
  constructor(readonly data: RiderData, readonly base: BaseBone[], readonly textures: Textures) {
    const total = this.total = base.length + data.bones.length; this.globals = new Float64Array(total * 12); this.palette = new Float32Array(total * 12); this.inverses = new Float64Array(total * 12);
    // the rest position of every joint comes from the skeleton itself (the archive leaves joints that carry no skin without a usable inverse)
    const rest = new Float64Array(base.length * 12); base.forEach((b, i) => { if (i === 0) rest.set(b.localBind as number[], 0); else if (b.enabled) times(rest as any, i * 12, rest, b.parentIndex * 12, b.localBind, 0); else rest.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12); this.inverses.set(inverse(rest.subarray(i * 12, i * 12 + 12)), i * 12); }); this.rest = rest; data.bones.forEach((b, i) => { this.inverses.set([1, 0, 0, -b.head[0], 0, 1, 0, -b.head[1], 0, 0, 1, -b.head[2]], (base.length + i) * 12); });
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(data.position, 3)); g.setAttribute("normal", new BufferAttribute(data.normal, 4, true)); g.setAttribute("aTangent", new BufferAttribute(data.tangent, 4, true)); g.setAttribute("uv", new BufferAttribute(data.uv, 2)); g.setAttribute("aColor", new BufferAttribute(data.color, 4, true)); g.setAttribute("aInfo", new BufferAttribute(data.info, 4, true)); g.setAttribute("aBone", new BufferAttribute(data.bone, 4)); g.setAttribute("aWeight", new BufferAttribute(data.weight, 4, true)); g.setAttribute("aLine", new BufferAttribute(data.line, 4, true)); g.setIndex(new BufferAttribute(data.index, 1));
    const fog = () => ({ fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 1 }, fogDensity: { value: .00025 } }), bones = { value: this.palette }, hat: Record<string, number | string> = data.hat ? { HAT: 1, REACH: ".42" } : {}, under: Record<string, { value: number }> = data.hat ? { uPress: this.press, uLift: this.lift } : {}; if (data.hat) g.setAttribute("aHat", new BufferAttribute(data.hat, 4, true));
    this.material = new ShaderMaterial({ name: "rider skin", defines: { BONES: total, ...hat }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: FrontSide, uniforms: { ...under, uBones: bones, uAtlas: { value: textures.atlas }, uFace: { value: textures.faces.get(0) ?? textures.white }, uStrand: { value: textures.strand }, toonEnv: { value: textures.white }, uToon: { value: 0 }, uLight: { value: new Vector3(-.28, .86, .52) }, uDebug: { value: 0 }, clientWorld: { value: new Matrix4() }, normalUvOffset: { value: new Vector2() }, ...fog() } });
    this.lineMaterial = new ShaderMaterial({ name: "rider skin lines", defines: { BONES: total, ...hat }, vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, side: BackSide, uniforms: { ...under, uBones: bones, uView: { value: new Vector2(1920, 1080) }, uWidth: { value: .0026 }, ...fog() } });
    this.browMaterial = new ShaderMaterial({ name: "rider skin brows", defines: { BONES: total, NEAR: ".24", ...hat }, vertexShader: BROW_VERTEX, fragmentShader: BROW_FRAGMENT, side: FrontSide, transparent: true, depthWrite: false, uniforms: { ...under, uBones: bones, uFace: this.material.uniforms.uFace!, ...fog() } });
    const over = new BufferGeometry(), face = data.groups.find(p => p.name === "face"), some: number[] = [], brow = (v: number): boolean => !!face && v >= face.start && v < face.start + face.count && data.position[v * 3 + 1]! < -.1 && data.uv[v * 2 + 1]! > BROWS[0] && data.uv[v * 2 + 1]! < BROWS[1]; for (let t = 0; t < data.index.length; t += 3) if (brow(data.index[t]!) && brow(data.index[t + 1]!) && brow(data.index[t + 2]!)) some.push(data.index[t]!, data.index[t + 1]!, data.index[t + 2]!); for (const k of ["position", "uv", "aBone", "aWeight", ...(data.hat ? ["aHat"] : [])]) over.setAttribute(k, g.getAttribute(k)); over.setIndex(some); this.brows = new Mesh(over, this.browMaterial); this.brows.name = "rider-skin-brows"; this.brows.renderOrder = 1;
    for (const m of [this.material, this.lineMaterial, this.browMaterial]) { m.toneMapped = false; m.fog = true; } this.mesh = new Mesh(g, this.material); this.lines = new Mesh(g, this.lineMaterial); this.mesh.frustumCulled = this.lines.frustumCulled = this.brows.frustumCulled = false; this.mesh.name = "rider-skin"; this.lines.name = "rider-skin-lines"; this.object.add(this.mesh, this.lines, this.brows);
  }
  face(index: number): void { const t = this.textures.faces.get(index) ?? this.textures.faces.get(0); if (t) this.material.uniforms.uFace!.value = t; }
  /** pose: the game's 24 matrices relative to their parents. extra: turns of the added bones (3x3, row by row, in the model's axes) */
  pose(pose: Pose, extra?: Float64Array): void {
    const G = this.globals, n = this.base.length; for (let i = 0; i < n; i++) { const b = this.base[i]!; if (i === 0) G.set(pose[0] as number[], 0); else if (b.enabled) times(G as any, i * 12, G, b.parentIndex * 12, pose[i]!, 0); else G.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12); } if (this.posture) { sit(G, this.inverses, this.rest, this.posture); embrace(G, this.inverses, this.rest, this.cross, this.reach, this.tea ?? undefined, this.stretch); plant(G, this.inverses, this.rest, this.legs); this.after?.(G, this.inverses, this.rest); }
    const D = this.scratch; this.data.bones.forEach((b, k) => { const i = n + k; // the added bones stand upright in the model's rest position; their parent's movement since then is D
      if (b.parent < n) times(D, 0, G, b.parent * 12, this.inverses, b.parent * 12); else times(D, 0, G, b.parent * 12, this.inverses, b.parent * 12); const R = extra, o = k * 9, [x, y, z] = b.head;
      const L = R ? [R[o]!, R[o + 1]!, R[o + 2]!, x, R[o + 3]!, R[o + 4]!, R[o + 5]!, y, R[o + 6]!, R[o + 7]!, R[o + 8]!, z] : [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; times(G as any, i * 12, D, 0, L, 0); });
    for (let i = 0; i < this.total; i++) times(this.palette as any, i * 12, G, i * 12, this.inverses, i * 12);
  }
  /** how far joint i has turned since the rest position: a turn vector in the model's axes */
  turnOf(i: number, out: number[]): void { times(this.scratch, 0, this.globals, i * 12, this.inverses, i * 12); turnVector(this.scratch, out); }
  /** the movement of joint i since the rest position: 3x4, row by row */
  since(i: number, out: Float64Array): void { times(out, 0, this.globals, i * 12, this.inverses, i * 12); }
  /** how she sits; null = exactly as the game moves her */
  /** 0..1: how far the arms are folded over the chest */ cross = 0; /** how far across the chest the hands go (1 = as set in posture.ts) */ reach = 1; /** the hat salute: hand targets, how far the legs are drawn when she stands, how far an arm may be drawn */ tea: Tea | null = null; legs = 0; /** a last word on the pose (the court bow): called with the joints, the inverses and the rest pose */ after: ((G: Float64Array, inverses: Float64Array, rest: Float64Array) => void) | null = null; stretch = 0; posture: Posture | null = null; private readonly rest: Float64Array;
  private scratch = new Float64Array(12);
  view(width: number, height: number): void { this.lineMaterial.uniforms.uView!.value.set(width, height); }
  dispose(): void { this.object.removeFromParent(); this.mesh.geometry.dispose(); this.brows.geometry.dispose(); this.material.dispose(); this.browMaterial.dispose(); this.lineMaterial.dispose(); this.textures.atlas.dispose(); this.textures.strand.dispose(); this.textures.white.dispose(); for (const t of this.textures.faces.values()) t.dispose(); }
}
