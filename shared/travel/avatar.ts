import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createAvatar as kaylee, type AvatarRig } from "../../chapter-2/src/game/avatar";
import { EMPTY_OUTFIT, wardrobe, type Outfit } from "./clothes";
import type { Chapter } from "./model";

const sides = [-1, 1];
const cream = "#fff3d6", ink = "#252438", gold = "#ffbd45", leather = "#873e27";
const colors = new Map(([4, 5, 6] as const).flatMap((chapter) =>
  wardrobe(chapter).map(({ id, color }) => [id, color] as const),
));
const materials = new Map<string, THREE.MeshStandardMaterial>();

// The original rig wraps U around each garment and measures V in metres, hem to collar.
function print(id: string, color: string): THREE.Texture | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  function rect(tint: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = tint;
    ctx.fillRect(x, y, w, h);
  }
  function dot(tint: string, x: number, y: number, w: number, h = w) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  rect(color, 0, 0, 256, 256);
  switch (id) {
    case "skyline-tee":
      rect("#fc587d", 0, 185, 256, 38);
      dot(gold, 215, 200, 14);
      for (let x = 0; x < 256; x += 8) {
        const y = 203 - (x * 7) % 13;
        rect(ink, x, y, 8, 225 - y);
        for (let j = y + 3; j < 216; j += 5) rect("#42eeef", x + 2, j, 3, 2);
      }
      for (const x of [19, 147]) {
        rect(ink, x - 2, 168, 4, 42);
        dot(ink, x, 180, 8, 4);
        rect(cream, x - 6, 179, 12, 1);
      }
      break;
    case "park-check":
    case "polder-check":
      for (let n = 0; n < 256; n += 32) {
        if (id === "park-check") {
          for (let x = 0; x < 256; x += 32) {
            rect("#ffb8ea", x, n, 16, 16);
            rect("#ffb8ea", x + 16, n + 16, 16, 16);
          }
        } else {
          rect("#10293f88", n, 0, 12, 256);
          rect("#10293f88", 0, n, 256, 12);
          rect(cream, n + 18, 0, 1, 256);
          rect(cream, 0, n + 18, 256, 1);
        }
      }
      break;
    case "toucan-print":
    case "jaguar-spots":
    case "delft-knit":
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const x = col * 32 + (row % 2 ? 20 : 12), y = row * 32 + 16;
          if (id === "toucan-print") {
            dot(ink, x - 4, y + 2, 6, 11);
            dot(cream, x - 2, y, 4, 6);
            dot(ink, x - 4, y - 6, 6);
            dot(cream, x - 2, y - 7, 1.5);
            dot("#ff9e18", x + 6, y - 5, 6, 3);
            dot("#ee5334", x + 10, y - 4, 2);
          } else if (id === "jaguar-spots") {
            for (let k = 0; k < 6; k++) {
              const a = k * Math.PI / 3 + row + col;
              dot("#482727", x + 7 * Math.sin(a), y + 9 * Math.cos(a), 3 + k % 2, 4);
            }
            dot("#9a4e20", x, y, 4);
            dot(ink, x - 11, y + 12, 2);
          } else {
            for (let k = 0; k < 6; k++) {
              const a = k * Math.PI / 3;
              dot("#2852a2", x + 7 * Math.sin(a), y + 7 * Math.cos(a), 3.7);
            }
            dot("#598ec8", x, y, 3);
          }
        }
      }
      break;
    case "streetcar-jacket":
    case "macaw-shell":
      rect(id === "macaw-shell" ? gold : cream, 0, 186, 256, 17);
      rect(id === "macaw-shell" ? "#1483c4" : ink, 0, 203, 256, id === "macaw-shell" ? 23 : 5);
      break;
    case "canal-stripes":
      for (let y = 0; y < 256; y += 16) rect(cream, 0, y, 256, 8);
      break;
    case "track-joggers":
      for (const x of [48, 176]) rect("#ccff57", x, 0, 11, 256);
      break;
    case "cycle-denim":
      rect("#8ba5bd", 0, 210, 256, 18);
      break;
    default:
      return null;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function fabric(id: string) {
  let mat = materials.get(id);
  if (!mat) {
    const color = colors.get(id) ?? id;
    const map = colors.has(id) ? print(id, color) : null;
    mat = new THREE.MeshStandardMaterial({
      color: map ? "#ffffff" : color, map, flatShading: true, side: THREE.DoubleSide,
      vertexColors: true, roughness: id.endsWith("shell") ? 0.4 : 0.82,
    });
    materials.set(id, mat);
  }
  return mat;
}

