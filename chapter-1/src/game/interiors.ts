import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BEDROOMS, CHAIRS, COTTAGE_PROPS, COUNTER, DECK, DINING, DOORS, FACADES, GRILL,
  HALF_OPENING, PARTITIONS, PORCH, RACK, RECLINERS, ROOM_DOORS, SOFA, TOILET, TV_STAND, VANITY, WING,
} from "./cottageLayout";

const oak = "#925631",
  walnut = "#542f24",
  honey = "#cb8950",
  iron = "#30333a";
const flax = "#f9e5ba",
  brass = "#edb65b",
  pine = "#255752",
  madder = "#a33835";
const sides = [-1, 1];
const halfPi = Math.PI / 2;
type Rect = [number, number, number, number];
const rug: Rect = [8, 8, 620, 420];
const quilt: Rect = [648, 8, 368, 312];
const board: Rect = [8, 448, 488, 368];
const bay: Rect = [512, 448, 504, 280];
const portrait: Rect = [808, 744, 208, 272];
const dial: Rect = [512, 744, 152, 152];
const halo: Rect = [680, 744, 112, 112];
const grain: Rect = [8, 840, 488, 176];
const sails: Rect = [512, 910, 164, 106];
const lighthouse: Rect = [690, 910, 102, 106];
const moonrise: Rect = [648, 338, 122, 82];
const screen: Rect = [844, 336, 168, 94];
const white: Rect = [800, 384, 0, 0];

// One shared sheet for both scenes. Keep gutters between pictures for mip filtering.
let sheet: THREE.CanvasTexture | undefined;
function artwork(): THREE.CanvasTexture {
  if (sheet) return sheet;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  function paint([x, y, w, h]: Rect, background: string, draw: (w: number, h: number) => void) {
    c.save();
    c.translate(x, y);
    c.fillStyle = background;
    c.fillRect(-3, -3, w + 6, h + 6);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw(w, h);
    c.restore();
  }
  function poly(color: string, ...points: number[]) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fill();
  }
  function disc(color: string, x: number, y: number, r: number) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  function weave(w: number, h: number) {
    c.fillStyle = "#ffdb9d26";
    for (let i = 0; i < w; i += 3) c.fillRect(i, 0, 1, h);
    c.fillStyle = "#35122938";
    for (let i = 0; i < h; i += 4) c.fillRect(0, i, w, 1);
  }
  c.fillStyle = "white";
  c.fillRect(660, 330, 350, 106);
  paint(screen, "#101722", (w, h) => {
    poly("#1b2734", 0, 0, w, 0, w, 12, 0, 81);
    poly("#293846", 0, 0, 84, 0, 0, h);
    poly("#344554", 20, 0, 48, 0, 0, 55, 0, 31);
  });
  paint(moonrise, "#344370", (w, h) => {
    for (let i = 0; i < 26; i++) disc(flax, (i * 43) % w, (i * i * 17) % 43, 0.64);
    disc("#fff1b8", 83, 26, 13);
    poly("#576487", 0, 42, 35, 28, 57, 45, 94, 39, w, 26, w, h, 0, h);
    poly("#397a93", 0, 47, w, 47, w, h, 0, h);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? "#e2b37d" : "#93b7be";
      c.fillRect(77 - i + i % 3 * 4, 49 + i * 3, 8 + i, 1.3);
    }
    poly("#162f41", 0, 41, 62, 72, w, 62, w, h, 0, h);
    for (const x of [6, 19, 28, 43, 105, 117]) {
      const y = 9 + (x * 7) % 29;
      for (let j = 0; j < 3; j++) poly("#142b39", x, y + j * 10, x - 8 - j, y + 28 + j * 10, x + 8 + j, y + 28 + j * 10);
    }
  });
  paint(sails, "#ed9167", (w, h) => {
    disc("#ffe6a1", 112, 37, 22);
    poly("#966069", 0, 35, 56, 52, 91, 45, 118, 54, w, 31, w, 63, 0, 63);
    poly("#275970", 0, 55, w, 55, w, h, 0, h);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 3 ? "#5b9b9c" : "#ffc383";
      c.fillRect(i * 61 % w, 58 + i * 4, 29, 2);
    }
    poly(flax, 55, 10, 55, 70, 19, 70);
    poly("#c64b3e", 59, 21, 59, 70, 83, 70);
    poly("#182e42", 15, 73, 87, 73, 74, 82, 26, 82);
  });
  paint(lighthouse, "#7dc1ca", (w, h) => {
    disc("#ffdf97", 28, 30, 18);
    poly("#356980", 0, 59, w, 59, w, h, 0, h);
    poly("#2e504b", 0, 95, 45, 72, w, 69, w, h, 0, h);
    poly(flax, 53, 34, 70, 34, 77, 76, 46, 76);
    poly(madder, 46, 33, 77, 33, 77, 38, 46, 38);
    poly(madder, 49, 23, 61, 13, 74, 23);
    c.fillStyle = "#283540";
    c.fillRect(53, 23, 17, 10);
    c.fillRect(59, 62, 6, 14);
    disc(brass, 61, 28, 4);
  });
  paint(grain, "#f6e9da", (w, h) => {
    for (let i = 0; i < 60; i++) {
      const y = (i * 47) % h;
      const x = ((i * 37) % w) - 80;
      poly(i % 4 ? "#80594824" : "#ffffff98", x, y, x + 135, y + 3, x + 325, y - 2, x + 110, y);
    }
    for (const x of [96, 352]) {
      c.fillStyle = "#5f342f48";
      c.beginPath();
      c.ellipse(x, (x % h) + 38, 21, 6, 0.06, 0, Math.PI * 2);
      c.fill();
    }
  });
  paint(rug, "#922f31", (w, h) => {
    [flax, pine, brass, walnut, "#dd7443", flax].forEach((color, i) => {
      const m = 8 + i * 10;
      c.strokeStyle = color;
      c.lineWidth = i % 2 ? 13 : 6;
      c.strokeRect(m, m, w - m * 2, h - m * 2);
    });
    for (const x of [150, 310, 470]) {
      c.save();
      c.translate(x, 210);
      for (const [i, color] of [brass, pine, flax, madder, brass].entries()) {
        const a = 84 - i * 18,
          b = a * 1.48;
        poly(color, 0, -b, a, 0, 0, b, -a, 0);
      }
      for (const side of sides) {
        for (const k of sides) {
          const y = side * 102;
          poly(flax, k * 56, y - 21, k * 70, y, k * 56, y + 21, k * 42, y);
        }
      }
      c.restore();
    }
    weave(w, h);
  });
  paint(quilt, flax, (w, h) => {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(40 + i * 72, 48 + j * 72);
        c.fillStyle = (i + j) % 2 ? "#bd5340" : "#7e2e31";
        c.fillRect(-35, -35, 70, 70);
        for (let k = 0; k < 4; k++) {
          poly((i + j) % 2 ? flax : "#e8a359", 0, 0, -12, -12, 0, -32, 12, -12);
          poly(pine, 13, -13, 32, -32, 32, -13);
          c.rotate(halfPi);
        }
        c.restore();
      }
    }
    weave(w, h);
  });
  paint(bay, "#f7bd77", (w, h) => {
    disc("#fff4c6", 324, 103, 51);
    poly("#a67772", 0, 150, 50, 84, 130, 130, 223, 90, 390, 136, w, 85, w, 175, 0, 175);
    c.fillStyle = "#4e9d9e";
    c.fillRect(0, 150, w, h);
    for (let i = 0; i < 21; i++) {
      c.fillStyle = i % 2 ? "#ffe8a6" : "#efaa64";
      c.fillRect(319 + ((i * 17) % 48) - 34, 154 + 5 * i, 16 + i, 3);
    }
    poly(pine, 0, 70, 154, 90, 177, 125, 235, 147, 238, 171, 0, 187);
    for (const x of [24, 84, 121, 405, 472]) {
      const y = 16 + ((x * 11) % 79);
      for (let j = 0; j < 4; j++) {
        const a = 18 + j * 8;
        poly("#17383d", x, y + 28 * j, x + a, y + 69 + j * 28, x - a, y + 69 + j * 28);
      }
    }
    poly("#203943", 0, 190, 178, 218, 267, 264, 504, 167, 504, 280, 0, 280);
  });
  paint(board, "#b87542", (w, h) => {
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = i % 2 ? "#733e3044" : "#ffcf8444";
      c.fillRect((i * 139) % w, (i * i * 7 + 41 * i) % h, 3, 2);
    }
    const pins = [
      [98, 48],
      [353, 58],
      [236, 194],
      [410, 238],
      [62, 220],
    ];
    pins.forEach(([x, y], i) => {
      c.save();
      c.translate(x, y);
      c.rotate(i % 2 ? 0.11 : -0.15);
      c.fillStyle = "#6f372e";
      c.fillRect(-53, -4, 116, 126);
      c.fillStyle = i % 2 ? "#fffbdf" : "#edcd8d";
      c.fillRect(-58, -9, 116, 126);
      if (i === 0 || i === 3) {
        c.drawImage(canvas, ...bay, -50, 9, 100, 77);
      } else {
        c.fillStyle = walnut;
        for (let j = 0; j < 6; j++) c.fillRect(-44, 16 + 13 * j, 51 + j * 7, 3);
      }
      c.restore();
    });
    c.strokeStyle = "#982323";
    c.lineWidth = 5;
    c.beginPath();
    for (const [x, y] of pins) c.lineTo(x, y);
    c.stroke();
    for (const [x, y] of pins) {
      disc("#831f22", x, y, 10);
      disc("#fa7450", x - 3, y - 3, 5);
    }
  });
  paint(portrait, "#f6dfb3", () => {
    c.fillStyle = "#bf9c75";
    c.fillRect(11, 12, 186, 220);
    poly("#866248", 11, 88, 85, 124, 197, 93, 197, 232, 11, 232);
    disc("#432f27", 103, 81, 51);
    poly("#33292a", 21, 232, 34, 170, 76, 137, 70, 118, 141, 117, 136, 139, 174, 168, 188, 232);
    poly("#f2c78b", 64, 83, 91, 56, 139, 77, 131, 115, 103, 135, 76, 117);
    for (const x of [87, 119]) disc(walnut, x, 92, 4);
    poly("#a17852", 69, 129, 103, 151, 143, 128, 103, 193);
    disc("#ffe1a1", 103, 153, 10);
    c.fillStyle = walnut;
    c.font = "italic 17px Georgia, serif";
    c.fillText("M. Hargreave, 1887", 26, 257);
  });
  paint(dial, "#6b3e2a", () => {
    disc(brass, 76, 76, 75);
    disc(flax, 76, 76, 68);
    c.translate(76, 76);
    c.fillStyle = iron;
    for (let i = 0; i < 12; i++) {
      c.fillRect(-3, -62, 6, 13);
      c.rotate(Math.PI / 6);
    }
    poly(iron, -4, 4, -35, -24, 3, -5, 26, -43, 5, 3);
    disc(madder, 0, 0, 7);
  });
  paint(halo, "#000", (w, h) => {
    const g = c.createRadialGradient(56, 56, 0, 56, 56, 56);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.45, "#747474");
    g.addColorStop(1, "#000");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

// Bake static transforms and colour into the vertices: one opaque shadow caster,
// one unlit mesh for glass/fire and one additive mesh for soft light spill.
class Dressing {
  private solid: THREE.BufferGeometry[] = [];
  private lit: THREE.BufferGeometry[] = [];
  private spill: THREE.BufferGeometry[] = [];
  private panes: THREE.BufferGeometry[] = [];
  constructor(readonly night: boolean) {}

  private add(
    g: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    [u, v, w, h] = white,
    target = this.solid,
    vertical = false,
  ) {
    const uv = g.getAttribute("uv");
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i),
        b = uv.getY(i);
      uv.setXY(i, (u + (vertical ? b : a) * w) / 1024, 1 - (v + (1 - (vertical ? a : b)) * h) / 1024);
      rgb.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    target.push(g.translate(x, y, z));
  }

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, rx = 0, wood = false) {
    this.add(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateX(rx), color, x, y, z, wood ? grain : white, this.solid, h > w);
  }

  timber(color: string, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0) {
    this.box(color, x, y, z, w, h, d, rz, 0, true);
  }

  round(
    color: string,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
    rx = 0,
    rz = 0,
    luminous = false,
  ) {
    this.add(
      new THREE.CylinderGeometry(top, bottom, h, 8).rotateZ(rz).rotateX(rx),
      color,
      x,
      y,
      z,
      white,
      luminous ? this.lit : this.solid,
    );
  }

  bud(color: string, x: number, y: number, z: number, r: number, height = r, tilt = 0) {
    this.add(new THREE.SphereGeometry(1, 6, 4).scale(r, height, r).rotateZ(tilt), color, x, y, z);
  }

  print(rect: Rect, x: number, y: number, z: number, w: number, h: number, flat = false, yaw = 0) {
    this.add(new THREE.PlaneGeometry(w, h).rotateX(flat ? -halfPi : 0).rotateY(yaw), "#ffffff", x, y, z, rect);
  }

  cushion(color: string, x: number, y: number, z: number, w: number, h: number, depth: number, tilt = 0, roll = 0) {
    const pad = mergeVertices(new RoundedBoxGeometry(w, h, depth, 1, 0.085));
    this.add(pad.rotateZ(roll).rotateX(tilt), color, x, y, z);
  }

  pane(x: number, y: number, z: number, w: number, h: number, sideWall = false) {
    this.panes.push(new THREE.PlaneGeometry(w, h).rotateY(sideWall ? halfPi : 0).translate(x, y, z));
  }

  light(color: string, x: number, y: number, z: number, w: number, h: number, spill = false, flat = false) {
    this.add(
      new THREE.PlaneGeometry(w, h).rotateX(flat ? -halfPi : 0),
      color,
      x,
      y,
      z,
      spill ? halo : white,
      spill ? this.spill : this.lit,
    );
  }

  finish(group: THREE.Group) {
    const map = artwork();
    const batch = (parts: THREE.BufferGeometry[], material: THREE.Material, shadows: boolean) => {
      if (!parts.length) {
        material.dispose();
        return;
      }
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.receiveShadow = mesh.castShadow = shadows;
      group.add(mesh);
    };
    batch(this.solid, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.88, flatShading: true }), true);
    if (this.panes.length) {
      batch(this.panes, new THREE.MeshStandardMaterial({
        color: "#b4dcde", roughness: 0.14, side: THREE.DoubleSide,
        transparent: true, opacity: 0.13, depthWrite: false,
      }), false);
    }
    batch(this.lit, new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    batch(
      this.spill,
      new THREE.MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        fog: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: this.night ? 0.46 : 0.2,
      }),
      false,
    );
  }
}

