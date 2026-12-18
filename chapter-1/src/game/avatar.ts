import * as THREE from "three";
import { EMPTY_OUTFIT, type Outfit } from "../../shared/protocol";
import { TEX, matte } from "./textures";

export type AvatarRig = {
  group: THREE.Group;
  torso: THREE.Mesh;
  outer: THREE.Mesh;
  bucket: THREE.Group;
  beanie: THREE.Group;
  glasses: THREE.Group;
  charm: THREE.Group;
  hairCap: THREE.Object3D;
  bangs: THREE.Object3D;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftArmMesh: THREE.Mesh;
  rightArmMesh: THREE.Mesh;
  pelvis: THREE.Group;
  body: THREE.Group;
  braid: THREE.Group;
  scarf: THREE.Group;
  bag: THREE.Group;
  knit: THREE.Mesh;
  trench: THREE.Mesh;
  slicker: THREE.Mesh;
  knees: THREE.Group[];
  feet: THREE.Group[];
};

type Point = [number, number, number];
type Ring = [height: number, widthRadius: number, depthRadius: number, x?: number, z?: number];
const SIDES = [-1, 1];
const GOLD = "#edb85d",
  IVORY = "#ffe6ba",
  HIDE = "#663623",
  SOLE = "#2b1d20";
const RED = "#cf2039",
  WINE = "#871d35",
  COPPER = "#a25329",
  SKIN = "#f2b78e";
const shared = new Map<string, THREE.MeshStandardMaterial>();

function fabric(key = "plain") {
  let material = shared.get(key);
  if (!material) {
    const map =
      key === "flannel"
        ? TEX.plaid()
        : key === "sweater" || key === "beanie"
          ? TEX.knit()
          : key === "trench"
            ? TEX.wool()
            : undefined;
    const dye = key === "shirt" ? "#286173" : key === "slicker" ? "#ffbc22" : "#ffffff";
    material = new THREE.MeshStandardMaterial({
      color: dye,
      map: map ?? null,
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide,
      roughness: key === "slicker" ? 0.38 : 0.83,
      ...(key === "lamp" && { emissive: "#e98a19", emissiveIntensity: 0.48, metalness: 0.38 }),
    });
    shared.set(key, material);
  }
  return material;
}

// One indexed, vertex-painted mesh per moving part, not a draw call per lock or button.
class Cut {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private uv: number[] = [];
  private tint = new THREE.Color();

  private vertex(x: number, y: number, z: number, u = 0, v = 0) {
    this.positions.push(x, y, z);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    this.uv.push(u, v);
  }

  // Horizontal cross-sections, hem to collar. Offset centres give a curved spine.
  loft(color: string, rings: Ring[], sides = 8) {
    this.tint.set(color);
    const base = this.positions.length / 3;
    for (const [j, [y, rx, rz, x = 0, z = 0]] of rings.entries()) {
      for (let i = 0; i <= sides; i++) {
        const angle = ((i + 0.5) * 2 * Math.PI) / sides;
        this.vertex(x + rx * Math.sin(angle), y, z + rz * Math.cos(angle), i / sides, y);
        if (j && i) {
          const b = base + j * (sides + 1) + i,
            a = b - sides - 1;
          this.indices.push(a - 1, a, b, a - 1, b, b - 1);
        }
      }
    }
    const top = base + (rings.length - 1) * (sides + 1);
    for (let i = 1; i < sides - 1; i++) {
      this.indices.push(base, base + i + 1, base + i, top, top + i, top + i + 1);
    }
  }

  gem(color: string, x: number, y: number, z: number, w: number, h = w, d = w, sides = 6) {
    this.loft(
      color,
      [
        [y - h, w * 0.38, d * 0.38, x, z],
        [y, w, d, x, z],
        [y + h, w * 0.38, d * 0.38, x, z],
      ],
      sides,
    );
  }

  // A folded strip, specified as pairs of edge points.
  strip(color: string, ...edge: Point[]) {
    this.tint.set(color);
    const start = this.positions.length / 3;
    for (const [i, p] of edge.entries()) {
      this.vertex(...p);
      const n = start + i;
      if (i >= 2) this.indices.push(n - 2, n - 1 + (i % 2), n - (i % 2));
    }
  }

  ribbon(color: string, halfWidth: number, ...path: Point[]) {
    this.strip(
      color,
      ...path.flatMap(([x, y, z]): Point[] => [
        [x - halfWidth, y, z],
        [x + halfWidth, y, z],
      ]),
    );
  }

