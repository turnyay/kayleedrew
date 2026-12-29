import * as T from "three";
import { channel, coast, crossings, ground, places, plots, shops, type Room } from "./map";
import { paint, Palette, randomStream, type XYZ } from "./render";

const cedar = "#885336", dark = "#54362b", sun = "#ffcd66", linen = "#fff2cd", ocean = "#116b72";
const paintwork = ["#31ac9c", "#f6c36d", "#77b279", "#76c0d4", "#e97854", "#f4ae48", "#a995c9"];
const roofs = ["#b64530", "#257577", "#8f362c", "#335d64"];
const sides = [-1, 1];

function sign(b: Palette, text: string, x: number, y: number, z: number, width: number) {
  const map = paint(512, ctx => {
    ctx.fillStyle = "#10444a";
    ctx.fillRect(0, 0, 512, 512);
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#efbb65";
    ctx.strokeRect(7, 22, 498, 468);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff4cf";
    ctx.scale(1, 5);
    ctx.font = "bold 54px Georgia, serif";
    ctx.fillText(text, 256, 52, 461);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(width, width / 5), new T.MeshLambertMaterial({
    map, emissiveMap: map, emissive: "#827969",
  }));
  mesh.position.set(x, y, z);
  b.land.group.add(mesh);
}

function furnish(b: Palette, key: Room, x: number, z: number) {
  const rng = randomStream(763 + x);
  const box = (paint: string, dx: number, y: number, dz: number, w: number, h: number, d: number) =>
    b.put("box", paint, x + dx, 2 + y, z + dz, w, h, d);
  const accent = key === "rescue" ? "#25998d" : key === "home" ? "#cb4a47" : ocean;
  for (let i = 0; i < 30; i++) box(i % 3 ? "#b87549" : "#c48c5e", 0, -.02, i * .4 - 5.8, 16, .086, .397);
  box(accent, 0, .032, 1.1, 4.8, .03, 5.8);
  for (const side of sides) {
    for (let i = 0; i < 3; i++) box(i === 1 ? sun : linen, 0, .05, 1.1 + side * (2.36 + i * .16), 4.78, .015, .081);
    // Built-in display cabinets and open shelves along the back wall.
    const sx = side * 4.7;
    box(dark, sx, .6, -5.23, 4.4, 1.2, 1.03);
    b.land.block(x + sx, z - 5.23, 4.4, 1.03, false);
    for (let i = 0; i < 4; i++) {
      box("#b77047", sx + 1.07 * (i - 1.5), .6, -4.68, 1.02, 1.12, .08);
      box(sun, sx + 1.07 * (i - 1.5), .88, -4.60, .25, .045, .1);
    }
    for (let j = 0; j < 3; j++) {
      box(cedar, sx, 1.22 + j * .66, -5.2, 4.6, .08, .99);
      for (let i = 0; i < 14; i++) {
        const dx = sx + (i - 6.5) * .29, y = 1.26 + j * .66;
        if (key === "rescue" || key === "cafe") {
          const h = .17 + rng() * .32;
          b.put("pole", i % 4 ? linen : "#936242", x + dx, 2 + y + h / 2, z - 5, .23, h, .23);
          b.put("pole", accent, x + dx, 2 + y + h, z - 5, .21, .05, .21);
        } else {
          const h = .31 + rng() * .23;
          box(paintwork[Math.floor(rng() * 7)], dx, y + h / 2, -5, .26, h, .42);
          box(linen, dx, y + .12, -4.78, .2, .038, .02);
        }
      }
    }
    // Shaded reading lamps, a long sideboard, and room-specific equipment.
    const dx = side * 7;
    box(cedar, dx, .89, .3, 1.33, .15, 5.5);
    b.land.block(x + dx, z + .3, 1.33, 5.5, false);
    for (const s of sides) box(dark, dx, .44, .3 + s * 2.35, 1.19, .88, .25);
    if (key === "market" || key === "cafe") {
      for (let i = 0; i < 8; i++) {
        const dz = .3 + (i - 3.5) * .64;
        box(dark, dx, 1, dz, 1.19, .11, .6);
        for (let j = 0; j < 5; j++) b.put("ball", ["#ed6b28", "#ffe278", "#9ebb38"][i % 3],
          x + dx + (j % 3 - 1) * .31, 3.18, z + dz + Math.floor(j / 3) * .23, .32, .32, .32);
      }
    } else if (key === "radio" || key === "reserve") {
      box("#303539", dx, 1.58, 0, .48, 1.2, 3.2);
      box("#4eb5a1", dx - side * .25, 1.75, 0, .028, .64, 2.7);
      for (let j = 0; j < 14; j++)
        b.put("light", sun, x + dx - .28 * side, 3.23, z + .2 * (j - 6.5), .08, .08, .08);
    } else {
      box(linen, dx, 1.09, .3, 1.28, .23, 5.4);
      box(accent, dx, 1.21, 1.6, 1.32, .12, 2.8);
      b.put("ball", "#fff9ed", x + dx, 3.29, z - 1.56, 1.2, .36, .78);
    }
    b.put("pole", dark, x + side * 3.5, 5.58, z + 2.5, .045, 1, .045);
    b.put("light", "#ffde8b", x + side * 3.5, 5.1, z + 2.5, .59, .42, .59);
    b.put("pole", cedar, x + side * 3.5, 5.25, z + 2.5, .7, .09, .7);
  }
  if (key === "rescue") {
    box(cedar, 4, .41, -.8, 2.3, .82, 1.44);
    box("#83c9ba", 4, .88, -.8, 2.45, .16, 1.52);
    b.land.block(x + 4, z - .8, 2.3, 1.44, false);
    b.beam(cedar, [x + 3, 2.94, z - .96], [x + 5, 3.2, z - .69], .21);
    for (const s of sides) b.beam(cedar, [x + 4 + s * .52, 3.08, z - .8], [x + 4 + s * .78, 3.68, z - 1], .14);
    sign(b, "CHISPA", x + 4, 2.55, z - .068, 1.8);
    for (const s of sides) {
      const px = x + 4 + s * 1.37;
      b.put("pole", "#b55339", px, 2.46, z - 2.18, .78, .92, .78);
      b.put("pole", "#f1895a", px, 2.86, z - 2.18, .9, .21, .9);
      for (let k = 0; k < 9; k++)
        b.put("banana", k % 2 ? "#4ba566" : "#72ad32", px, 2.91, z - 2.18, .79, 1.99, 1.99, 2.4 * k, k * .115);
    }
  }
}

export function village(b: Palette) {
  const rng = randomStream(843);
  function house(x: number, z: number, name: string, i: number, key?: Room) {
    const wall = paintwork[i % paintwork.length], roof = roofs[i % roofs.length];
    const box = (color: string, dx: number, y: number, dz: number, w: number, h: number, d: number) =>
      b.put("box", color, x + dx, 2 + y, z + dz, w, h, d);
    const solid = (dx: number, dz: number, w: number, d: number) => b.land.block(x + dx, z + dz, w, d);
    const w = key ? 8 : 7, depth = key ? 6 : 5;
    if (key) {
      furnish(b, key, x, z);
      for (let j = 0; j < 9; j++) box(j % 2 ? "#aa6948" : "#bc8054", 0, -.014, depth + .18 + j * .36, 15.8, .085, .354);
      solid(0, -depth, 16, .22);
      box(wall, 0, 2, -depth, 16, 4, .22);
      for (const s of sides) {
        solid(w * s, 0, .22, depth * 2);
        solid(s * 4.85, depth, 6.3, .22);
        box(wall, w * s, .55, 0, .22, 1.1, 12);
        box(wall, w * s, 3.5, 0, .22, 1, 12);
        for (let j = -2; j <= 2; j++) box(cedar, w * s, 2, j * 2.5, .27, 2, .13);
        box(wall, s * 4.85, .55, 6, 6.3, 1.1, .22);
        box(wall, s * 4.85, 3.5, 6, 6.3, 1, .22);
        for (const side of sides) box(wall, s * 4.85 + side * 2.37, 2, 6, 1.56, 2, .22);
      }
      box(cedar, 0, 3.56, 6, 3.6, .88, .25);
      box("#c48753", 0, 4, 0, 16, .15, 12);
    } else {
      solid(0, 0, w * 2, depth * 2);
      box(wall, 0, 2, 0, w * 2, 4, depth * 2);
      box(cedar, 0, 1.49, depth, 2.34, 3, .22);
      box("#244f5e", 0, 1.96, depth + .12, 1.81, 1.3, .06);
    }
    for (const s of sides) {
      const wx = s * (key ? 4.85 : 4.2);
      box(cedar, wx, 2, depth, .11, 2, .28);
      if (!key) box("#245667", wx, 2, depth, 3.5, 2, .14);
      for (const side of sides) {
        box(linen, wx, 2 + side, depth, 3.65, .17, .42);
        box(linen, wx + side * 1.71, 2, depth, .13, 2.1, .37);
        box(ocean, wx + side * 2.14, 2, depth + .16, .71, 2, .09);
        for (let k = 0; k < 7; k++)
          box("#3e9490", wx + side * 2.14, 1.17 + .26 * k, depth + .22, .62, .13, .05);
        box(dark, w * s, 2, depth * side, .28, 4.12, .28);
      }
      box(linen, s * 1.66, 1.6, depth, .18, 3.2, .38);
      box(cedar, wx, .83, depth + .38, 3.67, .34, .65);
      for (let k = 0; k < 14; k++) {
        const px = x + wx - 1.57 + k * .24;
        b.put("ball", "#469348", px, 3.05, z + depth + .4, .51, .39, .49);
        b.put("ball", k % 2 ? "#f03760" : sun, px, 3.14 + rng() * .17, z + depth + .56, .27, .24, .24);
      }
      const reach = depth + 1.4, slope = .31;
      b.put("box", roof, x, 7.12, z + s * reach / 2, 2 * w + 2.3, .23, reach / Math.cos(slope), 0, s * slope);
      for (let k = -w; k <= w; k++)
        b.put("box", dark, x + k, 7.24, z + s * reach / 2, .045, .06, reach / Math.cos(slope), 0, s * slope);
      box(linen, 0, 3.96, s * reach, w * 2 + 2.35, .27, .23);
      for (let j = 0; j < 12; j++) box(wall, w * s, 4 + .18 * j, 0, .23, .19, 2 * depth * (1 - j / 12));
      b.put("light", "#ffe5a3", x + s * 2.12, 4.48, z + depth + .48, .34, .51, .34);
    }
    box(dark, 0, 3.49, depth + .26, 4.9, .99, .24);
    sign(b, name, x, 5.49, z + depth + .39, 4.8);
    if (key === "rescue") {
      box(linen, 0, 5.07, depth - 3.2, 2.43, 2.35, .23);
      for (const s of sides) box("#cd3038", 0, 5.1, depth - 3, s > 0 ? 1.65 : .55, s > 0 ? .55 : 1.65, .18);
    }
  }
  plots.forEach(({ key, x, z }, i) => house(x, z, places[key].name, i, key));
  shops.forEach(([x, z, label], i) => house(x, z, label, i + 3));
  // Festival strings span the pedestrian lanes.
  for (const z of [48, 84]) for (const x of [-109, -83, -57, -31, -5, 21, 98, 124]) {
    let prev: XYZ = [x, 7.2, z - 4.5];
    for (let j = 1; j <= 12; j++) {
      const t = j / 12;
      const pt: XYZ = [x + t * 26, 7.2 - 4 * t * (1 - t), z - 4.5];
      b.beam(cedar, prev, pt, .033);
      b.put("box", paintwork[j % 7], pt[0] - .93, pt[1] - .31, pt[2], .61, .66, .04, 0, -.2, .12);
      prev = pt;
    }
  }
}

export function landmarks(b: Palette) {
  const rng = randomStream(78);
  for (const z of crossings) {
    const half = channel(z) + 8;
    for (let j = -half; j < half; j += .5)
      b.put("box", rng() > .5 ? "#ac7347" : "#955d38", 70 + j + .25, 1.91, z, .493, .24, 4.93);
    for (const s of sides) {
      const side = z + s * 2.38;
      b.land.block(70, side, 2 * half, .17, false);
      b.put("box", dark, 70, 1.72, side, 2 * half, .45, .28);
      for (let j = -half; j <= half; j += 2) {
        const high = Math.abs(j) === half - 4;
        b.put("pole", cedar, 70 + j, high ? 3.1 : 2.45, side, high ? .48 : .17, high ? 7 : 1.7, high ? .48 : .17);
        if (high) b.put("light", sun, 70 + j, 6.73, side, .48, .42, .48);
      }
      b.put("box", "#ce9e66", 70, 3.26, side, half * 2, .14, .18);
      let prev: XYZ = [74 - half, 6.36, side];
      for (let j = 1; j <= 20; j++) {
        const t = j / 20;
        const pt: XYZ = [74 - half + t * (2 * half - 8), 6.36 - 10 * t * (1 - t), side];
        b.beam(dark, prev, pt, .11);
        b.beam("#946437", pt, [pt[0], 3.28, side], .058);
        prev = pt;
      }
    }
  }
  // River gate and brass control wheels, visible from the high crossing.
  for (const x of [64, 70, 76]) {
    b.put("box", ocean, x, .4, -125, 5.75, 1.75, .42);
    for (const s of sides) b.put("box", dark, x + s * 2.79, .4, -125, .37, 4, .55);
    b.put("pole", dark, x, 1.7, -125, .2, 1.6, .2);
    const wheel = new T.Mesh(new T.TorusGeometry(.64, .09, 8, 20), new T.MeshLambertMaterial({ color: sun }));
    wheel.position.set(x, 2.5, -125);
    b.land.group.add(wheel);
    for (let i = 0; i < 3; i++) b.put("box", sun, x, 2.5, -125, .09, 1.3, .09, 0, 0, i * Math.PI / 3);
  }
  for (const [x, z] of [[115, -58], [128, -93]]) {
    b.land.block(x, z, 1, 1);
    for (let i = 0; i < 16; i++) {
      b.put("pole", i % 2 ? linen : "#cb3e2c", x, 3 + i * 2, z, .9 - i * .043, 2, .9 - i * .043);
      if (i % 3 === 0) b.put("box", dark, x, 3 + i * 2, z, 4, .12, .12);
    }
    b.put("light", "#ff523b", x, 34, z, .46, .5, .46);
  }
  for (const [x, z] of [[18, 6], [31, 1], [45, -20]]) {
    b.put("trunk", cedar, x, 7.2, z, 1, 11, 1);
    b.land.block(x, z, .99, .99);
    b.put("box", dark, x, 10, z, 4, .46, 4);
    for (let j = 0; j < 9; j++) b.put("palm", "#76a545", x, 12.6, z, 2, 4, 4, j * 2.4, .3 + j * .1);
  }
  for (const s of sides) {
    b.beam("#1c9b9a", [45, 10.7, -20 + s * .35], [31, 10.4, 1 + s * .35], .095);
    b.beam("#1c9b9a", [31, 10.4, 1 + s * .35], [20, 5, 76 + s * .35], .09);
    b.beam(cedar, [18, 10, 6 + s * 1.1], [31, 10, 1 + s * 1.1], .14);
    b.beam(cedar, [18, 11, 6 + s * 1.1], [31, 11, 1 + s * 1.1], .1);
  }
  for (let i = 0; i <= 27; i++) b.put("box", cedar, 18 + i * 13 / 27, 10, 6 - i * 5 / 27, .41, .15, 2.36, .367);
  b.put("pole", cedar, 20, 3.61, 76, .22, 3.22, .22);
  b.land.block(20, 76, .22, .22);
  for (const place of [places.mirador, places.lodge, places.reef, places.cape, places.ridge, places.garden]) {
    const { x, z, name } = place;
    const y = ground(x, z);
    for (const s of sides) b.put("pole", dark, x + s * 2.6, y + .83, z - 2, .25, 4.6, .25);
    b.put("box", cedar, x, y + 2.92, z - 2, 5.8, 1.15, .26);
    sign(b, name, x, y + 2.92, z - 1.86, 5.4);
  }
  for (let i = 0; i < 140; i++) {
    const x = 70 + (i % 2 ? 1 : -1) * (5 + rng() * 3), z = -182 + rng() * 336;
    if (crossings.some(c => Math.abs(c - z) < 5)) continue;
    b.put("rock", i % 2 ? "#6f7661" : "#766b56", x, -.14, z, 1 + rng() * 2, rng() * 1.85, 1 + rng() * 2, i);
  }
  // Panga fishing boats at anchor beyond the breakers.
  for (const [i, x] of [-82, -36, -18, 41, 105, 157].entries()) {
    const z = coast(x) + 17 + rng() * 36;
    b.put("ball", paintwork[i], x, .19, z, 7.2, 1.38, 2.4);
    b.put("ball", linen, x, .45, z, 7.24, .94, 2.43);
    b.put("ball", ocean, x, .64, z, 6.6, .62, 2.06);
    b.put("box", dark, x - 3.46, .66, z, .47, 1.34, .53);
    for (const side of sides)
      for (const corner of sides) b.put("pole", linen, x + side * 1.35, 1.6, z + corner * .81, .077, 1.79, .077);
    b.put("box", paintwork[(i + 2) % 7], x, 2.56, z, 3.6, .16, 2.17);
  }
  const x = places.reef.x + 10, z = places.reef.z - 17, y = ground(x, z);
  b.land.block(x, z, 5.6, 5.6);
  for (let i = 0; i < 7; i++)
    b.put("pole", i % 2 ? "#c44937" : linen, x, y + i * 3, z, 6 - i * .32, 3.03, 6 - i * .32);
  b.put("pole", dark, x, y + 19.6, z, 5.6, .44, 5.6);
  b.put("light", sun, x, y + 21, z, 3.4, 3.4, 3.4);
  b.put("pole", "#c44937", x, y + 22.3, z, 4.8, .52, 4.8);
}
