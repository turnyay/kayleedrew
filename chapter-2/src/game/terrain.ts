import * as THREE from "three";
import { LANDINGS, LODGES, TRAILS } from "./geo";

const TAU = 2 * Math.PI;
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const pads = [
  ...Object.values(LODGES),
  { ...LANDINGS.falls, y: 34 }, { ...LANDINGS.pass, y: 94 }, { ...LANDINGS.meadow, y: 32 },
];
const TILE = 96, EXTENT = 7 * TILE; // One belt of terrain continues past the walkable perimeter.
const TEXELS = 2, SIZE = 2 * EXTENT * TEXELS;

// One byte per half-metre, encoding distance in sixteenths of a metre. Taking
// the minimum before filtering gives continuous tracks through overlapping turns.
function trailField() {
  const field = new Uint8Array(SIZE * SIZE).fill(255);
  for (const [a, b] of TRAILS) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const inv = 1 / (dx * dx + dz * dz || 1);
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - 16 + EXTENT) * TEXELS));
    const x1 = Math.min(SIZE, Math.ceil((Math.max(a.x, b.x) + 16 + EXTENT) * TEXELS));
    const z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - 16 + EXTENT) * TEXELS));
    const z1 = Math.min(SIZE, Math.ceil((Math.max(a.z, b.z) + 16 + EXTENT) * TEXELS));
    for (let j = z0; j < z1; j++) {
      const v = (j + 0.5) / TEXELS - EXTENT - a.z;
      for (let i = x0; i < x1; i++) {
        const u = (i + 0.5) / TEXELS - EXTENT - a.x;
        const t = Math.max(0, Math.min(1, (u * dx + v * dz) * inv));
        const d = Math.sqrt((u - dx * t) ** 2 + (v - dz * t) ** 2);
        const p = j * SIZE + i;
        field[p] = Math.min(field[p], Math.round(16 * d));
      }
    }
  }
  return field;
}

let distances: ReturnType<typeof trailField> | undefined;
function trailDistance(x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) >= EXTENT - 1) return 16;
  const field = distances ??= trailField();
  const u = (x + EXTENT) * TEXELS - 0.5, v = (z + EXTENT) * TEXELS - 0.5;
  const i = Math.floor(u), j = Math.floor(v), p = j * SIZE + i;
  return mix(mix(field[p], field[p + 1], u - i),
    mix(field[p + SIZE], field[p + SIZE + 1], u - i), v - j) / 16;
}

// Separate streams keep the trees in place when the ice or mountains change.
function random(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}

function hash(x: number, z: number) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smooth(x - i, 0, 1), v = smooth(z - j, 0, 1);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// Nearly constant grade, rounding just the ends of the climbs.
function ramp(t: number) {
  if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
  if (t < 0.12) return t * t / 0.2112;
  if (t > 0.88) return 1 - (1 - t) ** 2 / 0.2112;
  return (t - 0.06) / 0.88;
}

const shore = (x: number, z: number) => Math.sqrt(0.5625 * x * x + (z - 47) ** 2) - 24;
const hotel = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x) - 26), Math.max(0, Math.abs(z + 4) - 16));

function valley(x: number, z: number, trail: number) {
  // Extend each flat through the corners of any grid cell it touches. A
  // one-metre diagonal measures 1.25 in the lake's scaled coordinates.
  const bank = shore(x, z);
  if (bank <= 1.25) return 0;
  const hall = hotel(x, z);
  if (hall === 0) return 4;
  const dock = Math.hypot(x + 35, z - 24), ridge = Math.hypot(x - 38, z + 32);
  if (dock <= 7 + Math.SQRT2) return 0.6;
  if (ridge <= 7 + Math.SQRT2) return 18;
  const terrace = ramp((x + 28) / 10);
  const climb = ramp((15 - z + (x - 26) * 0.25) / 42) * smooth(x, -42, 30);
  const relief = smooth(Math.min(hall, dock - 7, ridge - 7), 0, 15) * smooth(trail, 1, 12);
  const drift = 1.75 * noise(x / 13, z / 13) + 0.3 * noise(x / 4, z / 4);
  const snow = (0.6 + 3.4 * terrace) * ramp((bank - 1.25) / (3.35 + 6.4 * terrace));
  const rise = Math.max(Math.min(climb, ramp(hall / 9.2)), 1 - ramp((ridge - 8.5) / 9));
  return mix(4, snow, ramp(hall / 6)) + 14 * rise + relief * drift * ramp(bank / 20);
}