  rod(color: string, from: Point, to: Point, radius: number, sides = 5) {
    const axis = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
    const across = new THREE.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, 1, 0).cross(axis).normalize();
    const up = new THREE.Vector3().crossVectors(axis, across);
    const edge: Point[] = [];
    for (let i = 0; i <= sides; i++) {
      const angle = (i * 2 * Math.PI) / sides;
      const v = across
        .clone()
        .multiplyScalar(radius * Math.cos(angle))
        .addScaledVector(up, radius * Math.sin(angle));
      for (const [x, y, z] of [from, to]) edge.push([x + v.x, y + v.y, z + v.z]);
    }
    this.strip(color, ...edge);
  }

  mesh(parent: THREE.Group, material = fabric(), pivot: Point = [0, 0, 0]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

function joint(parent: THREE.Group, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// Paint in millimetres relative to the brow. The UVs below project it onto the actual
// cheek and jaw facets, so the eyes follow the face in profile without a floating quad.
function portrait(id: string, skin: string) {
  const hit = shared.get(id);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 384, 384);
  ctx.translate(192, 192);
  ctx.lineCap = "round";
  const older = id === "npc:hugh",
    dark = id === "npc:priya";
  const iris = id === "kaylee" ? "#326554" : older ? "#45637b" : "#78422a";
  function oval(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function arc(color: string, width: number, x: number, y: number, cx: number, cy: number, end: number, ey: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, end, ey);
    ctx.stroke();
  }
  for (const sign of SIDES) {
    ctx.save();
    ctx.scale(sign, 1);
    const blush = ctx.createRadialGradient(87, 43, 3, 87, 43, 43);
    blush.addColorStop(0, "#cc484973");
    blush.addColorStop(1, "#ce414100");
    ctx.fillStyle = blush;
    ctx.fillRect(40, 0, 95, 90);
    if (id === "kaylee" || id === "npc:nora") {
      for (const [x, y] of [
        [52, 41],
        [70, 46],
        [84, 39],
        [96, 48],
        [75, 35],
      ])
        oval("#994429a8", x, y, 2.8, 2.5);
    }
    oval("#50261d", 60, 1, 32, older ? 15 : 21);
    oval("#fff5df", 60, 4, 30, older ? 13 : 18);
    oval(iris, 58, 3, 18, older ? 15 : 19);
    oval("#25181a", 58, 2, 11, 13);
    oval("#fffceb", 58 + sign * 6, -4, 5, 5);
    arc("#37191c", 6, 31, -1, 57, older ? -23 : -34, 94, -7);
    arc(older ? "#998674" : dark ? "#28151a" : "#62321d", older ? 14 : 9, 30, -34, 65, -54, 96, -39);
    ctx.restore();
  }
  arc(dark ? "#6c2829" : "#b64f49", 9, -31, 85, -3, 104, 33, 82);
  arc("#6d2e2b", 4, -34, 83, 0, 99, 35, 80);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = matte("#ffffff", map, { flatShading: true });
  shared.set(id, material);
  return material;
}

function head(parent: THREE.Group, detail: Cut, id: string, skin: string, hair: string) {
  const face = new Cut();
  face.loft(
    skin,
    [
      [1.486, 0.055, 0.06, 0, 0.064],
      [1.521, 0.108, 0.111, 0, 0.031],
      [1.602, 0.151, 0.148, 0, 0.008],
      [1.703, 0.157, 0.154],
      [1.78, 0.133, 0.129],
      [1.811, 0.073, 0.082],
    ],
    12,
  );
  const { position, uv } = face.mesh(parent, portrait(id, skin)).geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / 0.384, position.getZ(i) > 0 ? 0.5 + (position.getY(i) - 1.632) / 0.384 : 0);
  }
  detail.loft(skin, [
    [1.389, 0.085, 0.072],
    [1.55, 0.067, 0.066],
  ]);
  detail.loft(
    skin,
    [
      [1.579, 0.019, 0.014, 0, 0.145],
      [1.592, 0.023, 0.021, 0, 0.157],
      [1.642, 0.012, 0.011, 0, 0.144],
    ],
    6,
  );
  for (const s of SIDES) detail.gem(skin, s * 0.15, 1.606, 0.002, 0.025, 0.045, 0.03);
  detail.loft(
    hair,
    [
      [1.51, 0.093, 0.071, 0, -0.078],
      [1.595, 0.161, 0.119, 0, -0.065],
      [1.713, 0.176, 0.148, 0, -0.043],
      [1.79, 0.147, 0.146, 0, -0.027],
    ],
    10,
  );
}

function crown(c: Cut, hair: string) {
  c.loft(
    hair,
    [
      [1.706, 0.178, 0.178, 0, -0.013],
      [1.776, 0.17, 0.171, 0, -0.018],
      [1.832, 0.119, 0.124, -0.011, -0.018],
      [1.856, 0.05, 0.063, -0.023, -0.024],
    ],
    12,
  );
}

function spectacles(c: Cut, color: string) {
  for (const s of SIDES) {
    const frame: Point[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 6;
      for (const r of [0.046, 0.056]) {
        frame.push([s * (0.063 + r * Math.cos(a)), 1.631 + r * 0.83 * Math.sin(a), 0.168 - 0.009 * Math.cos(a)]);
      }
    }
    c.strip(color, ...frame);
    c.rod(color, [s * 0.114, 1.64, 0.159], [s * 0.165, 1.646, 0.01], 0.006, 4);
    c.gem(GOLD, s * 0.116, 1.642, 0.163, 0.007);
  }
  c.rod(color, [-0.014, 1.638, 0.177], [0.014, 1.638, 0.177], 0.006, 4);
}

function hairdo(parent: THREE.Group, detail: Cut) {
  const hair = "#e7ba67",
    light = "#ffe6a2";
  head(parent, detail, "kaylee", SKIN, "#a8783a");
  const cap = new Cut(),
    fringe = new Cut();
  crown(cap, hair);
  // Offset part and two long, curved temple locks. Keep these below either hat.
  for (const s of SIDES) {
    detail.loft(
      hair,
      [
        [1.474, 0.006, 0.009, s * 0.119, 0.083],
        [1.548, 0.024, 0.03, s * 0.157, 0.061],
        [1.63, 0.03, 0.046, s * 0.143, 0.084],
        [1.722, 0.052, 0.065, s * 0.124, 0.082],
        [1.775, 0.033, 0.037, s * 0.107, 0.05],
      ],
      6,
    );
    detail.loft(
      light,
      [
        [1.532, 0.003, 0.004, s * 0.16, 0.089],
        [1.639, 0.009, 0.014, s * 0.149, 0.117],
        [1.728, 0.022, 0.019, s * 0.12, 0.124],
      ],
      5,
    );
    cap.loft(
      light,
      [
        [1.602, 0.01, 0.012, s * 0.022, -0.197],
        [1.676, 0.049, 0.028, s * 0.097, -0.154],
        [1.775, 0.046, 0.034, s * 0.105, -0.133],
        [1.835, 0.031, 0.017, s * 0.055, -0.082],
      ],
      6,
    );
    detail.gem(GOLD, s * 0.161, 1.572, 0.026, 0.012, 0.018, 0.012);
  }
  fringe.loft(
    hair,
    [
      [1.643, 0.008, 0.008, -0.135, 0.115],
      [1.711, 0.061, 0.032, -0.093, 0.141],
      [1.776, 0.1, 0.042, -0.028, 0.134],
      [1.817, 0.052, 0.026, 0.032, 0.084],
    ],
    7,
  );
  fringe.loft(
    light,
    [
      [1.687, 0.003, 0.003, -0.126, 0.144],
      [1.741, 0.04, 0.014, -0.059, 0.166],
      [1.807, 0.02, 0.014, 0.044, 0.113],
    ],
    6,
  );
  fringe.loft(
    "#d5a657",
    [
      [1.663, 0.007, 0.006, 0.141, 0.103],
      [1.745, 0.047, 0.033, 0.111, 0.117],
      [1.804, 0.03, 0.024, 0.063, 0.106],
    ],
    6,
  );
  const braid = joint(parent, 0, 1.619, -0.18);
  const plait = new Cut();
  plait.gem(hair, 0, 0, 0, 0.08, 0.071, 0.071, 8);
  for (let i = 0; i < 6; i++) {
    const x = 0.07 * Math.sin(i * 0.48),
      y = -0.03 - i * 0.071,
      width = 0.061 - i * 0.004;
    const z = -0.042 - 0.018 * Math.sin(i * 0.6);
    for (const s of SIDES) {
      const offset = s === 1 ? 0.028 : 0;
      plait.loft(
        s === 1 ? light : i % 2 ? hair : "#ca9348",
        [
          [y - 0.092 + offset, width * 0.42, 0.026, x - s * 0.016, z - 0.012],
          [y - 0.033 + offset, width, 0.05 - i * 0.003, x + s * 0.026, z],
          [y + 0.036 + offset, width * 0.58, 0.03, x - s * 0.018, z + 0.012],
        ],
        6,
      );
    }
  }
  plait.loft(
    hair,
    [
      [-0.595, 0.006, 0.007, 0.009, -0.084],
      [-0.528, 0.047, 0.038, 0.058, -0.065],
      [-0.444, 0.027, 0.026, 0.046, -0.044],
    ],
    7,
  );
  plait.loft(RED, [
    [-0.48, 0.04, 0.04, 0.049, -0.048],
    [-0.44, 0.045, 0.045, 0.045, -0.047],
  ]);
  plait.gem(GOLD, 0.05, -0.458, -0.088, 0.016);
  plait.mesh(braid);
  return { hairCap: cap.mesh(parent), bangs: fringe.mesh(parent), braid };
}