function lantern(d: Dressing, x: number, y: number, z: number) {
  d.round(iron, x, y - 0.135, z, 0.116, 0.14, 0.065);
  d.round(iron, x, y + 0.155, z, 0.044, 0.16, 0.1);
  d.bud(brass, x, y + 0.226, z, 0.034);
  d.round(d.night ? "#ffe49a" : "#ffd07c", x, y, z, 0.104, 0.093, 0.22, 0, 0, true);
  for (const s of sides) d.box(iron, x + s * 0.08, y, z + 0.065, 0.018, 0.25, 0.018);
  d.light("#ff9b3a", x, y, z + 0.13, 0.93, 1.12, true);
}

function books(d: Dressing, x: number, y: number, z: number, n: number) {
  const covers = [pine, madder, "#40547a", honey, "#885038", "#749486"];
  for (let i = 0; i < n; i++) {
    const h = 0.22 + ((i * 7 + n) % 5) * 0.026;
    d.box(covers[i % covers.length], x, y + h / 2, z, 0.078, h, 0.19);
    d.box(brass, x, y + h - 0.045, z + 0.097, 0.075, 0.012, 0.008);
    x += 0.083;
  }
}

function bouquet(d: Dressing, x: number, y: number, z: number, color: string) {
  for (let i = -2; i <= 2; i++) {
    const dx = i * 0.045,
      h = 0.18 + 0.05 * Math.sin(i * 4);
    d.bud(i % 2 ? "#466932" : "#8ca944", x + dx, y + 0.065, z + 0.04, 0.054, 0.14, -i * 0.48);
    d.box("#66863d", x + dx, y + h / 2, z, 0.015, h, 0.015);
    d.bud(i % 2 ? color : flax, x + dx, y + h, z, 0.046);
    d.bud("#ffb73f", x + dx, y + h, z + 0.035, 0.022);
  }
}