type Point = [number, number, number];

// Batch the painted parts of each rigid assembly (frame, wheel, shoe, etc.) into one draw.
class Parts {
  private pieces: THREE.BufferGeometry[] = [];

  add(color: string, shape: THREE.BufferGeometry, [x, y, z]: Point) {
    const rgb = new THREE.Color(color);
    const paint = new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
    for (let i = 0; i < paint.count; i++) paint.setXYZ(i, rgb.r, rgb.g, rgb.b);
    shape.setAttribute("color", paint);
    this.pieces.push(shape.translate(x, y, z));
  }

  oval(color: string, center: Point, w: number, h: number, d: number, tilt = 0) {
    this.add(color, new THREE.SphereGeometry(1, 12, 8).scale(w, h, d).rotateX(tilt), center);
  }

  box(color: string, center: Point, w: number, h: number, d: number) {
    this.add(color, new THREE.BoxGeometry(w, h, d), center);
  }

  rod(color: string, start: Point, end: Point, radius: number) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const tube = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8);
    const center = a.clone().lerp(b, 0.5);
    tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()));
    this.add(color, tube, center.toArray());
  }

  mesh() {
    const mesh = new THREE.Mesh(mergeGeometries(this.pieces), fabric("#ffffff"));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function tulip(parts: Parts, x: number, y: number, z: number, color: string, scale: number) {
  parts.rod("#318450", [x, y, z], [x, y + 0.08 * scale, z], 0.006 * scale);
  for (const s of [-1, 0, 1]) {
    parts.oval(color, [x + s * 0.019 * scale, y + (0.084 + Math.abs(s) * 0.009) * scale, z],
      0.018 * scale, 0.038 * scale, 0.025 * scale);
  }
}

function accessories(rig: AvatarRig, chapter: Chapter) {
  const charm = new Parts();
  charm.add(gold, new THREE.TorusGeometry(0.019, 0.005, 6, 16), [0, 0, 0]);
  if (chapter === 4) {
    const leaf = new THREE.Shape();
    leaf.moveTo(0, -0.01);
    leaf.lineTo(0.015, -0.038);
    leaf.lineTo(0.037, -0.025);
    leaf.lineTo(0.03, -0.063);
    leaf.lineTo(0.063, -0.05);
    leaf.lineTo(0.058, -0.068);
    leaf.lineTo(0.074, -0.074);
    leaf.lineTo(0.038, -0.102);
    leaf.lineTo(0.044, -0.115);
    leaf.lineTo(0, -0.106);
    for (const point of leaf.getPoints().reverse()) leaf.lineTo(-point.x, point.y);
    charm.add("#f63832", new THREE.ShapeGeometry(leaf), [0, 0, 0]);
    charm.rod(gold, [0, -0.14, 0], [0, -0.079, 0], 0.005);
  } else if (chapter === 5) {
    for (const s of sides) {
      charm.oval("#2753ba", [s * 0.029, -0.09, 0], 0.03, 0.031, 0.014);
      charm.oval("#29bdf7", [s * 0.04, -0.047, 0], 0.04, 0.035, 0.013);
    }
    charm.oval(ink, [0, -0.064, 0], 0.01, 0.051, 0.017);
  } else {
    tulip(charm, 0, -0.143, 0, "#ff4077", 1.1);
  }
  rig.charm.clear().add(charm.mesh());
  const frame = wardrobe(chapter).find((piece) => piece.slot === "glasses")!;
  (rig.glasses.children[0] as THREE.Mesh).material = new THREE.MeshStandardMaterial({
    color: frame.color, side: THREE.DoubleSide, roughness: 0.35,
  });
  if (chapter === 5) {
    const flower = new Parts();
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      flower.oval("#ef284b", [0.129 + 0.03 * Math.cos(a), 0.085 + 0.03 * Math.sin(a), 0.161], 0.025, 0.026, 0.023);
    }
    flower.oval(gold, [0.129, 0.085, 0.184], 0.018, 0.018, 0.016);
    rig.sunhat.add(flower.mesh());
  } else if (chapter === 6) {
    const bonnet = new Parts();
    bonnet.oval(cream, [0, 0.04, -0.027], 0.198, 0.17, 0.2);
    for (const s of sides) {
      bonnet.add("#fff9ed", new THREE.SphereGeometry(1, 12, 8).scale(0.118, 0.034, 0.185).rotateZ(s * 0.67),
        [s * 0.204, 0.01, 0.005]);
      for (let i = 0; i < 6; i++) bonnet.oval(cream, [s * 0.276, 0.075, i * 0.045 - 0.113], 0.023, 0.024, 0.027);
    }
    rig.cap.geometry = bonnet.mesh().geometry;
  } else {
    rig.cap.material = fabric("courtside-cap");
  }
}