function accessories(parent: THREE.Group, detail: Cut) {
  const bucket = joint(parent),
    beanie = joint(parent),
    glasses = joint(parent);
  const brim = new Cut(),
    wool = new Cut(),
    frames = new Cut();
  brim.loft(
    "#c4965b",
    [
      [1.693, 0.246, 0.246],
      [1.709, 0.251, 0.25],
      [1.766, 0.181, 0.185],
      [1.868, 0.161, 0.165],
      [1.885, 0.139, 0.14],
    ],
    14,
  );
  brim.loft(
    "#46655b",
    [
      [1.76, 0.191, 0.195],
      [1.793, 0.182, 0.185],
    ],
    14,
  );
  brim.gem(GOLD, 0.119, 1.779, 0.143, 0.025, 0.021, 0.015);
  brim.mesh(bucket);
  wool.loft(
    "#af3546",
    [
      [1.715, 0.183, 0.19],
      [1.804, 0.196, 0.191],
      [1.893, 0.148, 0.158, -0.012, -0.018],
      [1.946, 0.069, 0.073, -0.031, -0.051],
    ],
    12,
  );
  wool.loft(
    "#872943",
    [
      [1.698, 0.192, 0.196],
      [1.71, 0.201, 0.205],
      [1.766, 0.201, 0.205],
      [1.778, 0.19, 0.194],
    ],
    12,
  );
  wool.loft(
    IVORY,
    [
      [1.739, 0.203, 0.207],
      [1.748, 0.203, 0.207],
    ],
    12,
  );
  wool.gem("#fff6db", -0.04, 1.965, -0.055, 0.064, 0.063, 0.058, 9);
  wool.mesh(beanie, fabric("beanie"));
  spectacles(frames, "#552a19");
  frames.mesh(glasses);

  // Folded kerchief, with the long forked end trailing over the left shoulder.
  detail.loft(
    WINE,
    [
      [1.343, 0.107, 0.122, 0, 0.027],
      [1.394, 0.178, 0.164],
      [1.46, 0.135, 0.127],
    ],
    10,
  );
  detail.loft(
    RED,
    [
      [1.381, 0.144, 0.165, 0.014, 0.008],
      [1.421, 0.172, 0.166, -0.01, 0.005],
      [1.487, 0.116, 0.121, -0.016, 0],
    ],
    10,
  );
  detail.strip(
    "#f03942",
    [-0.147, 1.427, 0.093],
    [-0.068, 1.467, 0.119],
    [-0.028, 1.357, 0.176],
    [0.123, 1.431, 0.114],
    [0.047, 1.319, 0.172],
  );
  detail.gem("#ba1533", -0.122, 1.42, -0.108, 0.068, 0.068, 0.074);
  const scarf = joint(parent, -0.122, 1.42, -0.128);
  const tails = new Cut();
  tails.strip(
    RED,
    [-0.041, 0.036, 0],
    [0.048, 0.018, 0],
    [-0.086, -0.099, -0.077],
    [0.019, -0.11, -0.042],
    [-0.048, -0.211, -0.125],
    [0.041, -0.194, -0.088],
    [-0.115, -0.361, -0.136],
    [-0.048, -0.332, -0.162],
    [-0.07, -0.399, -0.16],
  );
  tails.strip("#ff7153", [-0.09, -0.303, -0.135], [-0.022, -0.29, -0.142], [-0.096, -0.317, -0.136], [-0.031, -0.302, -0.148]);
  tails.strip(
    WINE,
    [-0.037, 0.012, 0],
    [0.029, 0, 0],
    [-0.121, -0.125, -0.061],
    [-0.063, -0.143, -0.038],
    [-0.151, -0.237, -0.103],
  );
  tails.mesh(scarf);

  // Wrap a single cross-body strap over both sides of the jacket.
  detail.ribbon(
    HIDE,
    0.026,
    [0.196, 0.967, 0.082],
    [0.116, 1.087, 0.118],
    [0.005, 1.211, 0.169],
    [-0.097, 1.344, 0.139],
    [-0.149, 1.406, 0.068],
    [-0.15, 1.412, -0.051],
    [-0.117, 1.355, -0.12],
    [-0.016, 1.231, -0.143],
    [0.134, 1.055, -0.125],
  );
  detail.rod(GOLD, [0.047, 1.188, 0.171], [0.003, 1.163, 0.166], 0.01, 4);
  const bag = joint(parent, 0.149, 1.064, -0.151);
  bag.rotation.y = -0.36;
  const satchel = new Cut();
  satchel.loft("#50291e", [
    [-0.227, 0.119, 0.051],
    [-0.204, 0.151, 0.076],
    [-0.023, 0.152, 0.073],
    [0.004, 0.133, 0.055],
  ]);
  satchel.loft("#914321", [
    [-0.213, 0.129, 0.054, 0, -0.012],
    [-0.199, 0.145, 0.064, 0, -0.015],
    [-0.061, 0.144, 0.065, 0, -0.015],
  ]);
  satchel.loft("#b96431", [
    [-0.126, 0.094, 0.022, 0, -0.073],
    [-0.097, 0.146, 0.027, 0, -0.064],
    [-0.017, 0.151, 0.026, 0, -0.06],
    [0.009, 0.127, 0.04, 0, -0.029],
  ]);
  for (const x of [-0.098, 0.098]) {
    satchel.ribbon(HIDE, 0.014, [x, 0.005, -0.061], [x, -0.032, -0.096], [x, -0.14, -0.091], [x, -0.192, -0.079]);
    satchel.gem(GOLD, x, -0.136, -0.096, 0.019, 0.016, 0.008, 4);
  }
  satchel.gem(GOLD, 0, -0.074, -0.093, 0.035, 0.036, 0.009, 4);
  satchel.gem("#25575b", 0, -0.074, -0.102, 0.017, 0.02, 0.006, 4);
  satchel.mesh(bag);
  const charm = joint(bag, 0.128, -0.077, -0.093);
  const lamp = new Cut();
  lamp.rod(GOLD, [0, 0, 0], [0, -0.052, 0], 0.006);
  lamp.loft(
    GOLD,
    [
      [-0.14, 0.034, 0.034],
      [-0.129, 0.035, 0.035],
      [-0.088, 0.022, 0.022],
      [-0.081, 0.038, 0.038],
      [-0.053, 0.035, 0.035],
      [-0.036, 0.008, 0.008],
    ],
    6,
  );
  lamp.loft(
    "#fff7b3",
    [
      [-0.079, 0.039, 0.039],
      [-0.058, 0.037, 0.037],
    ],
    6,
  );
  lamp.mesh(charm, fabric("lamp"));
  return { bucket, beanie, glasses, scarf, bag, charm };
}

