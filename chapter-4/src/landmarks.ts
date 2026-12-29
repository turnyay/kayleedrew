import * as THREE from "three";
import { City, limestone, red, steel, timber } from "./build";
import { columns, shore } from "./layout";
import type { Rect } from "./streets";

const brick = 0x9b5642,
  gold = 0xe2ab50,
  white = 0xeeeae0,
  glass = 0x3d6979;
export const landmarks: Rect[] = [
  [0, -29, 24, 30],
  [-79, -70, 130, 108],
  [79, -70, 130, 108],
  [0, -201, 286, 128],
  [285, -713, 193, 88],
  [459, -679, 109, 166],
  [942, -318, 193, 76],
  [1175, -318, 189, 76],
  [1175, 116, 184, 156],
  [1985, -479, 240, 133],
  [735, 364, 114, 98],
  [613, 365, 82, 96],
  [1170, -1710, 140, 98],
  [680, 178, 214, 57],
  [-978, -181, 122, 27],
  [-657, -174, 130, 29],
];

function parks(c: City) {
  const { box, block, solid, bench, sign, tree } = c;
  // CityPlace: double gates, split-rail dog run, weave poles and agility hoops.
  box(0, 0.036, 119, 5, 0.023, 211, 0xd6c8aa);
  box(-13, 0.04, 55, 52, 0.026, 54, 0xc7af84);
  for (const x of [-40, 14]) {
    for (const z of [28, 82]) {
      const length = x < 0 ? 37 : 11;
      const centre = x + ((x < 0 ? 1 : -1) * length) / 2;
      block(centre, z, length, 0.09, false);
      for (const h of [0.17, 0.57, 1.08]) box(centre, h, z, length, 0.09, 0.09, steel);
    }
    block(x, 55, 0.1, 54, false);
    for (const h of [0.17, 0.57, 1.08]) box(x, h, 55, 0.1, 0.09, 54, steel);
    for (let i = 0; i < 19; i++) {
      box(x, 0.08, 28 + i * 3, 0.18, 1.21, 0.18, limestone);
      if (x < 0)
        for (const z of [28, 82]) if (Math.abs(-40 + i * 3) > 3) box(-40 + i * 3, 0.08, z, 0.18, 1.21, 0.18, limestone);
    }
  }
  sign("CITYPLACE   •   DOG RUN", -7, 1.56, 27.92, 6, 0.86, Math.PI, "#215647");
  // Pickle, with a chest-mounted movie camera and the tag from the first frame.
  block(1.57, 51, 0.48, 0.95, false);
  box(1.57, 0.29, 51, 0.48, 0.46, 0.89, white, 0, "orb");
  box(1.57, 0.53, 50.66, 0.42, 0.45, 0.41, 0xb46b36, 0, "orb");
  box(1.57, 0.6, 50.44, 0.26, 0.21, 0.23, white, 0, "orb");
  box(1.57, 0.72, 50.32, 0.105, 0.077, 0.069, steel);
  for (const s of [-1, 1]) {
    for (const z of [50.72, 51.27]) box(1.57 + s * 0.139, 0.07, z, 0.118, 0.35, 0.128, white);
    box(1.57 + s * 0.155, 0.88, 50.7, 0.137, 0.27, 0.11, 0x533b33, 0, "box", -s * 0.35);
    box(1.57 + s * 0.097, 0.78, 50.472, 0.054, 0.056, 0.055, 0x211d22);
  }
  box(1.57, 0.6, 50.74, 0.44, 0.082, 0.38, red);
  box(1.57, 0.53, 50.51, 0.082, 0.08, 0.025, gold);
  box(1.57, 0.35, 50.54, 0.19, 0.129, 0.15, steel);
  box(1.57, 0.37, 50.45, 0.073, 0.073, 0.03, glass);
  box(1.57, 0.58, 51.37, 0.098, 0.32, 0.096, 0xb46b36, 0, "box", 0.37);
  for (let i = 0; i < 8; i++) {
    solid(-30 + i * 1.9, 0.08, 73, 0.18, 1.06, 0.18, i % 2 ? gold : teal, false);
    box(-30 + i * 1.9, 0.76, 73, 0.2, 0.15, 0.2, white);
  }
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.085, 6, 24),
      new THREE.MeshLambertMaterial({ color: red }),
    );
    ring.position.set(-29, 0.94, 55 + i * 4);
    c.land.group.add(ring);
    solid(-29, 0, 55 + i * 4, 1.74, 0.22, 0.62, teal);
  }
  bench(-16, 32);
  bench(9, 78);
  bench(19, 53);
  for (const x of [44, 76, 108]) for (const z of [48, 118, 176]) tree(x, z, 1.6);
  for (let j = 0; j < 4; j++) box(72, 0.036 + j * 0.01, 146, 85 - j * 6, 0.01, 61 - j * 6, j % 2 ? 0x5f9756 : 0x7da958);
  for (const z of [131, 161]) {
    box(72, 0.082, z, 56, 0.02, 23, 0x498e87);
    box(72, 0.11, z, 56, 0.03, 0.13, white);
    box(72, 0.14, z, 0.08, 0.95, 24, steel);
  }
  // The large red canoe sits above a grass berm, with an open view east.
  box(-290, 0.037, 120, 5, 0.02, 211, 0xdacdb4);
  box(-343, -3, 82, 74, 12, 55, 0x668c43, 0, "orb");
  block(-343, 82, 66, 43, false);
  for (let i = -10; i <= 10; i++) {
    const width = 6.6 * (1 - (i / 11) ** 2),
      y = 5.62 + 0.021 * i * i;
    box(-343 + i * 1.74, y, 82, 1.82, 0.3, width, red);
    for (const side of [-1, 1]) box(-343 + i * 1.74, y, 82 + (side * width) / 2, 1.95, 2, 0.42, red);
    if (i % 4 === 0) box(-343 + i * 1.74, y + 1.84, 82, 1.1, 0.24, width, white);
  }
  for (let i = 0; i < 12; i++) tree(-260 + i * 5, 155 + Math.sin(i) * 5, 1.2);
  box(96, 0.035, -654, 5, 0.02, 144, 0xd6c8ad);
  box(91, 0.038, -625, 110, 0.02, 5, 0xd6c8ad);
  for (const x of [86, 106, 126]) bench(x, -635);
  for (let i = 0; i < 12; i++) tree(-105 + i * 15, -654 + Math.sin(i) * 13, 1.5);
  for (const [x, z, w, d] of landmarks.slice(-2)) {
    block(x, z, w, d);
    box(x, 0, z, w, 6, d, brick, 0, "wall");
    box(x, 6, z, w + 2, 1, d + 2, steel);
    for (let k = 0; k < 9; k++) box(x, 7 + k * 0.46, z, w, 0.47, d - k * 3, steel);
    for (const dx of [-38, 38]) box(x + dx, 7, z, 2, 6, 2, brick);
    sign("FORT YORK   •   1813", x, 3.75, z + d / 2 + 0.1, 18, 2.4);
  }
  for (let i = 0; i < 5; i++) {
    const x = -1020 + i * 17;
    solid(x, 0, -74, 2, 0.91, 2, timber);
    box(x, 0.91, -74, 0.71, 0.77, 4.7, steel);
  }
}

