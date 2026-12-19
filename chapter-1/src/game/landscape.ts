import * as T from "three";
import { loadGeo, metres, site, type GeoCollection, type Site } from "./geo";
import { Wilds, rng } from "./wilds";
import { buildVillage } from "./village";
import { CABIN, DECK, DRIVE, GARDEN_PATH, LOT_RADIUS, PORCH, WING, cabinLocal, onCottageFloor } from "./cottageLayout";
import { dressBruin, shingleTexture } from "./shore";

export const LAKE = 176.15;
export const LIMITS = { minX: -1460, maxX: 3460, minZ: -2960, maxZ: 960 };

// Level only the immediate footprint of hand-built story props. Blend back
// into the bare earth outside the footprint, never scale the entire relief.
function pad(key: Site, y: number, radius: number, yaw = 0) {
  return { ...site(key), key, y, radius, yaw };
}
export const PADS = {
  cottage: CABIN,
  cafe: pad("cafe", 11.1, 5, 1.868),
  marina: pad("marina", 1.8, 13, Math.PI),
  beach: pad("beach", 1, 6),
  lighthouse: pad("lighthouse", 1.3, 9),
  cave: pad("cave", 9.6, 6, -0.98),
  lookout: pad("lookout", 72.85, 10, 0.85),
};
const pads = Object.values(PADS);

async function image(name: string) {
  const img = new Image();
  img.src = `/geo/${name}`;
  await img.decode();
  return img;
}

function pixels(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, img.width, img.height).data;
  canvas.width = canvas.height = 0;
  return data;
}

function texture(img: HTMLImageElement, repeat = false) {
  const map = new T.Texture(img);
  if (repeat) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    map.colorSpace = T.SRGBColorSpace;
  }
  map.needsUpdate = true;
  return map;
}

export async function loadLandscape() {
  const [geo, ground, horizon, shore, routes, stone, dirt, path, turf] = await Promise.all([
    loadGeo(),
    image("terrain.png"),
    image("horizon.png"),
    image("shore.png"),
    image("routes.png"),
    ...["rock_face_03", "forest_ground_04", "rocky_trail", "aerial_grass_rock"].map((key) => image(key + ".webp")),
  ]);
  if (!geo || ground.width !== 2501 || ground.height !== 2001) throw Error("The Lion’s Head survey could not be loaded.");
  const routePixels = pixels(routes);
  const cover = new Uint8Array(routes.width * routes.height);
  for (let i = 0; i < cover.length; i++) cover[i] = routePixels[i * 4] || routePixels[i * 4 + 1] || routePixels[i * 4 + 2];
  return new Landscape(geo, pixels(ground), pixels(horizon), cover, texture(shore), {
    routes: texture(routes),
    limestone: texture(stone, true),
    trail: texture(path, true),
    loam: texture(dirt, true),
    turf: texture(turf, true),
  });
}