function tailoring(parent: THREE.Group, detail: Cut) {
  const shirt = new Cut(),
    coat = new Cut(),
    knit = new Cut(),
    trench = new Cut(),
    slicker = new Cut();
  shirt.loft(
    "#ffffff",
    [
      [0.847, 0.221, 0.157],
      [0.941, 0.209, 0.147],
      [1.06, 0.165, 0.112],
      [1.143, 0.18, 0.121],
      [1.247, 0.214, 0.143, 0, 0.013],
      [1.346, 0.241, 0.119],
      [1.406, 0.145, 0.086],
      [1.425, 0.082, 0.068],
    ],
    10,
  );
  shirt.ribbon("#b7c6be", 0.011, [0, 1.012, 0.122], [0, 1.142, 0.12], [0, 1.248, 0.152], [0, 1.359, 0.117]);
  for (const [y, z] of [
    [1.098, 0.122],
    [1.185, 0.14],
    [1.279, 0.15],
  ])
    shirt.gem("#fff8cc", 0, y, z, 0.012);
  detail.loft(
    HIDE,
    [
      [0.987, 0.203, 0.148],
      [1.034, 0.189, 0.139],
    ],
    10,
  );
  detail.gem(GOLD, 0, 1.009, 0.14, 0.048, 0.03, 0.011, 4);
  detail.gem(HIDE, 0, 1.009, 0.152, 0.028, 0.015, 0.005, 4);
  knit.loft(
    "#bc8358",
    [
      [0.842, 0.225, 0.161],
      [0.907, 0.227, 0.159],
    ],
    10,
  );
  knit.loft(
    IVORY,
    [
      [0.855, 0.23, 0.163],
      [0.87, 0.23, 0.163],
    ],
    10,
  );
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.053;
    knit.gem("#a34634", x, 1.239, 0.158 - x * x * 1.85, 0.027, 0.026, 0.007, 4);
  }
  coat.loft(
    "#ffffff",
    [
      [0.753, 0.255, 0.177],
      [0.926, 0.226, 0.16],
      [1.048, 0.181, 0.128],
      [1.16, 0.195, 0.136],
      [1.244, 0.23, 0.157, 0, 0.01],
      [1.349, 0.25, 0.137],
      [1.414, 0.129, 0.094],
    ],
    10,
  );
  trench.loft(
    "#ae8657",
    [
      [0.589, 0.279, 0.204],
      [0.76, 0.255, 0.179],
      [0.844, 0.241, 0.163],
    ],
    10,
  );
  for (const s of SIDES) {
    trench.strip(
      "#e1c08a",
      [s * 0.148, 1.393, 0.088],
      [s * 0.083, 1.404, 0.125],
      [s * 0.11, 1.313, 0.147],
      [s * 0.005, 1.189, 0.158],
      [s * 0.132, 1.283, 0.133],
    );
    trench.strip(
      "#785034",
      [s * 0.081, 0.892, 0.151],
      [s * 0.177, 0.864, 0.108],
      [s * 0.081, 0.851, 0.155],
      [s * 0.175, 0.825, 0.118],
    );
    for (const [y, z] of [
      [1.18, 0.146],
      [1.098, 0.128],
      [0.939, 0.15],
      [0.848, 0.159],
    ])
      trench.gem(HIDE, s * 0.052, y, z, 0.014);
  }
  slicker.loft("#ffcf3b", [
    [1.241, 0.074, 0.054, 0, -0.136],
    [1.332, 0.177, 0.081, 0, -0.103],
    [1.405, 0.173, 0.097, 0, -0.083],
  ]);
  slicker.loft(
    "#fff4bc",
    [
      [0.782, 0.255, 0.18],
      [0.811, 0.25, 0.177],
    ],
    10,
  );
  slicker.ribbon("#554231", 0.009, [0, 0.756, 0.171], [0, 0.977, 0.15], [0, 1.055, 0.129], [0, 1.247, 0.165], [0, 1.36, 0.139]);
  const layers = {
    torso: shirt.mesh(parent),
    outer: coat.mesh(parent),
    knit: knit.mesh(parent),
    trench: trench.mesh(parent),
    slicker: slicker.mesh(parent),
  };
  for (const layer of Object.values(layers)) {
    const geometry = layer.geometry;
    const p = geometry.attributes.position;
    // Two soft folds follow the advancing thighs. Apply the same deformation to
    // seams, pockets and buttons, keeping the back vent free to trail behind.
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = SIDES.map((side) => {
      const delta = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
      for (let i = 0; i < p.count; i++) {
        const drop = Math.max(0, 0.947 - p.getY(i));
        const sideWeight = THREE.MathUtils.clamp(0.5 + side * p.getX(i) * 5.5, 0, 1);
        const front = THREE.MathUtils.clamp((p.getZ(i) + 0.07) * 7, 0, 1);
        const fold = drop * sideWeight * front;
        delta.setXYZ(i, 0, fold * 0.43, fold);
      }
      return delta;
    });
    layer.updateMorphTargets();
  }
  return layers;
}

