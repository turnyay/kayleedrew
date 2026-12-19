import * as THREE from "three";
import { metres, type GeoCollection } from "./geo";

type Point = [number, number, number];
type Random = () => number;
const white = 0xf7f5ed,
  enamel = 0xdce4e3,
  steel = 0xa5afb1,
  navy = 0x1a3449;
const glass = 0x254254,
  red = 0xb52329,
  cherry = 0xd23331;
const sides = [-1, 1];

// Bake local frames straight into indexed buffers. One solid batch per basin
// allows frustum culling from the shore without a scene graph per slip.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  private tint = new THREE.Color();

  vertex([x, y, z]: Point, color: number) {
    this.positions.push(x, y, z);
    this.tint.setHex(color);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: number) {
    const i = this.positions.length / 3;
    this.vertex(a, color);
    this.vertex(b, color);
    this.vertex(c, color);
    this.vertex(d, color);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.indices.length) {
      g.setIndex(this.indices);
      g.computeVertexNormals();
    }
    return g;
  }
}

class Frame {
  constructor(
    readonly solid: Batch,
    readonly lines: Batch,
    readonly shade: Batch,
    readonly origin: Point,
    readonly dx: number,
    readonly dz: number,
    readonly scale = 1,
  ) {}

  // Local +Z follows the pier, or runs bow to stern aboard a boat.
  p(x: number, y: number, z: number): Point {
    return [
      this.origin[0] + (x * this.dz + z * this.dx) * this.scale,
      this.origin[1] + y * this.scale,
      this.origin[2] + (z * this.dz - x * this.dx) * this.scale,
    ];
  }

  line(a: Point, b: Point, color = steel) {
    this.lines.vertex(this.p(...a), color);
    this.lines.vertex(this.p(...b), color);
  }

  // A loft between two rectangular sections, also used for raked windows.
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, topW = w, topD = d, shift = 0) {
    const corners = (level: number, width: number, depth: number, center: number) => [
      this.p(x - width / 2, level, center - depth / 2),
      this.p(x - width / 2, level, center + depth / 2),
      this.p(x + width / 2, level, center + depth / 2),
      this.p(x + width / 2, level, center - depth / 2),
    ];
    const lo = corners(y - h / 2, w, d, z),
      hi = corners(y + h / 2, topW, topD, z + shift);
    this.solid.quad(hi[0], hi[1], hi[2], hi[3], color);
    this.solid.quad(lo[3], lo[2], lo[1], lo[0], color);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.solid.quad(lo[i], lo[j], hi[j], hi[i], color);
    }
  }

  round(x: number, y: number, z: number, bottom: number, top: number, h: number, color: number, n = 6) {
    const ring = (i: number, r: number, height: number) =>
      this.p(x + r * Math.sin((i * 2 * Math.PI) / n), height, z + r * Math.cos((i * 2 * Math.PI) / n));
    for (let i = 0; i < n; i++) {
      this.solid.quad(ring(i, bottom, y), ring(i + 1, bottom, y), ring(i + 1, top, y + h), ring(i, top, y + h), color);
    }
    for (let i = 1; i < n - 1; i += 2) {
      this.solid.quad(ring(0, top, y + h), ring(i, top, y + h), ring(i + 1, top, y + h), ring(i + 2, top, y + h), color);
    }
  }

  shadow(x: number, y: number, z: number, w: number, d: number) {
    const start = this.shade.positions.length / 3;
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 6;
      const r = i === 12 ? 0 : 1;
      this.shade.positions.push(...this.p(x + w * r * Math.cos(a), y, z + d * r * Math.sin(a)));
      this.shade.colors.push(0.012, 0.024, 0.035, r ? 0 : 0.74);
      if (r) this.shade.indices.push(start + 12, start + ((i + 1) % 12), start + i);
    }
  }
}

