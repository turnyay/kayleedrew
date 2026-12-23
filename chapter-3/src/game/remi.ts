import * as THREE from "three";

type Point = [x: number, y: number, z: number];
type Ring = [y: number, rx: number, rz: number, x: number, z: number, tint?: number];
const SIDES = [-1, 1];
const INK = 0x181a28, BLUE = 0x303348, STEEL = 0x555b71, SILVER = 0x828698;
const RUSSET = 0x93452b, TOFFEE = 0xbd692f, HONEY = 0xeca14e, WHEAT = 0xffcf80, CREAM = 0xffe4ac;
const GOLD = 0xffbd36, LIGHT = 0xffef9d;

// All patterns and joint anchors are in bind-pose millimetres. Paint the facets
// directly so every lock, catchlight and moving part fits in one draw call.
class Coat {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private joints: number[] = [];
  private weights: number[] = [];
  private bones: THREE.Bone[] = [];
  private tint = new THREE.Color();
  private leg = false;

  joint(name: string, [x, y, z]: Point, parent?: THREE.Bone, leg = false) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x / 1000, y / 1000, z / 1000);
    if (parent) {
      parent.worldToLocal(bone.position);
      parent.add(bone);
    }
    this.bones.push(bone);
    this.leg = leg;
    return bone;
  }

  private vertex(color: number, x: number, y: number, z: number) {
    this.positions.push(x / 1000, y / 1000, z / 1000);
    this.tint.setHex(color);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    // Keep soles rigid, blending each leg into the torso (joint zero) at the shoulder.
    const w = this.leg ? THREE.MathUtils.clamp((220 - y) / 177, 0, 1) : 1;
    this.joints.push(this.bones.length - 1, 0, 0, 0);
    this.weights.push(w, 1 - w, 0, 0);
  }

  loft(color: number, rings: Ring[], sides = 8) {
    const base = this.positions.length / 3;
    for (const [row, [y, rx, rz, x, z, tint = color]] of rings.entries()) {
      for (let i = 0; i < sides; i++) {
        const angle = i * 2 * Math.PI / sides;
        this.vertex(tint, x + rx * Math.sin(angle), y, z + rz * Math.cos(angle));
        if (row) {
          const a = base + row * sides + i, b = base + row * sides + (i + 1) % sides;
          this.indices.push(a - sides, b - sides, b, a - sides, b, a);
        }
      }
    }
    const top = base + (rings.length - 1) * sides;
    for (let i = 1; i < sides - 1; i++) {
      this.indices.push(base, base + i + 1, base + i, top, top + i, top + i + 1);
    }
  }

  oval(color: number, x: number, y: number, z: number, w: number, h = w, d = w, sides = 8) {
    this.loft(color, [
      [y - h, w * 0.38, d * 0.38, x, z],
      [y, w, d, x, z],
      [y + h, w * 0.38, d * 0.38, x, z],
    ], sides);
  }

  lock(color: number, [x, y, z]: Point, [tx, ty, tz]: Point, w: number, d: number, tip = color) {
    this.loft(color, [
      [ty, 1, 1, tx, tz, tip],
      [y * 0.56 + ty * 0.44, w, d, x * 0.7 + tx * 0.3, z * 0.7 + tz * 0.3],
      [y, w * 0.65, d * 0.65, x, z],
    ], 6);
  }

  fan(color: number, ...points: Point[]) {
    const start = this.positions.length / 3;
    for (const p of points) this.vertex(color, ...p);
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i);
  }

  finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.joints, 4));
    geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.weights, 4));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.81, side: THREE.DoubleSide,
    }));
    mesh.add(this.bones[0]);
    mesh.bind(new THREE.Skeleton(this.bones));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.26, 0), 0.49);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function saddle(c: Coat) {
  const body = c.joint("Body", [0, 0, 0]);
  c.loft(BLUE, [
    [125, 56, 140, 0, 14, INK], [163, 85, 191, 0, 0, INK],
    [229, 91, 203, 0, 0], [278, 74, 185, 0, 0, STEEL], [302, 37, 152, 0, 5, STEEL],
  ], 16);
  c.loft(HONEY, [
    [118, 26, 29, 0, 153, TOFFEE], [195, 73, 74, 0, 153, TOFFEE],
    [277, 78, 82, 0, 153], [358, 68, 67, 0, 173],
  ], 12);
  for (const s of SIDES) {
    // A parted steel saddle with staggered, darker ends over the belly.
    for (let i = -2; i <= 2; i++) {
      const z = i * 60, x = 95 - i * i * 4;
      c.lock(i % 2 ? BLUE : 0x404458, [s * (x - 14), 269, z], [s * x, 112 + (i % 2) * 15, z - 31], 22, 52, INK);
      c.loft(i % 2 ? STEEL : 0x676c81, [
        [174 + i * 8, 1, 1, s * (x + 11), z - 29, BLUE],
        [236, 15, 41, s * (x - 1), z - 10],
        [285, 20, 38, s * (x - 32), z],
        [304, 15, 29, s * 24, z, STEEL],
      ], 6);
    }
    c.lock(TOFFEE, [s * 60, 263, 161], [s * 87, 128, 127], 26, 39, RUSSET);
    c.lock(HONEY, [s * 46, 269, 196], [s * 63, 132, 188], 31, 27, TOFFEE);
    c.lock(WHEAT, [s * 24, 261, 208], [s * 32, 149, 220], 24, 21, HONEY);
  }
  c.lock(HONEY, [0, 252, 219], [0, 117, 195], 28, 19, WHEAT);
  c.loft(0xcf2332, [
    [269, 85, 89, 0, 152, 0x781b2b], [273, 89, 92, 0, 152, 0xff5943],
    [298, 89, 92, 0, 155], [302, 85, 90, 0, 156, 0x91172a],
  ], 16);
  for (const s of SIDES) {
    c.oval(GOLD, s * 63, 285, 219, 5);
    c.oval(GOLD, s * 89, 285, 154, 5);
  }
  return body;
}