const teal = 0x25605b;
function entertainment(c: City) {
  const { box, solid, block, sign } = c;
  for (const x of [-443, -408, 247, 494]) {
    for (const side of [-1, 1]) {
      solid(x + side * 3, 0, -766, 0.112, 3.05, 0.12, steel);
    }
    block(x, -766, 6, 0.1);
    box(x, 0, -766, 6, 2.85, 0.067, 0x75b6d1, 0, "glass");
    box(x, 3, -767.3, 6.74, 0.29, 3.56, steel);
    box(x, 2.94, -768.99, 6.42, 0.063, 0.11, 0xfff1bc, 0, "light");
    sign("504   •   KING WEST", x, 3.17, -769.11, 5.91, 0.73, Math.PI, "#aa2430");
  }
  for (const [x, z, w, d] of landmarks.slice(4, 6)) {
    block(x, z, w, d);
    box(x, 0, z, w, 22, d, brick, 0, "wall");
    box(x, 22, z, w + 1, 1, d + 1, limestone);
    box(x, 23, z, w * 0.6, 34, d * 0.74, steel, 0, "wall");
  }
  box(285, 0, -758, 173, 9, 2, 0x423033);
  for (let i = 0; i < 24; i++) {
    box(204 + i * 7, 0, -759.2, 4.7, 5, 0.4, glass);
    box(204 + i * 7, 0, -759.5, 0.13, 5, 0.26, gold);
  }
  box(280, 5.1, -764, 80, 1.31, 13, red);
  box(280, 6.41, -764, 80, 0.39, 13, gold);
  for (let i = 0; i < 100; i++) box(240 + i * 0.8, 5.52, -770.59, 0.27, 0.27, 0.16, 0xffdf85, 0, "light");
  sign("M A R Q U E E    •    T H E A T R E", 280, 9, -759.2, 48, 4.1, Math.PI, "#771b30");
  sign("TONIGHT     /     HARBOUR LIGHTS", 280, 5.96, -770.69, 28, 1.32, Math.PI, "#261925");

  // Rogers Centre: oval concrete drums, exposed ribs, ramps and a segmented dome.
  for (let k = -11; k <= 11; k++) {
    const z = -141 + k * 10;
    block(350, z, 294 * Math.sqrt(1 - (k / 12) ** 2), 10.1);
  }
  box(350, 0, -141, 294, 38, 230, 0xacaead, 0, "round");
  for (let j = 0; j < 4; j++) {
    box(350, 6 + j * 8, -141, 295, 5, 231, glass, 0, "round");
    box(350, 11 + j * 8, -141, 299, 1, 234, white, 0, "round");
  }
  box(350, 7, -141, 298, 95, 233, 0xe0e2e1, 0, "orb");
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32;
    box(350 + 147 * Math.sin(a), 0, -141 + 115 * Math.cos(a), 2.6, 39, 3, limestone, a);
  }
  for (let i = -3; i <= 3; i++) {
    const t = i * 0.24;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.009, 5, 36, Math.PI),
      new THREE.MeshLambertMaterial({ color: 0xb0bcc0 }),
    );
    arch.scale.set(149 * Math.sqrt(1 - t * t), 48 * Math.sqrt(1 - t * t), 125);
    arch.position.set(350, 54.5, -141 + t * 116.5);
    c.land.group.add(arch);
  }
  box(350, 7, -24, 83, 11, 6, steel);
  sign("ROGERS  CENTRE", 350, 12.5, -20.94, 78, 10, 0, "#a11f2f");
  for (const x of [316, 333, 350, 367, 384]) {
    box(x, 0, -23, 11, 6, 0.32, 0x224e67);
    box(x, 5.85, -22, 12, 0.49, 3, red);
  }
  // Roundhouse brick sheds, turntable, radial tracks and preserved engine.
  solid(680, 0, 178, 214, 9, 57, brick);
  box(680, 9, 178, 216, 1, 59, steel);
  for (let i = -7; i <= 7; i++) {
    box(680 + i * 14, 0, 149, 10, 7, 1.3, teal);
    box(680 + i * 14, 4.6, 148.2, 9, 1.6, 0.44, glass);
    for (const side of [-1, 1]) box(680 + i * 9 + side * 0.73, 0.052, 128, 0.12, 0.06, 45, steel, i * 0.152);
  }
  sign("ROUNDHOUSE   •   1929", 680, 9.7, 148.44, 40, 4, Math.PI);
  box(680, 0.034, 105, 39, 0.04, 39, 0x736a60, 0, "round");
  box(680, 0.08, 105, 37, 0.05, 5, steel);
  box(679, 0.15, 105, 22, 1.56, 3.4, 0x141e25);
  box(679, 1.7, 105, 17, 2.53, 2.96, steel);
  solid(688, 0.25, 105, 5, 5, 3.61, teal);
  block(679, 105, 22, 3.6);
  box(673, 4, 105, 1.47, 2.1, 1.47, 0x202329, 0, "pole");
  for (let i = 0; i < 6; i++) box(671 + i * 2.9, 0.1, 105, 2, 1.84, 3.79, red);
  box(680, 0.037, 75, 246, 0.023, 5, 0xe5c9a5);
  for (const x of [630, 670]) box(x, 0.04, 45, 4, 0.025, 65, 0xe5c9a5);
  for (const x of [622, 710]) c.bench(x, 81);

  // Exhibition hall and aquarium frame the view from the lift doors.
  solid(592, 0, -122, 64, 12, 113, glass);
  box(592, 12, -122, 66, 3, 118, limestone);
  sign("AQUARIUM", 592, 8, -65.35, 32, 5);
  solid(765, 0, -178, 70, 26, 164, limestone);
  box(765, 8, -178, 71, 11, 165, glass, 0, "wall");
  box(670, 0.02, -82, 14, 0.023, 137, 0xd8c7a6);
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = 670 + side * 12,
        z = -99 + i * 12;
      c.tree(x, z, 0.81);
      c.bench(x - side * 3, z);
    }
}