function yacht(f: Frame, random: Random, fingerSide: number, trailerPaint?: number) {
  const canvas = trailerPaint ?? [0x26456b, 0x173452, 0x30677a, 0x28665d, 0x8c3340, 0x405e86][Math.floor(random() * 6)];
  const cruiser = trailerPaint !== undefined || random() < 0.24;
  const stripe = trailerPaint ?? (random() < 0.65 ? navy : canvas);
  // Half-breadths at successive stations. The raked stem, sheer, boot stripe
  // and narrow gunwale all follow the same curves, including the transom.
  const stations = [
    [-4.9, 0.035, 1.25],
    [-3.9, 0.67, 1.13],
    [-2.2, 1.3, 1.01],
    [-0.4, 1.56, 0.96],
    [1.6, 1.55, 0.97],
    [3.4, 1.38, 1.01],
    [4.35, 1.19, 1.05],
  ];
  const hull = trailerPaint ?? (random() < 0.09 ? stripe : white);
  const paint = [navy, stripe, hull, stripe, enamel];
  const section = (side: number, [z, w, h]: number[]) => [
    f.p(side * w * 0.58, -0.45, z * 0.81),
    f.p(side * w * 0.82, 0.1, z * 0.9),
    f.p(side * w * 0.87, 0.21, z * 0.93),
    f.p(side * w, h - 0.14, z),
    f.p(side * w, h - 0.065, z),
    f.p(side * w, h, z),
  ];
  let left = section(-1, stations[0]),
    right = section(1, stations[0]);
  function close() {
    paint.forEach((c, i) => f.solid.quad(left[i], right[i], right[i + 1], left[i + 1], c));
  }
  close();
  for (const station of stations.slice(1)) {
    const a = section(-1, station),
      b = section(1, station);
    paint.forEach((c, i) => {
      f.solid.quad(left[i], left[i + 1], a[i + 1], a[i], c);
      f.solid.quad(right[i], b[i], b[i + 1], right[i + 1], c);
    });
    f.solid.quad(left[5], a[5], b[5], right[5], white);
    if (trailerPaint) f.solid.quad(left[0], right[0], b[0], a[0], navy);
    left = a;
    right = b;
  }
  close();
  if (!trailerPaint) f.shadow(0, 0.045, 0, 2.95, 6.65);
  f.box(0, 1.19, -0.56, 2.35, 0.5, 4.3, enamel, 2.02, 3.64, 0.24);
  f.box(0, 1.53, -0.32, 2.04, 0.21, 3.65, glass, 1.91, 3.37, 0.1);
  f.box(0, 1.68, -0.22, 2.02, 0.105, 3.51, white);
  f.box(0, 1.77, -1.2, 0.75, 0.085, 0.62, glass);
  f.box(0, 1.045, 2.85, 1.95, 0.09, 2.41, 0x886853);
  f.box(0, 0.42, 4.45, 1.94, 0.13, 0.62, enamel);
  for (const s of sides) {
    f.box(s * 1.05, 1.19, 2.75, 0.38, 0.36, 2.31, enamel);
    for (const z of [-0.97, 0.42]) f.box(s * 0.99, 1.54, z, 0.11, 0.22, 0.086, white);
    let previous: Point | undefined;
    for (const [z, w, h] of stations) {
      const rail: Point = [s * w, h + 0.48, z];
      if (previous) f.line(previous, rail);
      f.line([s * w, h, z], rail);
      previous = rail;
    }
    if (fingerSide) f.line([s * 0.47, 1.19, -4.2], [s * 1.9, 0.62 / f.scale, -4.9 - 0.43 / f.scale], 0x716657);
  }
  if (fingerSide) for (const z of [-1.2, 1.38]) {
    const x = fingerSide * 1.62;
    f.line([x, 0.85, z], [fingerSide * 1.46, 1.44, z]);
    f.round(x, 0.3, z, 0.076, 0.136, 0.12, enamel);
    f.round(x, 0.42, z, 0.136, 0.126, 0.38, white);
    f.round(x, 0.8, z, 0.126, 0.054, 0.105, navy);
  }
  if (!cruiser) {
    const mast = 11.1 + random() * 3.7;
    f.round(0, 1.7, -0.7, 0.095, 0.048, mast - 1.7, steel);
    f.box(0, 2.62, 1.17, 0.23, 0.26, 3.87, canvas, 0.15, 3.68);
    f.box(0, mast * 0.58, -0.7, 2.72, 0.065, 0.087, enamel);
    f.line([0, mast, -0.7], [0, 1.25, -4.9], steel);
    f.line([0, mast, -0.7], [0, 1.46, 4.31]);
    for (const s of sides) {
      const spreader: Point = [s * 1.35, mast * 0.58, -0.7];
      f.line([0, mast, -0.7], spreader);
      f.line(spreader, [s * 1.52, 1, 0]);
    }
    if (random() < 0.4) {
      f.solid.quad(
        f.p(0, mast - 0.18, -0.7),
        f.p(0.43, mast - 0.21, -0.55),
        f.p(0.86, mast - 0.34, -0.59),
        f.p(0, mast - 0.55, -0.7),
        cherry,
      );
    }
  } else {
    f.box(0, 2, 0.13, 2.15, 0.56, 1.87, glass, 1.89, 1.21, 0.33);
    f.box(0, 2.33, 0.62, 2.13, 0.13, 1.72, white);
    f.round(0, 2.37, 0.7, 0.23, 0.21, 0.23, enamel);
    f.line([0.58, 2.36, 1.1], [0.58, 4.6, 1.55]);
  }
  if (cruiser || random() < 0.3) {
    const y = cruiser ? 2.4 : 2.23;
    f.box(0, y, 2.84, 2.3, 0.15, 2.09, canvas, 1.98, 1.79);
    for (const s of sides) {
      f.line([s * 1.04, 1.34, 2.68], [s * 1.1, y, 1.88]);
      f.line([s * 1.04, 1.34, 2.68], [s * 1.1, y, 3.8]);
    }
  }
}