function walls(d: Dressing) {
  // Timber lining and casing on the street side.
  d.timber(walnut, 0, 2.66, -4.44, 12.42, 0.23, 0.32);
  d.timber(honey, 0, 2.51, -4.36, 12.15, 0.07, 0.14);
  d.timber(oak, 0, 0.75, -4.48, 12.2, 0.095, 0.17);
  d.timber(oak, -1.17, 1.28, -4.61, 0.58, 2.55, 0.16);
  for (const x of [-6, -3.33, -1.44, 1.42, 3.06, 4.57, 6]) {
    d.timber(walnut, x, 1.3, -4.417, 0.17, 2.6, 0.23);
    d.timber(oak, x, 2.44, -4.39, 0.245, 0.12, 0.27);
    d.bud(iron, x, 2.44, -4.245, 0.035);
  }
  for (const s of sides) {
    d.timber(oak, s * 5.68, 2.24, -4.38, 0.95, 0.125, 0.15, -s * 0.78);
    // Bunched, belted curtain panels flank the existing pane.
    for (let i = 0; i < 5; i++) {
      const x = 0.1 + s * (0.91 + i * 0.093);
      d.box(i % 2 ? "#43736d" : pine, x, 1.62, -4.325 + (i % 2) * 0.05, 0.115, 1.44, 0.105, s * (2 - i) * 0.022);
      d.bud(brass, x, 2.36, -4.305, 0.044);
    }
    d.box(brass, 0.1 + s * 1.09, 1.52, -4.218, 0.48, 0.077, 0.04);
  }
  d.timber(walnut, 0.1, 2.36, -4.34, 2.85, 0.072, 0.09);
  d.timber(oak, 0.1, 1.7, -4.464, 0.047, 1.12, 0.06);
  d.timber(oak, 0.1, 1.88, -4.46, 1.64, 0.045, 0.06);
  doorTrim(d, true);
  d.timber(walnut, 2.24, 1.69, -4.46, 1.3, 0.87, 0.12);
  d.box(brass, 2.24, 1.69, -4.393, 1.21, 0.785, 0.03);
  d.print(bay, 2.24, 1.69, -4.373, 1.15, 0.72);
  framed(d, lighthouse, -5.55, 1.6, -4.436, 0.46);
  framed(d, sails, -3.66, 1.84, -4.436, 0.34);

  // Narrow bookcase beside the TV.
  d.timber(walnut, 5.4, 1.07, -4.455, 0.98, 2.1, 0.19);
  for (const s of sides) d.timber(oak, 5.4 + s * 0.46, 1.08, -4.29, 0.09, 2.13, 0.37);
  for (let i = 0; i < 5; i++) {
    const y = 0.135 + i * 0.49;
    d.timber(honey, 5.4, y, -4.25, 1, 0.07, 0.39);
    if (i < 4) books(d, 5.04 + (i % 2) * 0.18, y + 0.035, -4.19, i % 2 ? 7 : 9);
  }
  lantern(d, 5.21, 2.3, -4.19);
}

function hearth(d: Dressing) {
  d.box("#221b21", 0.2, 0.585, -3.774, 1.055, 0.9, 0.046);
  d.box("#6a5b54", 0.2, 0.094, -3.766, 2.25, 0.14, 0.72);
  const stones = ["#bba889", "#d9cdb5", "#978f85", "#b8b2a8"];
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      d.box(
        stones[(i + s + 1) % 4],
        0.2 + s * 0.747,
        0.28 + i * 0.24,
        -3.82,
        0.48 - (i % 2) * 0.046,
        0.226,
        0.359 + (i % 2) * 0.048,
      );
    }
    d.round(walnut, 0.2, 0.27, -3.602 + s * 0.057, 0.085, 0.082, 0.82, 0, halfPi + s * 0.16);
    d.round(iron, 0.2 + s * 0.345, 0.296, -3.5, 0.025, 0.037, 0.27);
  }
  for (let i = -2; i <= 2; i++) {
    d.box(stones[(i + 2) % 4], 0.2 + i * 0.409, 1.176, -3.82, 0.4, 0.195, 0.465);
    const h = [0.27, 0.47, 0.58, 0.34, 0.41][i + 2];
    d.round("#ff7330", 0.2 + i * 0.122, 0.325 + h / 2, -3.641, 0, 0.13, h, 0, 0.22 * Math.sin(i + 1), true);
    d.round("#ffdf77", 0.19 + i * 0.122, 0.32 + h * 0.3, -3.54, 0, 0.075, h * 0.64, 0, -0.19, true);
    d.round("#ffab45", 0.2 + i * 0.145, 0.88 - Math.cos(i * 3) * 0.09, -3.615, 0, 0.016, 0.045, 0, -0.29, true);
  }
  d.light("#ff7521", 0.2, 0.57, -3.448, 2.23, 1.84, true);
  d.light("#ff9439", 0.2, 0.031, -3.2, 3.1, 2.46, true, true);
  d.timber(walnut, 0.2, 1.326, -3.961, 2.36, 0.126, 0.913);
  d.timber(honey, 0.2, 1.376, -3.961, 2.42, 0.036, 0.94);
  d.print(dial, 0.85, 1.55, -3.784, 0.272, 0.272);
  for (const s of sides) d.bud(brass, 0.85 + s * 0.097, 1.73, -3.852, 0.065, 0.045, -s * 0.3);
  d.round("#9e4a33", -0.61, 1.49, -3.8, 0.135, 0.092, 0.19);
  bouquet(d, -0.61, 1.583, -3.8, "#dc666b");
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const x = 2.56 - i * 0.242 - row * 0.121,
        y = 0.15 + row * 0.209;
      const z = -3.8 - ((i + row) % 3) * 0.046;
      d.round(walnut, x, y, z - 0.25, 0.12, 0.114, 0.5, halfPi);
      d.round(honey, x, y, z, 0.094, 0.092, 0.014, halfPi);
    }
  }
}

function table(d: Dressing, x: number, z: number, w: number, depth: number, height: number) {
  const h = height - 0.1;
  d.timber(honey, x, height - 0.05, z, w, 0.1, depth);
  for (const s of sides) {
    const edge = z + s * (depth / 2 - 0.1);
    d.timber(walnut, x, h - 0.07, edge, w - 0.14, 0.13, 0.054);
    for (const a of sides) d.round(oak, x + a * (w / 2 - 0.1), h / 2, edge, 0.067, 0.05, h);
  }
}

// The origin is the wall surface, with the print facing into the room.
function framed(d: Dressing, image: Rect, x: number, y: number, z: number, width: number, yaw = 0) {
  const height = width * image[3] / image[2];
  const dx = Math.round(Math.sin(yaw)), dz = Math.round(Math.cos(yaw));
  const layer = (color: string, margin: number, offset: number) => {
    const w = width + margin, depth = 0.035;
    d.timber(color, x + dx * offset, y, z + dz * offset, dx ? depth : w, height + margin, dx ? w : depth);
  };
  layer(walnut, 0.22, 0.018);
  layer(flax, 0.134, 0.041);
  d.print(image, x + dx * 0.061, y, z + dz * 0.061, width, height, false, yaw);
}

function bedroom(d: Dressing, bed: (typeof BEDROOMS)[number], accent: string) {
  // Put the pillows against the outer wall, leaving the foot toward the hall.
  const side = Math.sign(bed.x);
  d.timber(walnut, bed.x, 0.26, bed.z, 1.95, 0.44, 1.18);
  d.box(flax, bed.x, 0.53, bed.z, 1.85, 0.15, 1.13);
  d.timber(oak, bed.x + side * 0.88, 0.51, bed.z, 0.128, 0.986, 1.18);
  for (const s of sides) {
    d.round(walnut, bed.x + side * 0.87, 0.54, bed.z + s * 0.56, 0.066, 0.081, 1.048);
    d.bud(honey, bed.x + side * 0.87, 1.086, bed.z + s * 0.56, 0.097);
    d.box("#f4d7ae", bed.x + side * 0.58, 0.655, bed.z + s * 0.236, 0.368, 0.146, 0.43, side * 0.194);
    d.box(accent, bed.x - side * 0.25, 0.535, bed.z + s * 0.554, 1.241, 0.31, 0.056);
  }
  d.box(accent, bed.x - side * 0.26, 0.647, bed.z, 1.247, 0.091, 1.105);
  d.print(quilt, bed.x - side * 0.26, 0.696, bed.z, 0.97, 0.89, true);
  d.box(flax, bed.x + side * 0.34, 0.678, bed.z, 0.152, 0.11, 1.185);

  const { dresserX: x, dresserZ: z } = bed;
  const face = Math.sign(bed.z - z);
  d.timber(walnut, x, 0.48, z, 1.28, 0.91, 0.55);
  d.timber(honey, x, 0.96, z, 1.34, 0.07, 0.61);
  for (const y of [0.21, 0.49, 0.77]) {
    d.timber(oak, x, y, z + face * 0.28, 1.19, 0.25, 0.05);
    for (const s of sides) d.bud(brass, x + s * 0.34, y, z + face * 0.33, 0.04);
  }
  lantern(d, x + 0.38, 1.16, z);
  books(d, x - 0.54, 1, z, 5);
  const wall = side < 0 ? WING.bathBack : WING.center;
  framed(d, side < 0 ? bay : face > 0 ? sails : lighthouse, x, 1.85, wall + face * 0.09,
    face < 0 && side > 0 ? 0.69 : 1.02, face > 0 ? 0 : Math.PI);
}