function civic(c: City) {
  const { box, solid, sign } = c;
  for (const [x, z, w, d] of landmarks.slice(6, 8)) {
    solid(x, 0, z, w, 28, d, limestone);
    box(x, 5, z - 38, 177, 17, 1, steel);
    box(x, 24, z - 40, 181, 4, 7, limestone);
    for (let i = -10; i <= 10; i++) box(x + i * 8.36, 0, z - 41, 3.67, 24, 3.67, limestone, 0, "pole");
    sign("U N I O N    S T A T I O N", x, 25.91, z - 43.64, 41, 3, Math.PI);
  }
  solid(1175, 0, 116, 184, 35, 156, steel);
  box(1175, 35, 116, 187, 4, 159, limestone);
  box(1175, 12, 116, 185, 18, 157, glass, 0, "wall");
  sign("ARENA", 1175, 29, 37, 38, 8, Math.PI, "#af2537");
  solid(1985, 0, -479, 240, 15, 133, brick);
  for (let j = -2; j <= 2; j++) box(1985 + j * 48, 8, -479, 47, 25, 135, 0x67827e, 0, "orb");
  sign("ST. LAWRENCE MARKET", 1985, 8, -412, 55, 6, 0, "#356449");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.23,
        x = 1170 + side * (38 + 34 * Math.cos(a)),
        z = -1710 + 66 * Math.sin(a);
      const h = side > 0 ? 98 : 77;
      box(x, 0, z, 26, h, 19, 0xd2d2ca, side * a * 0.68, "wall");
      c.block(x, z, 26, 19);
    }
  }
  box(1170, 0, -1710, 89, 32, 89, limestone, 0, "orb");
  c.block(1170, -1710, 85, 85);
  box(1170, 0.03, -1588, 154, 0.055, 49, 0x45899a);
  for (const z of [-1602, -1588, -1574]) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.022, 6, 36, Math.PI),
      new THREE.MeshLambertMaterial({ color: white }),
    );
    arc.scale.set(76, 17, 56);
    arc.position.set(1170, 0, z);
    c.land.group.add(arc);
  }
  sign("T O R O N T O", 1170, 2.35, -1561, 37, 4.7, 0, "#15567f");
}