function elevation(x: number, z: number) {
  const radius = Math.hypot(x, z), trail = trailDistance(x, z);
  if (radius <= 73) return valley(x, z, trail);
  // A long climb to the northeast, a lower southern basin and spur ridges
  // perpendicular to the switchbacks. Small wind drifts die away on the paths.
  const grade = radius * 0.14 + Math.max(0, x) * 0.11 - z * (z < 0 ? 0.07 : 0.1) - 3;
  const fold = Math.abs(noise((x + z * 0.44) / 117, z / 165) - 0.5);
  const drift = 2.6 * (noise(x / 17, z / 14) - 0.5) + 0.55 * noise(x / 4, z / 6);
  const ridge = 25 * (noise(x / 153, z / 171) - 0.5) + 21 * (fold - 0.15);
  const rim = smooth(Math.max(Math.abs(x), Math.abs(z)), 465, EXTENT);
  let h = Math.max(1, grade + ridge + 6 * (noise(x / 55, z / 48) - 0.5))
    + drift * smooth(trail, 2, 13) + rim * (23 + 69 * noise(x / 74, z / 82));
  if (radius < 164) h = mix(valley(x, z, trail), h, smooth(radius, 73, 164));
  for (const pad of pads) {
    if (Math.abs(x - pad.x) > 116 || Math.abs(z - pad.z) > 116) continue;
    const d = Math.hypot(x - pad.x, z - pad.z);
    // Include all three corners of any triangle touching the 15 m apron.
    h = mix(pad.y, h, ramp((d - 15 - 3 * Math.SQRT2) / 96));
  }
  // The lip sits east of the Silver Trail, which comes in from the north.
  const lip = smooth(x, 180, 189) * (1 - smooth(x, 198, 224))
    * smooth(z, 215, 247) * (1 - smooth(z, 251, 260));
  return h + lip * 18;
}

// The same one-metre valley / three-metre mountain lattice drives the mesh,
// map, collisions and floor picking. Cache the actual Float32 vertex heights.
const INNER = TILE, OUTER_CELLS = (EXTENT - INNER) / 3;
const N = 2 * (INNER + OUTER_CELLS) + 1, MID = (N - 1) / 2;
const coords = Float32Array.from({ length: N }, (_, i) => {
  const v = i - MID;
  return v + 2 * Math.sign(v) * Math.max(0, Math.abs(v) - INNER);
});
const heights = new Float32Array(N * N).fill(NaN);
function height(i: number, j: number) {
  const k = j * N + i;
  if (Number.isNaN(heights[k])) heights[k] = elevation(coords[i], coords[j]);
  return heights[k];
}
function cell(x: number) {
  const i = Math.abs(x) <= INNER ? x : Math.sign(x) * (INNER + (Math.abs(x) - INNER) / 3);
  return Math.max(0, Math.min(N - 2, MID + Math.floor(i)));
}

export function ground(x: number, z: number): number {
  if (Math.max(Math.abs(x), Math.abs(z)) > EXTENT) return elevation(x, z);
  const i = cell(x), j = cell(z);
  const u = (x - coords[i]) / (coords[i + 1] - coords[i]);
  const v = (z - coords[j]) / (coords[j + 1] - coords[j]);
  const a = height(i, j), b = height(i + 1, j + 1);
  const c = u > v ? height(i + 1, j) : height(i, j + 1);
  return a + (b - a) * Math.min(u, v) + (c - a) * Math.abs(u - v);
}

