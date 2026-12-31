// The pirate's tricorn: a part of its own, so that it can sit on her head or be taken off. One model file (hat-pirate.bin, format.ts) and one picture (hat-pirate.jpg); drawn like the rider, with the rider's light, fog and lines.
// The hat's own axes: x = her left, y = back, z = up out of the crown; the origin is the middle of the opening for the head, the front corner looks to -y. Metres of the rider's model.
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, Group, Mesh, ShaderMaterial, type Texture } from "three";
import type { RiderData } from "./format.ts";
import type { RiderLook } from "./look.ts";
const VERTEX = /* glsl */`
  #include <fog_pars_vertex>
  attribute vec4 aColor; attribute vec4 aInfo; uniform mat4 clientWorld; uniform vec2 normalUvOffset;
  varying vec3 vN; varying vec3 vV; varying vec3 vUp; varying vec4 vColor; varying float vMap; varying vec2 vUv0; varying vec2 vToon;
  void main() {
    vec3 n = normalize(mat3(PLACE) * normal); vN = normalize(normalMatrix * normal); vUp = mat3(viewMatrix) * vec3(0., 1., 0.); vColor = aColor; vMap = aInfo.w; vUv0 = uv;
    vec3 direction = -vec3(clientWorld[0][2], clientWorld[1][2], clientWorld[2][2]) / max(1e-6, length(clientWorld[0].xyz)); vToon = vec2(.3 * (dot(n, direction) + normalUvOffset.x), normalUvOffset.y);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`.replace("PLACE", "uPlace").replace("uniform mat4 clientWorld;", "uniform mat4 clientWorld; uniform mat4 uPlace;");
/** old leather: broad soft light, warm shade, no shine */
const FRAGMENT = /* glsl */`
  #include <fog_pars_fragment>
  uniform sampler2D uPicture; uniform sampler2D toonEnv; uniform float uToon; uniform vec3 uLight;
  varying vec3 vN; varying vec3 vV; varying vec3 vUp; varying vec4 vColor; varying float vMap; varying vec2 vUv0; varying vec2 vToon;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV), up = normalize(vUp); if (!gl_FrontFacing) N = -N; vec3 L = normalize(up * uLight.y + vec3(uLight.x, 0., 0.) + V * uLight.z); float ao = vColor.a, wrap = dot(N, L) * .5 + .5, nv = clamp(dot(N, V), 0., 1.);
    vec3 base = mix(vColor.rgb, texture2D(uPicture, vUv0).rgb, vMap), c = mix(base * vec3(.60, .54, .53), base * 1.06, smoothstep(.20, .74, wrap)); c = mix(c * vec3(.40, .355, .36), c, smoothstep(.0, .92, ao));
    c += base * vec3(.62, .56, .50) * pow(1. - nv, 3.) * smoothstep(-.3, .6, dot(N, up)) * mix(.3, 1., ao);
    vec3 env = mix(vec3(1.), texture2D(toonEnv, vToon).rgb, uToon); gl_FragColor = vec4(clamp(c, 0., 1.) * env, 1.);
    #include <fog_fragment>
  }`;
const LINE_VERTEX = /* glsl */`
  #include <fog_pars_vertex>
  attribute vec4 aLine; uniform vec2 uView; uniform float uWidth; varying vec3 vLine; varying float vWide;
  void main() {
    vec3 n = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; float pixel = projectionMatrix[1][1] * uView.y * .5 / max(.05, -mvPosition.z), unit = uView.y / 1080., w = clamp(uWidth * pixel, .38 * unit, 3.2 * unit) * aLine.w * 2.; vec2 d = n.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0.);
    gl_Position.xy += d * w * min(1., l * 4.) * 2. / uView * gl_Position.w; gl_Position.z += .00006 * gl_Position.w; vLine = aLine.rgb; vWide = aLine.w;
    #include <fog_vertex>
  }`;
const LINE_FRAGMENT = /* glsl */`
  #include <fog_pars_fragment>
  varying vec3 vLine; varying float vWide; void main() { if (vWide < .004) discard; gl_FragColor = vec4(vLine, 1.);
    #include <fog_fragment>
  }`;
