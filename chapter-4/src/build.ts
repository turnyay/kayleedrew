import * as THREE from "three";
import type { Terrain } from "../../shared/travel/model";
import { shore } from "./layout";

// Dimensions are in metres. Y is the bottom of each object, including furniture.
type Batch = { transforms: number[]; colours: number[]; shape: string };
type Sign = { title: string; x: number; y: number; z: number; w: number; h: number; yaw: number; colour: string };
export const steel = 0x283b47,
  limestone = 0xe9ddc6,
  red = 0xc32f31,
  timber = 0xab7049;

// The curtain wall lives in the material rather than in hundreds of thousands
// of individual window meshes. Use whole bays and storeys, even on narrow lots.
function curtain(night: { value: number }) {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.vertexShader =
      "varying vec4 bay;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 size = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float width = abs(normal.x) > .5 ? size.z : size.x;
      bay = vec4(uv * max(vec2(1.),floor(vec2(width/2.45,size.y/3.22)+.5)), uv.y, size.y);
      if (abs(normal.y) > .5) bay.w = -1.;
    `,
      );
    shader.fragmentShader =
      "uniform float night;\nvarying vec4 bay;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      if (bay.w > 0.) {
        vec2 id = floor(bay.xy);
        vec2 frame = abs(fract(bay.xy)-.5);
        vec2 aa = min(vec2(.18), fwidth(bay.xy));
        float seed = fract(dot(diffuseColor.rgb,vec3(43.,71.,107.)));
        float tenant = fract(52.982*fract(dot(id,vec2(.06711,.005837))+seed));
        bool brick = bay.w < 29.;
        vec2 sash = brick ? vec2(.292,.315) : vec2(.474,.421);
        vec2 glass = 1.-smoothstep(sash-aa,sash+aa,frame);
        float windowMask = glass.x*glass.y;
        vec3 sky = mix(vec3(.036,.084,.114),vec3(.38,.60,.76),bay.z);
        vec3 reflection = sky*(.68+.41*tenant) + diffuseColor.rgb*.16;
        reflection *= .82+.18*step(.023,frame.x);
        if (brick && bay.y < 1.) reflection *= .42;
        diffuseColor.rgb = mix(diffuseColor.rgb,reflection,windowMask);
        diffuseColor.rgb *= .7+.3*smoothstep(0.,.18,bay.z);
        float lit = step(.66,tenant)*night*windowMask;
        totalEmissiveRadiance += lit*mix(vec3(.7,.38,.135),vec3(1.,.84,.52),seed);
      }
    `,
      );
  };
  return material;
}