// Retain the fine ice fractures without needing a metre-resolution colour
// atlas of the entire valley. The northern strip doubles as a snow grain tile.
function snowAndIce() {
  const scale = 10, size = 128 * scale;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  const rand = random(815);
  for (let j = 0; j < size; j++) {
    const z = (j + 0.5) / scale - 48;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) / scale - 64;
      const p = (i + j * size) * 4;
      const gust = noise(x / 5, z / 1.7 + x / 7);
      const grit = rand() - 0.5;
      const grain = gust * 8 + grit * 9 - 5;
      const bank = shore(x, z);
      let r = 249, g = 252, b = 255;
      if (bank < 0) {
        const vein = noise(x / 10, z / 9);
        const flurry = noise(x / 2, z * 2 + x / 4);
        const frost = smooth(bank + 2.6 * gust + 0.55 * flurry, -3, 1.8);
        const glaze = smooth(0.55 * gust + 0.45 * flurry, 0.58, 0.97);
        const thin = 1 - smooth(Math.hypot(x - 14, z - 43) + 0.4 * (flurry - 0.5), 3.35, 4.18);
        r = mix(mix(78 + 55 * vein + 53 * glaze, 241, frost), 20 + 47 * gust, thin);
        g = mix(mix(156 + 40 * vein + 31 * glaze, 249, frost), 66 + 65 * gust, thin);
        b = mix(mix(191 + 31 * vein + 23 * glaze, 255, frost), 96 + 62 * gust, thin);
      }
      pixels[p] = Math.min(255, r + grain);
      pixels[p + 1] = Math.min(255, g + grain);
      pixels[p + 2] = Math.min(255, b + grain);
    }
  }

  type Point = [number, number];
  function stroke([x, z]: Point, [endX, endZ]: Point, radius: number, color: number, opacity: number) {
    const dx = endX - x, dz = endZ - z;
    const lengthSq = dx * dx + dz * dz || 1;
    const pad = radius + 1 / scale;
    for (let v = Math.floor((48 + Math.min(z, endZ) - pad) * scale); v < (48 + Math.max(z, endZ) + pad) * scale; v++) {
      for (let u = Math.floor((64 + Math.min(x, endX) - pad) * scale); u < (64 + Math.max(x, endX) + pad) * scale; u++) {
        const a = (u + 0.5) / scale - 64 - x, b = (v + 0.5) / scale - 48 - z;
        const t = Math.max(0, Math.min(1, (a * dx + b * dz) / lengthSq));
        const distance = Math.hypot(a - t * dx, b - t * dz);
        const alpha = opacity * (1 - smooth(distance, radius - 0.05, radius + 0.05));
        const p = (v * size + u) * 4;
        for (let c = 0; c < 3; c++) pixels[p + c] = mix(pixels[p + c], (color >> (16 - 8 * c)) & 255, alpha);
      }
    }
  }

  // Wind-polished streaks and little lenses of air caught under the surface.
  for (let i = 0; i < 850; i++) {
    const x = rand() * 60 - 30, z = rand() * 44 + 25;
    if (shore(x, z) > -2 || Math.hypot(x - 14, z - 43) < 4.3) continue;
    const w = rand() ** 4 * 1.5;
    stroke([x, z], [x + w, z - 0.18 * w], 0.02 + rand() * 0.05, 0xf0ffff, 0.2 + rand() * 0.55);
  }
  // Broken plates around the weak spot: a frost lip over a dark open seam.
  const seams: [Point, Point, number][] = [];
  const radial = (a: number, r: number): Point => [14 + r * Math.cos(a), 43 + r * Math.sin(a)];
  const spokes = 13;
  let last: Point[] = Array(spokes).fill([14, 43]);
  for (let ring = 1; ring <= 5; ring++) {
    const next = last.map((_, i) => radial((i + rand() * 0.56) * TAU / spokes, 0.8 * ring + 0.46 * (rand() - 0.5)));
    for (let i = 0; i < spokes; i++) {
      seams.push([last[i], next[i], 0.16 - 0.019 * ring]);
      if (rand() < 0.48 || ring === 5) seams.push([next[i], next[(i + 1) % spokes], 0.059]);
    }
    last = next;
  }
  for (const [a, b, w] of seams) stroke(a, b, w + 0.084, 0xe1ffff, 0.91);
  for (const [a, b, w] of seams) stroke(a, b, w, 0x061b35, 1);

  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function snowMaterials() {
  const map = snowAndIce();
  const paths = new THREE.DataTexture(distances ??= trailField(), SIZE, SIZE, THREE.RedFormat);
  paths.generateMipmaps = true;
  paths.minFilter = THREE.LinearMipmapLinearFilter;
  paths.magFilter = THREE.LinearFilter;
  paths.anisotropy = 4;
  paths.needsUpdate = true;
  return [0.98, 0.24].map(roughness => {
    const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness });
    // Paint directly on the triangles, so even steep switchbacks have neither
    // floating ribbons nor z-fighting. vMapUv is metres in the XZ plane.
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTrail = { value: paths };
      shader.fragmentShader = `uniform sampler2D uTrail;\n` + shader.fragmentShader.replace("#include <map_fragment>", `
        vec2 p = vMapUv;
        vec2 tile = abs(fract(p / 80.0) - 0.5) * 80.0;
        vec3 snow = texture2D(map, (tile + vec2(4.0)) / 128.0).rgb;
        vec3 lake = texture2D(map, (p + vec2(64.0, 48.0)) / 128.0).rgb;
        float bank = length((p - vec2(0.0, 47.0)) * vec2(0.75, 1.0)) - 24.0;
        vec3 surface = mix(lake, snow, smoothstep(1.0, 6.0, bank));
        float d = texture2D(uTrail, p / ${2 * EXTENT}.0 + 0.5).r * (255.0 / 16.0);
        float aa = min(0.55, fwidth(d));
        float scuff = snow.r - 0.91;
        d += scuff * 1.3;
        float track = 1.0 - smoothstep(1.52 - aa, 1.85 + aa, d);
        float runner = 1.0 - smoothstep(0.025, 0.14 + aa, abs(d - 0.74));
        float edge = 1.0 - smoothstep(0.06, 0.30 + aa, abs(d - 1.55));
        float berm = 1.0 - smoothstep(0.04, 0.39 + aa, abs(d - 1.99));
        vec3 treadColor = mix(vec3(0.59, 0.80, 0.87), vec3(0.38, 0.51, 0.65), smoothstep(-1.2, 0.6, bank));
        treadColor += scuff - 0.14 * runner * (1.0 - aa * 1.7) - 0.12 * edge;
        diffuseColor.rgb *= mix(surface, treadColor, track) + 0.15 * berm;
      `);
    };
    return mat;
  });
}