function shoes(id: string) {
  const pair = new Parts();
  const color = colors.get(id)!;
  if (id === "wooden-shoes") {
    pair.box("#aa5a23", [0, -0.083, -0.04], 0.126, 0.034, 0.1);
    pair.box("#aa5a23", [0, -0.083, 0.113], 0.134, 0.034, 0.107);
    pair.oval(color, [0, -0.027, 0.06], 0.092, 0.072, 0.177);
    pair.oval(color, [0, -0.015, 0.178], 0.081, 0.05, 0.103, -0.35);
    pair.oval("#e39922", [0, 0.029, 0.015], 0.087, 0.022, 0.098);
    for (const s of sides) pair.rod("#c72d32", [s * 0.083, 0, 0.09], [0, 0.052, 0.115], 0.008);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.4 * i;
      pair.oval("#e53232", [0.018 * Math.cos(a), 0.041, 0.174 + 0.018 * Math.sin(a)], 0.013, 0.009, 0.014);
    }
    pair.oval(cream, [0, 0.048, 0.174], 0.01, 0.008, 0.01);
  } else {
    const sole = id === "cocoa-brogues" || id === "frog-boots" ? ink : cream;
    pair.oval(sole, [0, -0.076, 0.047], 0.086, 0.024, 0.166);
    pair.oval(color, [0, -0.035, 0.047], 0.083, 0.053, 0.162);
    pair.oval(color, [0, 0, 0], 0.079, id === "brick-high-tops" ? 0.104 : 0.066, 0.094);
    if (id === "frog-boots") {
      pair.oval("#ff9127", [0, -0.032, 0.156], 0.071, 0.045, 0.061);
    } else {
      for (let j = 0; j < 3; j++) {
        const z = 0.066 + j * 0.025, y = 0.036 - j * 0.01;
        pair.rod(sole, [-0.037, y, z], [0.037, y, z], 0.007);
      }
    }
  }
  return pair.mesh();
}

const skateHeight = 0.185;

function inlineSkate() {
  const shell = new Parts();
  const mint = "#36dfca", pink = "#ff4a86";
  shell.oval(ink, [0, -0.033, 0.04], 0.09, 0.065, 0.179);
  shell.oval(ink, [0, 0.038, -0.012], 0.087, 0.114, 0.104);
  shell.rod(mint, [0, 0.084, -0.01], [0, 0.131, -0.01], 0.094);
  shell.box(pink, [0, 0.104, 0.085], 0.09, 0.033, 0.025);
  shell.oval(mint, [0, -0.045, 0.16], 0.077, 0.046, 0.065);
  for (let i = 0; i < 3; i++) {
    const y = 0.054 - i * 0.019, z = 0.092 + i * 0.022;
    shell.rod(cream, [-0.048, y, z], [0.048, y, z], 0.008);
  }
  shell.box(ink, [0, -0.091, 0.043], 0.136, 0.023, 0.323);
  for (const s of sides) {
    shell.box(mint, [s * 0.03, -0.119, 0.043], 0.012, 0.054, 0.295);
    shell.rod(pink, [s * 0.074, 0.037, -0.052], [s * 0.074, -0.058, 0.076], 0.017);
  }
  const skate = shell.mesh();
  const wheel = new Parts();
  wheel.rod(pink, [-0.022, 0, 0], [0.022, 0, 0], 0.041);
  wheel.rod(ink, [-0.024, 0, 0], [0.024, 0, 0], 0.025);
  wheel.rod(gold, [-0.038, 0, 0], [0.038, 0, 0], 0.011);
  wheel.rod(cream, [-0.023, -0.03, 0], [0.023, -0.03, 0], 0.007);
  const roller = wheel.mesh();
  for (let i = 0; i < 4; i++) {
    const copy = roller.clone();
    copy.position.set(0, 0.041 - skateHeight, -0.087 + i * 0.087);
    skate.add(copy);
  }
  return skate;
}