// First finger, in metres along each side from the mapped pier head. These
// offsets clear the surveyed diagonal shoreline; gaps preserve the fairways.
const firstFinger: Record<number, [number, number]> = {
  [-100]: [Infinity, 14],
  [-75]: [Infinity, 12],
  [-61]: [Infinity, 7],
  [-48]: [20, 14],
  5: [7, 29],
  87: [16, 21],
  128: [14, Infinity],
};

function pier(f: Frame, length: number, random: Random) {
  const wood = [0xb8a184, 0xc4ad8e, 0xc5b59c, 0xbca990, 0xafa08c, 0xc0aa8f];
  const board = () => wood[Math.floor(random() * wood.length)];
  f.box(0, 0.19, length / 2, 2.12, 0.72, length, 0x635d51);
  const count = Math.ceil(length / 0.205);
  for (let i = 0; i < count; i++) {
    const a = (i * length) / count,
      b = ((i + 1) * length) / count - 0.012;
    f.solid.quad(f.p(-1.13, 0.6, a), f.p(-1.13, 0.6, b), f.p(1.13, 0.6, b), f.p(1.13, 0.6, a), board());
  }
  for (const side of sides) {
    f.box(side * 1.08, 0.433, length / 2, 0.12, 0.32, length, 0x99856c);
    f.box(side * 1.15, 0.39, length / 2, 0.044, 0.125, length, 0x414748);
  }
  const offsets = firstFinger[Math.round(f.origin[0])] ?? [12, 12];
  for (let z = 3; z < length; z += 6) f.shadow(0, 0.035, z, 2.45, 6.7);
  for (const side of sides) {
    const start = offsets[side < 0 ? 0 : 1];
    for (let z = start; z < length - 2; z += 11.2) {
      f.box(side * 5.15, 0.23, z, 8, 0.58, 0.81, 0x746953);
      f.box(side * 5.15, 0.55, z, 8, 0.1, 0.88, board());
      for (let i = 0; i < 4; i++) {
        f.line([side * 1.16, 0.605, z - 0.33 + i * 0.22], [side * 9.15, 0.605, z - 0.33 + i * 0.22], 0x89775f);
      }
      f.round(side * 9.08, -0.25, z, 0.15, 0.15, 1.38, 0x59544a);
      f.round(side * 9.08, 1.13, z, 0.16, 0.05, 0.13, white);
      f.box(side * 0.91, 0.98, z, 0.27, 0.76, 0.32, enamel);
      f.box(side * 0.91, 1.38, z, 0.3, 0.07, 0.35, navy);
      for (const sign of sides) {
        const along = z + 2.8 * sign;
        if (along > length - 2 || random() < 0.19) continue;
        const size = 0.81 + random() * 0.31;
        const center = f.p(side * (1.55 + size * 4.9), 0, along);
        yacht(new Frame(f.solid, f.lines, f.shade, center, side * f.dz, -side * f.dx, size), random, side * sign);
      }
    }
  }
}