type Plant = { x: number; z: number; scale: number; width: number; turn: number; shade: number; rock: boolean };

function scatter() {
  const rand = random(21);
  const plants: Plant[] = [];
  for (let i = -140; i < 140; i++) {
    for (let j = -140; j < 140; j++) {
      const x = (i + 0.85 * rand()) * 4.8, z = (j + 0.85 * rand()) * 4.8;
      const trail = trailDistance(x, z);
      if (trail < 4.5 || hotel(x, z) < 6 || shore(x, z) < 4 ||
          Math.hypot(x + 35, z - 24) < 12 || Math.hypot(x - 38, z + 32) < 12 ||
          (Math.abs(x) < 26 && z >= 12 && z <= 45) ||
          (Math.abs(x - 192) < 15 && Math.abs(z - 256) < 14) ||
          pads.some(pad => (x - pad.x) ** 2 + (z - pad.z) ** 2 < 24 ** 2)) continue;
      const alpine = smooth(ground(x, z), 107, 196);
      const cover = smooth(noise(x / 52, z / 58) + 0.38 * noise(x / 14, z / 13), 0.36, 1.05);
      const meadow = smooth(Math.hypot(x + 200, z + 50), 23, 75);
      if (rand() > (0.06 + 0.63 * cover + (trail < 12 ? 0.13 : 0)) * (1 - 0.57 * alpine) * meadow) continue;
      const rock = rand() < 0.12 + 0.45 * alpine;
      const scale = rock ? 0.46 + rand() ** 2 * (2.4 + 1.8 * alpine)
        : (4.5 + 7 * rand() + 3.6 * cover) * (1 - 0.39 * alpine);
      const width = scale * (rock ? 0.81 + 0.4 * rand() : 0.135 + 0.062 * rand());
      if (trail < 4.15 + width * 1.12) continue;
      plants.push({ x, z, scale, width, rock, turn: rand() * TAU, shade: 0.72 + 0.28 * rand() });
    }
  }
  return plants;
}