function pendant(c: Coat, body: THREE.Bone) {
  const tag = c.joint("Heart", [0, 280, 246], body);
  c.oval(GOLD, 0, 273, 246, 5, 11, 6);
  for (const s of SIDES) {
    const edge: Point[] = [[0, 261, 250], [s * 10, 269, 250], [s * 20, 267, 250],
      [s * 25, 257, 250], [s * 22, 247, 250], [0, 225, 250]];
    c.fan(s > 0 ? GOLD : 0xffd75b, [0, 247, 254], ...edge);
    c.fan(0xb06220, [0, 247, 243], ...edge);
    c.fan(LIGHT, [s * 10, 267, 251], [s * 19, 265, 251], [s * 21, 258, 251]);
  }
  // The little stamped R from her portrait.
  c.fan(0x833f1e, [-6, 256, 255], [-3, 256, 255], [-3, 239, 255], [-6, 239, 255]);
  c.fan(0x833f1e, [-3, 256, 255], [4, 256, 255], [7, 253, 255], [-3, 253, 255]);
  c.fan(0x833f1e, [4, 253, 255], [7, 253, 255], [7, 248, 255], [4, 248, 255]);
  c.fan(0x833f1e, [-3, 249, 255], [7, 249, 255], [4, 246, 255], [-3, 246, 255]);
  c.fan(0x833f1e, [-2, 247, 255], [2, 247, 255], [8, 239, 255], [4, 239, 255]);
  return tag;
}

function legs(c: Coat, body: THREE.Bone) {
  const paws = [];
  for (const end of SIDES) {
    for (const s of SIDES) {
      const x = s * 49, z = end * 123;
      const paw = c.joint(`${end > 0 ? "Fore" : "Hind"} paw ${s}`, [x, 0, z], body, true);
      const hind = end < 0;
      c.loft(HONEY, [
        [18, 21, 22, x, z - 7, TOFFEE], [69, 23, 24, x, z - (hind ? 22 : 5)],
        [134, 31, 34, x, z + (hind ? 13 : -12), TOFFEE],
        [195, 40, hind ? 59 : 40, x, z, hind ? BLUE : RUSSET], [231, 32, 33, x, z, BLUE],
      ]);
      c.lock(hind ? BLUE : TOFFEE, [x + s * 12, 188, z], [x + s * 29, 75, z - 30], 20, 30, hind ? INK : HONEY);
      c.lock(WHEAT, [x, 101, z + 9], [x + s * 18, 29, z + 13], 17, 12, HONEY);
      c.loft(HONEY, [[0, 26, 33, x, z + 5, RUSSET], [15, 30, 38, x, z + 5], [37, 21, 23, x, z - 2]]);
      for (const toe of [-1, 0, 1]) c.oval(WHEAT, x + toe * 15, 13, z + 32 - Math.abs(toe) * 5, 11, 11, 13, 6);
      paws.push({ paw, z, diagonal: s * end });
    }
  }
  return paws;
}

