import * as T from "three";
import type { Terrain } from "../../shared/travel/model";
import { paint, paving, shopfronts } from "./paint";
import { type Strip, local, lots, random } from "./city";

export const cream = 0xf8eed3, brass = 0xe1a344, iron = 0x263534, slate = 0x404958, brick = 0xa3513e;
const profiles = {
  ridge: [0, .5, 1, 0],
  step: [0, .49, .18, .49, .18, .36, .4, .36, .4, .24, .65, .24, .65, .13, .88, .13, .88, .07, 1, .07],
  neck: [0, .5, .07, .5, .14, .36, .23, .26, .37, .2, .75, .2, .75, .24, .81, .24, .81, .2, 1, 0],
  bell: [0, .5, .08, .5, .13, .4, .26, .34, .64, .26, .82, .19, .92, .12, .96, .05, 1, .05],
};
function gable(outline: number[]) {
  const p = new T.Shape();
  p.moveTo(-.5, 0);
  for (let i = 0; i < outline.length; i += 2) p.lineTo(outline[i + 1], outline[i]);
  for (let i = outline.length - 2; i >= 0; i -= 2) p.lineTo(-outline[i + 1], outline[i]);
  return new T.ExtrudeGeometry(p, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
}

function shapes() {
  const box = new T.BoxGeometry(), front = new T.BoxGeometry();
  const uv = front.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .001 + uv.getX(i) * .248, .001 + uv.getY(i) * .248);
  return {
    box, front, light: box, masonry: box, boards: box,
    ridge: gable(profiles.ridge), step: gable(profiles.step), neck: gable(profiles.neck), bell: gable(profiles.bell),
    post: new T.CylinderGeometry(.5, .5, 1, 10),
    spire: new T.CylinderGeometry(.02, .5, 1, 8),
    drum: new T.CylinderGeometry(.36, .5, 1, 12),
    crown: new T.IcosahedronGeometry(.5, 0),
    ball: new T.SphereGeometry(.5, 12, 8),
    wheel: new T.TorusGeometry(.47, .03, 4, 14),
  };
}
type Shape = keyof ReturnType<typeof shapes>;
type Batch = { kind: Shape; data: number[] };

// Instances are batched by neighbourhood, not by individual building. This
// lets Three cull both the main and shadow passes at street scale.
export class Studio {
  private shapes = shapes();
  private batches = new Map<string, Batch>();
  private light = new T.MeshLambertMaterial({ emissive: 0xffc769, emissiveIntensity: .25 });
  private windows = new T.MeshLambertMaterial({ map: shopfronts() });
  private solid = new T.MeshLambertMaterial();
  private masonry = new T.MeshLambertMaterial({ map: paving("brick") });
  private boards = new T.MeshLambertMaterial({ map: paving("wood") });
  constructor(readonly land: Terrain) {
    this.windows.emissiveMap = this.windows.map;
    this.windows.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `
        #include <uv_vertex>
        vMapUv += vec2(float(gl_InstanceID % 4),float((gl_InstanceID / 4) % 4)) * 0.25;
        vEmissiveMapUv = vMapUv;
      `);
    };
    for (const wall of [this.masonry, this.boards]) {
      wall.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `
          #include <uv_vertex>
          vec3 dim = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vMapUv *= vec2(abs(normal.x) > 0.5 ? dim.z : dim.x, abs(normal.y) > 0.5 ? dim.z : dim.y) / 5.0;
        `);
      };
    }
  }
  part(kind: Shape, color: number, x: number, y: number, z: number, w: number, h: number, d: number, a = 0, roll = 0, pitch = 0) {
    const size = kind === "box" || kind === "wheel" ? 176 : 288;
    const key = kind + Math.floor(x / size) + "," + Math.floor(z / size);
    let batch = this.batches.get(key);
    if (!batch) this.batches.set(key, batch = { kind, data: [] });
    batch.data.push(x, y, z, w, h, d, a, roll, pitch, color);
  }
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, a = 0, roll = 0, pitch = 0) {
    this.part("box", color, x, y, z, w, h, d, a, roll, pitch);
  }
  sign(text: string, x: number, y: number, z: number, w: number, h: number, a = 0) {
    const map = paint(768, 96, c => {
      c.fillStyle = "#153435";
      c.fillRect(0, 0, 768, 96);
      c.fillStyle = c.strokeStyle = "#ffdea0";
      c.lineWidth = 3;
      c.strokeRect(5, 5, 758, 86);
      c.textAlign = "center";
      c.font = "bold 56px Georgia, serif";
      c.fillText(text, 384, 68, 708);
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x775039 }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = -a;
    this.land.group.add(mesh);
  }
  finish() {
    const dummy = new T.Object3D(), col = new T.Color();
    dummy.rotation.order = "YXZ";
    for (const { kind, data } of this.batches.values()) {
      const material = kind === "front" ? this.windows : kind === "light" ? this.light :
        kind === "masonry" ? this.masonry : kind === "boards" ? this.boards : this.solid;
      const mesh = new T.InstancedMesh(this.shapes[kind], material, data.length / 10);
      for (let i = 0; i < data.length; i += 10) {
        dummy.position.fromArray(data, i);
        dummy.scale.fromArray(data, i + 3);
        dummy.rotation.set(data[i + 8], -data[i + 6], data[i + 7]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i / 10, dummy.matrix);
        mesh.setColorAt(i / 10, col.setHex(data[i + 9]));
      }
      mesh.receiveShadow = true;
      mesh.castShadow = kind !== "light" && kind !== "wheel";
      mesh.name = "Amsterdam • " + kind;
      this.land.group.add(mesh);
    }
    this.batches.clear();
  }
  sync(night: boolean) {
    this.light.emissiveIntensity = night ? 2.4 : .22;
    this.windows.emissive.setHex(night ? 0x99603e : 0x100c08);
  }
}