// Walk only the grid cells actually traversed by the pick ray. The first
// front-facing triangle hit is the visible floor, even looking across a ridge.
function pickFloor(this: THREE.Group, caster: THREE.Raycaster, hits: THREE.Intersection[]) {
  const { ray, near, far } = caster;
  const { origin, direction } = ray;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  const point = ray.at(near, new THREE.Vector3());
  const sx = Math.sign(direction.x), sz = Math.sign(direction.z);
  let i = cell(point.x), j = cell(point.z);
  while (i >= 0 && i < N - 1 && j >= 0 && j < N - 1) {
    a.set(coords[i], height(i, j), coords[j]);
    b.set(coords[i], height(i, j + 1), coords[j + 1]);
    c.set(coords[i + 1], height(i + 1, j + 1), coords[j + 1]);
    d.set(coords[i + 1], height(i + 1, j), coords[j]);
    if (ray.intersectTriangle(a, b, c, true, point) || ray.intersectTriangle(a, c, d, true, point)) {
      const distance = origin.distanceTo(point);
      if (distance >= near && distance <= far) {
        hits.push({ distance, point, object: this });
        break;
      }
    }
    const tx = sx ? ((sx > 0 ? c.x : a.x) - origin.x) / direction.x : Infinity;
    const tz = sz ? ((sz > 0 ? c.z : a.z) - origin.z) / direction.z : Infinity;
    if (Math.min(tx, tz) > far || (!sx && !sz)) break;
    if (tx <= tz) i += sx;
    if (tz <= tx) j += sz;
  }
  return false; // Don't recursively raycast the display tiles as well.
}

function snowTile(x0: number, z0: number, shade: Float32Array) {
  const startX = cell(x0), startZ = cell(z0);
  const nx = TILE / (Math.abs(x0 + TILE / 2) < INNER ? 1 : 3) + 1;
  const nz = TILE / (Math.abs(z0 + TILE / 2) < INNER ? 1 : 3) + 1;
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], normals: number[] = [];
  const snow: number[] = [], ice: number[] = [];
  const normal = new THREE.Vector3();
  for (let j = startZ; j < startZ + nz; j++) {
    for (let i = startX; i < startX + nx; i++) {
      const x = coords[i], z = coords[j];
      positions.push(x, height(i, j), z);
      uv.push(x, z);
      // Central differences across patch boundaries keep lighting seamless.
      const l = Math.max(0, i - 1), r = Math.min(N - 1, i + 1);
      const t = Math.max(0, j - 1), b = Math.min(N - 1, j + 1);
      normal.set((height(l, j) - height(r, j)) / (coords[r] - coords[l]), 1,
        (height(i, t) - height(i, b)) / (coords[b] - coords[t])).normalize();
      normals.push(normal.x, normal.y, normal.z);
      const blue = smooth(shore(x, z), 0, 4) * (0.04 + 0.16 * noise(x / 9, z / 10));
      const depth = shade[j * N + i] + (1 - smooth(normal.y, 0.48, 0.84)) * 0.42;
      colors.push(1 - blue - depth, 1 - blue * 0.53 - depth * 0.81, 1 - depth * 0.54);
      if (i > startX && j > startZ) {
        const v = (i - startX) + (j - startZ) * nx;
        const indices = shore(x - 0.5, z - 0.5) < -0.8 ? ice : snow;
        indices.push(v - nx - 1, v - 1, v, v - nx - 1, v, v - nx);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(snow.concat(ice));
  geo.addGroup(0, snow.length, 0);
  if (ice.length) geo.addGroup(snow.length, ice.length, 1);
  return geo;
}

function snowfield(plants: Plant[]) {
  // Stamp only vertices near a root; shadows persist beyond the shadow camera.
  const shade = new Float32Array(N * N);
  for (const { x, z, width } of plants) {
    const r = width + 2.2;
    for (let j = cell(z - r); j < N && coords[j] <= z + r; j++) {
      for (let i = cell(x - r); i < N && coords[i] <= x + r; i++) {
        const shadow = 1 - smooth(Math.hypot(coords[i] - x, coords[j] - z), 0, r);
        shade[j * N + i] = Math.max(shade[j * N + i], 0.54 * shadow);
      }
    }
  }
  const materials = snowMaterials();
  const floor = new THREE.Group();
  floor.name = "Snowpack and lake ice";
  floor.raycast = pickFloor;
  for (let z = -EXTENT; z < EXTENT; z += TILE) {
    for (let x = -EXTENT; x < EXTENT; x += TILE) {
      const tile = new THREE.Mesh(snowTile(x, z, shade), materials);
      tile.receiveShadow = true;
      floor.add(tile);
    }
  }
  return floor;
}

// Flat, painted facets for snow-loaded branches, split granite and the skyline.
class Facets {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private tint = new THREE.Color();

  face(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: number) {
    this.xyz.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const { r, g, b: blue } = this.tint.setHex(color);
    for (let i = 0; i < 3; i++) this.rgb.push(r, g, blue);
  }

  band(lower: THREE.Vector3[], upper: THREE.Vector3[], color: number) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      this.face(lower[i], upper[i], lower[j], color);
      this.face(lower[j], upper[i], upper[j], color);
    }
  }

  cap(edge: THREE.Vector3[], y: number, color: number) {
    const top = new THREE.Vector3(0, y, 0);
    edge.forEach((v, i) => this.face(v, top, edge[(i + 1) % edge.length], color));
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.rgb, 3));
    geo.computeVertexNormals();
    return geo;
  }
}