const HIP = 0.9,
  KNEE = 0.49,
  ANKLE = 0.1;

function thigh(c: Cut, x: number, pants: string) {
  c.loft(pants, [
    [0.447, 0.062, 0.068, x],
    [0.511, 0.074, 0.082, x, 0.007],
    [0.638, 0.085, 0.098, x],
    [0.803, 0.105, 0.123, x, -0.005],
    [0.864, 0.096, 0.109, x * 0.89],
    [0.913, 0.085, 0.094, x * 0.82],
  ]);
}

function shin(c: Cut, x: number, pants: string) {
  c.loft(pants, [
    [0.265, 0.065, 0.067, x],
    [0.389, 0.076, 0.086, x, -0.01],
    [0.47, 0.07, 0.074, x],
    [0.515, 0.065, 0.069, x],
  ]);
  c.loft("#4f3029", [
    [0.081, 0.067, 0.075, x],
    [0.174, 0.062, 0.069, x],
    [0.312, 0.082, 0.092, x, -0.007],
    [0.359, 0.077, 0.085, x],
  ]);
  c.loft("#824327", [
    [0.305, 0.086, 0.095, x, -0.005],
    [0.35, 0.089, 0.096, x, -0.005],
  ]);
  c.loft("#bd7442", [
    [0.329, 0.09, 0.097, x, -0.005],
    [0.341, 0.09, 0.097, x, -0.005],
  ]);
  c.gem(GOLD, x + Math.sign(x) * 0.073, 0.33, 0.031, 0.014, 0.018, 0.013, 4);
}

function boot(c: Cut, x: number) {
  c.loft(
    SOLE,
    [
      [0, 0.076, 0.143, x, 0.049],
      [0.032, 0.083, 0.151, x, 0.049],
    ],
    10,
  );
  c.loft("#6e3826", [
    [0.031, 0.083, 0.149, x, 0.049],
    [0.067, 0.081, 0.145, x, 0.051],
    [0.097, 0.073, 0.12, x, 0.033],
    [0.15, 0.064, 0.074, x],
  ]);
  c.loft("#ab5931", [
    [0.121, 0.07, 0.083, x],
    [0.147, 0.07, 0.079, x],
  ]);
}

function arm(cloth: Cut, trim: Cut, s: number, color: string, skin: string, bent: boolean) {
  const x = s * 0.267,
    y = bent ? 0.975 : 0.833,
    z = bent ? 0.205 : 0.063;
  cloth.loft(color, [
    [y, 0.052, 0.055, x, z],
    [y + 0.06, 0.062, 0.068, x, z * 0.66],
    [1.064, 0.068, 0.073, x, -0.019],
    [1.209, 0.076, 0.086, s * 0.247, -0.014],
    [1.321, 0.084, 0.097, s * 0.23],
    [1.382, 0.05, 0.066, s * 0.213],
  ]);
  trim.loft(HIDE, [
    [y - 0.012, 0.056, 0.058, x, z],
    [y + 0.024, 0.059, 0.061, x, z * 0.91],
  ]);
  trim.gem(GOLD, x + s * 0.046, y + 0.008, z + 0.016, 0.011);
  trim.loft(
    skin,
    [
      [y - 0.129, 0.028, 0.039, x, z + 0.038],
      [y - 0.084, 0.046, 0.055, x, z + 0.025],
      [y - 0.04, 0.041, 0.049, x, z + 0.011],
      [y, 0.035, 0.037, x, z],
    ],
    6,
  );
  trim.gem(skin, x - s * 0.032, y - 0.061, z + 0.048, 0.021, 0.04, 0.024);
}