function breakwater(f: Frame, length: number, random: Random) {
  const limestone = [0xb6ae9f, 0x989588, 0xd2c8b2, 0xbcb9ad, 0x85847f];
  f.box(0, 0.18, length / 2, 4.28, 1.46, length, 0x817d72, 2.3);
  for (let z = 0; z < length; z += 0.85) {
    for (let i = -2; i <= 2; i++) {
      const rock = new Frame(
        f.solid,
        f.lines,
        f.shade,
        f.p(i * 0.91 + random() * 0.4, 0, z + random() * 0.6),
        Math.sin(z + i),
        Math.cos(z + i),
      );
      rock.box(
        0,
        0.44 - Math.abs(i) * 0.26,
        0,
        1.4,
        1.04 + random() * 0.73,
        1.4,
        limestone[Math.floor(random() * limestone.length)],
        0.63 + random() * 0.55,
        0.75,
        random() * 0.47,
      );
    }
  }
}

// The rebuilt Lion's Head light: battered square clapboard tower, red corner
// boards, square gallery and an octagonal lantern. Lens centre is world Y=7.3.
function lighthouse(f: Frame, lens: Batch, night: boolean) {
  f.shadow(0, 0.026, 0, 3.35, 3.35);
  f.box(0, 0.09, 0, 3.59, 0.25, 3.59, 0xa9a294);
  f.box(0, 0.25, 0, 3.33, 0.1, 3.33, 0x837e77);
  const width = (y: number) => 1.61 - 0.138 * (y - 0.3);
  for (let face = 0; face < 4; face++) {
    const a = (face * Math.PI) / 2;
    const wall = new Frame(
      f.solid,
      f.lines,
      f.shade,
      f.origin,
      f.dx * Math.cos(a) + f.dz * Math.sin(a),
      f.dz * Math.cos(a) - f.dx * Math.sin(a),
    );
    const p = (x: number, y: number, offset = 0) => wall.p(x, y, width(y) + offset);
    for (let i = 0; i < 26; i++) {
      const lo = 0.3 + i * 0.15,
        hi = lo + 0.15;
      f.solid.quad(
        p(-width(lo), lo, 0.016),
        p(width(lo), lo, 0.016),
        p(width(hi), hi),
        p(-width(hi), hi),
        i % 3 ? white : 0xeeede6,
      );
      f.solid.quad(p(-width(lo), lo), p(width(lo), lo), p(width(lo), lo, 0.016), p(-width(lo), lo, 0.016), 0xb8bcb6);
    }
    for (const s of sides) {
      const edge = (y: number, inset: number) => p(s * (width(y) - inset), y, 0.034);
      f.solid.quad(edge(0.29, -0.034), edge(0.29, 0.108), edge(4.2, 0.108), edge(4.2, -0.034), red);
      wall.box(s * 0.88, 4.15, 1.12, 0.16, 0.47, 0.23, enamel, 0.16, 0.6, 0.11);
    }
    wall.box(0, 3.45, 1.2, 0.74, 0.73, 0.2, enamel);
    wall.box(0, 3.45, 1.31, 0.57, 0.56, 0.04, glass);
    wall.box(0, 3.45, 1.34, 0.035, 0.56, 0.03, white);
    wall.box(0, 3.45, 1.34, 0.57, 0.035, 0.03, white);
    wall.box(0, 3.11, 1.29, 0.82, 0.08, 0.27, white);
    for (const x of [-1.48, 0]) wall.box(x, 5.01, 1.48, 0.055, 0.98, 0.055, steel);
    for (const h of [4.97, 5.47]) wall.box(0, h, 1.48, 3, 0.048, 0.048, steel);
  }
  f.box(0, 1.37, 1.49, 1.17, 2.18, 0.38, enamel);
  f.box(0, 1.37, 1.69, 0.99, 2.11, 0.045, 0x70777a);
  f.box(0, 1.37, 1.72, 0.95, 2.07, 0.04, white);
  f.box(0, 2.49, 1.51, 1.29, 0.11, 0.59, enamel);
  f.box(-0.36, 1.32, 1.76, 0.07, 0.21, 0.05, navy);
  f.box(-0.3, 1.34, 1.81, 0.18, 0.035, 0.047, 0xc69959);
  f.box(0, 0.14, 1.89, 1.38, 0.29, 0.59, 0xb6b1a6);
  f.box(0, 4.26, 0, 2.41, 0.19, 2.41, enamel, 3.05, 3.05);
  f.box(0, 4.44, 0, 3.19, 0.2, 3.19, white);
  f.round(0, 4.54, 0, 0.89, 0.84, 0.99, white, 8);
  f.round(0, 5.53, 0, 0.92, 0.92, 0.085, red, 8);
  const window = new Frame(lens, f.lines, f.shade, f.origin, f.dx, f.dz);
  window.round(0, 5.615, 0, 0.824, 0.824, 0.78, night ? 0xffab60 : 0x72909d, 8);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    f.round(0.824 * Math.sin(angle), 5.58, 0.824 * Math.cos(angle), 0.045, 0.045, 0.83, white);
  }
  f.round(0, 6.39, 0, 0.93, 0.93, 0.1, enamel, 8);
  f.round(0, 6.49, 0, 1.055, 1.055, 0.085, red, 8);
  f.round(0, 6.575, 0, 1.055, 0.12, 0.49, cherry, 8);
  f.round(0, 7.065, 0, 0.12, 0.08, 0.22, red);
  f.round(0, 7.285, 0, 0.155, 0.047, 0.18, red);
}

