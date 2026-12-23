import * as THREE from "three";
import { BOUNDS, SHORE, SITES, TOWN_Y, TRAILS, inTown } from "./geo";
import { broadleaf, crag, downs, meadow, noise, plantMaterial, random, rushes } from "./terrainAssets";

const mix = THREE.MathUtils.lerp,
  smooth = THREE.MathUtils.smoothstep;
const sites = Object.values(SITES).filter((site) => !inTown(site.x, site.z));
const TILE = 100,
  EXTENT = BOUNDS + TILE,
  STEP = 2.5;
const N = (2 * EXTENT) / STEP + 1;
const TEXELS = 2,
  SIZE = 2 * EXTENT * TEXELS;

// A half-metre distance field shared by the road painter and the planting
// pass. Minimise before filtering so the cart tracks join at bends and forks.
function lanes() {
  const field = new Uint8Array(SIZE * SIZE).fill(255);
  for (const [a, b] of TRAILS) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const inv = 1 / (dx * dx + dz * dz || 1);
    const lo = (x: number, y: number) => Math.max(0, Math.floor((Math.min(x, y) + EXTENT - 16) * TEXELS));
    const hi = (x: number, y: number) => Math.min(SIZE, Math.ceil((Math.max(x, y) + EXTENT + 16) * TEXELS));
    const left = lo(a.x, b.x),
      right = hi(a.x, b.x),
      bottom = hi(a.z, b.z);
    for (let j = lo(a.z, b.z); j < bottom; j++) {
      const v = (j + 0.5) / TEXELS - EXTENT - a.z;
      for (let i = left; i < right; i++) {
        const u = (i + 0.5) / TEXELS - EXTENT - a.x;
        const t = Math.max(0, Math.min(1, (u * dx + v * dz) * inv));
        const d = Math.sqrt((u - t * dx) ** 2 + (v - t * dz) ** 2);
        const k = i + j * SIZE;
        field[k] = Math.min(field[k], Math.round(16 * d));
      }
    }
  }
  return field;
}

let distances: ReturnType<typeof lanes> | undefined;
function laneDistance(x: number, z: number) {
  const field = (distances ??= lanes());
  const u = (x + EXTENT) * TEXELS - 0.5,
    v = (z + EXTENT) * TEXELS - 0.5;
  const i = Math.floor(u),
    j = Math.floor(v);
  if (i < 0 || j < 0 || i >= SIZE - 1 || j >= SIZE - 1) return 16;
  const p = i + j * SIZE;
  return mix(mix(field[p], field[p + 1], u - i), mix(field[p + SIZE], field[p + SIZE + 1], u - i), v - j) / 16;
}

function elevation(x: number, z: number) {
  if (z >= SHORE) return 0;
  // The town sits on a single level lake terrace. Blend toward the woods
  // beyond the last blocks, not separately around every adjacent house.
  const town = smooth(Math.max(Math.abs(x) - 120, 240 - z), 0, 74);
  if (!town && z < 420) return TOWN_Y;
  const north = 0.5 * (Math.sqrt((z + 15) ** 2 + 2600) - z - 15);
  const flank = smooth(Math.abs(x), 138, 385) * smooth(-z, -105, 76);
  const hills = noise((x - 0.32 * z) / 137, z / 118) - 0.5;
  const rim = smooth(Math.max(Math.abs(x), -z), 470, EXTENT);
  let h =
    6.8 -
    0.008 * z +
    0.000036 * x * x +
    0.249 * north +
    10 * flank +
    (5 + 11 * smooth(-z, 0, 300)) * hills +
    rim * (14 + 33 * noise(x / 87, z / 118)) +
    2.4 * (noise(x / 37, z / 40) - 0.5) +
    smooth(laneDistance(x, z), 2, 12) * (noise(x / 11, z / 12) - 0.5);
  h = mix(Math.max(h, 2.6), 3 + 1.6 * noise(x / 79, z / 50), smooth(z, 285, SHORE - 23));
  for (const site of sites) {
    const shoulder = site.y >= 36 ? 122 : 80;
    if (Math.abs(x - site.x) > shoulder || Math.abs(z - site.z) > shoulder) continue;
    // Include all corners of every triangle touching the 22 m level apron.
    const d = Math.hypot(x - site.x, z - site.z);
    h = mix(site.y, h, smooth(d, 22 + STEP * Math.SQRT2, shoulder));
  }
  return mix(TOWN_Y, h, town) * (1 - smooth(z, SHORE - 20, SHORE));
}