function clothesRack(d: Dressing) {
  const { x, z, w, d: depth, bottom, rail, top } = RACK;
  for (const side of sides) {
    const post = x + side * (w / 2 - 0.036);
    d.timber(walnut, post, top / 2, z, 0.066, top, 0.085);
    d.timber(oak, post, 0.061, z, 0.09, 0.086, depth);
    d.bud(brass, post, rail, z + 0.049, 0.029);
  }
  for (const y of [bottom, top]) {
    d.timber(honey, x, y - 0.033, z, w, 0.066, depth);
    d.timber(oak, x, y - 0.058, z + depth / 2, w, 0.025, 0.02);
  }
  d.round(brass, x, rail, z, 0.022, 0.022, w, 0, halfPi);
}

function kitchen(d: Dressing) {
  // A four-place table at the bay end, clear of the route to the back rooms.
  table(d, DINING.x, DINING.z, DINING.w, DINING.d, 0.78);
  d.box("#52736c", DINING.x, 0.786, DINING.z, 0.38, 0.012, DINING.d);
  d.round(pine, DINING.x, 0.89, DINING.z, 0.085, 0.11, 0.2);
  bouquet(d, DINING.x, 0.99, DINING.z, madder);
  for (const { x, z, w, d: depth, side } of CHAIRS) {
    d.timber(oak, x, 0.46, z, w, 0.08, depth);
    const back = z + side * 0.19;
    for (const s of sides) {
      d.timber(walnut, x + s * 0.18, 0.24, z - side * 0.17, 0.055, 0.44, 0.055);
      d.timber(walnut, x + s * 0.18, 0.52, back, 0.055, 1, 0.055);
    }
    d.timber(honey, x, 0.94, back, w, 0.13, 0.06);
    for (const offset of [-0.09, 0, 0.09]) d.round(oak, x + offset, 0.69, back, 0.018, 0.018, 0.4);
    d.round("#fff1d5", x, 0.794, DINING.z + side * 0.27, 0.152, 0.13, 0.026);
  }

  // The counter shares the bathroom wall and faces the table (+Z).
  const { x, z, w, d: depth } = COUNTER;
  d.box(pine, x, 0.46, z, w, 0.88, depth);
  d.timber(honey, x, 0.93, z, w + 0.04, 0.08, depth + 0.08);
  for (const offset of [-1.14, -0.38, 0.38, 1.14]) {
    d.box("#46746a", x + offset, 0.49, z + 0.39, 0.73, 0.72, 0.04);
    d.bud(brass, x + offset, 0.73, z + 0.43, 0.036);
    d.timber(oak, x + offset, 2, z - 0.18, 0.74, 0.8, 0.4);
    d.bud(brass, x + offset, 1.72, z + 0.04, 0.034);
  }
  const range = x + 1.04, sink = x - 0.72;
  d.box(iron, range, 0.98, z, 0.83, 0.04, 0.65);
  for (const a of sides) for (const b of sides)
    d.round("#8e9493", range + a * 0.19, 1.01, z + b * 0.15, 0.116, 0.116, 0.02);
  d.box(iron, range, 0.46, z + 0.42, 0.64, 0.52, 0.04);
  d.box("#c6cecb", range, 0.73, z + 0.45, 0.64, 0.05, 0.07);
  d.box("#d3dfde", sink, 0.98, z, 0.91, 0.04, 0.56);
  d.box("#748f94", sink, 1.005, z, 0.8, 0.02, 0.46);
  d.round(iron, sink, 1.12, z - 0.31, 0.025, 0.025, 0.31);
  d.box(iron, sink, 1.27, z - 0.2, 0.05, 0.05, 0.25);
}

// Build the plaster, lap siding and trim around the same opening so the view
// through a pane works from either side, including along the bathroom wall.
function facade(d: Dressing, { wall, side, window }: (typeof FACADES)[number]) {
  const sideways = wall.d > wall.w;
  const center = sideways ? wall.z : wall.x;
  const length = Math.max(wall.w, wall.d);
  const start = center - length / 2, end = center + length / 2;
  const piece = (color: string, u: number, y: number, out: number, w: number, h: number, depth: number) => {
    if (sideways) d.timber(color, wall.x + side * out, y, u, depth, h, w);
    else d.timber(color, u, y, wall.z + side * out, w, h, depth);
  };
  const head = 2.3;
  function panel(a: number, b: number, bottom: number, top: number) {
    const u = (a + b) / 2;
    piece("#f0e5cd", u, (bottom + top) / 2, 0, b - a, top - bottom, 0.18);
    for (let i = 0; i < 16; i++) {
      const y = 0.025 + (i + 0.5) * 0.175;
      if (y > bottom && y < top) piece(i % 2 ? "#e2e2d8" : "#d7d9d3", u, y, 0.105, b - a, 0.176, 0.045);
    }
  }
  piece(oak, center, 0.1, -0.1, length, 0.16, 0.045);
  const { center: u, width, sill } = window;
  const left = u - width / 2, right = u + width / 2;
  const y = (sill + head) / 2, height = head - sill;
  panel(start, left, 0, 2.825);
  panel(right, end, 0, 2.825);
  panel(left, right, 0, sill);
  panel(left, right, head, 2.825);
  d.pane(sideways ? wall.x : u, y, sideways ? u : wall.z, width, height, sideways);
  const trim = "#fff8df";
  for (const s of sides) {
    piece(trim, u + s * width / 2, y, 0, 0.105, height + 0.1, 0.34);
    if (width > 1.5) {
      const shutter = u + s * (width / 2 + 0.24);
      piece(pine, shutter, y, 0.16, 0.34, height + 0.07, 0.075);
      for (const band of sides) piece("#356761", shutter, y + band * 0.46, 0.21, 0.35, 0.095, 0.04);
    }
  }
  piece(trim, u, head, 0, width + 0.21, 0.12, 0.36);
  piece(trim, u, sill, 0, width + 0.24, 0.115, 0.45);
  piece(trim, u, head - 0.36, 0, width, 0.045, 0.085);
  if (width > 1.5) piece(trim, u, y, 0, 0.055, height, 0.085);
}

function wings(d: Dressing) {
  for (const wall of FACADES) facade(d, wall);
  for (const { x, z, w, d: depth } of PARTITIONS) {
    d.box("#ede0c6", x, 1.39, z, w, 2.78, depth);
    d.timber(oak, x, 0.1, z, w + 0.045, 0.16, depth + 0.045);
  }
  for (const { x, z } of ROOM_DOORS) {
    d.box("#ede0c6", x, 2.52, z, 0.18, 0.52, HALF_OPENING * 2);
    d.timber(oak, x, 2.26, z, 0.26, 0.13, HALF_OPENING * 2 + 0.17);
    for (const s of sides) d.timber(oak, x, 1.13, z + s * HALF_OPENING, 0.26, 2.26, 0.11);
  }
  for (const s of sides) {
    d.timber("#ebce9e", s * 8.85, 2.83, WING.center, 5.2, 0.17, WING.depth + 0.16);
    d.timber(walnut, s * 7.95, 2.67, WING.center, 0.22, 0.18, WING.depth);
  }
  BEDROOMS.forEach((bed, index) => bedroom(d, bed, [madder, pine, "#3d6279"][index]));
  clothesRack(d);
  kitchen(d);
  framed(d, sails, -11.31, 1.6, 0.6, 1.7, halfPi);
  framed(d, lighthouse, 7.86, 1.62, 3.23, 0.84, -halfPi);
  framed(d, moonrise, 7.86, 1.62, -1.67, 1.65, -halfPi);

  const white = "#f5f4e6";
  d.box(pine, VANITY.x, 0.45, VANITY.z, VANITY.w, 0.86, VANITY.d);
  d.box(white, VANITY.x, 0.91, VANITY.z, VANITY.w + 0.07, 0.1, VANITY.d + 0.06);
  d.bud("#92b2b9", VANITY.x, 0.96, VANITY.z, 0.22, 0.015);
  d.box("#afcfd3", -11.28, 1.65, VANITY.z, 0.06, 0.88, 0.72);
  d.box(white, -11.17, 0.56, TOILET.z, 0.26, 0.72, TOILET.d);
  d.round(white, TOILET.x + 0.09, 0.24, TOILET.z, 0.25, 0.16, 0.42);
  d.bud(white, TOILET.x + 0.09, 0.46, TOILET.z, 0.27, 0.05);
}