function portrait(c: Coat, body: THREE.Bone) {
  const head = c.joint("Head", [0, 374, 176], body);
  c.loft(BLUE, [
    [310, 53, 56, 0, 198, RUSSET], [342, 90, 84, 0, 190, INK],
    [389, 100, 94, 0, 182], [435, 83, 79, 0, 181, STEEL], [463, 52, 45, 0, 184, TOFFEE],
  ], 12);
  c.loft(HONEY, [[427, 87, 75, 0, 189, TOFFEE], [458, 67, 55, 0, 185], [474, 27, 29, 0, 185, WHEAT]], 12);
  c.lock(HONEY, [0, 455, 239], [0, 367, 282], 26, 18, WHEAT);
  c.lock(WHEAT, [0, 466, 226], [-8, 412, 279], 13, 14, HONEY);
  c.oval(TOFFEE, 0, 327, 253, 45, 26, 39);
  c.lock(WHEAT, [0, 334, 273], [-3, 291, 262], 28, 19, HONEY);
  c.oval(0x381c27, 0, 340, 292, 33, 19, 17);
  for (const s of SIDES) {
    // Russet sideburns and a split fringe frame the dark eye mask.
    c.lock(TOFFEE, [s * 75, 430, 149], [s * 103, 297, 134], 30, 40, RUSSET);
    c.lock(HONEY, [s * 77, 433, 191], [s * 114, 318, 166], 30, 41, TOFFEE);
    c.lock(WHEAT, [s * 80, 409, 213], [s * 103, 299, 218], 21, 30, TOFFEE);
    c.lock(BLUE, [s * 62, 431, 221], [s * 86, 343, 242], 25, 25, INK);
    c.lock(HONEY, [s * 19, 472, 210], [s * 94, 417, 226], 36, 32, TOFFEE);
    c.lock(WHEAT, [s * 14, 454, 235], [s * 70, 424, 249], 25, 21, HONEY);
    c.lock(HONEY, [s * 39, 430, 250], [s * 74, 402, 251], 24, 16, TOFFEE);
    c.lock(CREAM, [s * 34, 426, 263], [s * 66, 412, 264], 16, 8, WHEAT);
    // Short projecting muzzle, whisker pads and longer combed beard.
    c.oval(HONEY, s * 22, 359, 280, 36, 24, 35, 10);
    c.lock(HONEY, [s * 37, 373, 275], [s * 85, 325, 254], 27, 20, TOFFEE);
    c.lock(WHEAT, [s * 29, 363, 295], [s * 55, 302, 274], 20, 14, TOFFEE);
    c.lock(CREAM, [s * 18, 371, 302], [s * 51, 346, 297], 16, 12, WHEAT);
    c.oval(RUSSET, s * 23, 356, 313, 2.1);
    c.oval(RUSSET, s * 32, 352, 310, 1.7);
    c.oval(RUSSET, s * 20, 349, 309, 1.5);
  }
  c.loft(0x141320, [[353, 7, 6, 0, 316], [366, 22, 16, 0, 313], [378, 17, 11, 0, 310]], 10);
  for (const s of SIDES) c.oval(0x05060c, s * 10, 364, 326, 4, 3, 2);
  c.oval(SILVER, -4, 373, 323, 8, 2, 3);
  return head;
}

function ear(c: Coat, head: THREE.Bone, s: number) {
  const pinna = c.joint(`Ear ${s}`, [s * 69, 431, 177], head);
  // Fold the rim inward so the rose lining is recessed even in profile.
  const rim: Point[] = [
    [s * 32, 431, 195], [s * 106, 410, 176], [s * 119, 462, 178],
    [s * 111, 541, 158], [s * 65, 493, 182],
  ];
  const lining: Point[] = [
    [s * 51, 446, 202], [s * 99, 432, 193], [s * 108, 461, 192],
    [s * 107, 523, 170], [s * 76, 486, 193],
  ];
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length;
    c.fan(i < 2 ? INK : BLUE, [s * 79, 453, 142], rim[i], rim[j]);
    c.fan(i === 3 ? WHEAT : BLUE, rim[i], rim[j], lining[j], lining[i]);
    c.fan(i === 2 ? 0x783d49 : 0xcf7163, [s * 88, 468, 179], lining[i], lining[j]);
  }
  c.lock(HONEY, [s * 102, 476, 190], [s * 83, 416, 195], 12, 10, TOFFEE);
  c.lock(WHEAT, [s * 78, 467, 196], [s * 91, 420, 203], 10, 10, HONEY);
  return pinna;
}

