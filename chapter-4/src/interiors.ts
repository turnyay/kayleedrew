import * as THREE from "three";
import { City, limestone, red, steel, timber } from "./build";

export function condo(c: City) {
  const { box, block, solid, sign, pick } = c;
  const chalk = 0xf2e8d9,
    oak = 0xc9996c,
    teal = 0x27656a,
    blue = 0x264159;
  // CityPlace podium and stepped residential towers; the south townhouse is
  // a split-level loft. The complete run of stairs occupies its own footprint.
  for (const side of [-1, 1]) {
    const x = side * 79;
    block(x, -70, 130, 108);
    box(x, 0, -70, 130, 12, 108, 0xb29580, 0, "wall");
    box(x, 12, -70, 132, 0.75, 109, limestone);
    box(x, 12.75, -89, 59, side > 0 ? 123 : 151, 49, 0x73959d, 0, "wall");
    for (let j = 0; j < (side > 0 ? 37 : 45); j++) {
      box(x, 14 + j * 3.33, -89, 61, 0.28, 52, 0xe7e7e1);
      box(x, 14.28 + j * 3.33, -63.1, 60, 1, 0.16, 0x698b9a);
    }
    for (let j = -5; j <= 5; j++) {
      box(x + j * 11, 0, -15.9, 9.8, 4.7, 0.4, 0x24414c);
      box(x + j * 11, 4.7, -15, 10, 0.38, 2.1, j % 2 ? teal : steel);
    }
    box(side * 13, 0, -29, 2, 8, 30, 0x89746b);
    block(side * 13, -29, 2, 30);
  }
  block(0, -201, 286, 128);
  box(0, 0, -201, 286, 18, 128, 0x8c9a9f, 0, "wall");
  for (const x of [-108, 0, 108]) box(x, 18, -213, 49, 110 + x * 0.4, 47, 0x537683, 0, "wall");
  box(0, 7.7, -29, 28, 5, 30, limestone, 0, "wall");
  box(0, 7.42, -29, 24, 0.28, 30, chalk);
  box(0, 4.85, -13.2, 25, 0.31, 2.2, steel);
  sign("FORT YORK   •   86", 0, 4.52, -13.55, 5, 0.74);
  solid(0, 0, -44, 24, 7.6, 0.26, chalk);
  for (const side of [-1, 1]) {
    const x = side * 6.8;
    block(x, -14, 10.4, 0.23);
    box(x, 0, -14, 10.4, 0.48, 0.24, steel);
    box(x, 0.48, -14, 10.4, 4.3, 0.1, 0xaed6dd, 0, "glass");
    box(x, 4.8, -14, 10.4, 2.62, 0.21, limestone);
    for (let i = 0; i <= 5; i++) box(side * (1.6 + i * 2.08), 0, -14, 0.095, 4.9, 0.23, steel);
  }
  box(0, 3.4, -14, 3.2, 4.05, 0.26, blue);
  sign("CITYPLACE   •   EXIT", 0, 3.72, -14.15, 2.7, 0.42, Math.PI);
  for (let i = 0; i < 48; i++) {
    const col = pick([0xb98356, 0xc09266, 0xc69562, 0xc9986d, 0xbd8b62]);
    box(-11.75 + i * 0.5, 0, -22, 0.495, 0.024, 16, col);
    box(-11.75 + i * 0.5, 3.6, -37, 0.495, 0.024, 14, col);
  }
  solid(-2, 0, -30, 20, 3.6, 0.28, teal);
  box(-2, 3.6, -30, 20, 1.08, 0.075, 0x9fb8be, 0, "glass");
  box(-2, 4.68, -30, 20, 0.095, 0.16, timber);
  for (let i = -12; i <= 8; i += 2) box(i, 3.58, -30, 0.065, 1.1, 0.065, steel);
  block(8, -27, 0.23, 6);
  for (let i = 0; i < 20; i++) {
    const h = (i + 1) * 0.18,
      z = -24.15 - i * 0.3;
    box(10, 0, z, 4, h, 0.3, oak);
    box(10, h - 0.035, z + 0.133, 4, 0.035, 0.055, limestone);
    box(8, 0, z, 0.12, h + 1, 0.3, 0x375762);
    box(8, h + 1, z, 0.18, 0.07, 0.3, oak);
  }
  sign("BEDROOMS   ↑", 10, 5.86, -35.33, 2.7, 0.46);
  // Individual woven rugs, bed frames, pillows, reading lamps and art.
  for (let i = 0; i < 3; i++) {
    const x = i * 8 - 8,
      fabric = [teal, 0xa64e45, 0x476092][i];
    if (i) solid(x - 4, 3.6, -39.75, 0.2, 3.85, 8.5, chalk);
    for (const side of [-1, 1]) {
      solid(x + side * 2.6, 3.6, -35.5, 2.8, 3.85, 0.18, chalk);
      box(x + side * 1.22, 3.6, -35.5, 0.11, 2.88, 0.28, timber);
    }
    box(x, 6.48, -35.5, 2.5, 0.97, 0.19, chalk);
    box(x, 3.63, -39.55, 5.9, 0.02, 5.1, fabric);
    for (const t of [-1, 1]) box(x, 3.65, -39.55 + t * 2.07, 5.9, 0.01, 0.127, limestone);
    solid(x - 2, 3.66, -42, 2.25, 0.42, 3, timber);
    box(x - 2, 4.08, -42, 2.21, 0.24, 3, chalk);
    box(x - 2, 4.3, -41.5, 2.24, 0.1, 2.04, fabric);
    box(x - 2, 3.65, -43.61, 2.36, 1.32, 0.15, blue);
    for (const t of [-1, 1]) box(x - 2 + t * 0.54, 4.32, -43, 0.92, 0.19, 0.58, chalk);
    solid(x, 3.65, -43, 0.91, 0.7, 0.9, oak);
    box(x, 4.35, -43, 0.09, 0.46, 0.09, steel);
    box(x, 4.76, -43, 0.45, 0.29, 0.45, 0xffd498, 0, "light");
    solid(x + 3.36, 3.64, -41, 1, 2.7, 4, oak);
    for (let j = 0; j < 4; j++) box(x + 2.84, 3.7, -42.5 + j, 0.065, 2.54, 0.94, chalk);
    box(x - 2, 5.36, -43.84, 2.7, 1.46, 0.09, steel);
    box(x - 2, 5.46, -43.78, 2.48, 1.26, 0.06, fabric);
    box(x - 2, 5.8, -43.74, 0.54, 0.54, 0.05, 0xf5c65a);
    box(x, 7.29, -39, 2.3, 0.09, 0.68, 0xffe6ba, 0, "light");
  }
  // Lounge, kitchen, breakfast island, built-in library.
  box(-4, 0.03, -21, 7.4, 0.025, 6.8, blue);
  for (let i = 0; i < 7; i++) box(-7 + i, 0.056, -21, 0.09, 0.012, 6.52, 0x9ababd);
  solid(-7.3, 0.06, -21, 1.48, 0.52, 5.2, teal);
  box(-7.94, 0.53, -21, 0.26, 0.71, 5.2, teal);
  for (let i = 0; i < 4; i++) {
    box(-7.2, 0.59, -22.9 + i * 1.26, 1.13, 0.16, 1.17, 0x427e80);
    box(-7.61, 0.75, -22.9 + i * 1.26, 0.38, 0.55, 0.77, i % 2 ? 0xd9894c : chalk);
  }
  solid(-4.3, 0.06, -19, 0.17, 0.49, 0.17, steel);
  box(-4.3, 0.55, -19, 2.4, 0.13, 1.2, oak);
  block(-4.3, -19, 2.4, 1.2, false);
  box(-4.3, 0.68, -19, 0.6, 0.06, 0.39, red);
  for (let i = 0; i < 8; i++) {
    box(-10.8 + i * 1.31, 0, -29, 1.28, 1.06, 1.32, blue);
    box(-10.8 + i * 1.31, 2.05, -29.47, 1.27, 1.21, 0.69, oak);
    box(-10.8 + i * 1.31, 2.13, -29.09, 0.46, 0.048, 0.055, steel);
  }
  solid(-6.2, 1.06, -29, 10.72, 0.11, 1.52, chalk);
  box(-7, 1.17, -29, 1.5, 0.03, 0.95, steel);
  solid(-4, 0, -26, 5.7, 1.07, 1.63, timber);
  box(-4, 1.07, -26, 6.1, 0.12, 1.9, chalk);
  for (const x of [-6, -4, -2]) {
    solid(x, 0, -24.44, 0.64, 0.76, 0.64, blue);
    box(x, 3.12, -26, 0.68, 0.39, 0.68, 0xffdb97, 0, "light");
    box(x, 3.51, -26, 0.035, 3.94, 0.035, steel);
  }
  solid(4, 0, -29.35, 6, 0.48, 0.93, oak);
  box(4, 1, -29.7, 4.96, 2.12, 0.09, 0x13222f);
  box(4, 1.1, -29.63, 4.75, 1.91, 0.08, 0x294d61);
  for (let i = 0; i < 23; i++) {
    const h = 0.2 + c.random() * 1.41;
    box(1.8 + i * 0.2, 1.11, -29.57, 0.18, h, 0.05, pick([blue, teal, 0xaa6946, 0xe1bc71]));
  }
  solid(11.38, 0, -18, 1.04, 3.2, 5.56, timber);
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 29; i++)
      box(
        10.8,
        0.13 + j * 0.62,
        -20.55 + i * 0.18,
        0.33,
        0.3 + c.random() * 0.23,
        0.165,
        pick([teal, blue, red, chalk, 0xc38c47]),
      );
  for (const [x, z] of [
    [-10, -16],
    [8, -16],
    [-10, -32],
    [6, -28],
  ]) {
    const y = z === -32 ? 3.63 : 0.03;
    solid(x, y, z, 0.74, 0.76, 0.74, chalk);
    for (let i = 0; i < 6; i++)
      box(x + Math.sin(i) * 0.34, y + 0.67, z + Math.cos(i) * 0.34, 0.65, 0.68 + c.random(), 0.74, 0x3d764d, i, "leaf");
  }
}