export class City {
  private batches = new Map<string, Batch>();
  private signs: Sign[] = [];
  private matrix = new THREE.Matrix4();
  private scale = new THREE.Vector3();
  private colour = new THREE.Color();
  private seed = 43769;
  readonly night = { value: 0 };
  constructor(readonly land: Terrain) {}
  random = () => (this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0) / 4294967296;
  pick = (palette: number[]) => palette[Math.floor(this.random() * palette.length)];
  block = (x: number, z: number, w: number, d: number, tall = true) => this.land.block(x, z, w, d, tall);
  box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    colour: number,
    yaw = 0,
    shape = "box",
    tilt = 0,
  ) => {
    // Partition the most numerous street props for frustum culling.
    const key =
      shape === "box" && y < 50 && w < 18 && d < 18 && h < 20
        ? `box:${Math.floor(x / 660)},${Math.floor(z / 660)}`
        : shape;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { shape, transforms: [], colours: [] };
      this.batches.set(key, batch);
    }
    const m = this.matrix.makeRotationY(yaw);
    if (tilt) m.multiply(new THREE.Matrix4().makeRotationZ(tilt));
    m.scale(this.scale.set(w, h, d)).setPosition(x, y + h / 2, z);
    m.toArray(batch.transforms, batch.transforms.length);
    this.colour.setHex(colour).toArray(batch.colours, batch.colours.length);
  };
  solid = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number, tall = h >= 1.6) => {
    this.box(x, y, z, w, h, d, colour);
    this.block(x, z, w, d, tall);
  };
  sign = (title: string, x: number, y: number, z: number, w: number, h: number, yaw = 0, colour = "#144456") =>
    this.signs.push({ title, x, y, z, w, h, yaw, colour });
  tree = (x: number, z: number, s = 1) => {
    const { box, pick } = this;
    box(x, 0, z, 0.42 * s, 4.8 * s, 0.42 * s, 0x695243);
    box(x, 2.9 * s, z, 5.8 * s, 5.7 * s, 5.5 * s, pick([0x476f49, 0x4a7754, 0x65914f, 0x385c41]), x, "leaf");
    box(x + s, 4.5 * s, z - s, 4 * s, 4.8 * s, 4.5 * s, pick([0x89a751, 0x6c9948, 0x538452]), z, "leaf");
    this.block(x, z, 0.4 * s, 0.4 * s);
  };
  bench = (x: number, z: number) => {
    for (const i of [-1, 1]) this.box(x + i * 0.77, 0, z, 0.09, 0.48, 0.52, steel);
    this.solid(x, 0.44, z, 2.1, 0.09, 0.61, timber);
    this.box(x, 0.55, z - 0.27, 2.1, 0.36, 0.09, timber);
  };
  finish() {
    const cube = new THREE.BoxGeometry(),
      wall = curtain(this.night);
    const materials = {
      plain: new THREE.MeshLambertMaterial(),
      light: new THREE.MeshBasicMaterial(),
      glass: new THREE.MeshPhongMaterial({ transparent: true, opacity: 0.17, depthWrite: false, shininess: 65 }),
    };
    const shapes: Record<string, THREE.BufferGeometry> = {
      leaf: new THREE.IcosahedronGeometry(0.5),
      round: new THREE.CylinderGeometry(0.5, 0.5, 1, 40),
      orb: new THREE.SphereGeometry(0.5, 32, 16),
      pole: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    };
    for (const [key, { transforms, colours, shape }] of this.batches) {
      const material =
        shape === "wall"
          ? wall
          : shape === "glass"
            ? materials.glass
            : shape === "light"
              ? materials.light
              : materials.plain;
      const mesh = new THREE.InstancedMesh(shapes[shape] ?? cube, material, transforms.length / 16);
      mesh.instanceMatrix.array.set(transforms);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colours), 3);
      mesh.name = `CityPlace ${key}`;
      mesh.receiveShadow = shape !== "glass";
      mesh.castShadow = shape === "leaf" || key.startsWith("box:");
      if (key.startsWith("box:")) {
        // Drop fine street detail beyond the surrounding blocks. The skyline,
        // mature trees and major structures stay visible from the LookOut.
        const [x, z] = key.slice(4).split(",").map(Number);
        const lod = new THREE.LOD();
        lod.position.set((x + 0.5) * 660, 0, (z + 0.5) * 660);
        mesh.position.copy(lod.position).negate();
        lod.addLevel(mesh, 0);
        lod.addLevel(new THREE.Object3D(), 860, 0.035);
        this.land.group.add(lod);
      } else this.land.group.add(mesh);
    }
    this.batches.clear();
    if (typeof document !== "undefined") this.paintSigns();
  }
  // A single texture and draw call for street blades, wayfinding and shopfronts.
  private paintSigns() {
    const canvas = document.createElement("canvas");
    const rows = Math.ceil(this.signs.length / 4);
    canvas.width = 1536;
    canvas.height = rows * 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 38px sans-serif";
    const xyz: number[] = [],
      uv: number[] = [];
    this.signs.forEach(({ title, x, y, z, w, h, yaw, colour }, i) => {
      const row = Math.floor(i / 4),
        col = i % 4;
      const a = col * 384,
        b = row * 64;
      ctx.fillStyle = colour;
      ctx.fillRect(a, b, 384, 64);
      ctx.fillStyle = "#fff8da";
      ctx.fillText(title, a + 192, b + 34, 362);
      for (const j of [0, 1, 3, 3, 2, 0]) {
        const u = j % 2,
          v = j >> 1;
        xyz.push(x + (u - 0.5) * w * Math.cos(yaw), y + (v - 0.5) * h, z - (u - 0.5) * w * Math.sin(yaw));
        uv.push((a + 2 + 380 * u) / canvas.width, 1 - (b + 62 - 60 * v) / canvas.height);
      }
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    this.land.group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture })));
  }
}

// A single raycast surface, including both raised interiors. All triangles
// face up. The mainland ends at each quay rather than extending under the lake.
export function floorMesh() {
  const vertices: number[] = [];
  function slab(x1: number, x2: number, z1: number, z2: number, a = 0, b = a) {
    vertices.push(x1, a, z1, x1, b, z2, x2, b, z2, x2, b, z2, x2, a, z1, x1, a, z1);
  }
  for (let i = 0; i < shore.length; i++) {
    const [x, z] = shore[i];
    slab(x, shore[i + 1]?.[0] ?? 2200, -2200, z);
  }
  slab(-12, 12, -44, -30, 3.6);
  slab(8, 12, -30, -24, 3.6, 0);
  for (let i = 0; i < 64; i++) {
    const a = (Math.PI * i) / 32,
      b = (Math.PI * (i + 1)) / 32;
    vertices.push(
      670,
      346,
      -140,
      670 + 20 * Math.sin(a),
      346,
      -140 + 20 * Math.cos(a),
      670 + 20 * Math.sin(b),
      346,
      -140 + 20 * Math.cos(b),
    );
  }
  const floor = new THREE.BufferGeometry();
  floor.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  floor.computeVertexNormals();
  return new THREE.Mesh(floor, new THREE.MeshLambertMaterial({ color: 0xada99f }));
}
