import * as THREE from "three";
import { metres, type GeoCollection } from "./geo";
import { cabinLocal } from "./cottageLayout";

type Point = { x: number; z: number };
type Edge = {
  a: Point;
  b: Point;
  dx: number;
  dz: number;
  length: number;
  name: string;
  half: number;
};
type UV = [number, number, number, number];
const V = THREE.Vector3;
const main = "Main Street";
const key = (p: Point) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
const steel = 0x858988,
  iron = 0x343a3c,
  rubber = 0x202328;

// One shared atlas: broom-finished concrete, solid white for vertex tints,
// and two columns of municipal street blades. No per-sign materials.
function streetAtlas(names: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 2048;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 1024, 2048);
  let seed = 235;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = "#d2cfc6";
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 21000; i++) {
    c.fillStyle = random() < 0.55 ? "#453b3220" : "#ffffff36";
    c.fillRect(random() * 510, random() * 510, random() * 4 + 1, random() * 2 + 1);
  }
  c.fillStyle = "#88867f";
  c.fillRect(0, 0, 512, 5);
  c.fillStyle = "#efece4";
  c.fillRect(0, 5, 512, 3);
  const labels = new Map<string, UV>();
  names.forEach((name, i) => {
    const x = (i % 2) * 512 + 6,
      y = 512 + Math.floor(i / 2) * 96 + 4;
    c.fillStyle = "#00674f";
    c.fillRect(x, y, 500, 88);
    c.strokeStyle = "#edf4e8";
    c.lineWidth = 3;
    c.strokeRect(x + 5, y + 5, 490, 78);
    c.fillStyle = "#fff";
    c.font = "bold 62px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(
      name
        .replace(/ Street$/, " St")
        .replace(/ Drive$/, " Dr")
        .replace(/ Road$/, " Rd"),
      x + 250,
      y + 47,
      455,
    );
    labels.set(name, [x / 1024, 1 - (y + 88) / 2048, (x + 500) / 1024, 1 - y / 2048]);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, labels };
}

// Bake the street furniture directly into spatial batches, including all
// differently coloured parts of each vehicle and both faces of the signs.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];
  color = new THREE.Color();

  quad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    tint: number,
    [u, v, s, t]: UV = [0.75, 0.87, 0.75, 0.87],
  ) {
    const i = this.positions.length / 3;
    const { r, g, b: blue } = this.color.setHex(tint);
    for (const p of [a, b, c, d]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(r, g, blue);
    }
    this.uvs.push(u, v, s, v, s, t, u, t);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, tint: number, sides = 6) {
    const dir = b.clone().sub(a).normalize();
    const u = new V(0, 1, 0);
    if (Math.abs(dir.y) > 0.95) u.set(1, 0, 0);
    u.cross(dir).normalize();
    const v = new V().crossVectors(dir, u);
    const offset = (i: number) => {
      const angle = (i * Math.PI * 2) / sides;
      return u
        .clone()
        .multiplyScalar(radius * Math.cos(angle))
        .addScaledVector(v, radius * Math.sin(angle));
    };
    let last = offset(0);
    for (let i = 1; i <= sides; i++) {
      const next = offset(i);
      this.quad(a.clone().add(last), a.clone().add(next), b.clone().add(next), b.clone().add(last), tint);
      last = next;
    }
  }

  mesh(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

// Local +Z follows the street; +X points to its right on the plan.
type Heading = Pick<Edge, "dx" | "dz">;
function frame(batch: Batch, origin: THREE.Vector3, { dx, dz }: Heading, grade = 0) {
  const at = (x: number, y: number, z = 0) =>
    new V(origin.x + dz * x + dx * z, origin.y + y + grade * z, origin.z - dx * x + dz * z);
  function box(x: number, y: number, z: number, w: number, h: number, l: number, tint: number) {
    const ring = (dy: number) => [
      at(x - w / 2, y + dy, z - l / 2),
      at(x + w / 2, y + dy, z - l / 2),
      at(x + w / 2, y + dy, z + l / 2),
      at(x - w / 2, y + dy, z + l / 2),
    ];
    const bottom = ring(-h / 2),
      top = ring(h / 2);
    batch.quad(bottom[0], bottom[1], bottom[2], bottom[3], tint);
    batch.quad(top[3], top[2], top[1], top[0], tint);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      batch.quad(bottom[i], top[i], top[j], bottom[j], tint);
    }
  }
  return { at, box };
}