function ring(n: number, radius: number, y: number, phase = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * TAU + phase;
    return new THREE.Vector3(radius * Math.cos(a), y, radius * Math.sin(a));
  });
}

function pine(distant: boolean) {
  const form = new Facets();
  const rand = random(82);
  const count = distant ? 4 : 5;
  form.band(ring(6, 0.105, -0.08), ring(6, 0.064, 0.54), 0x593e37);
  for (let tier = 0; tier < count; tier++) {
    const t = tier / (count - 1);
    const y = 0.12 + 0.63 * t, radius = 1 - 0.66 * t;
    const tips = ring(distant ? 6 : 12, radius, y, tier * 0.68);
    for (const [i, tip] of tips.entries()) {
      const spread = (i % 2 ? 0.62 : 0.89) + rand() * 0.16;
      tip.x *= spread;
      tip.z *= spread;
      tip.y += (1 - spread) * 0.115 + (rand() - 0.5) * 0.032;
    }
    const snow = tips.map(p => new THREE.Vector3(p.x * 0.94, p.y + 0.05 + rand() * 0.035, p.z * 0.94));
    if (!distant) {
      const under = tips.map(p => new THREE.Vector3(p.x * 0.085, y + 0.083, p.z * 0.085));
      form.band(under, tips, 0x102f34);
      const lip = tips.map(p => new THREE.Vector3(p.x * 1.02, p.y + 0.046, p.z * 1.02));
      form.band(tips, lip, tier % 2 ? 0x1c4c4c : 0x235c52);
      form.band(lip, snow, 0xbad2e3);
    } else {
      form.band(tips, snow, 0x153d43);
    }
    form.cap(snow, Math.min(1, y + 0.32), tier % 2 ? 0xf2f8ff : 0xe2f0fa);
  }
  return form.geometry();
}

// Sixteen triangles at skyline distance, still with alternating dark boughs
// and snowy crowns so that a whole hillside keeps the same tonal balance.
function timberline() {
  const form = new Facets();
  form.cap(ring(4, 1, 0.035), 0.68, 0x17434a);
  form.cap(ring(4, 0.91, 0.19), 0.73, 0xc3daeb);
  form.cap(ring(4, 0.7, 0.37, 0.7), 0.95, 0x18474c);
  form.cap(ring(4, 0.62, 0.49, 0.7), 1, 0xe2f0fa);
  return form.geometry();
}