// Keep terrain in the normal Three lighting/shadow pipeline, with the same
// world-space material coordinates at every level of detail.
function groundMaterial(maps: Record<string, T.Texture>) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    for (const [name, value] of Object.entries(maps)) shader.uniforms[name] = { value };
    shader.uniforms.bruin = { value: new T.Vector4(CABIN.x, CABIN.z, Math.cos(CABIN.yaw), Math.sin(CABIN.yaw)) };
    shader.uniforms.cottageDrive = { value: new T.Vector4(DRIVE.x, DRIVE.halfW, DRIVE.garageZ, DRIVE.roadZ) };
    shader.uniforms.gardenWalk = { value: new T.Vector4(GARDEN_PATH.x, GARDEN_PATH.z, GARDEN_PATH.halfW, DECK.edge) };
    shader.vertexShader =
      "varying vec3 land, slope;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      land = position; slope = normal;
    `,
      );
    shader.fragmentShader =
      `
      varying vec3 land, slope;
      uniform sampler2D routes, limestone, loam, trail, turf, shingle;
      uniform vec4 bruin, cottageDrive, gardenWalk;
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      vec2 p = land.xz;
      vec2 uv = (p + vec2(1500.,3000.)) / vec2(5000.,4000.);
      vec3 route = texture2D(routes, vec2(uv.x,1.-uv.y)).rgb;
      if(min(uv.x,uv.y)<0. || max(uv.x,uv.y)>1.) route=vec3(0.);
      vec3 grass = texture2D(turf,p*.047).rgb * vec3(1.05,1.42,1.10);
      vec3 soil = texture2D(loam,p*.23).rgb;
      vec3 grit = texture2D(trail,p*.19).rgb;
      vec3 n = abs(normalize(slope));
      float cliff = 1.-smoothstep(.50,.86,n.y);
      vec2 rockUV = vec2(p.x+p.y*.38,land.y+.16*sin(p.x*.54));
      vec3 face = texture2D(limestone,rockUV*.067).rgb;
      vec3 cap = texture2D(limestone,p*.22).rgb;
      vec3 rock = mix(cap,face,cliff);
      float grey = dot(rock,vec3(.35,.5,.15));
      rock = vec3(.98,.98,.95)*grey*2.55*mix(.72,1.16,grit.g*2.);
      rock *= .94+.06*sin(land.y*4.+face.r*8.);
      vec3 base = mix(grass,soil*vec3(.83,.9,.68),vColor.r*.63);
      base = mix(base,rock,max(cliff,vColor.g));
      base = mix(base,grit*vec3(1.42,1.47,1.36),1.-smoothstep(.5,2.7,land.y));
      float track = smoothstep(.12,.72,route.g+soil.r*.34);
      base = mix(base,grit*vec3(1.1,.94,.73),track*(1.-vColor.g)*(1.-cliff));
      base = mix(base,vec3(.125,.13,.135)*(.8+grit.g),smoothstep(.21,.69,route.r));
      // Parking pads (routes red+green) read as lighter asphalt with faded paint.
      float pads = smoothstep(.4,.78,route.r)*smoothstep(.05,.28,route.g);
      base = mix(base,vec3(.32,.33,.35)*(.7+grit.r*.6),pads);
      // Long trailer stalls at the marina entrance, clear of the service lane.
      if((p.x>8.2 && p.x<15.2 && p.y>-156. && p.y<-141.) ||
         (p.x>1. && p.x<8. && p.y>-126. && p.y<-106.)){
        float line = abs(fract((p.y+154.2)/2.8)-.5)*2.8;
        base = mix(base, vec3(.8), (1.-smoothstep(.04,.04+fwidth(line),line))*pads);
      }
      // Narrow driveway ribbons stay readable against lawn.
      float drives = smoothstep(.35,.85,route.r)*(1.-smoothstep(.04,.2,route.g))*(1.-smoothstep(.04,.2,route.b));
      base = mix(base,vec3(.42,.4,.36)*(.65+grit.r*.7),drives*.55);
      // Bruin's unmarked lane is narrower and paler than the county road.
      vec2 lot = mat2(bruin.z,bruin.w,-bruin.w,bruin.z)*(p-bruin.xy);
      float across = lot.y - 17.5 + max(0.,lot.x-24.5)*.108;
      float block = smoothstep(-108.,-97.,lot.x)*(1.-smoothstep(109.,118.,lot.x));
      if(block>0. && across > -10. && across < 42.){
        float edge = abs(across)+.25*(grit.g-.5);
        vec3 lawn = grass * vec3(.93,1.22,1.08);
        vec3 gravel = vec3(.37,.355,.33)*(.68+grit.r*.66);
        vec3 verge = mix(gravel,lawn,smoothstep(1.72,2.3,edge));
        float path = (1.-smoothstep(.80,1.06,abs(lot.x)))*(1.-smoothstep(-2.1,-1.65,across));
        verge = mix(verge,grit*1.85,path);
        float bank = smoothstep(1.97,2.38,land.y+.25*(grit.r-.4));
        vec3 cobbles = texture2D(shingle,p*.23).rgb*(.77+.54*grit.r);
        cobbles *= mix(.52,1.,smoothstep(.06,.62,land.y));
        verge = mix(verge,cobbles,smoothstep(4.,8.,across)*(1.-bank));
        base = mix(base,verge,block*smoothstep(-10.,-9.,across));
      }
      // Continue the pale shingle around the exposed bay side of the marina.
      if(p.x > -42. && p.x < 157. && p.y < min(-66.,p.x-174.) && land.y < 1.65){
        float band = smoothstep(-42.,-32.,p.x)*(1.-smoothstep(1.12,1.65,land.y));
        vec3 chips = texture2D(shingle,p*.23).rgb*(.77+.54*grit.r);
        base = mix(base,chips*(.52+.48*smoothstep(.06,.62,land.y)),band);
      }
      // Paint directly on the terrain triangles used by ground() and click picking.
      // A gravel path rounds the bedroom wing and meets the back steps.
      if(lot.y > gardenWalk.y-1. && lot.y < gardenWalk.w && lot.x < cottageDrive.x){
        vec2 delta = lot-gardenWalk.xy;
        float dist = min(length(vec2(min(delta.x,0.),delta.y)),length(vec2(delta.x,min(delta.y,0.))));
        float edge = dist-gardenWalk.z+.12*(grit.g-.5);
        vec3 gravel = vec3(.46,.405,.325)*(.58+grit.r*.85);
        base = mix(base,gravel,1.-smoothstep(-.09,.09,edge));
      }
      float dx = abs(lot.x-cottageDrive.x);
      if(dx < cottageDrive.y+.6 && lot.y > cottageDrive.z && lot.y < cottageDrive.w){
        float apron = smoothstep(cottageDrive.w-1.2,cottageDrive.w-1.14,lot.y);
        float edge = dx-cottageDrive.y-.34*apron+.13*(grit.g-.5);
        float tracks = 1.-smoothstep(.18,.46,abs(dx-.83));
        vec3 stone = vec3(.39,.35,.29)*(.67+.85*grit.r+.10*tracks);
        stone = mix(stone,vec3(.52,.49,.43)*(.86+.28*grit.g),apron);
        base = mix(base,stone,1.-smoothstep(-.09,.09,edge));
      }
      float park = 1.-smoothstep(24.,36.,distance(p,vec2(-160.,170.)));
      base = mix(base,texture2D(shingle,p*.29).rgb,park*(1.-smoothstep(.85,1.35,land.y)));
      // Paved marina apron running parallel to the angled access road.
      vec2 pier = mat2(.887,-.461,.461,.887)*(p-vec2(51.,-78.));
      if(abs(pier.x-18.)<53. && abs(pier.y+6.)<19. && land.y>1.55){
        vec3 asphalt = vec3(.126,.133,.15)*(.72+grit.r*.72);
        float line = abs(fract(pier.x/2.8)-.5)*2.8;
        float bay = abs(pier.y+6.);
        if(bay>4. && bay<9.3 && pier.x>3. && pier.x<61.)
          asphalt = mix(asphalt,vec3(.78),1.-smoothstep(.04,.04+fwidth(line),line));
        if(pier.y>3.6 && pier.y<6.1) asphalt = vec3(.46,.455,.421)*(.8+grit.r*.45);
        base = mix(base,asphalt,smoothstep(1.55,1.78,land.y));
      }
      diffuseColor.rgb *= base*vColor.b;
    `,
      );
  };
  return mat;
}

type Pier = { x: number; z: number; dx: number; dz: number; length2: number; width: number };

export class Landscape {
  readonly group = new T.Group();
  readonly insideBuilding: (x: number, z: number) => boolean;
  private readonly rings: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[] = [];
  private readonly piers: Pier[] = [];
  private readonly wood = new T.Group();
  private readonly detail = new T.Group();
  private readonly trees = treeline();
  private readonly conifers: { parts: T.InstancedMesh[]; height: number }[] = [];
  // A bit per map cell keeps the tree exclusion mask small on phones.
  private readonly verges = new Uint8Array((4000 * 3200) / 8);
  readonly stone: T.Texture;
  private centreX = Infinity;
  private centreZ = Infinity;
  private detailX = Infinity;
  private detailZ = Infinity;

  constructor(
    readonly geo: GeoCollection,
    private heights: Uint8ClampedArray,
    private far: Uint8ClampedArray,
    private cover: Uint8Array,
    readonly shore: T.Texture,
    maps: Record<string, T.Texture>,
  ) {
    this.stone = maps.limestone;
    const mat = groundMaterial({ ...maps, shingle: shingleTexture() });
    for (let step = 2; step <= 128; step *= 2) {
      const mesh = new T.Mesh(new T.BufferGeometry(), mat);
      mesh.receiveShadow = step === 2;
      this.rings.push(mesh);
      this.group.add(mesh);
    }
    this.group.add(this.wood, this.detail);
    this.insideBuilding = buildVillage(this.group, geo, (x, z) => this.ground(x, z));
    dressBruin(this.group, (x, z) => this.ground(x, z));
    for (const { properties, geometry } of geo.features) {
      if (properties.kind === "street" && geometry.type === "LineString") {
        // Reserve pavement plus enough space for roots and the widest branches.
        const radius =
          properties.name === "Main Street"
            ? 11
            : properties.class === "driveway"
              ? 5
              : properties.class === "parking_aisle" || properties.class === "service"
                ? 7
                : 9;
        const path = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
        for (let k = 1; k < path.length; k++) {
          const a = path[k - 1],
            b = path[k];
          const n = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.z - b.z)));
          const r = Math.ceil(radius * 0.8);
          for (let j = 0; j <= n; j++) {
            const u = Math.floor((a.x + ((b.x - a.x) * j) / n + 1500) * 0.8);
            const v = Math.floor((a.z + ((b.z - a.z) * j) / n + 3000) * 0.8);
            for (let row = Math.max(0, v - r); row <= Math.min(3199, v + r); row++) {
              const span = Math.ceil(Math.sqrt(r * r - (row - v) ** 2));
              for (let col = Math.max(0, u - span); col <= Math.min(3999, u + span); col++) {
                const cell = row * 4000 + col;
                this.verges[cell >> 3] |= 1 << (cell & 7);
              }
            }
          }
        }
      }
      if (properties.kind === "parking" && geometry.type === "Polygon") {
        const ring = geometry.coordinates[0].map(([lon, lat]) => metres(lon, lat));
        const xs = ring.map((p) => p.x),
          zs = ring.map((p) => p.z);
        const minX = Math.floor((Math.min(...xs) + 1500) * 0.8),
          maxX = Math.ceil((Math.max(...xs) + 1500) * 0.8),
          minZ = Math.floor((Math.min(...zs) + 3000) * 0.8),
          maxZ = Math.ceil((Math.max(...zs) + 3000) * 0.8);
        for (let row = Math.max(0, minZ - 2); row <= Math.min(3199, maxZ + 2); row++)
          for (let col = Math.max(0, minX - 2); col <= Math.min(3999, maxX + 2); col++) {
            const cell = row * 4000 + col;
            this.verges[cell >> 3] |= 1 << (cell & 7);
          }
      }
      if (properties.kind !== "pier" || geometry.type !== "LineString") continue;
      const line = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
      for (let i = 1; i < line.length; i++) {
        const { x, z } = line[i - 1],
          dx = line[i].x - x,
          dz = line[i].z - z;
        this.piers.push({ x, z, dx, dz, length2: dx * dx + dz * dz, width: properties.class === "breakwater" ? 2 : 1.2 });
      }
    }
  }

  private index(x: number, z: number) {
    return (Math.round((z + 3000) * 0.5) * 2501 + Math.round((x + 1500) * 0.5)) * 4;
  }

  // Sample grid nodes, including a coarse extension beyond the playable map.
  private node(x: number, z: number) {
    if (x < -1500 || x > 3500 || z < -3000 || z > 1000) {
      const i = Math.round((x + 8192) / 32),
        j = Math.round((z + 12288) / 32);
      return i < 0 || i > 512 || j < 0 || j > 512 ? -4 : this.far[(j * 513 + i) * 4] + 155 - LAKE;
    }
    const i = this.index(x, z);
    const y = (this.heights[i] * 256 + this.heights[i + 1]) * 0.1 + 170 - LAKE;
    for (const pad of pads) {
      if (Math.abs(x - pad.x) > pad.radius + 6 || Math.abs(z - pad.z) > pad.radius + 6) continue;
      const d = Math.hypot(x - pad.x, z - pad.z);
      if (d > pad.radius + 6) continue;
      let blend = T.MathUtils.smoothstep(d, pad.radius, pad.radius + 6);
      if (pad.key === "cottage") {
        // Feather the foundation into the sloping lawn before Bruin Street.
        const local = cabinLocal(x, z);
        const across = Math.abs(local.x);
        const foundation = Math.max(across - 13.5, local.z - 5.6, WING.rear - 2.2 - local.z);
        blend = T.MathUtils.smoothstep(foundation, 0, 3);
      }
      // Keep a real drop immediately in front of the limestone shelf.
      if (pad.key === "lookout") {
        const inward = (x - pad.x) * Math.sin(pad.yaw) + (z - pad.z) * Math.cos(pad.yaw);
        blend = Math.max(blend, 1 - T.MathUtils.smoothstep(inward, -2.6, -0.2));
      }
      return pad.y + (y - pad.y) * blend;
    }
    return y;
  }

  ground(x: number, z: number): number {
    // Interpolate the actual two triangles underfoot, not a bilinear patch.
    const a = Math.floor(x / 2) * 2,
      b = Math.floor(z / 2) * 2;
    const u = (x - a) * 0.5,
      v = (z - b) * 0.5;
    if (u + v < 1) return (1 - u - v) * this.node(a, b) + u * this.node(a + 2, b) + v * this.node(a, b + 2);
    return (u + v - 1) * this.node(a + 2, b + 2) + (1 - u) * this.node(a, b + 2) + (1 - v) * this.node(a + 2, b);
  }

  foot(x: number, z: number) {
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 14) {
      const p = cabinLocal(x, z);
      if (onCottageFloor(p.x, p.z)) return CABIN.y + 0.02;
      if (Math.abs(p.x) <= PORCH.halfW && p.z > 4.7 && p.z < PORCH.stepEnd) {
        const top = CABIN.y + PORCH.top;
        if (p.z <= PORCH.edge) return top;
        // Smooth the three risers so even small movement substeps can climb them.
        return T.MathUtils.lerp(top, this.ground(x, z), (p.z - PORCH.edge) / (PORCH.stepEnd - PORCH.edge));
      }
      if (Math.abs(p.x - DECK.x) <= DECK.halfW && p.z < -4.7 && p.z > DECK.stepEnd) {
        const top = CABIN.y + DECK.top;
        if (p.z >= DECK.edge) return top;
        return T.MathUtils.lerp(top, this.ground(x, z), (DECK.edge - p.z) / (DECK.edge - DECK.stepEnd));
      }
    }
    const y = this.ground(x, z);
    if (y >= 0.6 || x < -110 || x > 185 || z < -115 || z > 50) return y;
    for (const p of this.piers) {
      const t = T.MathUtils.clamp(((x - p.x) * p.dx + (z - p.z) * p.dz) / p.length2, 0, 1);
      if ((x - p.x - t * p.dx) ** 2 + (z - p.z - t * p.dz) ** 2 < p.width ** 2) return 0.6;
    }
    return y;
  }

  private canopy(x: number, z: number) {
    if (x < -1500 || x > 3500 || z < -3000 || z > 1000) return 0;
    return this.heights[this.index(x, z) + 2];
  }
  private clear(x: number, z: number) {
    if (x > 8 && x < 126 && z > -119 && z < -43) return true;
    const distance = Math.hypot(x - CABIN.x, z - CABIN.z);
    if (distance < 18) return true;
    if (distance < LOT_RADIUS) {
      const p = cabinLocal(x, z);
      if (Math.abs(p.x - DRIVE.x) < DRIVE.garageHalfW + 1 && p.z > DRIVE.garageZ - DRIVE.garageHalfD - 1.4 && p.z < DRIVE.roadZ + 1) return true;
    }
    // Allow a verge around rasterized road edges so the grass and canopy
    // don't grow through the pavement and kerbs along Main Street.
    const i = Math.floor((z + 3000) * 0.8) * 4000 + Math.floor((x + 1500) * 0.8);
    if (this.cover[i] || this.cover[i - 1] || this.cover[i + 1] || this.cover[i - 4000] || this.cover[i + 4000]) return true;
    return pads.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.radius + 1) ** 2);
  }

  private treeClearance(x: number, z: number) {
    return (
      this.clear(x, z) ||
      this.onRoad(x, z) ||
      (x > -105 && x < 195 && z > -160 && z < 55)
    );
  }

  onRoad(x: number, z: number) {
    const cell = Math.floor((z + 3000) * 0.8) * 4000 + Math.floor((x + 1500) * 0.8);
    return !!(this.verges[cell >> 3] & (1 << (cell & 7)));
  }
  /** Nested square rings, constant triangle budget independent of survey size.
   * Snap centres to the coarser grid. Match odd edge heights to the next
   * level's linear edge so even vertical cliffs have no cracks. */
  private ring(cx: number, cz: number, step: number) {
    const n = 80,
      half = n / 2,
      side = n + 1,
      count = side * side;
    const pos = new Float32Array(count * 3),
      color = new Float32Array(count * 3);
    const indices: number[] = [];
    const random = rng(177);
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = cx + (i - half) * step,
          z = cz + (j - half) * step,
          k = j * side + i;
        let y = this.node(x, z);
        if ((j === 0 || j === n) && i % 2) y = (this.node(x - step, z) + this.node(x + step, z)) * 0.5;
        if ((i === 0 || i === n) && j % 2) y = (this.node(x, z - step) + this.node(x, z + step)) * 0.5;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        const forest = Math.min(1, this.canopy(x, z) / 10);
        color[k * 3] = forest;
        color[k * 3 + 1] = 1 - T.MathUtils.smoothstep(Math.hypot(x - PADS.lookout.x, z - PADS.lookout.z), 5, 11);
        color[k * 3 + 2] = (0.83 + random() * 0.28) * (1 - 0.32 * forest);
        if (i === n || j === n || (step > 2 && i >= n / 4 && i < n * 0.75 && j >= n / 4 && j < n * 0.75)) continue;
        indices.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("color", new T.BufferAttribute(color, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  update(x: number, z: number, time: { value: number }, day: boolean) {
    this.trees.material.uniforms.day.value = day ? 1 : 0;
    const cx = Math.round(x / 64) * 64,
      cz = Math.round(z / 64) * 64;
    if (cx !== this.centreX || cz !== this.centreZ) {
      this.centreX = cx;
      this.centreZ = cz;
      this.rings.forEach((mesh, i) => {
        mesh.geometry.dispose();
        mesh.geometry = this.ring(cx, cz, 2 << i);
      });
      this.forest(cx, cz, time);
    }
    const tx = Math.round(x / 20) * 20,
      tz = Math.round(z / 20) * 20;
    if (tx === this.detailX && tz === this.detailZ) return;
    this.detailX = tx;
    this.detailZ = tz;
    this.detail.children.forEach((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    this.detail.clear();
    const wild = new Wilds(this.stone);
    for (let i = tx - 30; i <= tx + 30; i += 5)
      for (let j = tz - 30; j <= tz + 30; j += 5) {
        const r = rng(1 + Math.abs((i * 73856093) ^ (j * 19349663)));
        const a = i + r() * 3.8,
          b = j + r() * 3.8,
          h = this.canopy(a, b);
        if (h < 3 || this.treeClearance(a, b)) continue;
        const y = this.ground(a, b);
        if (y < 0.35 || Math.abs(y - this.ground(a + 1, b)) > 1.8) continue;
        if (r() < 0.29) wild.rock(a + 0.25, y - 0.28, b, 0.5 + r(), 0.45 + r() * 0.8, 0.35 + r(), true);
      }
    wild.meadow(
      3300,
      [tx - 23, tx + 23, tz - 23, tz + 23],
      (a, b) => this.ground(a, b),
      (a, b) => this.clear(a, b) || this.ground(a, b) < 2.23,
    );
    wild.finish(this.detail, time);
  }

  private forest(cx: number, cz: number, time: { value: number }) {
    // Reuse full-size models instead of re-rolling nearby tree geometry
    // whenever the moving grass patch changes cells.
    if (!this.conifers.length) {
      // Mixed canopy and exposed limestone on the first bend beyond McCurdy.
      const entry = site("trailhead"), edge = new Wilds(this.stone);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const z = entry.z + 12 + i * 5 + side;
          const x = entry.x + 0.8 + side * (3.6 + (i % 2) * 1.4);
          if (this.treeClearance(x, z) || this.insideBuilding(x, z)) continue;
          edge.maple(x, this.ground(x, z), z, 0.85 + i * 0.09);
          const lip = x - side;
          edge.rock(lip, this.ground(lip, z) - 0.39, z, 0.9, 0.74, 1.25, i % 2 === 0);
          edge.hedge(x, this.ground(x, z - 1), z - 1);
        }
      }
      edge.finish(this.group, time);
      for (const cedar of [false, true]) {
        const model = new T.Group(),
          wild = new Wilds(this.stone);
        const height = wild.tree(0, 0, 0, 1, cedar);
        wild.finish(model, time);
        const parts = (model.children as T.Mesh[]).map((part) => {
          const batch = new T.InstancedMesh(part.geometry, part.material, 1200);
          batch.castShadow = batch.receiveShadow = true;
          this.group.add(batch);
          return batch;
        });
        this.conifers.push({ parts, height });
      }
    }
    for (const { parts } of this.conifers) for (const part of parts) part.count = 0;
    const old = this.wood.children[0] as T.InstancedMesh | undefined;
    old?.dispose();
    this.wood.clear();
    const mesh = new T.InstancedMesh(this.trees.geometry, this.trees.material, 52000);
    const dummy = new T.Object3D(),
      color = new T.Color();
    let k = 0;
    // Thin a single six-metre grid in the distance. A surviving tree keeps
    // the same position, species and height at every level of detail.
    for (const [near, far, step] of [
      [0, 180, 6],
      [180, 480, 12],
      [480, 1200, 18],
      [1200, 3000, 36],
    ]) {
      for (let i = Math.floor((cx - far) / step) * step; i < cx + far; i += step) {
        for (let j = Math.floor((cz - far) / step) * step; j < cz + far; j += step) {
          const d = Math.max(Math.abs(i - cx), Math.abs(j - cz));
          if (d < near || d >= far || k >= mesh.instanceMatrix.count) continue;
          const r = rng(Math.abs((i * 7263611) ^ (j * 9135353)) + 1);
          const x = i + r() * 6,
            z = j + r() * 6,
            h = this.canopy(x, z);
          if (h < 3.5 || this.treeClearance(x, z)) continue;
          const y = this.ground(x, z);
          if (y < 0.3 || Math.abs(this.ground(x + 2, z) - y) > 4) continue;
          const cedar = h < 7;
          const model = this.conifers[cedar ? 1 : 0];
          const scale = Math.min(2.2, (h * (0.82 + r() * 0.28)) / model.height);
          const height = scale * model.height;
          if (d < 96) {
            dummy.position.set(x, y, z);
            dummy.rotation.y = r() * Math.PI * 2;
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            for (const part of model.parts) part.setMatrixAt(part.count++, dummy.matrix);
            continue;
          }
          dummy.rotation.y = 0;
          dummy.position.set(x, y - 0.65, z);
          const broadleaf = cedar;
          dummy.scale.set(scale * (cedar ? 3.8 : 4.65), height + 0.65, broadleaf ? 2 : 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(k, dummy.matrix);
          color.set(broadleaf ? "#86a257" : "#48745b").multiplyScalar(0.61 + r() * 0.76);
          mesh.setColorAt(k++, color);
        }
      }
    }
    mesh.count = k;
    for (const { parts } of this.conifers)
      for (const part of parts) {
        part.instanceMatrix.needsUpdate = true;
        part.computeBoundingSphere();
      }
    this.wood.add(mesh);
  }

  // Ray march only over the local walking range, not the entire watershed.
  pick(ray: T.Ray) {
    const p = new T.Vector3();
    for (let t = 0.3; t < 82; t += 0.28) {
      ray.at(t, p);
      if (p.y <= this.foot(p.x, p.z)) return p;
    }
  }
}

function treeline() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext("2d")!,
    r = rng(7647);
  c.fillStyle = "#6b5940";
  c.fillRect(62, 13, 5, 243);
  for (let i = 0; i < 60; i++) {
    const t = i / 60,
      y = 165 - 157 * t,
      sign = i % 2 ? 1 : -1;
    const w = (4 + 48 * (1 - t) ** 0.82) * (0.36 + 0.64 * r());
    const lift = w * (r() * 0.55 + 0.19);
    for (let j = 0; j < 44; j++) {
      const u = j / 44,
        light = 40 + t * 33 + u * 23 + r() * 24;
      const x = 64 + sign * w * u,
        py = y + lift * u - Math.sin(u * 3.14) * 4;
      c.fillStyle = `hsl(75 10% ${light}%)`;
      c.beginPath();
      c.moveTo(x, py);
      c.lineTo(x + sign * 2, py - 2 - r() * 3);
      c.lineTo(x + sign * (r() * 6 + 1), py + r() * 11);
      c.fill();
    }
  }
  c.fillStyle = "#504e41";
  c.fillRect(189, 55, 6, 201);
  // Paint whole crowns, each made up of shadowed and sunlit leaf clusters.
  for (let i = 0; i < 100; i++) {
    const y = 169 - r() * 140,
      x = 192 + (r() - 0.5) * 75 * Math.sin(((y - 10) / 190) * Math.PI);
    const shade = r() * 29 + (1 - y / 180) * 37;
    for (let j = 0; j < 150; j++) {
      const a = r() * Math.PI * 2,
        rad = Math.sqrt(r()) * 20;
      const u = Math.cos(a) * rad,
        v = Math.sin(a) * rad;
      c.fillStyle = `hsl(64 9% ${25 + shade + r() * 18 - v * 0.59}%)`;
      c.beginPath();
      c.arc(x + u, y + v, 1 + r() * 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  const g = new T.PlaneGeometry();
  const material = new T.ShaderMaterial({
    uniforms: { canopy: { value: map }, day: { value: 1 } },
    vertexShader: `varying vec2 coord;
      varying vec3 tint;
      varying float distanceToEye;
      void main(){
        vec3 root = instanceMatrix[3].xyz;
        vec2 d = cameraPosition.xz-root.xz;
        distanceToEye=length(d);
        vec2 right=vec2(d.y,-d.x)/max(.001,distanceToEye);
        root.xz+=right*position.x*instanceMatrix[0].x;
        root.y+=uv.y*instanceMatrix[1].y;
        coord=vec2((uv.x*.97+.015+instanceMatrix[2].z-1.)*.5,uv.y);
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(root,1.);
      }`,
    fragmentShader: `uniform sampler2D canopy;
      uniform float day;
      varying vec2 coord;
      varying vec3 tint;
      varying float distanceToEye;
      void main(){
        vec4 leaf=texture2D(canopy,coord);
        if(leaf.a<.30)discard;
        vec3 color=sqrt(tint)*leaf.rgb*mix(vec3(.23,.34,.51),vec3(1.36,1.26,1.03),day);
        float haze=distanceToEye*mix(.00103,.00049,day);
        color=mix(color,mix(vec3(.14,.20,.30),vec3(.77,.84,.85),day),1.-exp(-haze*haze-haze*.57));
        gl_FragColor=vec4(color,1.);
      }`,
  });
  return { geometry: g, material };
}