function car(batch: Batch, base: THREE.Vector3, heading: Heading, grade: number, paint: number, wagon: boolean) {
  const { at, box } = frame(batch, base, heading, grade);
  // Faceted shoulder, inset window belt and sloping windscreen.
  const high = wagon ? 1.59 : 1.43,
    rear = wagon ? 1.73 : 1.02;
  const section = (w: number, y: number, front: number, back: number) => [
    at(-w, y, front),
    at(w, y, front),
    at(w, y, back),
    at(-w, y, back),
  ];
  const sill = section(0.8, 0.22, -2.11, 2.1);
  const belt = section(0.89, 0.67, -2.22, 2.2);
  const hood = section(0.83, 0.86, -2.06, 2.09);
  const glass = section(0.81, 0.86, -1.26, wagon ? 2.03 : 1.69);
  const roof = section(0.68, high, -0.51, rear);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    batch.quad(sill[i], belt[i], belt[j], sill[j], paint);
    batch.quad(belt[i], hood[i], hood[j], belt[j], paint);
    batch.quad(hood[i], glass[i], glass[j], hood[j], paint);
    batch.quad(glass[i], roof[i], roof[j], glass[j], i % 2 ? 0x344c59 : 0x526d79);
    batch.rod(glass[i], roof[i], 0.047, paint, 4);
  }
  box(0, high, (rear - 0.51) / 2, 1.4, 0.065, rear + 0.51, paint);
  box(0, 0.28, 0, 1.67, 0.18, 4.36, iron);
  box(0, 0.55, -2.205, 0.94, 0.24, 0.055, rubber);
  box(0, 0.61, -2.24, 0.96, 0.035, 0.02, steel);
  for (const s of [-1, 1]) {
    box(s * 0.67, 0.685, -2.194, 0.36, 0.145, 0.074, 0xfff2cc);
    box(s * 0.66, 0.69, 2.173, 0.41, 0.18, 0.087, 0xb62420);
    box(0, 0.445, s * 2.205, 0.38, 0.17, 0.046, 0xe5e9dc);
    box(s * 0.922, 0.93, -0.965, 0.23, 0.135, 0.16, paint);
    batch.rod(at(s * 0.817, 0.86, 0.27), at(s * 0.69, high, 0.27), 0.055, iron, 4);
    if (wagon) box(s * 0.57, high + 0.07, 0.62, 0.055, 0.085, 2, iron);
    for (const z of [-0.01, 1.14]) box(s * 0.875, 0.756, z, 0.034, 0.042, 0.21, steel);
    for (const z of [-1.39, 1.39]) {
      // Sidewalls and recessed alloy faces close each tyre.
      batch.rod(at(s * 0.7, 0.335, z), at(s * 0.947, 0.335, z), 0.335, rubber, 12);
      for (let i = 0; i < 12; i++) {
        const rim = (k: number, r: number) =>
          at(s * 0.947, 0.335 + r * Math.sin((k * Math.PI) / 6), z + r * Math.cos((k * Math.PI) / 6));
        batch.quad(rim(i, 0.335), rim(i + 1, 0.335), rim(i + 1, 0.205), rim(i, 0.205), rubber);
        batch.quad(rim(i, 0.205), rim(i + 1, 0.205), rim(i + 1, 0.07), rim(i, 0.07), i % 2 ? steel : iron);
      }
      box(s * 0.945, 0.335, z, 0.032, 0.14, 0.14, 0xb5b9ba);
    }
  }
}