const axleY = 0.356, crankY = 0.293, crankZ = 0.07, crankLength = 0.158;
const enamel = "#099b98", chrome = "#a5b5c1";

function bicycleWheel() {
  const rim = new Parts();
  for (const [color, radius, width] of [
    [ink, 0.332, 0.024], [cream, 0.32, 0.021], [chrome, 0.3, 0.01],
  ] as const) {
    rim.add(color, new THREE.TorusGeometry(radius, width, 8, 40).rotateY(Math.PI / 2), [0, 0, 0]);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    rim.rod(chrome, [i % 2 ? 0.019 : -0.019, 0, 0], [0, 0.3 * Math.sin(a), 0.3 * Math.cos(a)], 0.003);
  }
  rim.rod(ink, [-0.054, 0, 0], [0.054, 0, 0], 0.033);
  rim.box("#ff9522", [0, 0.232, 0], 0.019, 0.034, 0.073);
  return rim.mesh();
}

function bicycle() {
  const group = new THREE.Group(), frame = new Parts();
  const rear = -0.4, front = 0.704;
  const wheel = bicycleWheel(), wheels = [wheel, wheel.clone()];
  wheels.forEach((part, i) => {
    const z = i ? front : rear;
    part.position.set(0, axleY, z);
    group.add(part);
    const guard = new THREE.TorusGeometry(0.374, 0.016, 8, 28, i ? 2.37 : 3.19);
    guard.rotateZ(i ? 0.68 : -0.25).rotateY(-Math.PI / 2).scale(2.3, 1, 1);
    frame.add(enamel, guard, [0, axleY, z]);
  });

  // Low step-through frame, swept forks and rear luggage carrier.
  const hub: Point = [0, crankY, crankZ], seat: Point = [0, 0.815, -0.06];
  const fork: Point = [0, 0.716, 0.615], stem: Point = [0, 1.093, 0.533];
  frame.rod(enamel, hub, seat, 0.027);
  frame.rod(enamel, hub, fork, 0.034);
  frame.rod(enamel, [0, 0.506, 0.02], [0, 0.55, 0.283], 0.019);
  frame.rod(enamel, [0, 0.55, 0.283], [0, 0.852, 0.589], 0.019);
  frame.rod(chrome, fork, stem, 0.02);
  frame.rod(enamel, fork, [0, 0.955, 0.565], 0.033);
  frame.rod(chrome, seat, [0, 0.871, -0.075], 0.019);
  frame.oval(leather, [0, 0.87, -0.087], 0.105, 0.039, 0.153);
  frame.oval(leather, [0, 0.87, 0.025], 0.053, 0.03, 0.082);
  for (const s of sides) {
    const dropout: Point = [s * 0.043, axleY, rear];
    frame.rod(enamel, dropout, hub, 0.018);
    frame.rod(enamel, dropout, seat, 0.016);
    frame.rod(enamel, [s * 0.046, axleY, front], [s * 0.042, 0.692, 0.622], 0.018);
    frame.rod(enamel, [s * 0.042, 0.692, 0.622], fork, 0.019);
    frame.rod(chrome, dropout, [s * 0.066, 0.771, -0.592], 0.009);
    frame.rod(chrome, dropout, [s * 0.066, 0.771, -0.254], 0.009);
    frame.rod(chrome, stem, [s * 0.259, 1.14, 0.603], 0.017);
    frame.rod(leather, [s * 0.259, 1.14, 0.608], [s * 0.273, 1.14, 0.437], 0.024);
    frame.rod(ink, [0.05, crankY + s * 0.09, crankZ], [0.05, axleY + s * 0.041, rear], 0.007);
  }
  frame.box(chrome, [0, 0.771, -0.419], 0.15, 0.021, 0.377);
  frame.box("#ed2f47", [0, 0.762, -0.612], 0.075, 0.046, 0.024);
  frame.oval(gold, [-0.203, 1.155, 0.586], 0.035, 0.032, 0.035);
  frame.oval(chrome, [0, 0.796, 0.721], 0.062, 0.062, 0.099);
  frame.oval("#fff4a0", [0, 0.796, 0.801], 0.051, 0.051, 0.022);

  // Wicker basket with tulips, mounted above the headlamp.
  frame.box(leather, [0, 0.897, 0.766], 0.35, 0.023, 0.298);
  for (let i = 0; i < 8; i++) {
    const row = new THREE.CylinderGeometry(0.189 + i * 0.005, 0.185 + i * 0.005, 0.028, 16, 1, true);
    frame.add(i % 2 ? "#bc723c" : "#edb867", row.scale(1, 1, 0.78), [0, 0.916 + i * 0.027, 0.766]);
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.sin(i * Math.PI / 6), z = Math.cos(i * Math.PI / 6);
    frame.rod("#bd743b", [x * 0.182, 0.899, 0.766 + z * 0.142], [x * 0.222, 1.12, 0.766 + z * 0.174], 0.008);
  }
  for (let i = 0; i < 5; i++) {
    tulip(frame, (i - 2) * 0.072, 1.03 + 0.027 * (i % 2), 0.72 + 0.085 * (i % 2),
      ["#ff3762", gold, "#f33934", "#fa8bc2", gold][i], 1.46);
  }
  group.add(frame.mesh());

  const drive = new Parts();
  drive.add(chrome, new THREE.TorusGeometry(0.087, 0.012, 6, 20).rotateY(Math.PI / 2), [0.05, 0, 0]);
  drive.rod(chrome, [-0.06, 0, 0], [0.06, 0, 0], 0.028);
  for (const s of sides) {
    drive.rod(chrome, [s * 0.052, 0, 0], [s * 0.052, s * crankLength, 0], 0.017);
  }
  const crank = drive.mesh();
  crank.position.set(0, crankY, crankZ);
  const pedals = sides.map((s) => {
    const platform = new Parts();
    platform.box(ink, [0, 0, 0], 0.132, 0.036, 0.091);
    platform.box(gold, [s * 0.066, 0, 0], 0.006, 0.019, 0.061);
    const pedal = platform.mesh();
    pedal.position.set(s * 0.106, s * crankLength, 0);
    crank.add(pedal);
    return pedal;
  });
  group.add(crank);
  return { group, wheels, crank, pedals };
}