export function tower(c: City) {
  const { box, solid, block, sign } = c;
  const concrete = 0xc6c5c0,
    window = 0x305368;
  const drum = (y: number, h: number, top: number, bottom: number, color: number) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(top, bottom, h, 64),
      new THREE.MeshLambertMaterial({ color }),
    );
    mesh.position.set(670, y + h / 2, -140);
    c.land.group.add(mesh);
  };
  drum(0, 331, 6.6, 13.7, concrete);
  // Three tapered radial fins and recessed lift tracks up the concrete shaft.
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * (1 + 2 * i)) / 3;
    const x = Math.sin(a),
      z = Math.cos(a);
    box(670 + x * 12, 0, -140 + z * 12, 7.6, 332, 4.8, limestone, a - Math.PI / 2, "box", 0.033);
    box(670 + x * 12, 0, -140 + z * 12, 7.83, 332, 1.98, window, a - Math.PI / 2, "box", 0.033);
  }
  drum(329, 9, 24, 8, concrete);
  drum(338, 1, 26, 24, limestone);
  drum(339, 5, 22.6, 26, window);
  drum(344, 1.98, 20, 22.6, limestone);
  drum(351, 2, 23.5, 20, limestone);
  drum(353, 5, 21, 23.5, window);
  drum(358, 3, 14, 21, concrete);
  drum(361, 82, 3.6, 7, concrete);
  drum(443, 4, 8.4, 3.6, limestone);
  drum(447, 3.3, 8.4, 8.4, window);
  drum(450.3, 2.7, 4.8, 8.6, limestone);
  drum(453, 24, 2.65, 4.8, concrete);
  for (let i = 0; i < 10; i++) {
    const d = 5.2 - i * 0.4;
    box(670, 477 + i * 7.63, -140, d, 7.64, d, i % 2 ? red : limestone, 0, "pole");
  }
  for (const y of [337.9, 344.4, 351.2, 358.3, 447, 553.3]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(y > 500 ? 0.96 : y > 400 ? 8.46 : y < 340 ? 24 : 21, 0.41, 6, 64),
      new THREE.MeshBasicMaterial({ color: y === 344.4 ? 0x73dbee : 0xff414c }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(670, y, -140);
    c.land.group.add(ring);
  }
  solid(670, 346, -140, 11, 5, 11, steel);
  box(670, 346, -140, 40, 0.025, 40, 0xc8b79f, 0, "round");
  for (let i = 0; i < 64; i++) {
    if (i === 0 || i === 1 || i === 63) continue;
    const a = (i * Math.PI) / 32,
      x = 670 + 19.7 * Math.sin(a),
      z = -140 + 19.7 * Math.cos(a);
    block(x, z, 2.08, 2.08);
    box(x, 346, z, 2.03, 0.43, 0.31, steel, a);
    box(x, 346.43, z, 2, 4.57, 0.055, 0x9ac9e2, a, "glass");
    box(x, 347, z, 2, 0.075, 0.14, limestone, a);
    box(x, 346, z, 0.09, 5, 0.18, steel, a);
    box(x, 350.84, z, 2, 0.13, 0.84, 0xffeacf, a, "light");
    if (i % 4 === 0) {
      const px = 670 + 13 * Math.sin(a),
        pz = -140 + 13 * Math.cos(a);
      box(px, 346.03, pz, 0.066, 0.008, 12, steel, a);
    }
  }
  for (const side of [-1, 1]) {
    block(670 + side * 2.6, -119, 0.65, 9);
    for (const y of [0, 346]) {
      box(670 + side * 2.6, y, -119, 0.65, 5, 9, steel);
      box(670 + side * 2.23, y, -119, 0.07, 4.4, 8.5, 0xd8b378);
      box(670 + side * 2.03, y, -119, 0.11, 4.4, 0.14, 0xffecaa, 0, "light");
    }
  }
  box(670, 4.4, -119, 5.31, 0.6, 9, steel);
  box(670, 350.4, -119, 5.31, 0.6, 9, steel);
  sign("↑   LOOKOUT   346 m", 670, 4.67, -114.43, 5.16, 0.85);
  sign("↓   PLAZA   /   EXIT", 670, 350.57, -123.58, 5.16, 0.85, Math.PI);
  sign("TORONTO    •    346 m", 670, 348.4, -134.45, 7, 1.1);
  sign("LAKE ONTARIO", 670, 348.4, -145.55, 6, 1, Math.PI);
}
