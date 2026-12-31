// A small cup and saucer of white porcelain with an orange band and a gold rim, for the finish where she drinks tea (?celebrate=tea).
// Drawn like the rider: flat toon shading with two tones, a dark line around the shape. Units are the model's (metres). Both parts are z-up, the cup's origin is the middle of its foot, the saucer's the middle of its bottom.
import { BackSide, BufferGeometry, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, ShaderMaterial, TorusGeometry, Vector2, Vector3 } from "three";
const VERTEX = /* glsl */`varying vec3 vN; void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAGMENT = /* glsl */`uniform vec3 uColor; varying vec3 vN;
  void main() { vec3 N = normalize(vN); float l = dot(N, normalize(vec3(-.35, .62, .70))) * .5 + .5, shade = mix(.70, 1., smoothstep(.30, .62, l)); float spec = smoothstep(.90, .93, l) * .28; gl_FragColor = vec4(uColor * shade + spec, 1.); }`;
const LINE_VERTEX = /* glsl */`uniform float uWidth; void main() { vec3 n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz += n * uWidth; gl_Position = projectionMatrix * p; }`;
const LINE_FRAGMENT = /* glsl */`uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.); }`;
const solid = (hex: number): ShaderMaterial => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uColor: { value: new Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255) } } });
const line = (): ShaderMaterial => new ShaderMaterial({ vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, side: BackSide, uniforms: { uColor: { value: new Vector3(.36, .17, .09) }, uWidth: { value: .0014 } } });
const PORCELAIN = 0xfff6ea, ORANGE = 0xf08a24, GOLD = 0xe2aa2e, TEA = 0xb4601c;
const lathe = (profile: [number, number][], steps = 28): BufferGeometry => { const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), steps); g.rotateX(Math.PI / 2); return g; };  // y (the lathe's axis) becomes z
function part(group: Group, geometry: BufferGeometry, hex: number, outline = true): void { group.add(new Mesh(geometry, solid(hex))); if (outline) group.add(new Mesh(geometry, line())); }
/** cup: foot on z = 0, lip at z = LIP (model size; CUP_SCALE below makes it bigger when drawn), the handle on the -x side */
const LIP = .040;
/** the cup is drawn CUP_SCALE times its model size so that it reads next to her big head and small hands */
export const CUP_SCALE = 4, CUP_RIM = .040 * CUP_SCALE, CUP_R = .0325 * CUP_SCALE;
function cup(hand: number): Group {
  const g = new Group();
  part(g, lathe([[0, 0], [.015, 0], [.017, .003], [.021, .007], [.027, .017], [.031, .029], [.0325, .040], [.0295, .040], [.0285, .036], [.022, .014], [0, .010]]), PORCELAIN);
  part(g, lathe([[.0300, .027], [.0311, .0295], [.0318, .0325], [.0322, .0355], [.0316, .0355], [.0311, .0325], [.0300, .0285]], 28), ORANGE, false);  // the orange band
  const rim = new TorusGeometry(.0311, .0013, 6, 28); rim.translate(0, 0, LIP); part(g, rim, GOLD, false);
  const foot = new TorusGeometry(.0155, .0012, 6, 20); foot.translate(0, 0, .0012); part(g, foot, GOLD, false);
  const tea = new CylinderGeometry(.0262, .0262, .0006, 24); tea.rotateX(Math.PI / 2); tea.translate(0, 0, .0345); part(g, tea, TEA, false);
  const handle = new TorusGeometry(.0125, .0034, 8, 16, Math.PI); handle.rotateZ(hand * Math.PI / 2); handle.rotateX(Math.PI / 2); handle.translate(-.0305 * hand, 0, .0235); part(g, handle, PORCELAIN);
    return g;
}
function saucer(): Group {
  const g = new Group();
  part(g, lathe([[0, .0], [.021, .0], [.024, .003], [.032, .0045], [.052, .0085], [.0585, .0125], [.0605, .0135], [.0585, .0140], [.050, .0105], [.034, .0075], [.0235, .0070], [0, .0066]], 36), PORCELAIN);
  part(g, lathe([[.0420, .0075], [.0432, .0095], [.0474, .0105], [.0480, .0102], [.0442, .0083], [.0428, .0073]], 36), ORANGE, false);
  const rim = new TorusGeometry(.0592, .0013, 6, 36); rim.translate(0, 0, .0134); part(g, rim, GOLD, false);
  return g;
}
export class TeaSet {
  readonly group = new Group(); readonly cup: Group; readonly saucer = saucer();
  /** hand: -1 = the handle is on the cup's -x side (held in the left hand), +1 = on the +x side (held in the right hand) */
  constructor(hand: -1 | 1 = -1) { this.cup = cup(-hand); this.group.add(this.cup, this.saucer); for (const o of [this.group, this.cup, this.saucer]) o.matrixAutoUpdate = false; this.group.visible = false; }
  private static readonly m = new Matrix4(); private static readonly t = new Matrix4();
  /** R: rotation (3x4 row-major, the chest's movement); the parts are put at their positions in the model's axes. tilt: radians about the chest's x axis; size: 0..1 */
  place(R: ArrayLike<number>, saucerAt: number[], cupAt: number[], tilt: number, size: number): void {
    this.group.visible = size > .001; if (!this.group.visible) return; const m = TeaSet.m, t = TeaSet.t, s = Math.max(.001, size) * CUP_SCALE;
    m.set(R[0]! * s, R[1]! * s, R[2]! * s, saucerAt[0]!, R[4]! * s, R[5]! * s, R[6]! * s, saucerAt[1]!, R[8]! * s, R[9]! * s, R[10]! * s, saucerAt[2]!, 0, 0, 0, 1); this.saucer.matrix.copy(m); this.saucer.matrixWorldNeedsUpdate = true;
    m.set(R[0]! * s, R[1]! * s, R[2]! * s, cupAt[0]!, R[4]! * s, R[5]! * s, R[6]! * s, cupAt[1]!, R[8]! * s, R[9]! * s, R[10]! * s, cupAt[2]!, 0, 0, 0, 1); t.makeRotationX(tilt); m.multiply(t); this.cup.matrix.copy(m); this.cup.matrixWorldNeedsUpdate = true;
    this.group.matrix.identity(); this.group.matrixWorldNeedsUpdate = true;
  }
}
