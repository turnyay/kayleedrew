import * as T from "three";
import type { Terrain } from "../../shared/travel/model";

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = false) {
  // No DOM on the room server or in terrain validation.
  if (typeof document === "undefined") return new T.Texture();
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  const ctx = sheet.getContext("2d");
  if (ctx) draw(ctx);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export type XYZ = [number, number, number];
type Instances = { matrices: number[]; colors: number[] };
const up = new T.Vector3(0, 1, 0);

// Geometry and material are shared across spatial batches. The small detail
// batches needn't render in the distant forest, even in very clear weather.
export class Palette {
  private shapes = new Map<string, { geo: T.BufferGeometry; mat: T.Material; shadows: boolean }>();
  private batches = new Map<string, Map<string, Instances>>();
  private cells: { x: number; z: number; range: number; group: T.Group }[] = [];
  private transform = new T.Object3D();
  private color = new T.Color();
  private direction = new T.Vector3();
  private size = 128;
  private range = 300;
  constructor(readonly land: Terrain) {
    const paint = new T.MeshLambertMaterial();
    this.shape("box", new T.BoxGeometry(), paint);
    this.shape("pole", new T.CylinderGeometry(.5, .5, 1, 8), paint);
    this.shape("ball", new T.SphereGeometry(.5, 9, 6), paint);
    this.shape("rock", new T.DodecahedronGeometry(.5), new T.MeshLambertMaterial({ flatShading: true }));
    this.shape("light", new T.SphereGeometry(.5, 8, 5), new T.MeshBasicMaterial(), false);
  }
  distance(size: number, range: number) {
    this.size = size;
    this.range = range;
  }
  shape(name: string, geo: T.BufferGeometry, mat: T.Material, shadows = true) {
    this.shapes.set(name, { geo, mat, shadows });
  }
  private record(shape: string, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const cx = (Math.floor(x / this.size) + .5) * this.size, cz = (Math.floor(z / this.size) + .5) * this.size;
    const key = `${cx},${cz},${this.range},${this.size}`;
    let batch = this.batches.get(key);
    if (!batch) this.batches.set(key, batch = new Map());
    let instances = batch.get(shape);
    if (!instances) batch.set(shape, instances = { matrices: [], colors: [] });
    this.transform.position.set(x, y, z);
    this.transform.scale.set(w, h, d);
    this.transform.updateMatrix();
    instances.matrices.push(...this.transform.matrix.elements);
    this.color.set(color).toArray(instances.colors, instances.colors.length);
  }
  put(shape: string, color: string, x: number, y: number, z: number, w: number, h: number, d: number,
    yaw = 0, tilt = 0, roll = 0) {
    this.transform.rotation.set(tilt, yaw, roll, "YXZ");
    this.record(shape, color, x, y, z, w, h, d);
  }
  beam(color: string, a: XYZ, b: XYZ, width: number, shape = "pole") {
    const dir = this.direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    this.transform.quaternion.setFromUnitVectors(up, dir.normalize());
    this.record(shape, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, width, len, width);
  }
  finish() {
    for (const [key, batch] of this.batches) {
      const [x, z, range, size] = key.split(",").map(Number);
      const group = new T.Group();
      for (const [name, data] of batch) {
        const { geo, mat, shadows } = this.shapes.get(name)!;
        const mesh = new T.InstancedMesh(geo, mat, data.colors.length / 3);
        mesh.instanceMatrix.array.set(data.matrices);
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(data.colors), 3);
        mesh.castShadow = shadows;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      this.land.group.add(group);
      this.cells.push({ x, z, range: range + .71 * size, group });
    }
    this.batches.clear();
  }
  view(x: number, z: number) {
    for (const cell of this.cells)
      cell.group.visible = (cell.x - x) ** 2 + (cell.z - z) ** 2 < cell.range ** 2;
  }
}