export function createAvatar(): AvatarRig {
  const group = new THREE.Group();
  const pelvis = joint(group),
    body = joint(pelvis, 0, HIP),
    chest = joint(body, 0, -HIP);
  const detail = new Cut();
  const hair = hairdo(chest, detail);
  const clothes = tailoring(chest, detail);
  const gear = accessories(chest, detail);
  detail.mesh(chest);
  const legs = [],
    knees = [],
    feet = [],
    arms = [],
    sleeves = [];
  for (const s of SIDES) {
    const x = s * 0.101,
      pants = "#293851";
    const leg = joint(pelvis, x, HIP),
      knee = joint(leg, 0, KNEE - HIP),
      foot = joint(knee, 0, ANKLE - KNEE);
    const upper = new Cut(),
      lower = new Cut(),
      shoe = new Cut();
    thigh(upper, x, pants);
    shin(lower, x, pants);
    boot(shoe, x);
    upper.mesh(leg, fabric(), [x, HIP, 0]);
    lower.mesh(knee, fabric(), [x, KNEE, 0]);
    shoe.mesh(foot, fabric(), [x, ANKLE, 0]);
    legs.push(leg);
    knees.push(knee);
    feet.push(foot);
    const shoulder: Point = [s * 0.227, 1.323, 0];
    const pivot = joint(chest, ...shoulder);
    pivot.rotation.z = s * 0.041;
    const cloth = new Cut(),
      hand = new Cut();
    arm(cloth, hand, s, "#ffffff", SKIN, false);
    hand.mesh(pivot, fabric(), shoulder);
    sleeves.push(cloth.mesh(pivot, fabric(), shoulder));
    arms.push(pivot);
  }
  const rig: AvatarRig = {
    group,
    pelvis,
    body,
    ...clothes,
    ...hair,
    ...gear,
    knees,
    feet,
    leftLeg: legs[0],
    rightLeg: legs[1],
    leftArm: arms[0],
    rightArm: arms[1],
    leftArmMesh: sleeves[0],
    rightArmMesh: sleeves[1],
  };
  applyOutfit(rig, EMPTY_OUTFIT);
  return rig;
}

export function applyOutfit(rig: AvatarRig, outfit: Outfit) {
  rig.torso.material = fabric(outfit.torso ?? "shirt");
  rig.torso.visible = outfit.outer === null;
  rig.knit.visible = rig.torso.visible && outfit.torso === "sweater";
  rig.outer.visible = !rig.torso.visible;
  rig.trench.visible = outfit.outer === "trench";
  rig.slicker.visible = outfit.outer === "slicker";
  if (outfit.outer) rig.outer.material = fabric(outfit.outer);
  const sleeve = rig.outer.visible ? rig.outer.material : rig.torso.material;
  for (const mesh of [rig.leftArmMesh, rig.rightArmMesh]) {
    mesh.material = sleeve;
    mesh.scale.set(rig.outer.visible ? 1.12 : 1, 1, rig.outer.visible ? 1.11 : 1);
  }
  rig.bucket.visible = outfit.hat === "bucket-hat";
  rig.beanie.visible = outfit.hat === "beanie";
  rig.hairCap.visible = rig.bangs.visible = outfit.hat === null;
  rig.glasses.visible = outfit.glasses;
  rig.charm.visible = outfit.charm;
}

export function animateWalk(rig: AvatarRig, moving: boolean, time: number, running = false): void {
  const phase = time * 8,
    stride = moving ? Math.cos(phase) : 0,
    lift = moving ? Math.sin(phase) : 0;
  const breath = Math.sin(time * 2.2);
  rig.pelvis.position.y = moving ? (running ? -0.14 + 0.115 * lift * lift : -0.081 + 0.046 * lift * lift) : 0;
  rig.body.rotation.set(moving ? (running ? 0.24 : 0.084) : 0.009 * breath, -0.108 * stride, 0.024 * lift);
  const swingArm = (running ? 0.79 : 0.46) * stride;
  rig.leftArm.rotation.x = -swingArm;
  rig.rightArm.rotation.x = swingArm;
  rig.braid.rotation.set(0.054 + 0.038 * breath + 0.15 * lift * lift, 0, 0.15 * lift + 0.043 * breath);
  rig.scarf.rotation.set(moving ? 0.48 + 0.14 * lift : 0.063 + 0.052 * breath, 0, 0.11 * stride + 0.049 * breath);
  rig.bag.rotation.x = 0.06 + 0.087 * lift;
  rig.charm.rotation.z = 0.36 * stride + 0.05 * breath;

  // Solve thigh and shin angles to the ankle target; fold the knee on the
  // returning stride, counter-rotate the sole and leave world position to World.
  const a = HIP - KNEE,
    b = KNEE - ANKLE;
  for (let i = 0; i < 2; i++) {
    const rising = Math.max(0, -SIDES[i] * lift);
    const down = a + b + rig.pelvis.position.y - (running ? 0.32 : 0.163) * rising;
    const forward = SIDES[i] * stride * (running ? 0.45 : 0.34);
    const bend = moving
      ? Math.acos(THREE.MathUtils.clamp((down * down + forward * forward - a * a - b * b) / (2 * a * b), -1, 1))
      : 0;
    const swing = -Math.atan2(forward, down) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
    (i === 0 ? rig.leftLeg : rig.rightLeg).rotation.x = swing;
    rig.knees[i].rotation.x = bend;
    rig.feet[i].rotation.x = -swing - bend + rising * 0.24;
    const fold = moving ? Math.max(0, Math.sin(rig.body.rotation.x - swing)) : 0;
    rig.torso.morphTargetInfluences![i] = rig.knit.morphTargetInfluences![i] = fold;
    rig.outer.morphTargetInfluences![i] = rig.trench.morphTargetInfluences![i] = rig.slicker.morphTargetInfluences![i] = fold;
  }
}