export function gearModel(chapter: Chapter): THREE.Object3D {
  if (chapter === 6) return bicycle().group;
  const group = new THREE.Group();
  if (chapter === 4) {
    const skate = inlineSkate();
    for (const s of sides) {
      const copy = skate.clone();
      copy.position.set(s * 0.138, skateHeight, s * 0.04);
      copy.rotation.y = s * 0.19;
      group.add(copy);
    }
  }
  return group;
}

type TravelKit = {
  bike?: ReturnType<typeof bicycle>;
  footwear: { id: string | null; mesh: THREE.Mesh }[];
  selected: string | null;
  skating: boolean;
};
const kits = new WeakMap<AvatarRig, TravelKit>();

export function createAvatar(chapter: Chapter): AvatarRig {
  const rig = kaylee();
  accessories(rig, chapter);
  // Leave the two ski references in place for animateWalk, but detach the runners.
  for (const ski of rig.skis) ski.removeFromParent();
  for (const shoe of rig.shoes) if (shoe.id) shoe.mesh.removeFromParent();
  const kit: TravelKit = {
    footwear: rig.shoes.filter((shoe) => !shoe.id), selected: null, skating: false,
  };
  for (const { id, slot } of wardrobe(chapter)) {
    if (slot !== "footwear") continue;
    const shoe = shoes(id);
    for (const [i, foot] of rig.feet.entries()) {
      const mesh = shoe.clone();
      foot.add(mesh);
      kit.footwear.push({ id, mesh });
      if (id === "frog-boots") {
        const cuff = new Parts();
        cuff.rod(colors.get(id)!, [0, -0.39, 0], [0, -0.18, 0], 0.084);
        cuff.rod("#ff9127", [0, -0.205, 0], [0, -0.173, 0], 0.091);
        const shaft = cuff.mesh();
        rig.knees[i].add(shaft);
        kit.footwear.push({ id, mesh: shaft });
      }
    }
  }
  if (chapter === 4) {
    const skate = inlineSkate();
    rig.skis = rig.feet.map((foot) => {
      const mesh = skate.clone();
      mesh.visible = false;
      foot.add(mesh);
      return mesh;
    });
  } else if (chapter === 6) {
    kit.bike = bicycle();
    kit.bike.group.visible = false;
    rig.group.add(kit.bike.group);
  }
  kits.set(rig, kit);
  applyOutfit(rig, EMPTY_OUTFIT);
  return rig;
}