function lake(c: City) {
  const { box, solid, sign, tree, bench } = c;
  const clock = { value: 0 };
  const water = new THREE.MeshPhongMaterial({ color: 0x287693, shininess: 46, specular: 0x96ced4 });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.t = clock;
    shader.fragmentShader =
      "uniform float t;\n" +
      shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `
      #include <normal_fragment_begin>
      vec3 p = -(vViewPosition * mat3(viewMatrix));
      float a = sin(p.z*2.8 + sin(p.x*.52+t) + t*1.6);
      float b = cos(p.z*1.37 + p.x*.28 + t*.7);
      normal = normalize(normal + mat3(viewMatrix)*vec3(b*.1,0.,(a+b)*.19));
      diffuseColor.rgb += .08 * pow(abs(a*b),8.);
    `,
      );
  };
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(11000, 5400), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -0.78, 3200);
  c.land.group.add(surface);
  box(0, 0.01, 492, 4400, 0.046, 17, timber);
  for (const [i, [x, z]] of shore.entries()) {
    const east = shore[i + 1]?.[0] ?? 2200;
    box((x + east) / 2, -2, (z + 505) / 2, east - x, 2, z - 505, 0x837767);
    box((x + east) / 2, 0, z - 0.3, east - x, 0.22, 0.7, limestone);
    for (let j = x + 7; j < east; j += 18) {
      box(j, 0, z - 2, 0.7, 0.77, 0.7, steel, 0, "pole");
      box(j, 0.74, z - 2, 0.88, 0.19, 0.88, gold, 0, "pole");
    }
  }
  for (let x = -2180; x < 2180; x += 8) box(x, 0.056, 492, 0.055, 0.01, 17, 0x674835);
  for (let i = 0; i < 100; i++) {
    const x = -2160 + i * 43;
    if (Math.abs(x - 730) < 8 || Math.abs(x - 1430) < 8 || columns.some((lane) => Math.abs(x - lane) < 5)) continue;
    tree(x, 478, 1.14);
    bench(x, 506);
  }
  for (const [x, z, w, d] of landmarks.slice(10, 12)) {
    solid(x, 0, z, w, 12, d, brick);
    box(x, 12, z, w + 1, 1, d + 1, steel);
    box(x, 3, z, w + 0.5, 6, d + 0.5, glass, 0, "wall");
  }
  sign("HARBOURFRONT CENTRE", 735, 9, 413.1, 55, 5);
  for (let j = 0; j < 8; j++) {
    const x = 668 + j * 17;
    box(x, 0, 472, 0.33, 6, 0.33, steel);
    c.block(x, 472, 0.33, 0.33);
    box(x, 5.93, 472, 16.8, 0.38, 13, j % 2 ? limestone : white);
    box(x, 5.73, 478, 16, 0.12, 0.13, 0xffdb8b, 0, "light");
  }
  solid(780, 0, 519, 28, 12, 1.1, steel);
  box(780, 1, 518.38, 26, 10, 0.16, white);
  for (const x of [1408, 1452]) solid(x, 0, 547, 28, 6.5, 29, teal);
  box(1430, 6.5, 547, 88, 0.76, 33, limestone);
  sign("TORONTO ISLAND FERRIES", 1430, 7.16, 530, 41, 4, Math.PI);
  for (let i = 0; i < 17; i++) {
    const x = -427 + i * 14;
    if (Math.abs(x + 320) < 7) continue;
    box(x, 0.03, 365, 9, 0.41, 71 + Math.sin(i) * 26, i % 2 ? 0x638346 : 0x98aa52);
    if (i % 2) tree(x, 329 + Math.sin(i) * 15);
  }
  // Island treeline, airport runway, moored yachts and a double-ended ferry.
  for (let i = 0; i < 10; i++) {
    const x = -2260 + i * 500,
      z = 1770 + Math.sin(i) * 256;
    box(x, -12, z, 850, 32, 764, 0x678853, 0, "orb");
    for (let j = 0; j < 48; j++)
      box(x + c.random() * 540, 6, z - 180 + c.random() * 134, 27, 13 + c.random() * 17, 27, 0x385f46, j, "leaf");
  }
  box(-1270, 0, 1320, 1600, 3, 334, 0x83935d);
  box(-1270, 3, 1196, 1540, 0.035, 44, steel);
  for (let i = 0; i < 42; i++) box(-2000 + i * 36, 3.04, 1196, 18, 0.075, 1, white);
  for (let i = 0; i < 39; i++) {
    const x = -2100 + i * 111,
      z = 741 + c.random() * 299;
    box(x, -1, z, 4.6, 2.6, 13, white, 0, "orb");
    box(x, 0.32, z, 0.16, 13, 0.16, steel);
    for (let j = 0; j < 11; j++) box(x + 0.18, 1 + j, z + 2 - j * 0.17, 0.09, 1, 4.1 - j * 0.36, white);
  }
  box(1430, -1, 683, 19, 3.2, 56, teal);
  for (const y of [2, 6]) {
    box(1430, y, 683, 17, 3.55, 48, white, 0, "wall");
    box(1430, y + 3.55, 683, 19, 0.45, 56, white);
  }
  box(1430, 10, 683, 8, 3, 14, teal);
  return (time: number) => {
    clock.value = time;
  };
}

export function districts(c: City) {
  parks(c);
  entertainment(c);
  civic(c);
  return lake(c);
}
