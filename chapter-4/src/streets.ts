import { City, limestone, red, steel } from "./build";
import { columns, passages, roads, rows } from "./layout";

export type Rect = [number, number, number, number]; // centre x,z; width,depth
const glass = [0x546f7d, 0x819598, 0x597985, 0xb5c4ca, 0x84a5a3, 0xd6d5c9, 0x52616a];
const brick = [0x9e5c46, 0xa57764, 0xc78560, 0x8a5044, 0xedd0a1, 0xba9e85];
const cars = [0xe9e9df, 0x21354a, 0x516678, 0xeca226, 0x811e26, 0xc2c8ce, 0x303134];
const shops = ["STILL LIFE", "WEST END COFFEE", "MARKET", "BLOOM", "PHARMACY", "PAPER & INK", "VÉLO", "NOODLES"];
const custom = new Set([
  "10:1",
  "13:6",
  "6:5",
  "7:5",
  "3:7",
  "4:7",
  "6:7",
  "7:7",
  "8:7",
  "9:7",
  "10:7",
  "5:8",
  "6:8",
  "8:8",
  "10:8",
  "5:9",
  "8:9",
]);
export const parks: Rect[] = [
  [-1290, -1655, 300, 320],
  [-646, -1350, 268, 238],
  [0, -680, 288, 166],
  [-800, -140, 590, 242],
  [-320, 120, 286, 210],
  [0, 120, 286, 210],
  [680, 120, 245, 210],
  [-320, 360, 282, 129],
];
const vacant = new Set(["2:1", "4:2"]);

// Static plans also feed the atlas; inspecting it consumes no scene randomness.
export const lots: Rect[] = [];
for (let i = 0; i < columns.length - 1; i++) {
  for (let j = 0; j < rows.length - 1; j++) {
    const id = `${i}:${j}`;
    if (custom.has(id) || vacant.has(id)) continue;
    const west = columns[i] + 16,
      east = columns[i + 1] - 16;
    const north = j === 7 ? -273 : j === 9 ? 310 : rows[j] + 16,
      south = rows[j + 1] - 16;
    const nx = Math.ceil((east - west) / (j === 4 || j === 5 ? 52 : 78)),
      nz = Math.ceil((south - north) / 92);
    const w = (east - west) / nx,
      d = (south - north) / nz;
    for (let u = 0; u < nx; u++)
      for (let v = 0; v < nz; v++) {
        if (u > 0 && u < nx - 1 && v > 0 && v < nz - 1 && (i + j) % 3 === 0) continue;
        lots.push([west + (u + 0.5) * w, north + (v + 0.5) * d, w - 5, d - 8]);
      }
  }
}

function buildings(c: City) {
  const { box, random, pick, block, sign } = c;
  for (const [x, z, w, d] of lots) {
    const core = Math.exp(-(((x - 1140) / 650) ** 2 + ((z + 690) / 650) ** 2));
    const condo = z > -290 && x > -580 && x < 1600;
    const low = random() > 0.14 + 0.64 * core + (condo ? 0.29 : 0);
    const h = low
      ? 10 + Math.floor(random() * 5) * 3
      : Math.floor(32 + random() * (52 + core * 180 + (condo ? 72 : 0)));
    const podium = low ? h : 11 + Math.floor(random() * 3) * 3;
    const color = pick(low ? brick : glass);
    block(x, z, w, d);
    box(x, 0, z, w, podium, d, low ? color : pick(brick), 0, "wall");
    box(x, podium, z, w + 0.8, 0.75, d + 0.8, limestone);
    if (!low) {
      const a = Math.min(50, w * (0.59 + 0.3 * random())),
        b = Math.min(51, d * (0.65 + 0.26 * random()));
      box(x, podium + 0.75, z, a, h - podium, b, color, 0, "wall");
      box(x, h + 0.75, z, a + 0.8, 1.1, b + 0.8, steel);
      box(x, h + 1.85, z, a * 0.64, 4, b * 0.62, color);
      if (random() > 0.5) {
        for (const v of [-1, 1]) box(x + v * a * 0.41, podium, z, 1.5, h - podium, b + 0.5, limestone);
      } else {
        for (let y = podium + 8; y < h; y += 12) box(x, y, z, a + 1, 0.56, b + 1, limestone);
      }
      if (h > 120) {
        box(x, h + 5, z, 0.48, 12, 0.48, steel);
        box(x, h + 17, z, 0.84, 0.84, 0.84, red, 0, "light");
      }
    }
    box(x - w * 0.26, podium + 0.75, z + d * 0.32, 6, 1.6, 3.6, 0x96a1a3);
    // Recessed shopfronts, piers and projecting canopies facing the principal streets.
    for (const side of [-1, 1]) {
      const front = z + (side * d) / 2;
      if (!rows.some((r) => Math.abs(r - front) < 23) || x < -1200 || x > 1800 || z < -1250) continue;
      const accent = pick([0x234b49, 0x853844, 0x234463, 0xa76131, 0x303643]);
      box(x, 0, front + side * 0.1, w, 4, 0.3, 0x243d47);
      for (let xx = x - w / 2 + 0.5; xx < x + w / 2; xx += 5.6)
        box(xx, 0, front + side * 0.35, 0.42, 4, 0.6, limestone);
      box(x, 3.65, front + side * 0.97, w, 0.63, 1.9, accent);
      box(x, 3.54, front + side * 1.85, w, 0.1, 0.09, 0xffda8c, 0, "light");
      if (Math.abs(Math.abs(front + 780) - 20) < 6 || (Math.abs(front) < 25 && Math.abs(x) < 820)) {
        sign(
          shops[Math.floor(random() * shops.length)],
          x,
          4.86,
          front + side * 0.42,
          10,
          1.45,
          side < 0 ? Math.PI : 0,
          "#3a3132",
        );
      }
    }
  }
}