function showFootwear(kit: TravelKit) {
  for (const { id, mesh } of kit.footwear) mesh.visible = !kit.skating && id === kit.selected;
}

export function applyOutfit(rig: AvatarRig, outfit: Outfit): void {
  const { torso, outer, pants, hat, footwear } = outfit;
  rig.torso.material = fabric(torso ?? "#5386a0");
  rig.torso.visible = !outer;
  rig.knit.visible = !outer && torso === "delft-knit";
  rig.outer.visible = !!outer;
  if (outer) rig.outer.material = fabric(outer);
  rig.trench.visible = outer === "merchant-coat";
  rig.trench.material = fabric("#6ba0c4");
  rig.slicker.visible = outer === "lake-shell" || outer === "macaw-shell" || outer === "tulip-mac";
  for (const sleeve of [rig.leftArmMesh, rig.rightArmMesh]) {
    sleeve.material = outer ? rig.outer.material : rig.torso.material;
    sleeve.scale.set(outer ? 1.12 : 1, 1, outer ? 1.11 : 1);
  }
  for (const leg of rig.trousers) leg.material = fabric(pants ?? "#35405b");
  for (const pocket of rig.pockets) {
    pocket.visible = pants === "night-cargos" || pants === "trail-cargos";
    pocket.material = fabric(pants === "night-cargos" ? "#6585cf" : "#ffd795");
  }
  rig.beanie.visible = hat === "graffiti-toque" || hat === "oranje-toque";
  if (rig.beanie.visible) (rig.beanie.children[0] as THREE.Mesh).material = fabric(hat!);
  rig.bucket.visible = hat === "ranger-bucket";
  (rig.bucket.children[0] as THREE.Mesh).material = fabric("#a1db90");
  rig.cap.visible = hat === "courtside-cap" || hat === "lace-bonnet";
  rig.sunhat.visible = hat === "hibiscus-hat";
  rig.hairCap.visible = rig.bangs.visible = !hat;
  rig.glasses.visible = outfit.glasses;
  rig.charm.visible = outfit.charm;
  const kit = kits.get(rig)!;
  kit.selected = footwear;
  showFootwear(kit);
}

const angles = new THREE.Euler();