function granite() {
  const form = new Facets();
  const rand = random(811);
  const rim = ring(8, 0.88, 0.66);
  for (const p of rim) {
    p.x += 0.2 * rand();
    p.y += 0.28 * p.x + 0.11 * rand();
    p.z *= 0.78;
  }
  const cap = rim.map(p => new THREE.Vector3(p.x * 0.78, p.y + 0.13, p.z * 0.78));
  form.band(ring(8, 0.93, -0.48), rim, 0x576479);
  form.band(rim, cap, 0xcbdde9);
  form.cap(cap, 0.94, 0xf0f6ff);
  return form.geometry();
}

function forest(plants: Plant[]) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const near = pine(false), middle = pine(true), far = timberline(), rock = granite();
  const patches = new Map<number, { trees: Plant[]; rocks: Plant[]; center: THREE.Vector3 }>();
  for (const plant of plants) {
    const i = Math.floor(plant.x / TILE), j = Math.floor(plant.z / TILE);
    const key = i + j * 16;
    let patch = patches.get(key);
    if (!patch) {
      const x = (i + 0.5) * TILE, z = (j + 0.5) * TILE;
      patch = { trees: [], rocks: [], center: new THREE.Vector3(x, ground(x, z), z) };
      patches.set(key, patch);
    }
    (plant.rock ? patch.rocks : patch.trees).push(plant);
  }
  const transform = new THREE.Object3D(), color = new THREE.Color();
  for (const { trees, rocks, center } of patches.values()) {
    const lod = new THREE.LOD();
    lod.position.copy(center);
    function batch(geometry: THREE.BufferGeometry, list: Plant[], shadows: boolean) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(({ x, z, scale, width, turn, shade }, i) => {
        transform.position.set(x, ground(x, z), z).sub(center);
        transform.rotation.y = turn;
        transform.scale.set(width, scale, width);
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
        mesh.setColorAt(i, color.setRGB(shade * shade, shade, 0.46 + shade * 0.54));
      });
      mesh.castShadow = mesh.receiveShadow = shadows;
      return mesh;
    }
    const stones = batch(rock, rocks, true);
    const close = new THREE.Group().add(batch(near, trees, true), stones);
    const mid = new THREE.Group().add(batch(middle, trees, false), stones.clone());
    lod.addLevel(close, 0);
    lod.addLevel(mid, 125, 0.07);
    lod.addLevel(batch(far, trees, false), 295, 0.07);
    group.add(lod);
  }
  return group;
}

function silverFalls() {
  const form = new Facets(), rand = random(319);
  const obstacles: { x: number; z: number; radius: number }[] = [];
  function rim(x: number, y: number, z: number, w: number, depth: number, phase: number) {
    return ring(7, 1, y, phase).map(p => p.set(x + p.x * w, y + w * (rand() - 0.5) * 0.18, z + p.z * depth));
  }
  // Stagger the two shelves: broad folded columns behind, translucent-looking
  // blue flutes and sharp pendants under the projecting snow lips in front.
  for (let i = 0; i <= 19; i++) {
    const x = 184.5 + i * 1.05, phase = rand() * TAU;
    const stone = i < 3 || i > 15;
    const top = (stone ? 46 + 7 * rand() : 51.8 + 1.1 * rand());
    const shelf = 40 + 3 * rand(), width = stone ? 1.95 : 1.1;
    const ice = [0x6eb6cf, 0x9ddaea, 0x82cddd, 0xb3e6f4][i % 4];
    const foot = rim(x, 32, 258, width, 4.4, phase);
    const ledge = rim(x, shelf, 256, width, 4.5, phase);
    const step = rim(x, shelf + 0.6, 255, width, 3.1, phase);
    const head = rim(x, top, 252, width, 3.4, phase);
    const cap = rim(x, top + 0.5, 251.8, width * 0.86, 3, phase);
    form.band(foot, ledge, stone ? 0x4a5469 : 0x569dbc);
    form.band(ledge, step, 0xdff5ff);
    form.band(step, head, stone ? 0x65768a : ice);
    form.band(head, cap, 0xcde8fa);
    for (let k = 1; k < cap.length - 1; k++) form.face(cap[0], cap[k + 1], cap[k], 0xf7fcff);
    for (const edge of [head, ledge]) {
      const lip = edge.reduce((a, b) => (a.z > b.z ? a : b));
      for (let k = -1; k <= 1; k++) {
        const tip = new THREE.Vector3(lip.x + k * 0.28, lip.y - 0.8 - rand() * 4.6, lip.z + 0.35);
        const base = rim(tip.x, lip.y + 0.1, lip.z, 0.17 + 0.18 * rand(), 0.46, phase);
        base.forEach((p, n) => form.face(p, base[(n + 1) % base.length], tip, 0xc0efff));
      }
    }
  }
  for (let x = 184.5; x <= 204.5; x += 2.5) {
    for (let z = 251; z <= 261; z += 2.5) obstacles.push({ x, z, radius: 1.85 });
  }
  const ice = new THREE.Mesh(form.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.32, metalness: 0.05,
  }));
  ice.name = "Silver Falls · frozen cascade";
  ice.castShadow = ice.receiveShadow = true;
  return { ice, obstacles };
}