/** Faces +Z; the caller owns the ground-level group transform. Time is in seconds. */
export function createRemi() {
  const group = new THREE.Group();
  group.name = "Remi";
  const c = new Coat();
  const body = saddle(c), tag = pendant(c, body), paws = legs(c, body);
  const tail = c.joint("Plume", [0, 261, -166], body);
  c.loft(BLUE, [
    [244, 17, 23, 0, -169], [293, 22, 39, 0, -207],
    [355, 28, 32, 0, -233, STEEL], [397, 20, 25, 0, -226, STEEL], [430, 3, 5, 0, -196, SILVER],
  ]);
  for (const s of SIDES) {
    c.lock(STEEL, [s * 10, 397, -228], [s * 23, 297, -259], 19, 26, INK);
    c.lock(SILVER, [s * 8, 408, -218], [s * 32, 350, -246], 10, 15, STEEL);
  }
  const head = portrait(c, body);
  const ears = SIDES.map((s) => ear(c, head, s));
  const eyes = c.joint("Blink", [0, 393, 265], head);
  for (const s of SIDES) {
    const x = s * 44;
    c.oval(0x100e19, x, 393, 261, 23, 22, 16, 12);
    c.oval(0x9d5429, x, 391, 267, 19, 18, 14, 12);
    c.oval(0x100d17, x, 394, 271, 17, 16, 13, 12);
    c.oval(0xfffdf2, x - 6, 400, 281, 5, 5, 4);
    c.oval(WHEAT, x + 6, 387, 280, 2, 2, 3);
  }
  const tongue = c.joint("Tongue", [0, 340, 304], head);
  c.loft(0xf67e80, [[311, 6, 4, 0, 315], [317, 13, 6, 0, 315], [337, 15, 8, 0, 307, 0xc4495c]]);
  c.fan(0xbe4356, [-1.5, 336, 316], [1.5, 336, 316], [0, 319, 322]);
  group.add(c.finish());

  function animate(time: number, moving: boolean, happy: boolean): void {
    const phase = time * 18;
    const stride = moving ? Math.sin(phase) : 0;
    const swing = moving ? Math.cos(phase) : 0;
    const breath = Math.sin(time * 3.2);
    const bounce = moving ? 0.018 * stride * stride - 0.006 : 0.003 * breath;
    body.position.y = bounce;
    // Diagonal pairs trot together. Both leave the ground briefly at full extension.
    const flight = Math.max(0, stride * stride - 0.8) * 0.045;
    for (const { paw, z, diagonal } of paws) {
      const lift = Math.max(0, diagonal * swing);
      paw.position.z = z / 1000 + diagonal * stride * 0.084;
      paw.position.y = 0.058 * lift * lift + flight - bounce;
      paw.rotation.x = 0.32 * lift * lift;
    }
    const wag = Math.sin(time * (happy ? 16 : 5.5) + 0.45 * breath);
    tail.rotation.set((happy ? 0.04 : -0.38) + 0.09 * breath, -0.19 * wag, (happy ? 0.81 : 0.23) * wag);
    tag.rotation.set(-0.1 - 0.23 * stride * stride, 0, 0.22 * swing + 0.06 * wag);
    const listen = moving ? 0 : Math.sin(time * 1.45);
    head.rotation.set(
      (moving ? 0.04 + 0.045 * Math.sin(phase * 2) : happy ? -0.2 : -0.07) + 0.035 * breath,
      0.21 * listen + 0.035 * stride,
      0.14 * listen * listen * listen + 0.035 * swing,
    );
    for (let i = 0; i < ears.length; i++) {
      const s = SIDES[i];
      const flick = Math.max(0, Math.sin(time * 2.7 + s)) ** 18;
      ears[i].rotation.set(-0.24 * flick - 0.19 * stride * stride, s * 0.14 * flick, -s * (0.11 * flick + 0.045 * wag));
    }
    eyes.scale.y = 1 - 0.94 * Math.max(0, Math.sin(time * 1.91 + 0.33 * breath)) ** 140;
    tongue.scale.y = happy || moving ? 1 + 0.13 * Math.sin(time * 13) : 0.43;
    tongue.rotation.z = 0.1 * wag;
  }

  animate(0, false, false);
  return { group, animate };
}