// Solve in the plane through hip and ankle. Rotating this plane around Z lets a
// skate push sideways while the knee still folds forward and the wheels stay level.
function plant(rig: AvatarRig, i: number, y: number, z: number, lateral = 0) {
  const thigh = i ? rig.rightLeg : rig.leftLeg;
  const knee = rig.knees[i], ankle = rig.feet[i];
  const a = -knee.position.y, b = -ankle.position.y;
  const drop = thigh.position.y + rig.pelvis.position.y - y;
  const forward = z - rig.pelvis.position.z;
  const down = Math.hypot(drop, lateral), roll = Math.atan2(lateral, drop);
  const bend = Math.acos(THREE.MathUtils.clamp((down * down + forward * forward - a * a - b * b) / (2 * a * b), -1, 1));
  const swing = -Math.atan2(forward, down) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
  thigh.quaternion.setFromEuler(angles.set(swing, 0, roll, "ZXY"));
  knee.rotation.x = bend;
  ankle.rotation.set(-swing - bend, 0, -roll);
  const fold = Math.max(0, Math.sin(rig.body.rotation.x - swing));
  for (const layer of [rig.torso, rig.knit, rig.outer, rig.trench, rig.slicker]) layer.morphTargetInfluences![i] = fold;
}

function pedal(rig: AvatarRig, bike: ReturnType<typeof bicycle>, clock: number) {
  const phase = clock * 5.7, stroke = Math.sin(phase);
  for (const wheel of bike.wheels) wheel.rotation.x = phase * 2.7;
  bike.crank.rotation.x = phase;
  rig.pelvis.position.set(0, 0.075, -0.055);
  rig.body.rotation.set(0.15 + 0.009 * Math.sin(phase * 2), 0.021 * stroke, -0.014 * stroke);
  // The fixed-length arms reach the swept-back grips. Counter the shoulder rock.
  rig.leftArm.rotation.set(-1.1 + 0.016 * stroke, 0, -0.026 * stroke);
  rig.rightArm.rotation.set(-1.1 - 0.016 * stroke, 0, -0.026 * stroke);
  for (let i = 0; i < 2; i++) {
    const platform = bike.pedals[i];
    platform.rotation.x = -phase;
    const radius = platform.position.y;
    plant(rig, i, crankY + radius * Math.cos(phase) + 0.118, crankZ + radius * stroke - 0.05);
  }
}

function skate(rig: AvatarRig, clock: number) {
  const phase = clock * 4.8, sway = Math.sin(phase), drive = Math.cos(phase);
  rig.pelvis.position.set(-0.117 * sway, -0.053 + 0.023 * drive * drive, 0);
  rig.body.rotation.set(0.34 + 0.038 * drive * drive, -0.16 * sway, 0.142 * sway);
  rig.leftArm.rotation.set(-0.09 + 0.78 * sway, 0, -0.42 - 0.18 * drive);
  rig.rightArm.rotation.set(-0.09 - 0.78 * sway, 0, 0.42 - 0.18 * drive);
  for (let i = 0; i < 2; i++) {
    const side = sides[i], extension = (1 + side * sway) * 0.5;
    const lift = Math.max(0, -side * drive) ** 2;
    plant(rig, i, skateHeight + 0.134 * lift, 0.115 - 0.32 * extension, side * (0.028 + 0.293 * extension ** 1.45));
    rig.feet[i].rotateY(side * (0.09 + 0.255 * extension));
    rig.feet[i].rotateX(0.21 * lift);
    rig.skis[i].visible = true;
    for (const wheel of rig.skis[i].children) wheel.rotation.x = clock * 106;
  }
}

/** Called after animateWalk, which owns the base pose and resets the gear visibility. */
export function animateRide(rig: AvatarRig, chapter: Chapter, riding: boolean, clock: number): void {
  const kit = kits.get(rig)!;
  const skating = riding && chapter === 4;
  if (kit.skating !== skating) {
    kit.skating = skating;
    showFootwear(kit);
    // Walk sets only ankle pitch; clear the skate's extra yaw and roll on dismount.
    if (!skating) for (const foot of rig.feet) foot.rotation.set(foot.rotation.x, 0, 0);
  }
  if (kit.bike) kit.bike.group.visible = riding && chapter === 6;
  if (!riding || chapter === 5) return;
  rig.pelvis.rotation.set(0, 0, 0);
  rig.scarf.rotation.set(0.7 + 0.05 * Math.sin(clock * 9), 0, 0.1 * Math.cos(clock * 6));
  rig.braid.rotation.set(0.31, 0, 0.104 * Math.sin(clock * 5));
  if (skating) skate(rig, clock);
  else if (kit.bike) pedal(rig, kit.bike, clock);
}