function lounge(d: Dressing) {
  const { x, z, w, d: depth } = TV_STAND;
  d.timber(walnut, x, 0.36, z, w, 0.5, depth);
  d.timber(honey, x, 0.64, z, w + 0.04, 0.074, depth + 0.03);
  for (const s of sides) {
    d.timber(oak, x + s * 0.714, 0.36, z + 0.261, 0.55, 0.4, 0.032);
    d.bud(brass, x + s * 0.53, 0.42, z + 0.29, 0.032);
    for (const a of sides) d.timber(walnut, x + s * 0.91, 0.074, z + a * 0.19, 0.09, 0.12, 0.09);
    d.box(iron, x + s * 0.64, 0.751, z, 0.053, 0.18, 0.061, s * 0.42);
    d.box(iron, x + s * 0.67, 0.69, z, 0.22, 0.025, 0.25);
  }
  d.box("#171a22", x, 1.34, z, 1.94, 1.1, 0.086);
  d.print(screen, x, 1.344, z + 0.045, 1.884, 1.052);
  d.light("#ff5138", x + 0.85, 0.805, z + 0.046, 0.022, 0.009);
  d.box(iron, x, 0.36, z + 0.26, 0.79, 0.4, 0.022);
  d.box("#171a22", x, 0.3, z + 0.283, 0.68, 0.11, 0.035);
  d.light("#75dcdb", x + 0.22, 0.3, z + 0.303, 0.1, 0.021);

  // The sofa looks down the aisle between two leather recliners.
  const sofa = SOFA;
  d.cushion(pine, sofa.x, 0.24, sofa.z, sofa.w, 0.29, sofa.d);
  d.cushion(pine, sofa.x, 0.62, sofa.z + 0.38, sofa.w, 0.74, 0.25, 0.1);
  for (let i = -1; i <= 1; i++) {
    const seatX = sofa.x + i * 0.74;
    d.cushion("#417974", seatX, 0.444, sofa.z - 0.12, 0.735, 0.18, 0.76);
    d.cushion("#376c69", seatX, 0.79, sofa.z + 0.21, 0.735, 0.57, 0.23, 0.17);
  }
  for (const s of sides) {
    d.cushion(pine, sofa.x + s * 1.21, 0.51, sofa.z - 0.07, 0.23, 0.42, 0.89);
    d.cushion(s < 0 ? "#d88839" : flax, sofa.x + s * 0.88, 0.742, sofa.z - 0.042, 0.43, 0.43, 0.16, 0.23, -s * 0.28);
    for (const a of sides) d.timber(walnut, sofa.x + s * 1.14, 0.096, sofa.z + a * 0.37, 0.11, 0.155, 0.11);
  }
  for (const { x, z, side } of RECLINERS) {
    const leather = "#a65636", seam = "#713725";
    d.round(iron, x, 0.108, z + 0.21, 0.34, 0.435, 0.17);
    d.cushion(seam, x, 0.319, z + 0.19, 1, 0.32, 0.81);
    d.cushion(leather, x, 0.49, z + 0.097, 0.75, 0.199, 0.76, -0.08);
    d.cushion(seam, x, 0.83, z + 0.528, 0.94, 0.98, 0.24, 0.36);
    d.cushion(leather, x, 0.843, z + 0.404, 0.76, 0.56, 0.24, 0.36);
    d.cushion("#bb6742", x, 1.19, z + 0.513, 0.84, 0.28, 0.26, 0.3);
    for (const s of sides) {
      d.cushion(seam, x + s * 0.45, 0.47, z + 0.16, 0.19, 0.43, 0.86);
      d.cushion(leather, x + s * 0.45, 0.685, z + 0.151, 0.22, 0.16, 0.89);
      d.box(iron, x + s * 0.26, 0.302, z - 0.366, 0.05, 0.062, 0.48, 0, 0.24);
    }
    d.cushion(leather, x, 0.43, z - 0.58, 0.74, 0.17, 0.49, -0.29);
    d.bud(brass, x + side * 0.548, 0.45, z + 0.32, 0.044);
  }
}

function furnishings(d: Dressing) {
  lounge(d);
  const mat = COTTAGE_PROPS.find((prop) => prop.kind === "rug");
  if (mat) {
    d.print(rug, mat.x, 0.064, mat.z, 3.18, 2.18, true);
    for (const s of sides) {
      for (let i = 0; i < 24; i++) {
        d.box(i % 3 ? flax : brass, mat.x + s * 1.639, 0.048, mat.z - 1.03 + i * 0.089, 0.119, 0.015, 0.043);
      }
    }
  }

  // The case desk, a little reading stool for the glasses and a spindle-back chair.
  // The original corkboard hit box is slightly recessed into its wood backing.
  d.print(board, -4.55, 1.7, -4.419, 1.13, 0.825);
  for (const s of sides) {
    d.timber(honey, -4.55, 1.7 + s * 0.444, -4.421, 1.24, 0.059, 0.078);
    d.timber(honey, -4.55 + s * 0.589, 1.7, -4.421, 0.058, 0.89, 0.078);
  }
  d.timber(honey, -3.6, 0.743, -3, 1.535, 0.059, 0.821);
  for (const y of [0.258, 0.536]) {
    d.timber(oak, -3.6, y, -2.636, 1.265, 0.248, 0.06);
    for (const s of sides) d.bud(brass, -3.6 + s * 0.352, y, -2.593, 0.033);
  }
  books(d, -3.796, 0.78, -3.191, 7);
  lantern(d, -4.129, 0.94, -2.988);
  table(d, -2.2, -1.6, 0.66, 0.566, 0.682);
  d.timber(honey, -1.414, 0.546, 0.442, 0.672, 0.08, 0.58);
  for (let i = -2; i <= 2; i++) d.round(oak, -1.42 + i * 0.139, 0.854, 0.197, 0.024, 0.031, 0.545);
  d.timber(oak, -1.42, 1.137, 0.197, 0.689, 0.11, 0.078);

  // The tabletop reaches all three pickup centres; the peg rail stays behind them.
  table(d, 1.5, 1, 1.24, 1.465, 0.76);
  d.timber(oak, 1.5, 0.264, 1, 1.11, 0.063, 1.355);
  d.timber(oak, 1.5, 1.144, 0.274, 1.132, 0.103, 0.061);
  for (const s of sides) {
    d.timber(walnut, 1.5 + s * 0.505, 0.976, 0.274, 0.064, 0.457, 0.064);
    d.bud(brass, 1.5 + s * 0.34, 1.151, 0.336, 0.038);
  }
  d.box(pine, 1.618, 0.369, 1.359, 0.578, 0.135, 0.553);
  d.box(flax, 1.607, 0.491, 1.346, 0.527, 0.106, 0.473);
}

export function dressCottage(group: THREE.Group, night: boolean): void {
  const d = new Dressing(night);
  walls(d);
  hearth(d);
  furnishings(d);
  wings(d);
  // A continuous ceiling, plank seams and exposed rafters.
  for (let i = 0; i < 32; i++) d.timber(i % 3 ? "#e0bc8c" : "#e8c998", 0, 2.83, -4.65 + i * 0.3, 12.5, 0.17, 0.302);
  for (const x of [-5.8, -3.3, -0.85, 1.6, 4.05, 5.8]) d.timber(walnut, x, 2.65, 0, 0.17, 0.22, 9.5);
  for (const x of [-3.1, 3.1]) {
    d.round(iron, x, 2.58, 0, 0.014, 0.015, 0.36);
    d.round(pine, x, 2.36, 0, 0.11, 0.26, 0.16);
    d.round("#ffdd95", x, 2.25, 0, 0.16, 0.09, 0.1, 0, 0, true);
  }
  lakeWall(d);
  // Low window seats and wool cushions leave a clear path to the deck.
  for (const side of sides) {
    const x = side * 3.65;
    d.timber(oak, x, 0.23, 4, 3.45, 0.46, 0.77);
    d.box("#e0c693", x, 0.51, 4, 3.46, 0.13, 0.79);
    for (let i = 0; i < 3; i++)
      d.box([pine, madder, "#c88439"][i], x + side * (0.15 + i * 0.6), 0.78, 4.17, 0.56, 0.51, 0.22, 0.08 - i * 0.1, 0.22);
    d.timber(walnut, x, 0.18, 3.61, 3.4, 0.07, 0.06);
  }
  d.finish(group);
  for (const x of [-8.6, -3.1, 3.1, 8.6]) {
    const light = new THREE.PointLight(night ? "#ffb15e" : "#ffe5bf", night ? 8 : 5, 8, 1.5);
    light.position.set(x, 2, 0);
    group.add(light);
  }
}

