import * as THREE from "three";
import type { ZoneId } from "../../shared/protocol";
import { architecture, courses, surface, type Finish } from "./architecture";
import { SITES, ZONE_LABEL, TOWN_Y, SHORE, lots, avenues, streets, streetNames, avenueNames } from "./geo";
import type { Landscape } from "./landscape";
import { matte, TEX } from "./textures";

const sides = [-1, 1];
const pi = Math.PI;
const oak = "#713f29",
  walnut = "#432a27",
  iron = "#263640",
  brass = "#e6a449";
const ivory = "#fff0c9",
  blush = "#ef9580",
  berry = "#ab2941",
  teal = "#16675e";
const navy = "#294760",
  leaf = "#568044",
  honey = "#ed9339",
  plum = "#642c4d";
const harvest = [berry, honey, teal, blush, navy];

export function buildVillage(land: Landscape): THREE.Group {
  const { group, site, within, block, box, beam, post, disc, sign, ball, tuft, hip, peak, wedge, drum, hoop } =
    architecture(land);
  const relief = courses();
  const brick = surface("#c96f50", relief, 3, 2);
  const stone = surface("#cdb492", relief, 2, 1.5);
  const plaster = matte("#ffe7bc", TEX.stone());
  const timber = matte("#f6c692", TEX.plank());
  const pine = matte("#acd7bd", TEX.plank());
  const darkOak = matte("#ffe0bc", TEX.wood());
  const floor = surface("#edc194", TEX.plank(), 7, 3);
  const flagstones = surface("#ceba99", relief, 6, 3);
  const quilt = matte("#fff1e5", TEX.plaid());
  const slate = surface("#435266", relief, 4, 4);
  const clay = surface("#b95437", relief, 4, 4);
  const copper = surface("#40877b", relief, 4, 4);
  const glass = matte("#8ed4c3", undefined, { transparent: true, opacity: 0.29, depthWrite: false, roughness: 0.25 });
  const amber = matte("#ffcd77", undefined, { emissive: "#ff9a39", emissiveIntensity: 0.62 });
  const light = matte("#fff6b4", undefined, { emissive: "#ffb345", emissiveIntensity: 1.65 });

  function lantern(x: number, y: number, z: number) {
    box(x, y, z, 0.31, 0.49, 0.27, light);
    for (const a of sides) {
      box(x, y + a * 0.26, z, 0.42, 0.06, 0.36, iron);
      for (const b of sides) box(x + a * 0.15, y, z + b * 0.13, 0.04, 0.49, 0.04, brass);
    }
    hip(x, y + 0.39, z, 0.46, 0.21, 0.38, iron);
    ball(x, y + 0.52, z, 0.09, 0.12, 0.09, brass);
  }

  function clock(x: number, y: number, z: number, r: number) {
    disc(x, y, z, 2.16 * r, 0.12, iron);
    disc(x, y, z + 0.07, 2 * r, 0.07, ivory);
    hoop(x, y, z + 0.1, r * 2.12, r * 2.12, 0.9, brass);
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6;
      box(x + Math.sin(a) * r * 0.78, y + Math.cos(a) * r * 0.78, z + 0.13, r * 0.05, r * 0.16, 0.05, iron).rotation.z = -a;
    }
    beam(x, y, z + 0.16, x - 0.44 * r, y + r * 0.27, z + 0.16, 0.09 * r, iron);
    beam(x, y, z + 0.17, x + 0.59 * r, y + r * 0.34, z + 0.17, 0.06 * r, iron);
    disc(x, y, z + 0.2, 0.15 * r, 0.08, berry);
  }

  function windowAt(x: number, y: number, w: number, h: number, trim: Finish, pane: Finish = amber) {
    if (pane !== glass) {
      box(x, y, 0, w + 0.24, h + 0.24, 0.23, trim);
      box(x, y, 0, w, h, 0.265, pane);
    }
    for (const a of [-1, 0, 1]) {
      box(x + (a * w) / 2, y, 0, 0.075, h + 0.07, 0.31, trim);
      box(x, y + (a * h) / 2, 0, w, 0.08, 0.31, trim);
    }
    box(x, y - h / 2 - 0.1, 0, w + 0.46, 0.13, 0.39, trim);
  }

  function chimney(x: number, z: number, top: number) {
    box(x, (5 + top) / 2, z, 1.25, top - 5, 0.88, brick);
    for (const y of [top - 0.4, top]) box(x, y, z, 1.45, 0.16, 1.05, walnut);
    for (const s of sides) {
      post(x + s * 0.31, top + 0.33, z, 0.4, 0.55, 0.4, "#c6603b");
      post(x + s * 0.31, top + 0.62, z, 0.48, 0.11, 0.48, oak);
    }
  }

  // A complete roof bay, with a triangular infill, fascia, king post and ridge.
  function gable(x: number, base: number, span: number, rise: number, roof: Finish, wall: Finish, trim: Finish, inset = 0) {
    const half = span / 2;
    const slope = Math.atan2(rise, half);
    const length = Math.hypot(half, rise);
    for (const s of sides) {
      wedge(x, base + rise / 2, s * (5.79 - inset), span, rise, 0.15, wall);
      box(x, base + rise / 2, s * (5.9 - inset), 0.16, rise, 0.14, trim);
      box(x, base, s * 5.84, span, 0.22, 0.28, trim);
      box(x + (s * half) / 2, base + rise / 2, 0, length, 0.2, 11.86, roof).rotation.z = -s * slope;
      for (const face of sides) {
        box(x + (s * half) / 2, base + rise / 2, face * 5.92, length, 0.27, 0.16, trim).rotation.z = -s * slope;
        if (wall !== glass) {
          const z = face * (5.91 - inset);
          beam(x, base, z, x + s * half * 0.49, base + rise / 2, z, 0.14, trim);
        }
      }
      if (roof === glass) {
        for (let z = -5; z <= 5; z += 1.25) {
          box(x + (s * half) / 2, base + rise / 2, z, length, 0.23, 0.08, trim).rotation.z = -s * slope;
        }
      }
    }
    box(x, base + rise, 0, 0.27, 0.27, 11.98, trim);
  }

  function windmill() {
    drum(0, 9, 0, 8, 8.2, 8, plaster);
    peak(0, 14.5, 0, 6.6, 3.4, 6.6, slate);
    for (const y of [7, 12.88]) {
      const d = y === 7 ? 7.65 : 6.05;
      post(0, y, 0, d, 0.27, d, walnut);
    }
    for (let i = 0; i < 8; i++) {
      within(0, 0, 0, (i * pi) / 4, () => {
        box(0, 9, 3.29, 0.87, 1.68, 0.28, walnut).rotation.x = -0.15;
        box(0, 9, 3.45, 0.64, 1.4, 0.18, amber).rotation.x = -0.15;
      });
    }
    disc(0, 12.45, 4.05, 0.62, 3.5, walnut);
    disc(0, 12.45, 5.76, 1.14, 0.32, brass);
    for (let i = 0; i < 4; i++) {
      const a = pi * (i / 2 + 0.19);
      const dx = Math.cos(a),
        dy = Math.sin(a);
      function sail(r: number, t: number, w: number, h: number, z: number, paint: Finish) {
        box(r * dx - t * dy, 12.45 + r * dy + t * dx, z, w, h, 0.12, paint).rotation.z = a;
      }
      sail(3.85, 0, 7.7, 0.24, 5.57, walnut);
      sail(5, 0.72, 5.25, 1.26, 5.46, ivory);
      sail(5, 1.36, 5.25, 0.12, 5.57, oak);
      for (let j = 0; j <= 7; j++) sail(2.38 + j * 0.75, 0.7, 0.09, 1.58, 5.58, oak);
      sail(7.28, 0.7, 0.24, 1.34, 5.59, berry);
    }
  }

  function bellTower() {
    box(0, 10, 0, 6.3, 10, 6.3, stone);
    for (const y of [6, 9.4, 14.6, 15.25]) box(0, y, 0, 7, 0.36, 7, walnut);
    for (let i = 0; i < 4; i++) {
      within(0, 0, 0, (i * pi) / 2, () => {
        clock(0, 12, 3.18, 1.93);
        for (const s of sides) {
          box(s * 2.9, 10, 3.17, 0.32, 9, 0.32, plaster);
          box(s * 0.62, 7.7, 3.16, 0.62, 1.74, 0.11, iron);
          for (let j = 0; j < 6; j++) box(s * 0.62, 7 + j * 0.27, 3.27, 0.74, 0.1, 0.12, oak);
        }
      });
    }
    hip(0, 16.4, 0, 7.3, 2.3, 7.3, copper);
    post(0, 17.85, 0, 2.1, 1.84, 2.1, amber);
    peak(0, 20.1, 0, 3.1, 3.2, 3.1, copper);
    ball(0, 21.65, 0, 0.55, 0.55, 0.55, brass);
    for (const s of sides) {
      for (const t of sides) {
        box(s * 6.4, 5.58, t * 4.46, 2.85, 1.25, 2.85, stone);
        hip(s * 6.4, 7.32, t * 4.46, 3.02, 2.35, 3.02, copper);
      }
    }
  }

  function roofline(key: ZoneId, trim: string) {
    if (key !== "glasshouse") box(0, 5.08, 0, 16, 0.18, 12, timber);
    switch (key) {
      case "home":
        gable(-3, 5, 9.8, 3.95, clay, plaster, walnut);
        gable(5, 5, 5.8, 2.8, clay, plaster, walnut);
        chimney(-5.8, -2.6, 9);
        disc(-3, 7.02, 5.94, 1.24, 0.1, trim);
        disc(-3, 7.02, 5.997, 0.91, 0.005, amber);
        break;
      case "bakery":
        hip(0, 7, 0, 16, 4, 12, clay);
        box(0, 8.65, 0, 3.1, 1.76, 3.1, plaster);
        for (let i = 0; i < 4; i++)
          within(0, 0, 0, (i * pi) / 2, () => {
            within(0, 0, 1.51, 0, () => windowAt(0, 8.79, 1.84, 1.04, trim));
          });
        hip(0, 10.24, 0, 3.82, 1.63, 3.82, copper);
        chimney(5.6, -2, 8.5);
        break;
      case "station":
        gable(0, 5, 15.88, 2.7, slate, brick, ivory, 0.26);
        clock(0, 6.37, 5.76, 0.89);
        box(-6.4, 7.8, 1.5, 0.24, 5.6, 0.24, iron);
        box(-5.25, 10.15, 1.5, 2.75, 0.57, 0.22, berry);
        box(-4.6, 10.15, 1.5, 0.39, 0.6, 0.24, ivory);
        disc(-6.4, 10.15, 1.7, 0.77, 0.21, iron);
        disc(-6.4, 10.15, 1.84, 0.48, 0.12, light);
        break;
      case "post":
        hip(0, 6.8, 0, 16.3, 3.6, 12.5, slate);
        box(0, 5.22, 5.86, 16.2, 0.44, 0.54, ivory);
        box(0, 6.43, 5.75, 4.5, 2.5, 0.35, berry);
        box(0, 6.43, 5.95, 2.96, 1.65, 0.12, ivory);
        for (const s of sides) beam(s * 1.43, 7.19, 6.04, 0, 6.14, 6.04, 0.1, berry);
        break;
      case "mill":
        hip(0, 6.3, 0, 16, 2.6, 12, clay);
        windmill();
        break;
      case "glasshouse":
        for (const s of sides) {
          gable(s * 5.5, 5, 4.8, 1.76, glass, glass, trim);
          box(s * 3.05, 5, 0, 0.28, 0.34, 11.92, trim);
        }
        gable(0, 5, 6, 4.5, glass, glass, trim);
        for (let i = -5; i <= 5; i++) peak(0, 9.94, i, 0.28, 0.85, 0.28, brass);
        break;
      case "tower":
        box(0, 5.25, 0, 15.92, 0.22, 11.98, copper);
        bellTower();
        break;
      case "theatre":
        for (let i = 0; i < 4; i++) {
          const width = 15.9 - i * 3.5;
          box(0, 5.31 + i * 0.75, 0, width, 0.74, 11.64, plum);
          box(0, 5.68 + i * 0.75, 0, width, 0.12, 11.83, brass);
        }
        for (let i = -7; i <= 7; i++) {
          const h = 3.9 - Math.abs(i) * 0.44;
          box(i * 0.62, 5 + h / 2, 5.89, 0.18, h, 0.16, brass);
          ball(i * 0.62, 5 + h, 5.89, 0.21, 0.21, 0.21, light);
        }
        break;
      case "inn":
        box(0, 6.42, 0, 15.7, 2.86, 11.7, plaster);
        for (const s of sides) {
          gable(s * 4, 7.84, 7.8, 3.4, slate, plaster, walnut);
          within(0, 0, s * 5.8, 0, () => {
            for (const x of [-6, -2, 2, 6]) windowAt(x, 6.42, 1.5, 1.59, walnut);
            for (let x = -7; x <= 7; x += 2) box(x, 6.42, 0, 0.18, 2.8, 0.37, walnut);
          });
          for (let z = -5; z <= 5; z += 2) box(s * 7.88, 6.42, z, 0.2, 2.86, 0.2, walnut);
        }
        chimney(6, -3.2, 11.6);
        break;
      case "boathouse":
        gable(0, 5, 15.88, 3.6, copper, pine, ivory);
        post(0, 9.72, 1, 0.11, 2.54, 0.11, iron);
        wedge(0.92, 10.56, 1, 1, 1.91, 0.08, berry).rotation.z = -pi / 2;
        break;
    }
  }

  function awning(x: number, y: number, z: number, width: number, depth: number, color: string) {
    const step = width / 11;
    for (let i = -5; i <= 5; i++) {
      const stripe = i % 2 ? ivory : color;
      box(x + step * i, y, z, step, 0.13, depth, stripe).rotation.x = 0.23;
      ball(x + step * i, y - depth * 0.12, z + depth * 0.46, step, 0.38, 0.1, stripe);
    }
  }

  function rose(x: number, y: number, z: number, color: string) {
    for (const s of sides) {
      ball(x + s * 0.13, y - 0.1, z, 0.33, 0.13, 0.08, leaf).rotation.z = s * 0.46;
      ball(x + s * 0.055, y, z + 0.03, 0.15, 0.18, 0.09, color);
    }
    ball(x, y + 0.06, z + 0.05, 0.14, 0.15, 0.09, color);
    ball(x, y, z + 0.09, 0.08, 0.08, 0.06, honey);
  }

  function lifeRing(x: number, y: number, z: number) {
    hoop(x, y, z, 1.58, 1.58, 1.8, ivory);
    for (const s of sides) {
      box(x + s * 0.72, y, z, 0.15, 0.38, 0.16, berry);
      box(x, y + s * 0.72, z, 0.38, 0.15, 0.16, berry);
    }
  }

  function shopfront(key: ZoneId, trim: string) {
    const label = ZONE_LABEL[key];
    box(0, 4.46, 5.8, 4.26, 1.08, 0.25, trim);
    box(0, 4.48, 5.93, 4.36, 1.08, 0.1, brass);
    sign(label, 0, 4.48, 5.99, 4.15);
    for (const s of sides) {
      box(2.11 * s, 2.01, 5.8, 0.24, 4.02, 0.38, trim);
      lantern(s * 2.55, 2.69, 5.805);
      const x = s * 5.18;
      if (key === "bakery" || key === "theatre") {
        awning(x, 3.83, 5.8, 4.5, 0.31, key === "bakery" ? blush : berry);
      }
      if (key === "theatre") {
        for (let i = 0; i < 18; i++) ball(s * (2.45 + 0.29 * i), 4.41, 5.93, 0.135, 0.135, 0.135, light);
      }
      if (key === "boathouse") lifeRing(s * 5.2, 4.07, 5.91);
      if (key === "home" || key === "inn") {
        box(x, 1.1, 5.93, 4.15, 0.27, 0.12, oak);
        for (let i = 0; i < 10; i++) {
          rose(s * (3.16 + i * 0.45), 1.38 + 0.05 * Math.sin(i * 5), 5.875, i % 3 ? berry : blush);
        }
        for (const a of sides) {
          const shutterX = x + a * 1.66;
          box(shutterX, 2.41, 5.91, 0.58, 2.28, 0.085, trim);
          for (let i = -4; i <= 4; i++) box(shutterX, 2.41 + i * 0.22, 5.97, 0.55, 0.07, 0.04, oak);
        }
      }
      if (key === "home") {
        for (let j = 0; j < 15; j++) {
          const x = 7.46 - Math.max(0, j - 9) * 0.43;
          rose(s * (x + 0.12 * Math.sin(j * 2)), 0.5 + Math.min(10, j) * 0.38, 5.875, j % 3 ? blush : berry);
        }
      }
    }
  }

  function shell(key: ZoneId, wall: Finish, trim: string) {
    const conservatory = key === "glasshouse";
    const paved = conservatory || key === "tower" || key === "station";
    box(0, -0.04, 0, 16, 0.2, 12, paved ? flagstones : floor);
    // Wall-local +Z is outward. Recess the joinery, lamps and signs into
    // the facade so even their front edges stay inside the 16 x 12 plot.
    function wallBay(x: number, w: number) {
      box(x, 2.5, 0, w, 5, 0.16, wall);
      box(x, 0.52, 0, w, 1.04, 0.2, conservatory ? brick : darkOak);
      for (const y of [0.18, 1, 4.78]) box(x, y, 0, w, 0.16, 0.32, trim);
      for (const s of sides) box(x + s * (w / 2 - 0.12), 2.5, 0, 0.24, 5, 0.35, trim);
    }
    within(0, 0, -5.8, pi, () => {
      wallBay(0, 16);
      block(0, 0, 16, 0.4);
      for (const s of sides) windowAt(s * 4.94, 3.83, 2.68, 1.1, trim, conservatory ? glass : amber);
    });
    for (const s of sides) {
      within(s * 7.8, 0, 0, (s * pi) / 2, () => {
        wallBay(0, 11.38);
        block(0, 0, 11.78, 0.4);
        for (const x of [-3.68, 0, 3.68]) {
          windowAt(x, 2.82, 2.28, 2.34, trim, conservatory ? glass : amber);
          for (const a of sides) box(x + a * 1.31, 2.77, -0.22, 0.16, 2.84, 0.22, trim);
        }
      });
      within(s * 5, 0, 5.8, 0, () => {
        wallBay(0, 6);
        block(0, 0.13, 6, 0.14);
        windowAt(s * 0.18, 2.41, key === "home" || key === "inn" ? 2.36 : 3.62, 2.16, trim, conservatory ? glass : amber);
      });
      for (const z of [-4.23, 0, 4.23]) {
        beam(s * 7.59, 3.73, z, s * 6.47, 4.88, z, 0.16, trim);
        lantern(s * 7.24, 3.65, z);
      }
    }
    for (const z of [-4.23, 0, 4.23]) box(0, 4.89, z, 15.6, 0.22, 0.23, trim);
    shopfront(key, trim);
    roofline(key, trim);
  }

  function plant(x: number, y: number, z: number, size: number, flower = false) {
    drum(x, y + size * 0.29, z, size * 0.75, size * 0.58, size * 0.75, "#ad5236").rotation.x = pi;
    post(x, y + size * 0.54, z, size * 0.81, size * 0.12, size * 0.81, "#d57347");
    for (let i = -2; i <= 2; i++) {
      const tip = y + size * (1.05 - 0.12 * Math.abs(i));
      ball(
        x + i * size * 0.16,
        tip,
        z + size * 0.07 * Math.cos(3 * i),
        size * 0.24,
        size,
        size * 0.29,
        i % 2 ? teal : leaf,
      ).rotation.z = -i * 0.52;
      if (flower) ball(x + i * size * 0.32, tip + size * 0.32, z + 0.06, 0.21, 0.19, 0.21, i % 2 ? berry : blush);
    }
  }

  function cask(x: number, y: number, z: number, d: number) {
    post(x, y + d * 0.61, z, d, d * 1.22, d, darkOak);
    for (const h of [0.08, 0.37, 0.89, 1.15]) post(x, y + h * d, z, d * 1.03, 0.075, d * 1.03, iron);
    disc(x, y + d * 0.6, z + d / 2, 0.16, 0.16, brass);
  }

  function bread(x: number, y: number, z: number) {
    ball(x, y + 0.12, z, 0.57, 0.32, 0.41, honey);
    for (const i of [-1, 0, 1]) box(x + i * 0.13, y + 0.24, z + 0.057, 0.04, 0.06, 0.19, ivory).rotation.y = 0.35;
  }

  function luggage(x: number, y: number, z: number, color: string) {
    box(x, y + 0.21, z, 0.89, 0.42, 0.5, color);
    box(x, y + 0.45, z, 0.25, 0.07, 0.08, walnut);
    for (const s of sides) {
      box(x + s * 0.29, y + 0.21, z, 0.075, 0.44, 0.52, oak);
      box(x + s * 0.29, y + 0.19, z + 0.27, 0.11, 0.1, 0.03, brass);
    }
  }

  function shelf(key: ZoneId) {
    block(0, 0, 3.86, 0.96);
    box(0, 1.51, -0.33, 3.78, 2.9, 0.16, walnut);
    for (const s of sides) box(1.84 * s, 1.51, 0, 0.14, 2.92, 0.81, darkOak);
    for (let row = 0; row <= 4; row++) {
      const y = 0.32 + row * 0.66;
      box(0, y - 0.06, 0, 3.85, 0.12, 0.9, timber);
      if (row === 4) break;
      if (key === "bakery") {
        for (let i = -2; i <= 2; i++) bread(i * 0.64, y, 0.12);
      } else if (key === "inn" || key === "mill") {
        for (let i = -5; i <= 5; i++) {
          const color = [teal, honey, berry][(row + i + 5) % 3];
          post(i * 0.3, y + 0.17, 0.12, 0.21, 0.34, 0.21, color);
          post(i * 0.3, y + 0.41, 0.12, 0.1, 0.17, 0.1, color);
          post(i * 0.3, y + 0.19, 0.12, 0.215, 0.125, 0.215, ivory);
        }
      } else if (key === "station" || key === "theatre") {
        for (let i = -1; i <= 1; i++) luggage(i * 1.08, y, 0.04, harvest[(i + 1 + row) % 5]);
      } else if (key === "glasshouse") {
        for (let i = -2; i <= 2; i++) plant(i * 0.68, y, 0.06, 0.35);
      } else {
        for (let i = -7; i <= 7; i++) {
          const h = 0.36 + ((row * 3 + i + 7) % 5) * 0.043;
          box(i * 0.23, y + h / 2, 0.12, 0.2, h, 0.43, harvest[(row * 3 + i + 7) % 5]);
          box(i * 0.23, y + 0.12, 0.34, 0.16, 0.034, 0.025, brass);
        }
      }
    }
  }

  function settle(color: string, cushions: boolean) {
    block(0, 0, 3.35, 1.13, false);
    box(0, 0.5, 0, 3.34, 0.17, 1.03, darkOak);
    box(0, 1.01, -0.45, 3.26, 1.01, 0.15, timber);
    box(0, 0.7, 0.06, 3.1, 0.23, 0.84, color);
    for (const s of sides) {
      for (const a of sides) box(1.53 * s, 0.5, a * 0.39, 0.15, 0.92, 0.15, walnut);
      box(1.53 * s, 1, 0, 0.25, 0.12, 1.1, oak);
      if (cushions) box(1.03 * s, 1.08, -0.12, 0.56, 0.56, 0.21, quilt).rotation.z = -0.19 * s;
    }
  }

  function hearth(oven: boolean) {
    box(0, 2.51, -0.17, 3.28, 4.9, 0.59, oven ? brick : stone);
    box(0, 0.19, 0.03, 3.83, 0.26, 0.95, slate);
    box(0, 2.23, 0.06, 3.96, 0.21, 0.92, darkOak);
    box(0, 1.13, 0.18, 2.49, 1.66, 0.15, iron);
    box(0, 1.1, 0.27, 2.13, 1.42, 0.06, walnut);
    for (let i = -4; i <= 4; i++) {
      const h = 0.61 + 0.35 * Math.cos(i * 2);
      peak(i * 0.23, 0.43 + h / 2, 0.32, 0.39, h, 0.21, amber);
      ball(i * 0.23, 0.66, 0.4, 0.26, 0.47, 0.14, light);
      box(i * 0.24, 0.66, 0.49, 0.055, 0.57, 0.05, iron);
    }
    box(0, 0.86, 0.49, 2.31, 0.06, 0.06, iron);
    for (const s of sides) lantern(1.37 * s, 2.63, 0.22);
    if (oven) {
      for (let i = -1; i <= 1; i++) bread(i * 0.61, 2.38, 0.24);
    } else {
      clock(0, 3.41, 0.13, 0.72);
    }
  }

  function gears() {
    box(0, 2.22, -0.3, 4.36, 4.32, 0.26, navy);
    for (const s of sides) {
      box(2.16 * s, 2.25, -0.08, 0.16, 4.38, 0.35, walnut);
      box(0, 2.25 + s * 2.08, -0.08, 4.48, 0.14, 0.35, brass);
      const x = s * 0.92;
      hoop(x, 3, 0.09, 1.75, 1.75, 1.8, brass);
      disc(x, 3, 0.09, 0.44, 0.29, oak);
      for (let i = 0; i < 16; i++) {
        const a = ((i + (s + 1) / 4) * pi) / 8;
        box(x + 0.89 * Math.cos(a), 3 + 0.89 * Math.sin(a), 0.09, 0.19, 0.16, 0.14, brass).rotation.z = a;
        if (i < 4) box(x, 3, 0.04, 1.55, 0.09, 0.12, brass).rotation.z = 2 * a;
      }
    }
    beam(0, 2.76, 0.29, 0.48, 0.95, 0.29, 0.1, brass);
    disc(0.48, 0.95, 0.29, 0.75, 0.2, brass);
  }

  function proscenium() {
    box(0, 2.32, -0.32, 4.59, 4.52, 0.18, navy);
    for (let i = 0; i < 22; i++) {
      const x = 1.17 * Math.sin(i * 18),
        y = 2.11 + 1.49 * Math.cos(i * 7);
      box(x, y, -0.2, 0.092, 0.092, 0.05, light).rotation.z = pi / 4;
    }
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const color = i % 2 ? plum : berry;
        const x = s * (1.26 + i * 0.23);
        ball(x, 3.06, 0.02, 0.54, 3.31, 0.56, color).rotation.z = s * 0.29;
        ball(x, 0.91, 0.02, 0.49, 2.13, 0.57, color).rotation.z = -s * 0.19;
      }
      box(s * 1.94, 1.75, 0.19, 1.27, 0.18, 0.34, brass);
      ball(s * 1.18, 4.26, 0.06, 2.72, 0.94, 0.57, berry);
    }
    box(0, 0.21, 0, 4.84, 0.3, 1.04, darkOak);
    for (let i = -5; i <= 5; i++) ball(i * 0.41, 0.43, 0.37, 0.18, 0.18, 0.18, light);
  }

  function backWall(key: ZoneId) {
    block(0, 0, 4.85, 1.08);
    switch (key) {
      case "home":
      case "bakery":
      case "inn":
        hearth(key === "bakery");
        break;
      case "mill":
        for (let i = -1; i <= 1; i++) {
          cask(i * 1.25, 0.06, 0, 1);
          cask(i * 1.25, 1.28, 0, 0.91);
        }
        sign(ZONE_LABEL.mill, 0, 3.61, -0.22, 3.5);
        break;
      case "glasshouse":
        box(0, 0.47, 0, 4.85, 0.83, 1.04, brick);
        for (let i = -2; i <= 2; i++) plant(i * 0.93, 0.9, 0, i % 2 ? 0.74 : 1.19, true);
        break;
      case "tower":
        gears();
        break;
      case "theatre":
        proscenium();
        break;
      case "post":
        box(0, 2, 0, 4.85, 4, 0.82, oak);
        for (let i = -3; i <= 3; i++)
          for (let j = 0; j < 6; j++) {
            box(i * 0.67, 0.63 + j * 0.55, 0.43, 0.58, 0.47, 0.13, j % 2 ? pine : teal);
            box(i * 0.67, 0.65 + j * 0.55, 0.51, 0.32, 0.1, 0.04, brass);
          }
        sign("Mountain post", 0, 4.1, 0.52, 3.6);
        break;
      case "boathouse":
        box(0, 0.73, 0, 4.68, 1.34, 1, pine);
        for (const s of sides) {
          beam(-s * 1.87, 1.5, 0.05, s * 1.76, 4.14, 0.05, 0.12, oak);
          ball(s * 1.47, 3.95, 0.05, 1.25, 0.36, 0.15, ivory).rotation.z = s * 0.63;
          box(s * 1.18, 0.74, 0.53, 0.27, 0.13, 0.08, brass);
        }
        lifeRing(0, 2.81, 0.26);
        break;
      case "station":
        box(0, 0.75, 0, 4.73, 1.39, 0.97, darkOak);
        box(0, 1.48, 0, 4.9, 0.16, 1.06, oak);
        box(0, 2.51, -0.25, 4.66, 1.91, 0.21, navy);
        for (let i = -10; i <= 10; i++) {
          const h = Math.abs(i) < 3 ? 1.24 : 1.96;
          box(i * 0.22, 3.46 - h / 2, 0, 0.045, h, 0.06, brass);
        }
        sign("Tickets", 0, 3.81, 0.21, 3.2);
        break;
    }
  }

  function furnish(key: ZoneId, trim: string) {
    within(0, 0, -5.15, 0, () => backWall(key));
    for (const s of sides) {
      within(4.93 * s, 0, -5.18, 0, () => {
        if (key === "boathouse") {
          for (let i = -1; i <= 1; i++) cask(i * 1.13, 0.06, 0, 0.96);
          block(0, 0, 3.34, 1, false);
        } else {
          shelf(key);
        }
      });
      within(7.04 * s, 0, 0, (-s * pi) / 2, () => {
        for (const x of [-2.48, 2.48]) {
          within(x, 0, 0, 0, () => {
            if (key === "glasshouse") {
              for (let i = -1; i <= 1; i++) plant(i * 1.13, 0.06, 0, i ? 0.79 : 1.29, true);
              block(0, 0, 3.36, 1.05);
            } else if (key === "mill" || key === "boathouse") {
              for (let i = -1; i <= 1; i++) cask(i * 1.13, 0.06, 0, i ? 0.84 : 1.07);
              block(0, 0, 3.36, 1.12, false);
            } else {
              settle(key === "theatre" ? berry : trim, key === "home" || key === "inn");
            }
          });
        }
        plant(0, 0.06, 0, 1.08, key !== "tower");
        block(0, 0, 1.1, 1, false);
      });
    }
  }

  function fruitBox(x: number, y: number, z: number, color: string) {
    box(x, y + 0.15, z, 1.09, 0.3, 0.94, timber);
    for (const s of sides) box(x, y + 0.28, z + s * 0.47, 1.13, 0.09, 0.08, oak);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        ball(x + i * 0.32, y + 0.39, z + j * 0.28, 0.32, 0.32, 0.31, (i + j) % 2 ? color : honey);
      }
    }
  }

  function stall(color: string, wares: "fruit" | "flowers" | "bread" | "lanterns") {
    block(0, 0, 4.94, 2.44);
    box(0, 0.56, 0.16, 4.64, 1.13, 1.79, timber);
    box(0, 1.16, 0.16, 4.88, 0.15, 2, darkOak);
    for (const s of sides) {
      for (const t of sides) box(2.32 * s, 1.63, 1.05 * t, 0.17, 3.27, 0.17, walnut);
      box(0, 1.1 + s * 0.85, -1.04, 4.76, 0.17, 0.14, walnut);
      lantern(2.02 * s, 2.35, 1.02);
    }
    box(0, 3.63, -1, 4.84, 0.15, 0.15, oak);
    awning(0, 3.43, 0, 5.22, 3.07, color);
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.31;
      if (wares === "fruit") fruitBox(x, 1.24, 0.44, i ? berry : leaf);
      if (wares === "flowers") plant(x, 1.24, 0.55, 0.8, true);
      if (wares === "bread") {
        for (let j = 0; j < 3; j++) {
          bread(x - 0.27, 1.24, 0.8 - j * 0.46);
          bread(x + 0.26, 1.24, 0.8 - j * 0.46);
        }
      }
      if (wares === "lanterns") {
        post(x, 2.97, 0, 0.04, 0.92, 0.04, iron);
        ball(x, 2.25, 0, 0.75, 0.79, 0.75, i ? amber : light);
        for (const s of sides) post(x, 2.25 + s * 0.39, 0, 0.34, 0.12, 0.34, color);
      }
    }
  }

  function festoon(halfWidth: number, y: number, z: number, lit: boolean) {
    for (const s of sides) {
      post(s * halfWidth, y / 2, z, 0.16, y, 0.16, walnut);
      ball(s * halfWidth, y, z, 0.26, 0.26, 0.26, brass);
      block(s * halfWidth, z, 0.24, 0.24);
    }
    const n = 28;
    const height = (i: number) => y - 1.35 * Math.sin((pi * i) / n);
    for (let i = 0; i < n; i++) {
      const x = ((2 * i) / n - 1) * halfWidth;
      const dx = (2 * halfWidth) / n;
      beam(x, height(i), z, x + dx, height(i + 1), z, 0.047, walnut);
      const top = height(i + 0.5);
      if (lit) ball(x + dx / 2, top - 0.19, z, 0.33, 0.43, 0.33, i % 3 ? light : amber);
      else wedge(x + dx / 2, top - 0.29, z, dx * 0.78, 0.6, 0.05, harvest[i % 5]).rotation.z = pi;
    }
  }

  function market() {
    // A short, closed terrace frames the north side of the square.
    for (let i = -1; i <= 1; i++) {
      const x = i * 7.8,
        y = i === 0 ? 7.7 : 6.32;
      const color = i === 0 ? teal : i < 0 ? plum : navy;
      box(x, y / 2, -13.25, 7.79, y, 5.3, i === 0 ? plaster : brick);
      block(x, -13.25, 7.8, 5.3);
      hip(x, y + 1.66, -13.25, 7.8, 3.38, 5.5, i === 0 ? clay : slate);
      box(x + 2.4, y + 1.15, -14, 0.81, 2.67, 0.82, brick);
      box(x + 2.4, y + 2.51, -14, 1, 0.19, 1, walnut);
      within(x, 0, -10.54, 0, () => {
        for (const a of [-2.48, 0, 2.48]) {
          windowAt(a, y - 1.69, 1.24, 1.7, color);
          if (a) windowAt(a, 1.86, 1.56, 1.94, color);
        }
        box(0, 1.56, 0, 1.56, 3.14, 0.25, color);
        disc(0.52, 1.37, 0.14, 0.12, 0.12, brass);
        if (i === 0) sign(ZONE_LABEL.market, 0, 3.97, 0.21, 4.61);
      });
    }
    for (const s of sides) {
      within(s * 4.39, 0, -8.24, 0, () => stall(s < 0 ? berry : teal, s < 0 ? "fruit" : "flowers"));
      within(s * 10.1, 0, -5.63, (-s * pi) / 2, () => stall(s < 0 ? honey : navy, "bread"));
      within(s * 10.1, 0, 1.57, (-s * pi) / 2, () => stall(s < 0 ? teal : berry, s < 0 ? "flowers" : "fruit"));
    }
    festoon(8.3, 6.03, -6.48, false);
  }

  function appleTree(x: number, z: number, seed: number) {
    const y = 3.58 + 0.29 * (seed % 4);
    post(x, y / 2, z, 0.54, y, 0.54, oak);
    block(x, z, 0.69, 0.69);
    const leaves = ["#83913c", "#ab882c", "#b45d2e", "#617831"];
    tuft(x, y + 0.98, z, 3.89, 3.54, 3.88, leaves[seed % 4]);
    for (let i = 0; i < 5; i++) {
      const a = seed + (2 * pi * i) / 5;
      const dx = Math.sin(a),
        dz = Math.cos(a);
      const bx = x + dx * 1.61,
        bz = z + dz * 1.61;
      const by = y + 0.36 * Math.sin(a * 2);
      beam(x, y * 0.45, z, bx, by, bz, 0.24, oak);
      tuft(bx, by, bz, 2.75, 2.35, 2.86, leaves[(seed + i) % 4]).rotation.y = a;
      for (const side of sides) {
        const fx = bx + dx * 0.83 + side * dz * 0.61;
        const fz = bz + dz * 0.83 - side * dx * 0.61;
        ball(fx, by - 0.73, fz, 0.39, 0.42, 0.39, (i + seed) % 4 ? "#dc3321" : honey);
        ball(fx + 0.08, by - 0.53, fz, 0.26, 0.1, 0.13, leaf).rotation.z = 0.55;
      }
    }
  }

  function orchard() {
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        appleTree(s * 10.07, 1.51 - i * 6.78, i + 2 + s);
        appleTree(s * 13.71, -1.41 - i * 5.45, 5 + i + s);
      }
      appleTree(s * 3.27, -12.75, 4 + s);
      for (let i = 0; i < 3; i++) fruitBox(s * (7.8 + 1.16 * i), 0, -2.03, berry);
      block(s * 8.96, -2.03, 3.46, 1, false);
      post(s * 2.41, 2.31, -7.4, 0.27, 4.62, 0.27, walnut);
      block(s * 2.41, -7.4, 0.33, 0.33);
      lantern(s * 2.41, 3.16, -7.14);
    }
    box(0, 4.28, -7.41, 5.72, 0.27, 0.31, oak);
    sign(ZONE_LABEL.orchard, 0, 4.24, -7.21, 4.61);
    for (const s of sides) beam(7.4 + s * 0.46, 0, 0.98, 9.8 + s * 0.46, 4.36, 0.98, 0.13, timber);
    for (let i = 1; i < 10; i++) box(7.4 + i * 0.24, i * 0.436, 1.01, 1.04, 0.1, 0.13, timber);
    block(8.55, 0.98, 3.34, 0.23);
  }

  function ferrisWheel() {
    block(0, -11, 15.73, 4.7);
    for (const s of sides) {
      const z = -11 + s * 0.92;
      for (const a of sides) beam(0, 8.44, z, a * 3.61, 0, -11 + 2.21 * s, 0.36, navy);
      hoop(0, 8.44, z, 14.78, 14.78, 3.5, berry);
      hoop(0, 8.44, z, 13.5, 13.5, 2.6, brass);
      for (let i = 0; i < 12; i++) {
        const a = (pi * i) / 6;
        const x = Math.sin(a) * 6.81,
          y = 8.44 + Math.cos(a) * 6.81;
        beam(0, 8.44, z, x, y, z, 0.13, ivory);
        if (s === -1) continue;
        const color = harvest[i % 5];
        disc(x, y, -11, 0.19, 2.39, brass);
        ball(x, y, z + 0.36, 0.34, 0.34, 0.34, light);
        box(x, y - 0.87, -11, 1.5, 0.65, 1.44, color);
        hip(x, y - 0.04, -11, 1.65, 0.38, 1.58, color);
        for (const a of sides) box(x + a * 0.61, y - 0.46, -11, 0.07, 0.69, 0.09, brass);
      }
    }
    disc(0, 8.44, -11, 2.17, 2.41, brass);
    disc(0, 8.44, -9.71, 1.76, 0.2, light);
    sign(ZONE_LABEL.fair, 0, 8.44, -9.56, 4.94);
  }

  function fair() {
    ferrisWheel();
    festoon(8.45, 5.67, -6.73, true);
    for (const s of sides) {
      const color = s < 0 ? berry : teal;
      within(s * 11.9, 0, -6.93, 0, () => {
        block(0, 0, 6.91, 6.91);
        box(0, 1.74, 0, 6.88, 3.48, 6.88, ivory);
        for (let i = 0; i < 4; i++) {
          within(0, 0, 0, (i * pi) / 2, () => {
            for (let j = -3; j <= 3; j++) {
              box(j * 0.96, 1.73, 3.45, 0.49, 3.43, 0.09, color);
              ball(j * 0.96, 3.39, 3.49, 1, 0.72, 0.24, j % 2 ? color : ivory);
            }
          });
        }
        hip(0, 5.14, 0, 7.32, 3.55, 7.32, color);
        hip(0, 5.96, 0, 4.32, 2.13, 4.32, ivory);
        post(0, 7.7, 0, 0.09, 1.51, 0.09, brass);
        wedge(0.92, 8.05, 0, 0.92, 1.88, 0.12, color).rotation.z = -pi / 2;
      });
      within(s * 10.57, 0, 1.14, (-s * pi) / 2, () => stall(color, "lanterns"));
    }
  }

  // Short shopfronts alternate with cottages on both sides of the roads.
  // These closed lots frame the larger, open-door story locations.
  function frontage(name: string, seed: number) {
    const shop = !!name;
    const color = [navy, berry, teal, plum, leaf, oak][seed % 6];
    const wall = [brick, plaster, "#b9cfc1", "#e0b480", "#d97c63", stone][(seed * 5 + 1) % 6];
    const height = shop ? 6.9 + (seed % 3) * 0.4 : seed % 3 === 0 ? 5.7 : 3.65;
    block(0, 0, 8, 9);
    box(0, height / 2, 0, 8, height, 9, wall);
    box(0, 0.23, 0, 8.06, 0.46, 9.08, stone);
    box(0, height, 0, 8.28, 0.24, 9.35, color);
    if (shop && seed % 3 === 0) {
      box(0, height + 0.46, 0, 8.13, 0.89, 9.14, brick);
      box(0, height + 0.93, 0, 8.32, 0.18, 9.32, ivory);
    } else if (seed % 2 === 0) {
      hip(0, height + 1.38, 0, 8.56, 2.8, 9.62, seed % 4 ? clay : slate);
    } else {
      wedge(0, height + 1.38, 0, 8, 2.76, 9.02, wall);
      for (const s of sides) box(s * 2, height + 1.39, 0, 5.27, 0.18, 9.56, shop ? copper : slate).rotation.z = -s * 0.604;
      disc(0, height + 1, 4.56, 0.95, 0.15, color);
      disc(0, height + 1, 4.65, 0.71, 0.08, amber);
    }
    box(2.65, height + 1.28, -2.65, 0.8, 3, 0.8, brick);
    box(2.65, height + 2.8, -2.65, 1, 0.2, 1, walnut);
    for (const s of sides) {
      box(s * 3.88, height / 2, 4.49, 0.23, height, 0.2, ivory);
      within(s * 2.39, 0, 4.51, 0, () => windowAt(0, 1.89, shop ? 2.44 : 1.51, shop ? 2.2 : 1.66, color));
      if (!shop) box(s * 2.39, 1.95, 5.24, 0.16, 3.82, 0.16, ivory);
      within(s * 2.1, 0, -4.5, pi, () => windowAt(0, 1.93, 1.6, 1.66, color));
      within(s * 4, 0, 0, (s * pi) / 2, () => {
        for (const x of [-2.1, 2.1]) {
          windowAt(x, 2, 1.5, 1.58, color);
          if (height > 5) windowAt(x, height - 1.37, 1.41, 1.64, color);
        }
        if (shop) sign(name, 0, 3.88, 0.16, 4.12);
      });
    }
    if (height > 5)
      for (const x of [-2.45, 0, 2.45]) within(x, 0, 4.51, 0, () => windowAt(0, height - 1.36, 1.31, 1.61, color));
    box(0, 1.43, 4.55, 1.59, 2.91, 0.18, color);
    box(0, 1.96, 4.65, 1.11, 1.21, 0.08, amber);
    disc(0.51, 1.1, 4.72, 0.14, 0.13, brass);
    if (shop) {
      box(0, 4.25, 4.54, 7.88, 1.36, 0.19, color);
      sign(name, 0, 4.25, 4.66, 4.8);
      awning(0, 3.41, 5.05, 7.86, 1.32, color);
    } else {
      box(0, 3.54, 5, 7.98, 0.2, 1.61, color).rotation.x = 0.16;
      box(0, 0.13, 4.93, 2.22, 0.26, 0.92, stone);
      plant(3.36, 0, 5.06, 0.57, true);
    }
  }

  function streetMaple(x: number, z: number, seed: number) {
    const leaves = ["#c54625", "#e28a20", "#ca3024", "#e6b22b", "#aa4522"];
    const h = 5.3 + (seed % 4) * 0.43;
    block(x, z, 0.42, 0.42);
    post(x, h * 0.42, z, 0.38, h * 0.84, 0.38, walnut);
    tuft(x, h + 0.86, z, 4.1, 4.33, 4.05, leaves[seed % 5]);
    for (let i = 0; i < 5; i++) {
      const a = (2 * pi * i) / 5 + seed;
      const dx = 1.61 * Math.sin(a),
        dz = 1.61 * Math.cos(a);
      beam(x, h * 0.48, z, x + dx, h, z + dz, 0.15, walnut);
      tuft(x + dx, h - 0.12 + (i % 2) * 0.61, z + dz, 3.43, 3.56, 3.44, leaves[(seed + (i % 2)) % 5]).rotation.y = a;
    }
  }
  function town() {
    const origin = { x: 0, y: TOWN_Y, z: 0 };
    for (const z of new Set(lots.map((l) => l.z))) {
      site(`Street frontage ${z}`, { ...origin, z }, () => {
        lots.forEach((lot, i) => {
          if (lot.z === z) within(lot.x, 0, 0, lot.facesNorth ? pi : 0, () => frontage(lot.name, i + z));
        });
      });
    }
    site("Bramblewick streets", origin, () => {
      streets.forEach((z, j) =>
        avenues.forEach((x, i) => {
          // Crossing stripes, paired street blades and gas lamps.
          for (let k = -2; k <= 2; k++) box(x + k * 0.84, 0.018, z - 4, 0.48, 0.022, 1.2, ivory);
          within(x - 3.27, 0, z - 3.26, 0, () => {
            block(0, 0, 0.36, 0.36);
            post(0, 2, 0, 0.13, 4, 0.13, iron);
            post(0, 0.35, 0, 0.34, 0.7, 0.34, iron);
            lantern(0, 4.1, 0);
            for (const s of [0, 1])
              within(0, 0, 0, (s * pi) / 2, () => {
                const y = 3.25 - s * 0.58;
                box(0, y, 0, 2.36, 0.56, 0.12, teal);
                for (const face of [0, pi])
                  within(0, 0, 0, face, () => sign(s ? avenueNames[i] : streetNames[j], 0, y, 0.075, 2.18));
              });
          });
        }),
      );
      for (const x of [-108, 108]) for (let i = 0; i < 8; i++) appleTree(x, 270 + i * 18, i);
      for (const x of [-93, -57, -22, 17, 55, 92]) appleTree(x, 262, Math.abs(x));
      // Front gardens on Rose Lane, narrower tree pits along the shopping strip.
      for (const x of [-78, -38, 0, 36, 76]) {
        for (const z of [292, 345, 380.6]) streetMaple(x, z, Math.abs(x + Math.round(z)));
        for (const z of [296, 386]) {
          block(x, z, 4.8, 0.38, false);
          for (const y of [0.36, 0.89]) box(x, y, z, 4.8, 0.12, 0.11, ivory);
          for (let i = -5; i <= 5; i++) {
            box(x + i * 0.46, 0.58, z, 0.18, 1.16, 0.16, ivory);
            hip(x + i * 0.46, 1.25, z, 0.25, 0.19, 0.22, ivory);
          }
        }
      }
      for (const x of [-91, -52, -23, 24, 50, 89]) {
        streetMaple(x, 333.6, Math.abs(x));
        for (const z of [326.56, 412.56]) {
          block(x, z, 1.94, 0.66, false);
          box(x, 0.35, z, 1.96, 0.7, 0.69, stone);
          for (let i = -3; i <= 3; i++) {
            tuft(x + i * 0.26, 0.85, z, 0.58, 0.58, 0.51, leaf);
            ball(x + i * 0.26, 1.08, z, 0.29, 0.31, 0.29, i % 2 ? berry : honey);
          }
        }
      }
      for (const x of [-79, -3, 74]) {
        streetMaple(x, 360, Math.abs(x));
        streetMaple(x + 7, 357, Math.abs(x + 1));
      }
      for (const x of [-78, -38, 0, 36, 76]) {
        within(x + 6, 0, 330, pi / 2, () => festoon(3.8, 6.51, 0, false));
      }
      for (const x of [-82, -48, -22, 22, 48, 82]) {
        block(x, 420, 3.2, 0.85, false);
        for (const s of sides) box(x + s * 1.27, 0.34, 420, 0.16, 0.68, 0.77, iron);
        box(x, 0.72, 420, 3.22, 0.13, 0.82, oak);
        box(x, 1.19, 419.62, 3.22, 0.6, 0.12, oak);
      }
      for (const [x, name] of [
        [-100, "Old Mail Trail"],
        [-18, "Maple Track"],
        [56, "Bell Trail"],
      ] as const) {
        for (const s of sides) {
          post(x + s * 3, 2.23, 254, 0.32, 4.46, 0.32, oak);
          block(x + s * 3, 254, 0.34, 0.34);
        }
        box(x, 4.35, 254, 6.75, 1.35, 0.25, pine);
        sign(name, x, 4.35, 254.15, 5.12);
        within(x, 0, 254, pi, () => sign("Bramblewick", 0, 4.35, 0.15, 4.95));
      }
    });
    site("Reed harbour", { x: 0, y: 0, z: SHORE }, () => {
      // The docks and moored boats are beyond the walkable bank.
      for (const x of [-54, 0, 64]) {
        box(x, 0.48, 12, 3.3, 0.39, 24, oak);
        for (let i = 0; i < 12; i++) for (const s of sides) post(x + 1.55 * s, 0.61, i * 2, 0.27, 1.79, 0.27, walnut);
        for (const s of sides)
          within(x + s * 4.7, 0, 10 + 4 * s, 0.17 * s, () => {
            drum(0, 0.34, 0, 3.87, 1.21, 9.3, s > 0 ? navy : berry);
            drum(0, 0.94, 0, 4.07, 0.22, 9.53, ivory);
            box(0, 1.48, -0.41, 2.3, 1.15, 3.4, timber);
            post(0, 5.55, 1.1, 0.14, 11.1, 0.14, walnut);
            wedge(0.77, 6.47, 1.1, 1.49, 7.81, 0.09, ivory);
          });
      }
    });
  }
  function splitPine() {
    for (const s of sides) {
      beam(0, 0, -6.6, s * 2.36, 9, -6.6, 0.9, oak);
      for (let i = 0; i < 4; i++) peak(s * 2.38, 8.6 + i * 1.8, -6.6, 6.5 - i, 4.7, 6.5 - i, pine);
      block(s * 0.54, -6.6, 1.5, 1.3);
      for (let i = 0; i < 7; i++) {
        const r = 2 + i * 0.45;
        tuft(s * 11, r * 0.18, 4 - i * 3, r, r * 0.91, r * 1.3, i % 2 ? "#897769" : "#958e80");
        block(s * 11, 4 - i * 3, r * 0.78, r);
      }
    }
    sign(ZONE_LABEL.pass, 0, 3.58, -5.91, 4.6);
    box(0, 3.58, -6.02, 4.85, 1.29, 0.2, walnut);
  }
  function building(key: ZoneId, wall: Finish, trim: string) {
    site(ZONE_LABEL[key], SITES[key], () => {
      shell(key, wall, trim);
      furnish(key, trim);
    });
  }
  building("home", plaster, teal);
  building("bakery", plaster, berry);
  building("station", brick, navy);
  building("post", brick, berry);
  building("mill", timber, walnut);
  building("glasshouse", glass, teal);
  building("tower", stone, navy);
  building("theatre", plum, brass);
  building("inn", plaster, walnut);
  building("boathouse", pine, navy);
  site(ZONE_LABEL.market, SITES.market, market);
  site(ZONE_LABEL.orchard, SITES.orchard, orchard);
  site(ZONE_LABEL.fair, SITES.fair, fair);
  site(ZONE_LABEL.pass, SITES.pass, splitPine);
  town();
  return group;
}