function captain(c: Cut, shirt: string, hair: string) {
  const navy = "#132c42";
  c.loft(
    shirt,
    [
      [0.693, 0.262, 0.191],
      [1.06, 0.229, 0.168],
      [1.344, 0.265, 0.149],
      [1.417, 0.154, 0.113],
    ],
    10,
  );
  c.loft(IVORY, [
    [1.326, 0.135, 0.14],
    [1.476, 0.112, 0.117],
  ]);
  for (const s of SIDES) {
    c.strip(
      navy,
      [s * 0.193, 1.4, 0.081],
      [s * 0.142, 1.463, 0.115],
      [s * 0.143, 1.292, 0.147],
      [0, 1.134, 0.173],
      [s * 0.17, 1.244, 0.126],
    );
    for (const y of [0.82, 0.961, 1.102, 1.243]) c.gem(GOLD, s * 0.075, y, 0.19 - 0.086 * (y - 0.7), 0.019, 0.02, 0.012);
    c.loft(
      hair,
      [
        [1.491, 0.028, 0.031, s * 0.089, 0.088],
        [1.551, 0.05, 0.047, s * 0.099, 0.081],
        [1.679, 0.02, 0.037, s * 0.152, 0.024],
      ],
      6,
    );
    c.loft(
      "#f0e4d1",
      [
        [1.514, 0.014, 0.016, s * 0.079, 0.13],
        [1.549, 0.048, 0.026, s * 0.047, 0.144],
        [1.571, 0.027, 0.021, s * 0.024, 0.145],
      ],
      6,
    );
  }
  c.loft(
    hair,
    [
      [1.39, 0.049, 0.049, 0, 0.112],
      [1.46, 0.115, 0.077, 0, 0.094],
      [1.527, 0.139, 0.082, 0, 0.065],
      [1.539, 0.115, 0.057, 0, 0.059],
    ],
    9,
  );
  c.loft(
    "#9c978e",
    [
      [1.402, 0.006, 0.01, 0.007, 0.156],
      [1.466, 0.023, 0.014, -0.015, 0.166],
      [1.51, 0.015, 0.013, 0, 0.144],
    ],
    5,
  );
  // Peaked harbourmaster's cap, braid and brass badge.
  c.loft(
    navy,
    [
      [1.683, 0.182, 0.181],
      [1.756, 0.187, 0.197],
    ],
    12,
  );
  c.loft(
    "#182128",
    [
      [1.674, 0.151, 0.117, 0, 0.154],
      [1.695, 0.167, 0.128, 0, 0.133],
      [1.713, 0.156, 0.097, 0, 0.11],
    ],
    10,
  );
  c.loft(
    GOLD,
    [
      [1.709, 0.19, 0.197],
      [1.724, 0.19, 0.198],
    ],
    12,
  );
  c.loft(
    shirt,
    [
      [1.751, 0.19, 0.197],
      [1.809, 0.224, 0.218, 0, 0.019],
      [1.853, 0.191, 0.176, 0, 0.041],
    ],
    12,
  );
  c.gem(GOLD, 0, 1.775, 0.227, 0.033, 0.038, 0.013, 4);
}

function baker(c: Cut, shirt: string, hair: string) {
  crown(c, hair);
  c.gem(hair, -0.032, 1.846, -0.101, 0.126, 0.12, 0.114, 10);
  c.loft(
    "#f8c185",
    [
      [1.726, 0.183, 0.186, 0, -0.015],
      [1.763, 0.182, 0.188, 0, -0.015],
    ],
    12,
  );
  c.gem(RED, -0.143, 1.783, 0.106, 0.063, 0.055, 0.049);
  c.loft(
    shirt,
    [
      [0.354, 0.304, 0.218],
      [0.418, 0.307, 0.217],
      [0.916, 0.224, 0.161],
      [1.078, 0.182, 0.134],
      [1.286, 0.23, 0.155],
      [1.394, 0.172, 0.101],
    ],
    12,
  );
  c.loft(
    IVORY,
    [
      [0.388, 0.31, 0.221],
      [0.415, 0.31, 0.221],
    ],
    12,
  );
  c.loft(
    "#d6b38b",
    [
      [0.969, 0.231, 0.167],
      [1.045, 0.21, 0.155],
    ],
    12,
  );
  for (const s of SIDES) {
    c.gem(hair, s * 0.128, 1.716, 0.09, 0.054, 0.062, 0.051);
    c.gem(IVORY, s * 0.165, 1.573, 0.021, 0.016);
    c.ribbon(
      IVORY,
      0.024,
      [s * 0.122, 1.196, 0.14],
      [s * 0.146, 1.35, 0.111],
      [s * 0.121, 1.406, 0.027],
      [s * 0.127, 1.35, -0.113],
      [s * 0.053, 1.018, -0.156],
    );
    c.gem(IVORY, s * 0.061, 1.009, -0.173, 0.071, 0.042, 0.043);
    c.ribbon(IVORY, 0.029, [0, 1, -0.177], [s * 0.089, 0.783, -0.194]);
  }
  c.strip(
    IVORY,
    [-0.12, 1.262, 0.16],
    [0.12, 1.262, 0.16],
    [-0.149, 1.034, 0.155],
    [0.149, 1.034, 0.155],
    [-0.211, 0.547, 0.214],
    [0.211, 0.547, 0.214],
    [-0.165, 0.481, 0.217],
    [0.165, 0.481, 0.217],
  );
  c.strip("#d6b38b", [-0.111, 0.823, 0.19], [0.111, 0.823, 0.19], [-0.089, 0.693, 0.208], [0.089, 0.693, 0.208]);
  c.rod(HIDE, [-0.344, 0.901, 0.246], [0.344, 0.901, 0.246], 0.024, 7);
  c.rod("#d1904a", [-0.184, 0.901, 0.246], [0.184, 0.901, 0.246], 0.063, 10);
  for (const s of SIDES) c.gem(COPPER, s * 0.18, 0.901, 0.246, 0.025, 0.064, 0.063, 8);
}