// The objects on the table, chair and desk are also the inventory hit targets.
export function cottageItem(id: string) {
  const group = new THREE.Group();
  const d = new Dressing(false);
  if (id === "uv-flashlight") {
    d.box("#683e81", 0, 0, 0, 0.44, 0.45, 0.27);
    d.bud("#8156a3", 0, 0.19, 0, 0.218, 0.12);
    d.box("#a27abe", 0, -0.058, -0.15, 0.35, 0.19, 0.106);
    d.box("#b695d1", 0, 0.112, -0.143, 0.42, 0.114, 0.075);
    d.box(honey, 0, -0.206, 0, 0.45, 0.072, 0.285);
    for (const s of sides) {
      d.box(oak, s * 0.134, 0.09, -0.19, 0.047, 0.178, 0.027);
      d.box(brass, s * 0.134, 0.049, -0.209, 0.064, 0.034, 0.023);
      d.timber(walnut, s * 0.06, 0.29, 0, 0.026, 0.115, 0.033);
    }
    d.timber(walnut, 0, 0.35, 0, 0.148, 0.033, 0.033);
    d.round(iron, -0.25, -0.03, 0, 0.044, 0.045, 0.31);
    d.round("#c5a1ff", -0.25, 0.133, 0, 0.07, 0.046, 0.068, 0, 0, true);
  } else if (id === "bucket-hat") {
    d.round("#dfb676", 0, 0, 0, 0.145, 0.257, 0.1);
    d.round("#f4cd8b", 0, 0.107, 0, 0.124, 0.16, 0.151);
    d.round(pine, 0, 0.07, 0, 0.16, 0.17, 0.043);
  } else if (id === "cottage-key") {
    for (let j = 0; j < 12; j++) {
      const t = (j * Math.PI) / 6;
      d.box(brass, 0.067 * Math.cos(t), 0.065 + 0.067 * Math.sin(t), 0, 0.046, 0.021, 0.026, t + halfPi);
    }
    d.box(brass, 0, -0.08, 0, 0.03, 0.17, 0.03);
    for (const y of [-0.143, -0.096]) d.box(brass, 0.027, y, 0, 0.067, 0.025, 0.03);
  } else if (id === "glasses") {
    for (const s of sides) {
      for (let j = 0; j < 12; j++) {
        const t = (j * Math.PI) / 6;
        d.box(walnut, s * 0.082 + 0.07 * Math.cos(t), 0.052 * Math.sin(t), 0, 0.04, 0.013, 0.02, t + halfPi);
      }
      d.box(oak, s * 0.15, 0.008, -0.09, 0.012, 0.012, 0.18);
    }
    d.box(walnut, 0, 0.008, 0, 0.04, 0.01, 0.02);
  } else {
    d.box(madder, 0, 0, 0, 0.44, 0.087, 0.36);
    d.box(madder, 0, -0.146, 0.18, 0.44, 0.36, 0.065);
    for (let i = -2; i <= 2; i++) {
      d.box(walnut, i * 0.088, 0, 0.025, 0.022, 0.09, 0.39);
      d.box(walnut, i * 0.088, -0.144, 0.18, 0.022, 0.367, 0.075);
      d.box(walnut, 0, -0.144 + i * 0.078, 0.18, 0.443, 0.023, 0.074);
      d.box(flax, 0, -0.126 + i * 0.078, 0.18, 0.444, 0.006, 0.076);
    }
  }
  d.finish(group);
  return group;
}

function doorTrim(d: Dressing, inside: boolean) {
  for (const { x, z, side } of Object.values(DOORS)) {
    const out = inside ? -side : side;
    const face = z + out * 0.2;
    for (const s of sides) d.timber(flax, x + s * 0.72, 1.18, face, 0.14, 2.35, 0.17);
    d.timber(flax, x, 2.34, face, 1.66, 0.15, 0.21);
    d.timber(walnut, x, 0.06, face, 1.57, 0.08, 0.43);
    for (const s of sides) {
      d.timber("#174f42", x + s * 0.28, 0.63, face, 0.46, 0.86, 0.07);
      d.timber("#314f53", x + s * 0.27, 1.66, face, 0.48, 0.86, 0.06);
      d.timber("#b3d3cc", x + s * 0.27, 1.66, face + out * 0.05, 0.41, 0.76, 0.04);
    }
    d.timber("#216659", x, 1.65, face + out * 0.09, 1.1, 0.044, 0.042);
    d.bud(brass, x + 0.52, 1.04, face + out * 0.12, 0.073);
  }
}

function lakeWall(d: Dressing) {
  // Actual openings, with the animated bay and cliffs visible beyond.
  for (const side of sides) {
    d.pane(side * 3.45, 1.65, 4.7, 5.3, 1.5);
    for (let i = 0; i < 5; i++)
      d.timber(i % 2 ? "#e1dfd3" : "#e8e6dc", side * 3.5, 0.08 + i * 0.16, 4.7, 5.6, 0.16, 0.22);
    d.timber(flax, side * 3.5, 0.86, 4.7, 5.65, 0.11, 0.38);
    for (const x of [0.79, 2.56, 4.33, 6.1]) {
      d.timber(flax, side * x, 1.68, 4.7, 0.105, 1.66, 0.16);
    }
    d.timber(flax, side * 3.45, 2.13, 4.7, 5.3, 0.052, 0.13);
  }
  d.timber(oak, 0, 2.61, 4.7, 12.5, 0.33, 0.3);
  d.timber(walnut, 0, 2.405, 4.7, 12.5, 0.09, 0.32);
}