// Mesh vertices, map samples and walking share one Float32 height lattice.
const heights = new Float32Array(N * N).fill(NaN);
const coord = (i: number) => i * STEP - EXTENT;
const cell = (x: number) => Math.max(0, Math.min(N - 2, Math.floor((x + EXTENT) / STEP)));
function height(i: number, j: number) {
  const k = i + j * N;
  if (Number.isNaN(heights[k])) heights[k] = elevation(coord(i), coord(j));
  return heights[k];
}

export function ground(x: number, z: number): number {
  if (z >= SHORE) return 0;
  if (Math.max(Math.abs(x), Math.abs(z)) > EXTENT) return elevation(x, z);
  const i = cell(x),
    j = cell(z);
  const u = (x - coord(i)) / STEP,
    v = (z - coord(j)) / STEP;
  const a = height(i, j),
    b = height(i + 1, j + 1);
  const c = u > v ? height(i + 1, j) : height(i, j + 1);
  return a + (b - a) * Math.min(u, v) + (c - a) * Math.abs(u - v);
}

// Traverse only the cells under the ray. Both triangles use the same
// northwest-to-southeast diagonal as ground(), including the last beach row.
function pickFloor(this: THREE.Group, caster: THREE.Raycaster, hits: THREE.Intersection[]) {
  const { ray, near, far } = caster,
    { origin, direction } = ray;
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3();
  const point = ray.at(near, new THREE.Vector3());
  const sx = Math.sign(direction.x),
    sz = Math.sign(direction.z);
  const fromLake = point.z >= SHORE && sz < 0;
  if (fromLake) ray.at((SHORE - origin.z) / direction.z, point);
  let i = cell(point.x),
    j = fromLake ? cell(SHORE) - 1 : cell(point.z);
  while (i >= 0 && i < N - 1 && j >= 0 && coord(j) < SHORE) {
    a.set(coord(i), height(i, j), coord(j));
    b.set(a.x, height(i, j + 1), coord(j + 1));
    c.set(coord(i + 1), height(i + 1, j + 1), b.z);
    d.set(c.x, height(i + 1, j), a.z);
    if (ray.intersectTriangle(a, b, c, true, point) || ray.intersectTriangle(a, c, d, true, point)) {
      const distance = origin.distanceTo(point);
      if (distance >= near && distance <= far) {
        hits.push({ distance, point, object: this });
        return false;
      }
    }
    const tx = sx ? ((sx > 0 ? c.x : a.x) - origin.x) / direction.x : Infinity;
    const tz = sz ? ((sz > 0 ? c.z : a.z) - origin.z) / direction.z : Infinity;
    if (Math.min(tx, tz) > far || (!sx && !sz)) break;
    if (tx <= tz) i += sx;
    if (tz <= tx) j += sz;
  }
  if (direction.y < 0) {
    const distance = -origin.y / direction.y;
    ray.at(distance, point);
    if (distance >= near && distance <= far && Math.abs(point.x) <= EXTENT && point.z >= SHORE && point.z <= LAKE_END) {
      hits.push({ distance, point, object: this });
    }
  }
  return false;
}