// Keep trees, street furniture and parked vehicles out of the authored spurs.
function reserved(x: number, z: number, pad: number) {
  return passages.some(
    ([a, b]) =>
      x >= Math.min(a.x, b.x) - pad &&
      x <= Math.max(a.x, b.x) + pad &&
      z >= Math.min(a.z, b.z) - pad &&
      z <= Math.max(a.z, b.z) + pad,
  );
}

function transport(c: City, x: number, z: number, tram = false) {
  const { box, block, pick } = c;
  const w = tram ? 24 : 4.45,
    d = tram ? 2.65 : 1.91;
  const paint = tram ? red : pick(cars);
  block(x, z, w, d, tram);
  box(x, 0.2, z, w, 0.78, d, paint);
  box(x, 0.95, z, w * (tram ? 0.99 : 0.66), tram ? 1.66 : 0.6, d * 0.92, 0x243745);
  box(x, tram ? 2.61 : 1.55, z, w * (tram ? 1 : 0.6), 0.13, d * 0.94, tram ? limestone : paint);
  for (const s of [-1, 1]) {
    box(x + s * w * 0.32, 0.09, z, 0.65, 0.57, d + 0.08, 0x182027);
    box(x + w * 0.5, 0.57, z + s * d * 0.31, 0.09, 0.23, 0.43, 0xffe4b6, 0, "light");
    box(x - w * 0.5, 0.57, z + s * d * 0.31, 0.09, 0.22, 0.43, 0xd11e2e);
  }
  if (tram) {
    for (let i = -10; i <= 10; i += 2) box(x + i, 0.92, z, 0.17, 1.69, d, limestone);
    for (const i of [-7, 0, 7]) box(x + i, 0.15, z, 1.48, 2.53, d + 0.04, steel);
    box(x, 2.74, z, 18, 0.36, 1.85, 0x777d80);
    box(x, 2.9, z, 0.12, 3, 0.14, steel, 0, "box", -0.44);
    c.sign("504   KING", x + w * 0.5 + 0.02, 2.2, z, 2.1, 0.46, Math.PI / 2, "#261f1d");
  } else box(x, 0.9, z, 0.13, 0.69, d * 0.94, paint);
}