export function cottageExterior(group: THREE.Group, night: boolean) {
  const d = new Dressing(night);
  const paint = "#e2e2d8",
    trim = "#fff9ed",
    roof = "#52565a";
  // Lapped cedar siding, stone foundation and a deep overhanging metal roof — living + wings.
  d.box("#756d60", 0, -0.72, 0, 12.34, 1.4, 9.48);
  for (const s of sides) d.box("#756d60", s * 8.8, -0.72, WING.center, 5.3, 1.4, WING.depth + 0.2);
  for (let i = 0; i < 16; i++) {
    const y = 0.12 + i * 0.175;
    const tint = i % 2 ? paint : "#d7d9d3";
    d.timber(tint, 0, y, -4.7, 12.46, 0.179, 0.23);
    for (const s of sides) {
      d.timber(tint, s * 6.1, y, (WING.rear + DOORS.garden.z) / 2, 0.06, 0.179, DOORS.garden.z - WING.rear);
    }
  }
  for (let i = 0; i < 13; i++) {
    const length = 9.56 * (1 - i / 13);
    d.timber(i % 2 ? paint : "#d7d9d3", 0, 2.86 + i * 0.16, 0, 12.42, 0.17, length);
  }
  for (const s of sides) {
    const slope = s * 0.415;
    d.box(roof, 0, 3.74, s * 2.65, 13.62, 0.19, 5.94, 0, slope);
    for (let i = -12; i <= 12; i++) d.box("#516063", i * 0.54, 3.856, s * 2.65, 0.045, 0.057, 5.93, 0, slope);
    d.timber(trim, 0, 2.59, s * 5.37, 13.76, 0.2, 0.16);
    for (const end of sides) {
      d.box(trim, end * 6.79, 3.74, s * 2.65, 0.18, 0.22, 5.98, 0, slope);
      d.timber(trim, end * 6.18, 1.38, s * 4.7, 0.23, 2.83, 0.28);
    }
  }
  // Flat wing roofs over the bedroom and kitchen additions.
  for (const s of sides) {
    d.box(roof, s * 8.8, 2.9, WING.center, 5.88, 0.18, WING.depth + 0.68);
    for (const z of [WING.rear - 0.32, WING.front + 0.32])
      d.timber(trim, s * 8.8, 2.8, z, 5.88, 0.16, 0.1);
  }
  d.timber(roof, 0, 4.95, 0, 13.76, 0.14, 0.21);
  for (let i = 0; i < 11; i++) d.box(i % 2 ? "#92604d" : "#73483d", 0.4, 3.3 + i * 0.219, -2.6, 0.82, 0.215, 0.82);
  d.box(iron, 0.4, 5.61, -2.6, 0.99, 0.12, 0.99);
  d.box(iron, 0.4, 5.8, -2.6, 0.48, 0.3, 0.48);
  for (const s of sides) {
    d.timber(trim, s * 3.44, 2.52, 4.87, 5.45, 0.2, 0.15);
    lantern(d, s * 1.03, 1.8, 4.99);
    d.timber(walnut, s * 2, 0.72, 5.01, 1.84, 0.21, 0.41);
    for (let i = -2; i <= 2; i++) bouquet(d, s * 2 + i * 0.32, 0.79, 5.06, i % 2 ? madder : "#f9dc70");
  }
  for (const x of [-4.62, 0.36, 3.74]) {
    d.box(night ? "#edb473" : "#284852", x, 1.52, -4.85, 1.73, 1.42, 0.09);
    for (const s of sides) {
      d.timber(trim, x + s * 0.88, 1.52, -4.93, 0.105, 1.58, 0.13);
      d.timber(trim, x, 1.52 + s * 0.74, -4.93, 1.89, 0.107, 0.15);
      d.timber("#203f3d", x + s * 1.17, 1.52, -4.86, 0.4, 1.52, 0.08);
    }
    d.timber(trim, x, 1.52, -4.95, 0.072, 1.5, 0.1);
    d.timber(trim, x, 1.52, -4.95, 1.75, 0.068, 0.1);
    d.timber(walnut, x, 0.68, -5.05, 1.91, 0.2, 0.41);
    for (let i = -2; i <= 2; i++) bouquet(d, x + i * 0.32, 0.73, -5.09, i % 2 ? madder : "#f6b952");
  }
  doorTrim(d, false);
  for (const x of [-3.6, -1.2]) {
    d.timber(trim, x, 1.28, -6.02, 0.15, 2.52, 0.15);
    lantern(d, x, 1.89, -6.15);
  }
  for (const s of sides) {
    d.timber(roof, -2.4 + s * 0.85, 2.99, -5.48, 1.99, 0.15, 2.12, -s * 0.45);
    d.timber(trim, -2.4 + s * 0.85, 2.96, -6.54, 1.99, 0.15, 0.15, -s * 0.45);
  }
  for (let i = 0; i < 6; i++) d.timber(paint, -2.4, 2.63 + i * 0.11, -6.42, 2.88 - i * 0.49, 0.12, 0.12);
  d.timber(trim, -2.4, 2.53, -6.06, 3.24, 0.19, 0.22);
  group.name = "Bruin Street cottage";
  d.finish(group);
}

function gardenPorch(d: Dressing) {
  const { x, edge, top, halfW, stepEnd } = DECK;
  const depth = DOORS.garden.z - edge;
  const boards = Math.ceil(depth / 0.2);
  const pitch = depth / boards;
  for (let i = 0; i < boards; i++)
    d.timber(i % 3 ? "#bb804d" : honey, x, top - 0.045, edge + (i + 0.5) * pitch, halfW * 2, 0.09, pitch - 0.005);
  d.timber(walnut, x, 0.04, edge + depth / 2, halfW * 2 - 0.06, 0.27, depth);
  const tread = (edge - stepEnd) / 2;
  for (let i = 0; i < 2; i++) {
    const level = top * (2 - i) / 3;
    d.timber(i ? honey : oak, x, level / 2, edge - (i + 0.5) * tread, halfW * 2, level, tread);
  }

  // Freestanding gas grill facing the garden, with a curved lid, side
  // shelves, stainless control panel, cabinet and wheels.
  const steel = "#bdc4c4", black = "#222932", enamel = "#8d302c";
  const gx = GRILL.x, gz = GRILL.z;
  const box = (color: string, dx: number, y: number, dz: number, w: number, h: number, depth: number) =>
    d.box(color, gx + dx, top + y, gz + dz, w, h, depth);
  box(black, 0, 0.48, 0, 1.04, 0.71, 0.63);
  box(steel, 0, 0.83, -0.03, 1.08, 0.18, 0.73);
  box(iron, 0, 0.96, 0, 1.1, 0.12, GRILL.d);
  d.round(enamel, gx, top + 1.01, gz, 0.36, 0.36, 1.04, 0, halfPi);
  box(black, 0, 0.99, -0.355, 1.06, 0.05, 0.05);
  d.round(steel, gx, top + 1.14, gz - 0.43, 0.026, 0.026, 0.89, 0, halfPi);
  for (const s of sides) {
    box(black, s * 0.39, 1.14, -0.37, 0.055, 0.055, 0.16);
    box(steel, s * 0.715, 0.92, 0, GRILL.w / 2 - 0.54, 0.06, 0.63);
    box(iron, s * 0.26, 0.44, -0.326, 0.48, 0.55, 0.035);
    box(steel, s * 0.068, 0.52, -0.36, 0.025, 0.21, 0.035);
    for (const end of sides) d.round(black, gx + s * 0.47, top + 0.115, gz + end * 0.225, 0.115, 0.115, 0.08, 0, halfPi);
  }
  for (const offset of [-0.32, 0, 0.32]) {
    d.round(black, gx + offset, top + 0.83, gz - 0.415, 0.064, 0.064, 0.07, halfPi);
    box(steel, offset, 0.85, -0.455, 0.014, 0.048, 0.01);
  }
  d.round(steel, gx, top + 1.25, gz - 0.27, 0.071, 0.071, 0.045, halfPi);
}

export function cottagePorches(group: THREE.Group, night: boolean) {
  const d = new Dressing(night);
  for (let i = 0; i < 16; i++) d.timber(i % 2 ? "#b97d4b" : "#c28c58", 0, 0, 4.73 + i * 0.221, PORCH.halfW * 2, PORCH.top * 2, 0.219);
  gardenPorch(d);
  for (const x of [-6.45, -3.2, 0, 3.2, 6.45]) {
    d.timber(walnut, x, -0.91, 8.02, 0.23, 1.88, 0.24);
  }
  d.timber(walnut, 0, -0.13, 8.15, 13.18, 0.26, 0.13);
  // Shallow steps down to the front walk, on the landward side of the road.
  for (let i = 0; i < 3; i++)
    d.timber(i % 2 ? honey : oak, 0, -0.14 - i * 0.15, PORCH.edge + 0.18 + i * 0.35, 3.2, 0.15, 0.36);
  for (const s of sides) {
    for (const z of [5, 6.5, 8]) d.timber(oak, s * 6.45, 0.45, z, 0.13, 0.93, 0.13);
    d.timber(honey, s * 6.45, 0.94, 6.5, 0.18, 0.1, 3.2);
    for (const x of [3.38, 4.95, 6.45]) d.timber(oak, s * x, 0.47, 8, 0.14, 0.98, 0.14);
    d.timber(honey, s * 4.95, 0.96, 8, 3.31, 0.1, 0.18);
    // Muskoka chairs facing the water.
    const x = s * 4.1;
    for (const k of sides) {
      d.timber(walnut, x + k * 0.36, 0.24, 6.3, 0.09, 0.47, 0.71);
      d.timber(madder, x + k * 0.41, 0.64, 6.31, 0.14, 0.075, 0.9);
      d.timber(madder, x + k * 0.41, 0.38, 6.58, 0.075, 0.51, 0.08);
    }
    for (let i = -3; i <= 3; i++) {
      d.timber(madder, x + i * 0.104, 0.41, 6.3, 0.097, 0.07, 0.72);
      d.box("#ae3630", x + i * 0.103, 0.85, 5.91, 0.097, 1.07 - 0.022 * i * i, 0.08, 0, -0.24);
    }
  }
  d.finish(group);
}

const cafe = { x: 0, paint: "#a43740", trim: "#ffe4b6", tiles: ["#984d37", "#a85e40", "#864333"], rise: 1.12, stripes: 9 };
type Shop = typeof cafe;