function filtered(texture: THREE.DataTexture) {
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// A seamless detail tile. R/G hold soft paint and fine gravel; B/A hold
// silhouettes and hues of the little copper leaves caught in the verges.
function detailMap() {
  const size = 1024,
    rand = random(870);
  const data = new Uint8Array(size * size * 4);
  const index = (i: number, j: number) => 4 * ((i & 1023) + size * (j & 1023));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const p = index(i, j);
      const u = Math.min(i, size - i),
        v = Math.min(j, size - j);
      data[p] = 160 * noise(u / 52, v / 42) + 95 * noise(u / 11, v / 16);
      data[p + 1] = 115 * rand() + 140 * noise(i / 3, j / 3);
    }
  }
  for (let n = 0; n < 2100; n++) {
    const x = Math.floor(rand() * size),
      z = Math.floor(rand() * size),
      angle = rand() * Math.PI;
    const c = Math.cos(angle),
      s = Math.sin(angle),
      length = 1.7 + 2.3 * rand(),
      hue = rand() * 255;
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        const u = (c * i + s * j) / length,
          v = (s * i - c * j) / length;
        if (Math.abs(v) > 0.54 * (1 - u * u)) continue;
        const p = index(x + i, z + j);
        data[p + 2] = v < 0 ? 202 : 255;
        data[p + 3] = hue;
      }
    }
  }
  const map = filtered(new THREE.DataTexture(data, size, size));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function pasture(map: THREE.DataTexture) {
  const paths = filtered(new THREE.DataTexture((distances ??= lanes()), SIZE, SIZE, THREE.RedFormat));
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.94 });
  // Paint directly onto the floor: no floating road strips on the slopes.
  // Vertex channels carry pasture tone, canopy cover and contact shading.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPaths = { value: paths };
    shader.fragmentShader =
      "uniform sampler2D uPaths;\n" +
      shader.fragmentShader.replace("#include <color_fragment>", "").replace(
        "#include <map_fragment>",
        `
        vec2 p = vMapUv;
        vec4 ink = texture2D(map, p / 32.0);
        float wash = ink.r - 0.5, grain = ink.g - 0.5;
        float d = texture2D(uPaths, p / ${2 * EXTENT}.0 + 0.5).r * (255.0 / 16.0);
        float aa = min(0.65, fwidth(d));
        float ragged = d + 0.78 * wash + 0.47 * grain;
        float lane = 1.0 - smoothstep(1.84 - aa, 2.20 + aa, ragged);
        float verge = 1.0 - smoothstep(0.0, 0.86 + aa, abs(ragged - 2.2));
        float wheel = 1.0 - smoothstep(0.03, 0.25 + aa, abs(d + 0.08 * wash - 0.94));
        float bank = smoothstep(${SHORE - 7}.0, ${SHORE - 3}.0, p.y + 4.0 * wash + grain);
        vec3 grass = mix(vec3(0.095,0.225,0.074), vec3(0.59,0.54,0.13),
                         smoothstep(0.12,0.96,vColor.r + 0.41 * wash + 0.16 * grain));
        grass = mix(grass, vec3(0.21,0.177,0.057), 0.53 * vColor.g);
        vec3 gravel = mix(vec3(0.41,0.206,0.082),vec3(0.79,0.552,0.292),
                          0.68 + 0.56 * wash - 0.45 * wheel - 0.23 * verge);
        vec3 surface = mix(grass, gravel, lane);
        // Paved roads, lighter slab sidewalks and a brick market square
        // give way to narrow, rutted tracks at the three trailheads.
        float town = (1.0-smoothstep(101.,111.,abs(p.x))) * smoothstep(252.,263.,p.y) * (1.0-smoothstep(419.,422.,p.y));
        vec2 slab = abs(fract(p * 0.8) - 0.5);
        vec3 sidewalk = vec3(.58,.51,.408) * (1.0 - .23*smoothstep(.475-aa*.04,.5,max(slab.x,slab.y)));
        vec3 asphalt = vec3(.104,.12,.129) + .07*grain;
        float curb = smoothstep(2.48-aa,2.62+aa,d);
        vec3 road = mix(asphalt, sidewalk,curb);
        float edge = 1.0-smoothstep(.025,.08+aa,abs(d-2.27));
        road=mix(road,vec3(.83,.74,.51),.75*edge);
        float market = 1.0-smoothstep(11.,11.5,max(abs(p.x),abs(p.y-316.)));
        vec2 brick=abs(fract(vec2(p.x*1.55+floor(p.y*3.)*.5,p.y*3.))-.5);
        vec3 square = vec3(.49,.244,.135) + .09*smoothstep(.41,.49,max(brick.x,brick.y));
        surface = mix(surface,square,market);
        surface = mix(surface,road,town*(1.-smoothstep(3.95-aa,4.05+aa,d)));
        surface = mix(surface, vec3(0.59,0.415,0.233) + grain * 0.24, bank);
        surface *= 1.0 + 0.22 * grain + 0.21 * wash;
        vec3 leaf = mix(vec3(0.51,0.089,0.023),vec3(0.96,0.49,0.038),ink.a);
        surface = mix(surface,leaf,ink.b * clamp(0.21 + vColor.g + 0.78 * verge,0.0,1.0));
        diffuseColor.rgb *= surface * mix(vec3(1.0),vec3(0.38,0.49,0.61),vColor.b);
      `,
      );
  };
  return material;
}