export interface Grip { /** a point of the hat, in its own axes */ at: number[]; /** along the edge towards the front corner */ along: number[]; /** away from the crown */ out: number[]; /** up, out of the edge */ up: number[] }
export class Hat {
  readonly group = new Group();
  /** where the hand can take it: grip-right-front, grip-left-front, grip-right, grip-left, grip-front, grip-crown */ readonly grips = new Map<string, Grip>();
  /** the place of the hat's axes in the rider's model at rest while it sits on her head: 3x4, row by row */ readonly seat: number[];
  private readonly materials: ShaderMaterial[]; private readonly shape = new BufferGeometry();
  constructor(data: RiderData, picture: Texture, look: RiderLook) {
    const g = this.shape, u = look.material.uniforms, l = look.lineMaterial.uniforms; g.setAttribute("position", new BufferAttribute(data.position, 3)); g.setAttribute("normal", new BufferAttribute(data.normal, 4, true)); g.setAttribute("uv", new BufferAttribute(data.uv, 2)); g.setAttribute("aColor", new BufferAttribute(data.color, 4, true)); g.setAttribute("aInfo", new BufferAttribute(data.info, 4, true)); g.setAttribute("aLine", new BufferAttribute(data.line, 4, true)); g.setIndex(new BufferAttribute(data.index, 1));
    const fog = (from: typeof u) => ({ fogColor: from.fogColor!, fogNear: from.fogNear!, fogFar: from.fogFar!, fogDensity: from.fogDensity! });
    const skin = new ShaderMaterial({ name: "rider hat", vertexShader: VERTEX, fragmentShader: FRAGMENT, side: FrontSide, uniforms: { uPicture: { value: picture }, uPlace: { value: this.group.matrix }, toonEnv: u.toonEnv!, uToon: u.uToon!, uLight: u.uLight!, clientWorld: u.clientWorld!, normalUvOffset: u.normalUvOffset!, ...fog(u) } }), line = new ShaderMaterial({ name: "rider hat lines", vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, side: BackSide, uniforms: { uView: l.uView!, uWidth: l.uWidth!, ...fog(l) } });
    this.materials = [skin, line]; for (const m of this.materials) { m.toneMapped = false; m.fog = true; const mesh = new Mesh(g, m); mesh.name = m.name; mesh.frustumCulled = false; this.group.add(mesh); } this.group.matrixAutoUpdate = false; this.group.visible = false; this.group.name = "rider-hat";
    let seat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; for (const b of data.bones) { const a = b.axes!, h = b.head; if (b.name === "seat") seat = [a[0]!, a[3]!, a[6]!, h[0], a[1]!, a[4]!, a[7]!, h[1], a[2]!, a[5]!, a[8]!, h[2]]; else this.grips.set(b.name, { at: [...h], along: a.slice(0, 3), out: a.slice(3, 6), up: a.slice(6, 9) }); } this.seat = seat;
  }
  /** puts the hat anywhere in the rider's model space. m: 4x4 in the order of three.js (Matrix4.elements); null = not drawn */
  place(m: ArrayLike<number> | null): void { this.group.visible = !!m; if (!m) return; this.group.matrix.fromArray(m as number[]); this.group.matrixWorldNeedsUpdate = true; }
  /** on her head. head: the movement of joint 5 since the rest position (look.since(5)), 3x4 row by row; out: also gets that place, as a 4x4 in the order of three.js */
  wear(head: ArrayLike<number>, out: number[] | Float64Array = new Float64Array(16)): ArrayLike<number> { const H = head, S = this.seat; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = H[r * 4]! * S[c]! + H[r * 4 + 1]! * S[4 + c]! + H[r * 4 + 2]! * S[8 + c]! + (c === 3 ? H[r * 4 + 3]! : 0); out[3] = out[7] = out[11] = 0; out[15] = 1; this.place(out); return out; }
  dispose(): void { this.group.removeFromParent(); this.shape.dispose(); for (const m of this.materials) m.dispose(); }
}