function gable(d: Dressing, { x, paint, trim, rise, tiles }: Shop) {
  const run = 2.62,
    slope = Math.atan2(rise, run),
    length = Math.hypot(run, rise);
  const peak = 3.01 + rise;
  // Lap siding closes the front and rear triangles above the existing eave.
  const courses = Math.round(rise / 0.17);
  const accent = new THREE.Color(paint).multiplyScalar(1.12).getStyle();
  for (let i = 0; i < courses; i++) {
    const w = 2 * run * (1 - (i + 0.5) / courses);
    d.timber(i % 2 ? paint : accent, x, 3.01 + (rise * (i + 0.5)) / courses, -1.2, w, rise / courses, 2.743);
  }
  d.timber(paint, x, 2.871, 0.202, 5.025, 0.274, 0.164);
  d.timber(trim, x, 3.012, 0.272, 5.176, 0.084, 0.113);
  d.timber(walnut, x, 2.736, 0.137, 4.873, 0.106, 0.302);
  for (const s of sides) {
    const angle = -s * slope;
    d.box("#302c30", x + (s * run) / 2, 3.01 + rise / 2, -1.2, length + 0.16, 0.156, 3.44, angle);
    // Stagger the joints and tuck the head of each shingle under the previous course.
    for (let row = 0; row < 8; row++) {
      const t = (row + 0.5) / 8;
      for (let j = 0; j < 9; j++) {
        const start = Math.max(0, j - (row % 2) * 0.5);
        const end = Math.min(8, j + 1 - (row % 2) * 0.5);
        if (end <= start) continue;
        const color = tiles[(row * 7 + j * 11 + row * j + s + 1) % tiles.length];
        d.box(
          color,
          x + s * (run * t + 0.04),
          peak - rise * t + 0.109,
          -2.934 + (start + end) * 0.217,
          length / 8 + 0.042,
          0.064,
          (end - start) * 0.434 - 0.012,
          angle + s * 0.079,
        );
      }
    }
    d.timber(trim, x + (s * run) / 2, 3.025 + rise / 2, 0.556, length + 0.171, 0.18, 0.124, angle);
    d.timber(paint, x + (s * run) / 2, 2.951 + rise / 2, 0.627, length + 0.16, 0.075, 0.038, angle);
    d.timber(trim, x + s * 1.04, 3.01 + rise * 0.27, 0.211, 0.108, rise * 0.54, 0.118);
    d.timber(trim, x + s * 1.513, 3.01 + rise * 0.2, 0.213, 0.091, rise * 0.4, 0.109);
    for (const z of [-2.545, -0.064]) {
      d.timber(paint, x + s * 2.267, 1.394, z, 0.218, 2.784, 0.212);
      d.timber(trim, x + s * 2.267, 2.583, z, 0.307, 0.135, 0.302);
    }
  }
  d.timber(walnut, x, peak + 0.16, -1.2, 0.248, 0.13, 3.671);
  {
    const cx = x + 1.535;
    d.box("#974f3f", cx, peak - 0.146, -1.93, 0.473, 1.61, 0.44);
    for (const y of [peak + 0.39, peak + 0.646]) d.box("#673d35", cx, y, -1.93, 0.57, 0.088, 0.537);
    d.round("#583936", cx, peak + 0.763, -1.93, 0.176, 0.146, 0.168);
    const y = 3.01 + rise * 0.38;
    d.timber(trim, x, y, 0.23, 0.587, 0.587, 0.095, Math.PI / 4);
    d.round(paint, x, y, 0.287, 0.248, 0.248, 0.056, halfPi);
    d.round(d.night ? "#ffbd69" : "#94bbbe", x, y, 0.326, 0.202, 0.202, 0.049, halfPi, 0, true);
    for (const angle of [0, halfPi]) d.box(trim, x, y, 0.363, 0.44, 0.03, 0.032, angle);
  }
}

function shopWindows(d: Dressing, { x, paint, trim }: Shop, side: number) {
  const cx = x + side * 1.15;
  const glass = d.night ? "#ffc071" : "#749799";
  d.timber(paint, cx, 1.428, 0.002, 1.021, 1.163, 0.11);
  d.light(glass, cx, 1.439, 0.061, 0.858, 0.904);
  for (const s of sides) {
    d.timber(trim, cx + s * 0.451, 1.441, 0.078, 0.06, 0.98, 0.054);
    d.timber(trim, cx, 1.441 + s * 0.473, 0.078, 1.009, 0.066, 0.076);
    d.box(paint, cx + s * 0.147, 1.44, 0.078, 0.039, 0.942, 0.051);
    // Return windows on the side walls, visible from the ends of the boardwalk.
    d.box(paint, x + side * 2.326, 1.445 + s * 0.514, -1.32, 0.142, 0.108, 1.233);
    d.box(paint, x + side * 2.326, 1.445, -1.32 + s * 0.524, 0.142, 1.04, 0.112);
  }
  d.box(paint, cx, 1.553, 0.079, 0.903, 0.052, 0.055);
  d.box(glass, x + side * 2.312, 1.445, -1.32, 0.072, 1, 1.013);
  d.box(trim, x + side * 2.355, 1.445, -1.32, 0.064, 0.056, 1.067);
  d.box(trim, x + side * 2.355, 1.445, -1.32, 0.064, 1, 0.056);
  if (side < 0) {
    // Mount the sepia print just inside the original clickable frame.
    d.print(portrait, cx, 1.55, 0.112, 0.495, 0.647);
  }
  d.timber(walnut, cx, 0.805, 0.138, 1.059, 0.196, 0.338);
  d.timber(oak, cx, 0.896, 0.14, 1.138, 0.056, 0.387);
  for (let i = -1; i <= 1; i++) bouquet(d, cx + i * 0.327, 0.919, 0.21, "#f25141");
  for (const s of sides) {
    d.box(iron, cx + s * 0.365, 0.807, 0.316, 0.058, 0.221, 0.032);
    d.bud("#537e3c", cx + s * 0.46, 0.817, 0.329, 0.072, 0.184, s * 0.34);
  }
}

function shopFront(d: Dressing, shop: Shop) {
  const { x, paint, trim, stripes } = shop;
  d.box("#84796c", x, 0.228, -1.276, 4.758, 0.412, 2.642);
  d.timber(paint, x, 0.463, -1.276, 4.745, 0.116, 2.648);
  d.box("#cfb99c", x, 0.065, 0.343, 1.468, 0.127, 0.61);
  d.timber(paint, x, 1.023, 0.064, 1.095, 1.817, 0.091);
  d.light(d.night ? "#ffbf69" : "#849fa1", x, 1.44, 0.115, 0.813, 0.628);
  for (const y of [1.091, 1.437, 1.762]) d.box(trim, x, y, 0.143, 0.874, 0.045, 0.061);
  for (const s of sides) {
    d.timber(walnut, x + s * 0.574, 1.024, 0.078, 0.108, 1.861, 0.206);
    d.timber(trim, x + s * 0.212, 0.658, 0.124, 0.374, 0.614, 0.053);
    d.timber(paint, x + s * 0.212, 0.658, 0.158, 0.304, 0.526, 0.027);
    d.box(trim, x + s * 0.139, 1.439, 0.144, 0.036, 0.65, 0.053);
    shopWindows(d, shop, s);
    const lx = x + s * 1.903;
    d.box(iron, lx, 1.462, 0.054, 0.098, 0.46, 0.192);
    lantern(d, lx, 1.501, 0.209);
    if (d.night) d.light("#ff9848", lx, 1.505, 0.014, 1.051, 1.632, true);
    d.timber(trim, x, 2.35 + s * 0.265, 0.071, 2.654, 0.058, 0.13);
    d.timber(paint, x + s * 1.302, 2.35, 0.072, 0.088, 0.49, 0.14);
  }
  d.bud(brass, x + 0.395, 0.97, 0.199, 0.058);
  if (d.night) d.light("#ffad5d", x, 0.109, 1.363, 4.641, 2.276, true, true);

  // Follow the pitch of the existing canopy; keep the cafe photograph clear.
  const width = 2.317;
  const n = stripes || 1;
  for (let i = 0; i < n; i++) {
    const color = i % 2 ? trim : paint;
    const u = x + ((i + 0.5) / n - 0.5) * width;
    d.box(color, u, 1.993, 0.297, width / n, 0.045, 0.728, 0, 0.25);
    const drop = 0.061;
    d.box(color, u, 1.907 - drop / 2, 0.64, width / n, drop, 0.045);
    if (stripes && x !== -4) d.box(color, u, 1.797, 0.64, 0.149, 0.149, 0.042, Math.PI / 4);
  }
  if (!stripes) d.box(trim, x, 1.783, 0.668, width, 0.047, 0.054);
}

export function dressTown(group: THREE.Group, night: boolean): void {
  const d = new Dressing(night);
  gable(d, cafe);
  shopFront(d, cafe);
  d.finish(group);
}