// Two offset amphitheatres. Radial folds cut gullies down the faces; snow
// collects in the bowls and breaks into ledges on the steeper exposed rock.
function mountains(far: boolean) {
  const form = new Facets();
  const skyline = far
    ? [87, 117, 98, 145, 78, 130, 102, 77, 111, 144, 75, 115, 79, 131, 95, 113, 89, 126]
    : [59, 52, 72, 96, 54, 47, 84, 66, 102, 58, 44, 76, 63, 89, 43, 53, 74, 106, 71, 82, 49, 56, 88, 63];
  const slices = skyline.length * (far ? 15 : 24), rows = far ? 10 : 19;
  const rand = random(far ? 75 : 259);
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  let previous: THREE.Vector3[] = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < slices; i++) {
      const a = i * TAU / slices + (far ? 0.16 : 0);
      const x = Math.cos(a), z = Math.sin(a);
      const s = i * skyline.length / slices, k = Math.floor(s);
      const ridge = mix(skyline[k], skyline[(k + 1) % skyline.length], s - k);
      const folds = noise(19 * x + 2 * t, 19 * z - t) - 0.5;
      const crest = ridge + 19 * folds + 13 * (noise(62 * x, 62 * z) - 0.5);
      // Follow the square snowfield at the foot, then round into the peaks.
      const foot = far ? 1110 : 628 / Math.max(Math.abs(x), Math.abs(z));
      const radius = mix(foot, (far ? 1430 : 976) + folds * 107, t) + rand() * 5;
      const base = far ? 54 : ground(x * foot, z * foot) - 14;
      const y = mix(base, crest * (far ? 6.5 : 4.2) + 106, t) + (rand() - 0.5) * 8;
      ring.push(new THREE.Vector3(x * radius, y, z * radius));
    }
    if (row > 0) {
      const paint = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
        const up = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize().y;
        const ledge = Math.sin(a.y * 0.094 + a.x * 0.013 + a.z * 0.031);
        const snow = up + 0.12 * ledge + 0.24 * t + 0.08 * rand() > 0.61;
        const slate = ledge > 0.38 ? 0x8495ae : 0x5b6b86;
        form.face(a, b, c, snow ? (far ? 0xd6e6f7 : 0xf4f8ff) : (far ? 0x93a7c1 : slate));
      };
      for (let i = 0; i < slices; i++) {
        const j = (i + 1) % slices;
        paint(previous[i], previous[j], ring[i]);
        paint(ring[i], previous[j], ring[j]);
      }
    }
    previous = ring;
  }
  const range = new THREE.Mesh(form.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  range.name = far ? "Continental divide" : "Frostpine cirque";
  return range;
}

export function buildTerrain() {
  const group = new THREE.Group();
  const plants = scatter(), floor = snowfield(plants), falls = silverFalls();
  group.name = "Frostpine valley";
  group.add(floor, mountains(true), mountains(false), forest(plants), falls.ice);
  const obstacles = plants.map(p => ({ x: p.x, z: p.z, radius: p.width * (p.rock ? 0.87 : 0.11) }));
  obstacles.push(...falls.obstacles);
  return { group, floor, obstacles };
}