/** Same body and wheel geometry as the parked cars. Headlights face local -Z. */
export function roadCar(paint: number, wagon: boolean, material: THREE.Material) {
  const body = new Batch();
  car(body, new V(), { dx: 0, dz: 1 }, 0, paint, wagon);
  return body.mesh(material);
}

export function buildStreets(group: THREE.Group, geo: GeoCollection, floor: (x: number, z: number) => number): void {
  const edges: Edge[] = [];
  const nodes = new Map<string, Edge[]>();
  for (const { properties, geometry } of geo.features) {
    if (properties.kind !== "street" || geometry.type !== "LineString") continue;
    const points = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
    const name = properties.name || "";
    const half =
      name === main
        ? 5
        : properties.class === "driveway"
          ? 1.7
          : properties.class === "parking_aisle"
            ? 2.15
            : properties.class === "service" || properties.class === "alley"
              ? 2.5
              : 3.75;
    for (let i = 1; i < points.length; i++) {
      let a = points[i - 1],
        b = points[i];
      if (name === main && a.z > b.z) [a, b] = [b, a];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 0.01) continue;
      const edge = { a, b, length, name, half, dx: (b.x - a.x) / length, dz: (b.z - a.z) / length };
      edges.push(edge);
      for (const p of [a, b]) {
        const id = key(p);
        if (!nodes.has(id)) nodes.set(id, []);
        nodes.get(id)!.push(edge);
      }
    }
  }
  const downtown = (p: Point) => p.x > -710 && p.x < 280 && p.z > -110 && p.z < 650;
  const junctions = [...nodes.values()].filter((roads) => downtown(roads[0].a) || downtown(roads[0].b));
  const names = [
    ...new Set(
      junctions
        .flat()
        .map((e) => e.name)
        .filter(Boolean),
    ),
  ];
  const { map, labels } = streetAtlas(names);
  const batches = new Map<string, Batch>();
  function batch(p: Point) {
    const tile = `${Math.floor(p.x / 225)},${Math.floor(p.z / 225)}`;
    if (!batches.has(tile)) batches.set(tile, new Batch());
    return batches.get(tile)!;
  }
  function ground(e: Edge, d: number, offset: number, lift: number) {
    const x = e.a.x + e.dx * d + e.dz * offset,
      z = e.a.z + e.dz * d - e.dx * offset;
    return new V(x, floor(x, z) + lift, z);
  }
  function stripe(e: Edge, from: number, to: number, left: number, right: number, color = 0xedece0) {
    const count = Math.ceil((to - from) / 0.72);
    for (let i = 0; i < count; i++) {
      const a = from + ((to - from) * i) / count,
        b = from + ((to - from) * (i + 1)) / count;
      const p = ground(e, a, left, 0.038);
      batch(p).quad(p, ground(e, b, left, 0.038), ground(e, b, right, 0.038), ground(e, a, right, 0.038), color);
    }
  }
  // Leave a gap only on the side where a branch actually joins. In
  // particular Mill and John form two T junctions on opposite sides.
  function clearance(e: Edge, p: Point, side: number) {
    let gap = 0;
    for (const other of nodes.get(key(p))!) {
      if (other.name === e.name) continue;
      if (!side && e.name === main && other.name === "Webster Street" && p === e.a) return 7.65;
      const turn = (other.dx * e.dz - other.dz * e.dx) * (key(other.a) === key(p) ? 1 : -1);
      if (side && turn * side < 0.1) continue;
      if (!side && other.half === 2.5) continue;
      gap = Math.max(gap, other.half + (side ? 1.05 : 0.6));
    }
    return gap;
  }
  const cuts = new Map<Edge, { side: number; d: number; halfW: number }[]>();
  function pavement(e: Edge, side: number) {
    const entrances = cuts.get(e)?.filter((cut) => cut.side === side) ?? [];
    const start = clearance(e, e.a, side),
      end = e.length - clearance(e, e.b, side);
    // Intersect offset lines at bends so consecutive slabs share a seam.
    function miter(point: Point) {
      const next = nodes.get(key(point))!.find((r) => r !== e && r.name === e.name);
      if (!next) return 0;
      return (e.dx * next.dz - e.dz * next.dx) / (1 + e.dx * next.dx + e.dz * next.dz);
    }
    const near = start ? 0 : miter(e.a),
      far = end < e.length ? 0 : miter(e.b);
    const count = Math.ceil((end - start + Math.abs(near - far) * (e.half + 1.6)) / 1.4);
    if (count <= 0) return;
    const row = (d: number) => {
      let h = 0.055 + 0.09 * Math.min(1, start ? (d - start) / 1.4 : 1, end < e.length ? (end - d) / 1.4 : 1);
      for (const cut of entrances) {
        const distance = Math.max(0, Math.abs(d - cut.d) - cut.halfW);
        h = Math.min(h, 0.018 + distance * 0.1);
      }
      const shift = near + ((far - near) * (d - start)) / (end - start);
      const p = (offset: number, height: number) => {
        const width = (e.half + offset) * side;
        return ground(e, d + shift * width, width, height);
      };
      return [p(-0.1, -0.09), p(-0.1, h - 0.035), p(-0.062, h), p(0.14, h), p(1.6, h), p(1.6, -0.09)];
    };
    let prev = row(start);
    for (let i = 1; i <= count; i++) {
      const next = row(start + ((end - start) * i) / count);
      const tile = batch(prev[0]);
      const colors = [0x979894, 0xe3e1d9, 0xbebeb6, i % 3 ? 0xffffff : 0xf7f6f4, 0x95958c];
      for (let j = 0; j < 5; j++) {
        tile.quad(prev[j], prev[j + 1], next[j + 1], next[j], colors[j], j === 3 ? [0.002, 0.751, 0.497, 0.999] : undefined);
      }
      if (i === 1 && start) tile.quad(prev[0], prev[1], prev[4], prev[5], 0xaaa9a0);
      if (i === count && end < e.length) tile.quad(next[0], next[1], next[4], next[5], 0xaaa9a0);
      prev = next;
    }
  }
  const avenue = edges.filter((e) => e.name === main).sort((a, b) => a.a.z - b.a.z);
  for (const e of avenue) {
    stripe(e, clearance(e, e.a, 0), e.length - clearance(e, e.b, 0), -0.067, 0.067, 0xf5bd47);
    if (e.b.z > 600) continue;
    for (const side of [-1, 1]) {
      if (e.a.z < 180 || e.b.z > 470) continue;
      for (let d = 9; d < e.length - 8; d += 6.5) {
        stripe(e, d - 0.46, d + 0.46, side * 2.75, side * 2.84);
        stripe(e, d - 0.045, d + 0.045, side * 2.84, side * 3.28);
      }
    }
  }
  for (const e of edges) {
    if (e.name === "Webster Street" && Math.min(e.a.x, e.b.x) > -460) {
      pavement(e, 1);
      pavement(e, -1);
    }
    // Driveways, parking aisles and service lanes as asphalt ribbons (Street View curb cuts).
    if (e.half > 2.6) continue;
    const asphalt = e.half <= 1.75 ? 0x6e695f : 0x2e3238;
    const edgeTint = e.half <= 1.75 ? 0x8a8478 : 0x454a52;
    const steps = Math.max(1, Math.ceil(e.length / 1.1));
    for (let i = 0; i < steps; i++) {
      const a = (e.length * i) / steps,
        b = (e.length * (i + 1)) / steps;
      const tile = batch(ground(e, a, 0, 0.04));
      tile.quad(ground(e, a, -e.half, 0.04), ground(e, b, -e.half, 0.04), ground(e, b, e.half, 0.04), ground(e, a, e.half, 0.04), asphalt);
      tile.quad(
        ground(e, a, -e.half - 0.18, 0.03),
        ground(e, b, -e.half - 0.18, 0.03),
        ground(e, b, -e.half, 0.04),
        ground(e, a, -e.half, 0.04),
        edgeTint,
      );
      tile.quad(
        ground(e, a, e.half, 0.04),
        ground(e, b, e.half, 0.04),
        ground(e, b, e.half + 0.18, 0.03),
        ground(e, a, e.half + 0.18, 0.03),
        edgeTint,
      );
    }
  }
  for (const [id, roads] of nodes) {
    const e = roads.find((r) => r.name === main) ?? roads.find((r) => r.name);
    const branch = e && roads.find((r) => r.name && r.name !== e.name);
    if (!e || !branch) continue;
    const p = key(e.a) === id ? e.a : e.b;
    if (!downtown(p)) continue;
    const side = Math.sign((branch.dx * e.dz - branch.dz * e.dx) * (key(branch.a) === id ? 1 : -1)) || 1;
    const d = key(e.a) === id ? 0 : e.length;
    const base = ground(e, d + branch.half + 1.65, side * (e.half + 0.24), 0);
    const tile = batch(base);
    tile.rod(base.clone().add(new V(0, -0.1, 0)), base.clone().add(new V(0, 2.98, 0)), 0.046, steel);
    for (const road of [e, branch]) {
      const y = road === e ? 2.81 : 2.49;
      const { at, box } = frame(tile, base, { dx: -road.dz, dz: road.dx });
      box(0, y, 0, 1.51, 0.294, 0.045, steel);
      for (const s of [-1, 1]) {
        tile.quad(
          at(-s * 0.748, y - 0.14, s * 0.026),
          at(s * 0.748, y - 0.14, s * 0.026),
          at(s * 0.748, y + 0.14, s * 0.026),
          at(-s * 0.748, y + 0.14, s * 0.026),
          0xffffff,
          labels.get(road.name),
        );
      }
    }
    if (e.name !== main) continue;
    for (const r of roads.filter((r) => r.name === branch.name)) {
      const start = key(r.a) === id;
      const stop = start ? 6 : r.length - 6;
      for (let j = 0; j < 3; j++)
        stripe(r, stop - 0.16, stop + 0.16, (start ? 1 : -1) * j * 1.1, (start ? 1 : -1) * (j + 1) * 1.1);
    }
    if (branch.name === "Webster Street") {
      for (let j = -4; j <= 4; j++) stripe(e, d + 4.95, d + 7.25, j - 0.26, j + 0.26);
    }
  }
  // Station the remaining details by northing, interpolating the exact
  // centreline and heading even where Main changes direction.
  function along(z: number) {
    const e = avenue.find((r) => z >= r.a.z && z < r.b.z);
    return e && { e, d: (z - e.a.z) / e.dz };
  }
  // The overhead lines on Bruin run along the bay side of the narrow lane.
  function cable(tile: Batch, start: THREE.Vector3, end: THREE.Vector3) {
    let a = start;
    for (let j = 1; j <= 8; j++) {
      const t = j / 8, b = start.clone().lerp(end, t);
      b.y -= 3 * t * (1 - t);
      tile.rod(a, b, 0.019, iron, 3);
      a = b;
    }
  }
  // Building centres for driveway reach (cottage aprons on Bruin, shop lots on Main).
  const buildings: Point[] = [];
  for (const { properties, geometry } of geo.features) {
    if (properties.kind !== "building" || geometry.type !== "Polygon") continue;
    const ring = geometry.coordinates[0].map(([lon, lat]) => metres(lon, lat));
    if (ring.length < 3) continue;
    buildings.push({
      x: ring.reduce((s, p) => s + p.x, 0) / ring.length,
      z: ring.reduce((s, p) => s + p.z, 0) / ring.length,
    });
  }
  // A single quad across a driveway bridges dips in the survey. Sample both
  // directions, including the apron, so the surface stays just above the lawn.
  function drivewayPatch(e: Edge, d: number, halfW: number, from: number, to: number, tint: number) {
    const lift = 0.022;
    const tile = batch(ground(e, d, (from + to) / 2, lift));
    const cols = Math.ceil(2 * halfW / 0.75);
    const rows = Math.ceil(Math.abs(to - from) / 0.75);
    let prev: THREE.Vector3[] = [];
    for (let row = 0; row <= rows; row++) {
      const across = from + (to - from) * row / rows;
      const next = [];
      for (let col = 0; col <= cols; col++) {
        next.push(ground(e, d + halfW * (2 * col / cols - 1), across, lift));
        if (col && row) tile.quad(prev[col - 1], prev[col], next[col], next[col - 1], tint);
      }
      prev = next;
    }
  }

  function curbCut(e: Edge, d: number, side: number, depth: number, halfW: number, gravel: boolean) {
    // Meet the visible pavement: Bruin's shader lane is ~1.8 m half-width; Main has a sidewalk.
    const curb = e.name === main ? e.half + 1.55 : e.name === "Bruin Street" ? 1.85 : e.half + 0.1;
    drivewayPatch(e, d, halfW, side * (curb + 0.95), side * (curb + depth), gravel ? 0xb4aa98 : 0x454a52);
    drivewayPatch(e, d, halfW + 0.3, side * (curb - 0.12), side * (curb + 0.95), 0xc4c0b4);
    if (e.name === main) {
      if (!cuts.has(e)) cuts.set(e, []);
      cuts.get(e)!.push({ side, d, halfW });
    }
    return { curb };
  }
  function parkInDrive(e: Edge, d: number, side: number, offset: number, paint: number, wagon: boolean) {
    // The driveway runs along the normal to the street, nose toward the curb.
    const heading = { dx: side * e.dz, dz: -side * e.dx };
    const base = ground(e, d, side * offset, 0.03);
    const front = ground(e, d, side * (offset - 1.39), 0.03);
    const rear = ground(e, d, side * (offset + 1.39), 0.03);
    base.y = (front.y + rear.y) / 2;
    car(batch(base), base, heading, (rear.y - front.y) / 2.78, paint, wagon);
  }
  const bruinPaint = [0x9e3631, 0xd2d5ca, 0x344657, 0x425954, 0x554f4c, 0x375977, 0xa3afb5];
  let previous: THREE.Vector3[] = [];
  let bruinCar = 0;
  for (const e of edges.filter((r) => r.name === "Bruin Street")) {
    const shore = e.dz < 0 ? -1 : 1;
    const inland = -shore;
    for (let d = 12; d < e.length; d += 34) {
      const base = ground(e, d, 3.48 * shore, 0);
      const tile = batch(base),
        { at, box } = frame(tile, base, e);
      tile.rod(at(0, -0.3), at(0, 7.95), 0.13, 0x786755, 8);
      box(0, 7.62, 0, 1.43, 0.11, 0.12, 0x695440);
      previous = [-0.56, 0.56, 0].map((x, i) => {
        const h = i === 2 ? 5.6 : 7.81;
        box(x, h - 0.08, 0, 0.1, 0.2, 0.1, iron);
        const end = at(x, h);
        if (previous[i]) cable(tile, previous[i], end);
        return end;
      });
    }
    // Driveway every ~13 m on the inland cottage side (OSM rarely maps these).
    // Kaylee's cottage gets a dedicated right-hand drive + garage instead.
    for (let d = 7; d < e.length - 4; d += 13) {
      const cx = e.a.x + e.dx * d,
        cz = e.a.z + e.dz * d;
      const nearCabin = cabinLocal(cx, cz);
      if (Math.abs(nearCabin.x) < 28 && nearCabin.z > -16 && nearCabin.z < 28) continue;
      let depth = 9;
      for (const b of buildings) {
        const along = (b.x - cx) * e.dx + (b.z - cz) * e.dz;
        const across = (b.x - cx) * e.dz - (b.z - cz) * e.dx;
        if (Math.abs(along) < 9 && across * inland > 3.5 && across * inland < 26) {
          depth = Math.min(17, Math.max(7, across * inland - 2));
          break;
        }
      }
      const halfW = 1.65 + (bruinCar % 3) * 0.14;
      const { curb } = curbCut(e, d, inland, depth, halfW, true);
      // Parked car on the outer half of the drive, as on Bruin Street View.
      if (bruinCar % 2 === 0) {
        parkInDrive(e, d, inland, curb + Math.min(depth - 2.4, 5.8), bruinPaint[bruinCar % bruinPaint.length], bruinCar % 3 !== 1);
      }
      bruinCar++;
    }
  }
  previous = [];
  for (let z = -42; z < 580; z += 36) {
    const station = along(z);
    if (!station) continue;
    const { e, d } = station;
    if (d < clearance(e, e.a, 1) || e.length - d < clearance(e, e.b, 1)) continue;
    const base = ground(e, d, 6.92, 0);
    const tile = batch(base);
    const { at, box } = frame(tile, base, e);
    tile.rod(at(0, -0.18), at(0, 9.15), 0.136, 0x765842, 8);
    box(0, 8.58, 0, 2.34, 0.15, 0.15, 0x695440);
    const wires = [-0.98, 0.98].map((x, i) => {
      box(x, 8.74, 0, 0.11, 0.21, 0.11, iron);
      const end = at(x, 8.85);
      if (previous[i]) cable(tile, previous[i], end);
      return end;
    });
    previous = wires;
    tile.rod(at(0, 5.72), at(-1.36, 6.42), 0.052, steel);
    tile.rod(at(-1.36, 6.42), at(-2.74, 6.42), 0.052, steel);
    box(-2.85, 6.4, 0, 0.84, 0.18, 0.4, iron);
    box(-2.85, 6.28, 0, 0.71, 0.09, 0.33, 0xfff1bd);
    box(-0.145, 1.94, 0, 0.04, 0.22, 0.12, 0xe9b844);
  }
  for (const z of [129, 264, 353, 467, 552]) {
    const station = along(z);
    if (!station) continue;
    const { e, d } = station;
    const base = ground(e, d, -5.21, 0.12),
      tile = batch(base);
    const { at, box } = frame(tile, base, e);
    tile.rod(at(0, -0.12), at(0, 0.75), 0.13, 0xb5281f, 9);
    for (const y of [0.1, 0.59, 0.74]) box(0, y, 0, 0.32, 0.066, 0.32, 0xd23b2e);
    box(0, 0.825, 0, 0.2, 0.12, 0.2, 0xdf4732);
    tile.rod(at(0, 0.42, -0.23), at(0, 0.42, 0.23), 0.086, 0xc23b28);
    for (const s of [-1, 1]) box(0, 0.42, s * 0.23, 0.15, 0.15, 0.065, iron);
  }
  for (const [z, side, paint, wagon] of [
    [249, -1, 0xa3afb5, true],
    [284, 1, 0x425954, false],
    [343, 1, 0x9d3531, true],
    [386, -1, 0x375977, false],
    [410, 1, 0xd4d4ca, false],
    [453, 1, 0x8a9094, false],
    [493, -1, 0x554f4c, true],
    [520, -1, 0x3d5a4a, true],
  ] as const) {
    const station = along(z);
    if (!station) continue;
    const { e, d } = station;
    // Longer asphalt apron from the curb toward the shopfronts (Street View).
    const { curb } = curbCut(e, d, side, 10.5, 2.35, false);
    parkInDrive(e, d, side, curb + 4.6, paint, wagon);
  }
  // Shopfront lots: gravel/asphalt yards between Main Street and nearby buildings.
  for (const e of avenue) {
    if (Math.min(e.a.z, e.b.z) > 540 || Math.max(e.a.z, e.b.z) < 140) continue;
    for (const side of [-1, 1] as const) {
      for (let d = 8; d < e.length - 6; d += 11) {
        const cx = e.a.x + e.dx * d,
          cz = e.a.z + e.dz * d;
        let depth = 0;
        for (const b of buildings) {
          const along = (b.x - cx) * e.dx + (b.z - cz) * e.dz;
          const across = (b.x - cx) * e.dz - (b.z - cz) * e.dx;
          if (Math.abs(along) < 14 && across * side > 5.5 && across * side < 32) {
            depth = Math.max(depth, Math.min(15, across * side - 1.8));
          }
        }
        if (depth < 4.8) continue;
        curbCut(e, d, side, depth, 2.55 + (Math.floor(d) % 4) * 0.2, depth > 8.5);
      }
    }
  }
  // Pour the sidewalk after locating the drives so it slopes down at each one.
  for (const e of avenue) {
    if (e.b.z <= 600) for (const side of [-1, 1]) pavement(e, side);
  }
  // Mapped parking lots: raised asphalt with clear stall stripes.
  for (const { properties, geometry } of geo.features) {
    if (properties.kind !== "parking" || geometry.type !== "Polygon") continue;
    const ring = geometry.coordinates[0].map(([lon, lat]) => metres(lon, lat));
    if (ring.length < 3) continue;
    const xs = ring.map((p) => p.x),
      zs = ring.map((p) => p.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    // The marina's sloping lot and trailer bays are painted on the terrain.
    if (Math.hypot(cx - 7.4, cz + 122.3) < 2) continue;
    const tile = batch({ x: cx, z: cz });
    const gravel = properties.surface === "gravel" || /gravel/i.test(properties.name || "");
    const asphalt = gravel ? 0x7a7366 : 0x353940;
    const line = gravel ? 0xe8e0d0 : 0xf2f0e6;
    const lift = 0.07;
    const tris = THREE.ShapeUtils.triangulateShape(
      ring.map((p) => new THREE.Vector2(p.x, p.z)),
      [],
    );
    for (const tri of tris) {
      const a = ring[tri[0]],
        b = ring[tri[1]],
        c = ring[tri[2]];
      const pa = new V(a.x, floor(a.x, a.z) + lift, a.z),
        pb = new V(b.x, floor(b.x, b.z) + lift, b.z),
        pc = new V(c.x, floor(c.x, c.z) + lift, c.z);
      // Double-sided material: both windings of the triangle stay visible.
      tile.quad(pa, pb, pc, pb.clone(), asphalt);
    }
    const spanX = Math.max(...xs) - Math.min(...xs),
      spanZ = Math.max(...zs) - Math.min(...zs);
    const alongX = spanX >= spanZ;
    const min = alongX ? Math.min(...xs) : Math.min(...zs),
      max = alongX ? Math.max(...xs) : Math.max(...zs);
    const crossMin = alongX ? Math.min(...zs) : Math.min(...xs),
      crossMax = alongX ? Math.max(...zs) : Math.max(...xs);
    const depth = crossMax - crossMin;
    if (depth < 4.5 || max - min < 6) continue;
    for (let t = min + 2.2; t < max - 1; t += 2.45) {
      for (const bay of [0.1, 0.52]) {
        const c0 = crossMin + depth * bay,
          c1 = crossMin + depth * Math.min(0.98, bay + 0.34);
        const p = (u: number, v: number) =>
          alongX ? new V(u, floor(u, v) + lift + 0.02, v) : new V(v, floor(v, u) + lift + 0.02, u);
        tile.quad(p(t - 0.06, c0), p(t + 0.06, c0), p(t + 0.06, c1), p(t - 0.06, c1), line);
      }
    }
  }
  // Short concrete tongues where driveways meet the county roads.
  for (const e of edges.filter((r) => r.half <= 1.85)) {
    for (const end of [0, e.length]) {
      const d = end === 0 ? 0.4 : e.length - 0.4;
      drivewayPatch(e, d, 1.1, -1.7, 1.7, 0x9a9890);
    }
  }
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  for (const tile of batches.values()) group.add(tile.mesh(material));
}