// The axis-aligned collision API is exact on most streets. Diagonal lots are
// sliced perpendicular to their short axis into narrow overlapping steps.
function blockLot(land: Terrain, r: Strip) {
  const { x, z, c, s, w, d } = r;
  if (Math.abs(c * s) < .00001) {
    land.block(x, z, Math.abs(c) > .5 ? w : d, Math.abs(c) > .5 ? d : w);
    return;
  }
  const half = (Math.abs(c) * w + Math.abs(s) * d) / 2;
  const strips = Math.ceil(half * 1.5), width = 2 * half / strips;
  for (let i = 0; i < strips; i++) {
    const u = width * (i + .5) - half;
    const lo = Math.max(-u * c / s - w / (2 * Math.abs(s)), u * s / c - d / (2 * Math.abs(c)));
    const hi = Math.min(-u * c / s + w / (2 * Math.abs(s)), u * s / c + d / (2 * Math.abs(c)));
    land.block(x + u, z + (lo + hi) / 2, width, hi - lo + .5);
  }
}

export function terraces(b: Studio) {
  const rand = random(1679);
  for (const r of lots) {
    blockLot(b.land, r);
    const { x, z, w, d, a } = r, h = 11 + rand() * 6;
    b.part("front", 0xffffff, x, h / 2, z, w, h, d, a);
    b.part("ridge", rand() < .56 ? 0x9c4f3a : slate, x, h, z, w, 3.2, d, a);
    const style = (["neck", "bell", "step", "ridge"] as const)[Math.floor(rand() * 4)];
    const gable = local(r, 0, d / 2), y = 3.6 + rand() * 1.2;
    b.part(style, cream, gable.x, h, gable.z, w, y, .35, a);
    const face = local(r, 0, d / 2 + .15);
    b.part(style, [0x884536, 0x58382d, 0xaf664c, 0x46413f][Math.floor(rand() * 4)], face.x, h, face.z, w * .94, y * .95, .19, a);
    const loft = local(r, 0, d / 2 + .25);
    b.box(cream, loft.x, h + 1.22, loft.z, 1.35, 1.74, .15, a);
    b.box(0x344853, loft.x, h + 1.22, loft.z, 1.09, 1.48, .18, a);
    const hoist = local(r, 0, d / 2 + .84);
    b.box(iron, hoist.x, h + 2.45, hoist.z, .17, .19, 1.75, a);
    b.box(cream, gable.x, h - .12, gable.z, w, .25, .4, a);
    const chimney = local(r, w * .24, -d * .3);
    b.box(0x6a4136, chimney.x, h + 1.8, chimney.z, .8, 3.3, .9, a);
    if (rand() < .36) {
      const awning = local(r, 0, d / 2 + .73);
      b.box([0x882e29, 0x266660, 0xd7994b, 0xe2c9a5][Math.floor(rand() * 4)], awning.x, h * .23, awning.z, w * .94, .17, 1.6, a, 0, .23);
    }
  }
}
