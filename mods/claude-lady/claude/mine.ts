// Optional pieces in the rest space of bone 5. Never writes to a finished model.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group,
  Mesh, MeshBasicMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import type { RiderLook } from "./look.ts";

type XYZ = [number, number, number];
export function mineStyle(look: RiderLook, pin: string | null, locks: string | null) {
  const queen = pin === "queen", crystal = queen || pin === "felix";
  if (!crystal && locks !== "wave" && locks !== "short") return;
  const pieces = new Group();
  pieces.matrixAutoUpdate = false;
  pieces.name = "mine-accessories";
  look.object.add(pieces);
  const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
  function part(shape: BufferGeometry, color: string) {
    const normal = shape.getAttribute("normal"), rgb = new Float32Array(3 * normal.count);
    const base = new Color(color);
    for (let i = 0; i < normal.count; ++i) {
      const light = .7 * normal.getZ(i) - .5 * normal.getY(i) - .35 * normal.getX(i);
      const shade = light > .65 ? 1.55 : light > .34 ? 1.06 : light > .05 ? .66 : .36;
      rgb[3*i] = base.r * shade;
      rgb[3*i+1] = base.g * shade;
      rgb[3*i+2] = base.b * shade;
    }
    shape.setAttribute("color", new BufferAttribute(rgb, 3));
    pieces.add(new Mesh(shape, material));
  }
  function curve(points: XYZ[], width: number, color: string, taper = false) {
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const tube = new TubeGeometry(path, 28, width, 8);
    if (taper) {
      const pos = tube.getAttribute("position");
      for (let i = 0; i <= 28; i++) {
        const t = i / 28, center = path.getPointAt(t);
        for (let j = 0; j <= 8; j++) {
          const k = i * 9 + j;
          const v = new Vector3().fromBufferAttribute(pos, k).lerp(center, t ** 2);
          pos.setXYZ(k, v.x, v.y, v.z);
        }
      }
      tube.computeVertexNormals();
    }
    part(tube, color);
  }
  if (crystal) {
    // Remove only the old emblem triangles from this scene's private draw index.
    const { data, mesh } = look, hide = new Uint8Array(data.count);
    for (const g of data.groups) if (g.name === "burst" || g.name === "burst gold")
      hide.fill(1, g.start, g.start + g.count);
    const index = data.index.filter((_, i) => !hide[data.index[i - i % 3]!] );
    mesh.geometry.setIndex(new BufferAttribute(index, 1));
    const metal = queen ? "#ddcee9" : "#ffc451";
    function gem(x: number, z: number, length: number, w: number, angle: number, color: string) {
      const vertices: number[] = [], ring = (i: number, h: number) =>
        [w * Math.cos(i * Math.PI / 3), w * Math.sin(i * Math.PI / 3), h];
      for (let i = 0; i < 6; i++) {
        const a = ring(i, 0), b = ring(i + 1, 0), c = ring(i, length * .69), d = ring(i + 1, length * .69);
        vertices.push(...a,...b,...c, ...b,...d,...c, ...c,...d,0,0,length, ...b,...a,0,0,-w);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
      g.rotateY(angle).translate(x,-.30,z);
      g.computeVertexNormals();
      part(g, color);
    }
    if (queen) {
      for (const side of [-1,1]) {
        const loop = new SphereGeometry(1, 12, 8);
        loop.scale(.13,.052,.078).rotateY(-side * .43).translate(-.56 + side * .11,-.24,1.59);
        part(loop,"#47213e");
      }
      curve([[-.57,-.28,1.55],[-.67,-.25,1.43],[-.64,-.22,1.28]],.036,"#492443");
      curve([[-.57,-.33,1.54],[-.52,-.375,1.67],[-.36,-.36,1.72],[-.27,-.31,1.70]],.016,metal);
    }
    gem(-.53,1.57,queen ? .31 : .37,.068,-.24,"#a45be4");
    gem(-.57,1.56,.24,.054,-.83,queen ? "#7133ab" : "#4acde7");
    gem(-.49,1.59,.25,.048,.22,queen ? "#dc90ff" : "#7578eb");
    curve([[-.68,-.31,1.61],[-.56,-.38,1.55],[-.44,-.36,1.64]],.018,metal);
    part(new SphereGeometry(.052,12,8).translate(-.55,-.38,1.55),metal);
    if (queen) {
      curve([[-.55,-.38,1.54],[-.55,-.38,1.42]],.006,metal);
      part(new SphereGeometry(1,5,4).scale(.032,.03,.057).translate(-.55,-.38,1.40),"#bb69f4");
    }
  }
  if (locks === "wave" || locks === "short") {
    for (const side of [-1,1]) {
      const path: XYZ[] = [[.375,-.23,1.40],[.417,-.285,1.24],[.38,-.29,1.10],[.437,-.25,.984],[.396,-.26,.89]];
      if (locks === "wave") path.push([.34,-.31,.80],[.38,-.32,.72]);
      curve(path.map(([x,y,z]) => [side*x,y,z]),.045,"#ab3b23",true);
    }
  }
  return {
    wear(h: Float64Array) {
      pieces.matrix.set(h[0]!,h[1]!,h[2]!,h[3]!,h[4]!,h[5]!,h[6]!,h[7]!,h[8]!,h[9]!,h[10]!,h[11]!,0,0,0,1);
      pieces.matrixWorldNeedsUpdate = true;
    },
    dispose() {
      pieces.removeFromParent();
      for (const child of pieces.children) (child as Mesh).geometry.dispose();
      material.dispose();
    },
  };
}