function trailer(f: Frame, random: Random, paint: number, size: number) {
  const tire = 0x21242a, frame = 0x707d88;
  f.shadow(0, 0.016, -0.3, 1.48, 3.66);
  f.box(0, 0.34, 0.65, 2.05, 0.11, 0.14, frame);
  f.box(0, 0.41, 2.18, 1.98, 0.16, 0.16, steel);
  f.box(0, 0.42, -3.04, 0.14, 0.13, 0.95, steel);
  f.round(0, 0, -3.06, 0.065, 0.04, 0.45, frame);
  f.round(0, 0.39, -3.51, 0.095, 0.085, 0.1, steel);
  f.box(0, 0.71, -2.46, 0.09, 0.6, 0.1, frame);
  for (const s of sides) {
    f.box(s * 0.65, 0.41, 0.51, 0.13, 0.15, 3.42, steel);
    f.box(s * 0.49, 0.52, 0.2, 0.14, 0.12, 3.5, tire);
    f.box(s * 0.85, 0.42, 2.28, 0.19, 0.12, 0.06, cherry);
    // Angled rails meet at the hitch.
    const rail = new Frame(f.solid, f.lines, f.shade, f.p(s * 0.325, 0, -1.89), s * 0.42, 0.907);
    rail.box(0, 0.41, 0, 0.13, 0.15, 1.61, steel);
    f.box(s * 1.04, 0.7, 0.65, 0.33, 0.065, 0.95, steel);
    const wheel = (i: number, x: number, r: number) =>
      f.p(s * x, 0.32 + Math.sin(i * Math.PI / 6) * r, 0.65 + Math.cos(i * Math.PI / 6) * r);
    for (let i = 0; i < 12; i++) {
      const a = wheel(i, 1.16, 0.32), b = wheel(i + 1, 1.16, 0.32);
      f.solid.quad(a, b, wheel(i + 1, 0.94, 0.32), wheel(i, 0.94, 0.32), tire);
      f.solid.quad(a, b, wheel(i + 1, 1.16, 0.18), wheel(i, 1.16, 0.18), tire);
      f.solid.quad(wheel(i, 1.16, 0.18), wheel(i + 1, 1.16, 0.18), wheel(i + 1, 1.19, 0.02), wheel(i, 1.19, 0.02), steel);
    }
  }
  yacht(new Frame(f.solid, f.lines, f.shade, f.p(0, 0.57 + 0.45 * size, 0), f.dx, f.dz, size), random, 0, paint);
}