function streetscape(c: City) {
  const { box, tree, block, sign, random } = c;
  for (const vertical of [false, true]) {
    const crossing = vertical ? rows : columns;
    for (const r of vertical ? columns : rows) {
      const segment = (t: number, side: number, width: number, depth: number, y: number, h: number, color: number) =>
        vertical ? box(r + side, y, t, depth, h, width, color) : box(t, y, r + side, width, h, depth, color);
      const start = crossing[0] - 26,
        end = crossing[crossing.length - 1] + 26;
      const mid = (start + end) / 2,
        length = end - start;
      segment(mid, 0, length, 17, vertical ? 0.011 : 0.002, 0.009, 0x4d5158);
      for (const side of [-1, 1]) {
        segment(mid, side * 0.15, length, 0.095, 0.022, 0.005, 0xd7af58);
        if (vertical ? r === 160 : r === -780 || r === 440) {
          for (const k of [-0.72, 0.72]) segment(mid, side * 2.3 + k, length, 0.095, 0.028, 0.008, 0xa3abb1);
          segment(mid, side * 2.3, length, 0.055, 5.53, 0.055, steel);
        }
      }
      for (let i = 1; i < crossing.length; i++) {
        const a = crossing[i - 1],
          b = crossing[i],
          center = (a + b) / 2;
        for (const s of [-1, 1]) {
          segment(center, s * 11.5, b - a - 17, 6, 0.001, 0.072, 0xcac5bb);
          segment(center, s * 8.58, b - a - 17, 0.2, 0.075, 0.034, 0xe0dbcd);
          segment(center, s * 5.65, b - a - 29, 0.115, 0.029, 0.006, 0xe1ddce);
          for (let t = a + 21; t < b - 15; t += 19) segment(t, s * 3.56, 4, 0.117, 0.029, 0.006, 0xece9dd);
          if (!vertical && !(r === -780 && a === -480)) {
            for (let t = a + 27 + random() * 32; t < b - 17; t += 42 + random() * 58) {
              if (reserved(t, r + s * 6.99, 4)) continue;
              transport(c, t, r + s * 6.99);
            }
          }
          const central = Math.abs(r) < 1100 && Math.abs(center) < 1150;
          for (let t = a + 28; t < b - 19; t += central ? 25 : 56) {
            const x = vertical ? r + s * 9.8 : t,
              z = vertical ? t : r + s * 9.8;
            if (reserved(x, z, 2.5)) continue;
            if (random() > 0.34) {
              box(x, 0.08, z, 1.7, 0.04, 1.7, 0x635955);
              tree(x, z, 0.74 + random() * 0.44);
            } else {
              block(x, z, 0.22, 0.22);
              box(x, 0, z, 0.19, 7, 0.19, steel);
              box(x, 6.9, z - s * 0.85, 0.15, 0.14, 1.9, steel);
              box(x, 6.74, z - s * 1.68, 0.52, 0.21, 1.11, 0xffe7af, 0, "light");
            }
          }
        }
      }
    }
  }
  for (const x of columns)
    for (const z of rows) {
      for (const s of [-1, 1]) {
        for (let i = -6; i <= 6; i += 1.5) {
          box(x + i, 0.031, z + s * 10, 0.72, 0.01, 2.65, 0xe5e4d9);
          box(x + s * 10, 0.031, z + i, 2.65, 0.01, 0.72, 0xe5e4d9);
        }
        box(x + s * 9, 0, z + s * 9, 0.21, 5.6, 0.21, steel);
        box(x + s * 6.4, 5.3, z + s * 9, 5.3, 0.15, 0.16, steel);
        box(x + s * 3.85, 4.1, z + s * 9, 0.6, 1.4, 0.48, 0xe5a12a);
        box(x + s * 3.85, 4.67, z + s * 9, 0.35, 0.35, 0.52, s > 0 ? 0xff3424 : 0x47e589, 0, "light");
      }
      if (z >= -990 && x >= -805 && x <= 1290) {
        const name = roads.find((r) => r.points[0].z === z && r.points[1].z === z && r.points.at(-1)!.x >= x)?.name;
        if (name) sign(name, x + 9, 3.43, z + 9.15, 3.85, 0.65);
      }
    }
  for (const x of [-1270, -370, 215, 1155]) transport(c, x, -777.7, true);
  // West rail approach, GO coaches and the elevated Gardiner viaduct.
  for (let i = 0; i < 5; i++) {
    const z = -346 + i * 12;
    box(-645, 0.01, z, 3050, 0.03, 4, 0x787776);
    for (const s of [-1, 1]) box(-645, 0.04, z + s * 0.73, 3050, 0.065, 0.11, steel);
  }
  for (let i = 0; i < 7; i++) {
    const x = 592 + i * 28;
    block(x, -322, 26, 3);
    box(x, 0.2, -322, 26, 4.8, 3, 0xe9ede6);
    box(x, 2.25, -322, 26, 0.61, 3.1, 0x398357);
    for (const y of [1, 3]) for (let j = -10; j <= 10; j += 2) box(x + j, y, -322, 1.42, 0.86, 3.12, 0x263f4a);
  }
  box(0, 9.5, 281, 4400, 1.5, 27, 0x948e84);
  for (const s of [-1, 1]) box(0, 11, 281 + s * 13, 0.1 + 4400, 1.2, 0.51, 0xb2aca5);
  for (let x = -2175; x < 2200; x += 48) {
    if (columns.some((k) => Math.abs(x - k) < 18)) continue;
    box(x, 0, 281, 3, 10, 11, 0xada89f);
    block(x, 281, 3, 11);
  }
}

export function cityBlocks(c: City) {
  buildings(c);
  streetscape(c);
  for (const [x, z, w, d] of parks) {
    c.box(x, 0.002, z, w, 0.03, d, 0x719655);
    for (let i = 0; i < 42; i++) {
      const px = x + (c.random() - 0.5) * (w - 9),
        pz = z + (c.random() - 0.5) * (d - 9);
      if (reserved(px, pz, 6) || (Math.abs(px - x) < w * 0.4 && Math.abs(pz - z) < d * 0.38)) continue;
      c.tree(px, pz, 0.92 + c.random() * 0.7);
    }
  }
}