function ranger(c: Cut, shirt: string, hair: string) {
  c.loft(
    shirt,
    [
      [0.827, 0.225, 0.153],
      [1.042, 0.196, 0.143],
      [1.309, 0.251, 0.147],
      [1.403, 0.146, 0.099],
    ],
    10,
  );
  c.loft("#c85a1e", [
    [1.351, 0.14, 0.135],
    [1.448, 0.113, 0.107],
  ]);
  c.ribbon("#d5904b", 0.009, [0, 0.83, 0.151], [0, 1.04, 0.143], [0, 1.36, 0.146]);
  c.loft(
    HIDE,
    [
      [0.902, 0.23, 0.156],
      [0.959, 0.225, 0.156],
    ],
    10,
  );
  c.gem(GOLD, 0, 0.93, 0.154, 0.042, 0.026, 0.013, 4);
  c.loft("#776442", [
    [0.904, 0.176, 0.099, 0, -0.182],
    [0.988, 0.22, 0.14, 0, -0.179],
    [1.363, 0.222, 0.139, 0, -0.18],
    [1.433, 0.184, 0.115, 0, -0.19],
  ]);
  c.rod("#ba7134", [-0.257, 1.365, -0.257], [0.257, 1.365, -0.257], 0.092, 8);
  for (const s of SIDES) {
    c.gem("#94542c", s * 0.255, 1.365, -0.257, 0.025, 0.092, 0.091, 8);
    c.ribbon(
      HIDE,
      0.029,
      [s * 0.164, 0.974, 0.11],
      [s * 0.13, 1.243, 0.139],
      [s * 0.168, 1.387, 0.083],
      [s * 0.156, 1.416, -0.087],
      [s * 0.12, 1.4, -0.221],
    );
    c.rod(HIDE, [s * 0.104, 1.365, -0.257], [s * 0.138, 1.365, -0.257], 0.097, 8);
    c.loft(
      hair,
      [
        [1.514, 0.014, 0.015, s * 0.087, 0.072],
        [1.589, 0.027, 0.031, s * 0.136, 0.054],
        [1.716, 0.026, 0.043, s * 0.142, 0.052],
      ],
      6,
    );
  }
  c.loft(
    hair,
    [
      [1.462, 0.041, 0.026, 0, 0.1],
      [1.506, 0.107, 0.055, 0, 0.083],
      [1.52, 0.088, 0.039, 0, 0.083],
    ],
    7,
  );
  c.loft(
    "#947244",
    [
      [1.694, 0.295, 0.287],
      [1.718, 0.298, 0.284],
      [1.749, 0.176, 0.178],
      [1.847, 0.141, 0.148],
      [1.869, 0.098, 0.133],
    ],
    14,
  );
  c.loft(
    HIDE,
    [
      [1.739, 0.191, 0.193],
      [1.778, 0.172, 0.178],
    ],
    14,
  );
  c.ribbon("#fff7d6", 0.018, [-0.13, 1.186, 0.149], [-0.13, 1.244, 0.149]);
  c.ribbon("#90d8ed", 0.018, [-0.114, 1.257, 0.152], [-0.114, 1.314, 0.152]);
  c.rod("#805132", [0.347, 0.01, 0.108], [0.247, 1.351, 0.294], 0.02, 7);
  c.rod(HIDE, [0.278, 0.844, 0.224], [0.26, 1.071, 0.256], 0.03, 7);
  c.gem(GOLD, 0.247, 1.354, 0.294, 0.027);
}

function astronomer(c: Cut, shirt: string, hair: string) {
  crown(c, hair);
  c.gem(hair, 0.045, 1.754, -0.169, 0.132, 0.123, 0.116, 10);
  c.loft(
    hair,
    [
      [1.638, 0.022, 0.038, -0.142, 0.079],
      [1.712, 0.072, 0.046, -0.079, 0.129],
      [1.796, 0.083, 0.041, 0.018, 0.117],
    ],
    8,
  );
  spectacles(c, "#bf874a");
  c.loft(
    shirt,
    [
      [0.54, 0.258, 0.19],
      [0.868, 0.219, 0.161],
      [1.061, 0.167, 0.12],
      [1.302, 0.226, 0.134],
      [1.404, 0.138, 0.099],
    ],
    10,
  );
  c.loft(
    "#53668b",
    [
      [0.559, 0.26, 0.191],
      [0.591, 0.26, 0.191],
    ],
    10,
  );
  c.loft(
    "#208080",
    [
      [1.322, 0.132, 0.142],
      [1.402, 0.191, 0.147],
      [1.481, 0.108, 0.111],
    ],
    10,
  );
  c.ribbon("#37999a", 0.053, [0.134, 1.412, 0.116], [0.081, 1.273, 0.156], [0.061, 1.075, 0.138], [0.119, 0.787, 0.16]);
  for (const s of SIDES) {
    c.gem(GOLD, s * 0.16, 1.551, 0.032, 0.017, 0.036, 0.014, 4);
    c.gem("#50c2be", s * 0.16, 1.541, 0.045, 0.011, 0.022, 0.007, 4);
  }
  // Indigo folio with a miniature brass star chart, tucked into the crook of her arm.
  c.loft(
    "#252044",
    [
      [0.797, 0.143, 0.043, -0.207, 0.171],
      [1.094, 0.143, 0.043, -0.207, 0.171],
    ],
    4,
  );
  c.ribbon(GOLD, 0.01, [-0.113, 0.805, 0.203], [-0.113, 1.094, 0.203]);
  const stars: Point[] = [
    [-0.253, 1.034, 0.205],
    [-0.222, 1.004, 0.205],
    [-0.166, 1.048, 0.205],
    [-0.15, 0.976, 0.205],
    [-0.194, 0.92, 0.205],
  ];
  stars.forEach((p, i) => {
    c.gem(IVORY, ...p, 0.012, 0.014, 0.005, 4);
    if (i) c.rod(GOLD, stars[i - 1], p, 0.003, 4);
  });
  c.gem(GOLD, -0.085, 1.386, 0.147, 0.033, 0.042, 0.014, 4);
}

/** Static locals face +Z. All of their tailoring and props share a single mesh. */
export function createLocal(id: string, shirt: string, hair: string): THREE.Group {
  const group = new THREE.Group(),
    c = new Cut();
  group.name = id;
  const hugh = id === "npc:hugh",
    nora = id === "npc:nora",
    priya = id === "npc:priya";
  const skin = hugh ? "#d99a76" : nora ? "#efb08b" : priya ? "#ab6242" : "#cd8c62";
  const pants = hugh ? "#192c42" : priya ? "#292238" : "#534839";
  head(group, c, id, skin, hair);
  for (const s of SIDES) {
    const x = s * (hugh ? 0.121 : 0.103);
    thigh(c, x, pants);
    shin(c, x, pants);
    boot(c, x);
    arm(c, c, s, shirt, skin, nora || (priya && s < 0) || (id === "npc:owen" && s > 0));
  }
  if (hugh) {
    captain(c, shirt, hair);
    group.scale.set(1.19, 1.042, 1.09);
  } else if (nora) {
    baker(c, shirt, hair);
    group.scale.set(1.1, 0.945, 1.04);
  } else if (priya) {
    astronomer(c, shirt, hair);
    group.scale.set(0.983, 1.018, 1);
  } else {
    ranger(c, shirt, hair);
    group.scale.set(1.045, 1.023, 1.02);
  }
  c.mesh(group);
  return group;
}