const LAKE_END = 1200;
function lake(map: THREE.DataTexture) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.31 });
  const phase = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPhase = phase;
    shader.fragmentShader =
      "uniform float uPhase;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 p = vMapUv;
      float ripple = texture2D(map,p * vec2(0.022,0.17) + vec2(uPhase,0.0)).r;
      float swell = texture2D(map,p * vec2(0.012,0.048) + vec2(0.0,uPhase * 0.45)).r;
      float wind = 0.67 * ripple + 0.33 * swell;
      float deep = smoothstep(0.0, 26.0, p.y + 3.0 * wind);
      float horizon = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));
      vec3 water = mix(vec3(0.071,0.454,0.403),vec3(0.024,0.154,0.238),deep);
      water = mix(water,vec3(0.24,0.473,0.63),0.66 * horizon * horizon);
      water *= 0.8 + 0.36 * wind;
      float edge = 1.0 - smoothstep(0.01,0.29,p.y - 0.34 * ripple);
      float glint = smoothstep(0.69,0.82,wind);
      diffuseColor.rgb *= mix(water,vec3(0.77,0.96,0.88),0.59 * max(edge,glint));
    `,
      );
  };
  const geometry = new THREE.PlaneGeometry(2 * EXTENT, LAKE_END - SHORE);
  geometry.rotateX(-Math.PI / 2).translate(0, 0, (LAKE_END + SHORE) / 2);
  const pos = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, 0);
    uv.setXY(i, pos.getX(i), pos.getZ(i) - SHORE);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "The mere";
  mesh.receiveShadow = true;
  mesh.onBeforeRender = () => {
    phase.value = performance.now() * 0.000006;
  };
  return mesh;
}

function tile(x0: number, z0: number, shade: Float32Array) {
  const i0 = cell(x0),
    j0 = cell(z0),
    nx = TILE / STEP + 1;
  const nz = Math.min(TILE, SHORE - z0) / STEP + 1;
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    normals: number[] = [];
  const indices: number[] = [],
    normal = new THREE.Vector3();
  for (let j = j0; j < j0 + nz; j++) {
    for (let i = i0; i < i0 + nx; i++) {
      const x = coord(i),
        z = coord(j);
      positions.push(x, height(i, j), z);
      uv.push(x, z);
      const l = Math.max(0, i - 1),
        r = Math.min(N - 1, i + 1);
      const t = Math.max(0, j - 1),
        b = j + 1;
      normal
        .set((height(l, j) - height(r, j)) / ((r - l) * STEP), 1, (height(i, t) - height(i, b)) / ((b - t) * STEP))
        .normalize();
      normals.push(normal.x, normal.y, normal.z);
      const tint = 0.63 * noise(x / 31, z / 38) + 0.37 * noise(x / 8, z / 11);
      colors.push(tint, woodland(x, z), shade[i + j * N]);
      if (i !== i0 && j !== j0) {
        const k = i - i0 + (j - j0) * nx;
        indices.push(k - nx - 1, k - 1, k, k - nx - 1, k, k - nx);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

function fields(shade: Float32Array) {
  const floor = new THREE.Group(),
    map = detailMap(),
    material = pasture(map);
  floor.name = "Bramblewick lanes and lakeshore";
  floor.raycast = pickFloor;
  for (let z = -EXTENT; z < SHORE; z += TILE) {
    for (let x = -EXTENT; x < EXTENT; x += TILE) {
      const mesh = new THREE.Mesh(tile(x, z, shade), material);
      mesh.receiveShadow = true;
      floor.add(mesh);
    }
  }
  floor.add(lake(map));
  return floor;
}

function woodland(x: number, z: number) {
  const thicket = noise(x / 63, z / 53) + 0.34 * noise(x / 18, z / 16);
  return smooth(thicket, 0.46, 1.03) * smooth(Math.hypot(x, z), 24, 95);
}

type Plant = { x: number; z: number; width: number; scale: number; turn: number; color: number };
type Obstacle = { x: number; z: number; radius: number };
const leaves = [0x4e873e, 0x7c9b3a, 0xa7b43a, 0xf8bd32, 0xffcf4c, 0xf68b22, 0xd95526, 0xb93928];
const petals = [0xfff8da, 0xfdc343, 0xf9a63f, 0xc0a1ef, 0xfff6df];

function clearOfSites(x: number, z: number, radius: number) {
  return !sites.some((s) => (x - s.x) ** 2 + (z - s.z) ** 2 < radius * radius);
}

// Soft shade persists after the tree leaves the local shadow camera.
function stamp(shade: Float32Array, x: number, z: number, r: number) {
  for (let j = cell(z - r); j < N && coord(j) <= z + r; j++) {
    for (let i = cell(x - r); i < N && coord(i) <= x + r; i++) {
      const k = i + N * j;
      const d = Math.hypot(coord(i) - x, coord(j) - z);
      shade[k] = Math.max(shade[k], 1 - smooth(d, 0, r));
    }
  }
}

function scatter(x0: number, z0: number, seed: number, shade: Float32Array, obstacles: Obstacle[]) {
  const rand = random(seed),
    flowers = random(seed ^ 15972);
  const trees: Plant[] = [],
    rocks: Plant[] = [],
    bloom: Plant[] = [],
    reeds: Plant[] = [];
  const spacing = TILE / 16;
  const end = Math.min(z0 + TILE, SHORE);
  for (let j = z0; j < end; j += spacing) {
    for (let i = x0; i < x0 + TILE; i += spacing) {
      // Ordered, shorter fruit trees distinguish the upper orchard from
      // the surrounding wild woods without fencing the player in.
      const apple = Math.abs(i - SITES.orchard.x) < 74 && Math.abs(j - SITES.orchard.z) < 61;
      const jitter = apple ? 0.13 : 0.86;
      const x = i + spacing * (0.5 + jitter * (rand() - 0.5));
      const z = j + spacing * (0.5 + jitter * (rand() - 0.5));
      if (inTown(x, z) || z >= SHORE - 5) continue;
      const cover = woodland(x, z),
        trail = laneDistance(x, z);
      const outer = smooth(Math.max(Math.abs(x), -z), BOUNDS - 96, BOUNDS + 20);
      if (!apple && rand() > 0.075 + 0.64 * cover + 0.35 * outer + (trail < 13 ? 0.16 : 0)) continue;
      const stone = !apple && rand() < 0.11 + 0.19 * outer;
      const scale = stone ? 0.46 + rand() ** 2 * 2.1 : apple ? 4.9 + 1.4 * rand() : 6 + 5 * rand() + 3 * cover;
      const width = scale * (stone ? 0.88 + 0.55 * rand() : apple ? 0.39 : 0.23 + 0.12 * rand());
      const reach = width * 1.21;
      // Reserve the whole crown. The extra half metre covers filtering and
      // rounding in the distance field, even on a tightly curving lane.
      if (trail < 5.5 + reach || !clearOfSites(x, z, 29 + reach) || z + reach >= SHORE) continue;
      const hue = apple ? rand() * 0.36 : 0.48 * noise(x / 34, z / 35) + 0.52 * rand();
      const color = stone ? (rand() < 0.5 ? 0xe7e3cc : 0xfff7f4) : leaves[Math.floor(hue * leaves.length)];
      (stone ? rocks : trees).push({ x, z, scale, width, turn: rand() * Math.PI * 2, color });
      obstacles.push({ x, z, radius: width * (stone ? 0.95 : 0.115) });
      stamp(shade, x, z, width + 2.15);
    }
  }

  // Blossoms gather in drifts on the verge, with pockets of bulrushes
  // tight to the water. These waist-low decorations never block a route.
  for (let j = z0; j < end; j += STEP) {
    for (let i = x0; i < x0 + TILE; i += STEP) {
      const x = i + STEP * flowers(),
        z = j + STEP * flowers();
      const trail = laneDistance(x, z),
        bank = z > SHORE - 5;
      if (trail < 2.72 || z >= SHORE - 1 || inTown(x, z)) continue;
      const patch = noise(x / 11, z / 9);
      const chance = bank ? 0.9 * patch : trail < 5.5 ? 0.16 + 0.67 * patch : 0.32 * patch ** 3;
      if (flowers() > chance || !clearOfSites(x, z, 22)) continue;
      const color = petals[Math.floor(petals.length * noise(x / 18, z / 15))];
      const scale = bank ? 0.75 + flowers() * 0.82 : 0.31 + flowers() * 0.31;
      (bank ? reeds : bloom).push({ x, z, scale, width: scale, turn: flowers() * Math.PI * 2, color });
    }
  }
  return { trees, rocks, bloom, reeds };
}

function copses(shade: Float32Array, obstacles: Obstacle[]) {
  const group = new THREE.Group(),
    material = plantMaterial(),
    thin = plantMaterial();
  group.name = "Russet woods, wildflowers and reeds";
  thin.side = THREE.DoubleSide;
  const oak = broadleaf(0),
    mid = broadleaf(1),
    far = broadleaf(2);
  const rock = crag(),
    flower = meadow(),
    reed = rushes();
  const transform = new THREE.Object3D(),
    tint = new THREE.Color();
  let seed = 691;
  for (let z = -EXTENT; z < SHORE; z += TILE) {
    for (let x = -EXTENT; x < EXTENT; x += TILE) {
      const lod = new THREE.LOD(),
        close = new THREE.Group(),
        middle = new THREE.Group(),
        distant = new THREE.Group();
      const { trees, rocks, bloom, reeds } = scatter(x, z, seed++, shade, obstacles);
      lod.position.set(x + TILE / 2, ground(x + TILE / 2, z + TILE / 2), z + TILE / 2);
      function batch(parent: THREE.Group, geo: THREE.BufferGeometry, plants: Plant[], mat = material) {
        if (!plants.length) return;
        const mesh = new THREE.InstancedMesh(geo, mat, plants.length);
        plants.forEach(({ x, z, scale, width, turn, color }, i) => {
          transform.position.set(x, ground(x, z), z).sub(lod.position);
          transform.rotation.y = turn;
          transform.scale.set(width, scale, width);
          transform.updateMatrix();
          mesh.setMatrixAt(i, transform.matrix);
          mesh.setColorAt(i, tint.setHex(color));
        });
        mesh.castShadow = parent === close && mat === material;
        mesh.receiveShadow = parent === close;
        parent.add(mesh);
      }
      batch(close, oak, trees);
      batch(close, rock, rocks);
      batch(close, flower, bloom, thin);
      batch(close, reed, reeds, thin);
      batch(middle, mid, trees);
      batch(middle, rock, rocks);
      batch(distant, far, trees);
      lod.addLevel(close, 0);
      lod.addLevel(middle, 135, 0.07);
      lod.addLevel(distant, 310, 0.07);
      group.add(lod);
    }
  }
  return group;
}

export function buildTerrain() {
  const group = new THREE.Group(),
    obstacles: Obstacle[] = [];
  const shade = new Float32Array(N * N);
  const forest = copses(shade, obstacles),
    floor = fields(shade);
  group.name = "Bramblewick · orchard country";
  group.add(floor, downs(true, BOUNDS, ground), downs(false, BOUNDS, ground), forest);
  return { group, floor, obstacles };
}