export function buildHarbour(group: THREE.Group, geo: GeoCollection, night: boolean, ground: (x: number, z: number) => number): void {
  let seed = 3307;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lines = new Batch(),
    shade = new Batch(),
    lens = new Batch();
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.73 });
  function add(batch: Batch, name: string) {
    const mesh = new THREE.Mesh(batch.geometry(), paint);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const basins = [new Batch(), new Batch(), new Batch(), new Batch()];
  const rocks = new Batch();
  for (const { properties, geometry } of geo.features) {
    if (properties.kind !== "pier" || geometry.type !== "LineString") continue;
    const path = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
    if (path.length < 2) continue;
    const x = path[0].x;
    const solid = properties.class === "breakwater" ? rocks : basins[x < -60 ? 0 : x < 0 ? 1 : x < 80 ? 2 : 3];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.01) continue;
      const f = new Frame(solid, lines, shade, [a.x, 0, a.z], dx / length, dz / length);
      if (properties.class === "breakwater") breakwater(f, length, random);
      else pier(f, length, random);
    }
  }
  if (rocks.positions.length) add(rocks, "Limestone breakwater");
  for (const basin of basins) if (basin.positions.length) add(basin, "Marina slips");
  const lot = new Batch();
  // Stalls at the entrance lot, then the dock-side row on the angled marina apron.
  for (const [z, paint, size] of [[-154.2, navy, 0.58], [-148.6, red, 0.62], [-145.8, 0x25756e, 0.56]]) {
    trailer(new Frame(lot, lines, shade, [12, ground(12.65, z), z], 1, 0), random, paint, size);
  }
  for (const [along, paint, size] of [[8.4, 0x226181, 0.61], [14, red, 0.56], [16.8, navy, 0.63]]) {
    const x = 51 + 0.887 * along - 0.461 * 0.8, z = -78 + 0.461 * along + 0.887 * 0.8;
    trailer(new Frame(lot, lines, shade, [x, ground(x - 0.3, z + 0.58), z], -0.461, 0.887), random, paint, size);
  }
  add(lot, "Marina boats on trailers");
  const tower = new Batch();
  lighthouse(new Frame(tower, lines, shade, [144, 1.3, -68], -0.96, -0.28), lens, night);
  add(tower, "Lion's Head Harbour Light");
  group.add(
    new THREE.Mesh(
      lens.geometry(),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        emissive: night ? 0xff6425 : 0x122331,
        roughness: 0.18,
      }),
    ),
  );
  if (lines.positions.length)
    group.add(
      new THREE.LineSegments(
        lines.geometry(),
        new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: night ? 0.23 : 0.61, depthWrite: false }),
      ),
    );
  const shadows = new THREE.BufferGeometry();
  shadows.setAttribute("position", new THREE.Float32BufferAttribute(shade.positions, 3));
  shadows.setAttribute("color", new THREE.Float32BufferAttribute(shade.colors, 4));
  shadows.setIndex(shade.indices);
  const contact = new THREE.Mesh(
    shadows,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.renderOrder = 1;
  group.add(contact);
}
