import { bridges, buildings, canals, clearOfStreet, green, local, places, random, rect, streets, water, type Strip } from "./city";
import { Studio, brass, brick, cream, iron } from "./studio";
import { story } from "./story";

const occupied = [...story.wardrobe, ...story.steps, ...story.extras ?? [], ...Object.values(places)];
function clear(x: number, z: number) {
  return !water(x, z) && !buildings.has(x, z) && !clearOfStreet.has(x, z)
    && !occupied.some(p => Math.abs(x - p.x) < 3 && Math.abs(z - p.z) < 3);
}

function magere(b: Studio) {
  const white = 0xfff8e6;
  for (const s of [-1, 1]) {
    const x = 790 + s * 12;
    b.box(white, x, 10.1, 790, 1, 1, 12.8);
    b.box(white, x + s * 10, 8, 790, 4.4, 1.3, 12.4);
    for (const z of [784.8, 795.2]) {
      b.box(white, x, 5.2, z, .85, 10.4, .76);
      b.box(white, x + 4 * s, 4.8, z, .61, 12.2, .61, 0, s * .68);
      b.box(white, x + 1.5 * s, 9.8, z, 23, .89, .84, 0, -s * .19);
      b.box(iron, 792 + (s - 1) * 2, 6, z, .078, 12, .09, 0, -s * .03);
      for (let i = 0; i <= 22; i++) {
        const u = i - 11;
        b.part("light", 0xffdfa1, x + (1.5 + u) * s, 10.26 - u * .19, z, .19, .19, .19);
      }
    }
  }
}

function bridge(b: Studio, r: Strip) {
  const skinny = r.x === 790 && r.z === 790, color = skinny ? cream : iron;
  b.box(skinny ? cream : brick, r.x, -.32, r.z, r.w, .61, r.d, r.a);
  const count = Math.ceil(r.w / 2.8);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= count; i++) {
      const u = (i / count - .5) * r.w, v = side * 5.7;
      const { x, z } = local(r, u, v);
      if (clearOfStreet.has(x, z)) continue;
      b.box(color, x, .52, z, .12, 1.1, .12, r.a);
      b.land.block(x, z, .13, .13, false);
      if (i % 4 === 0) {
        b.box(skinny ? cream : 0x795444, x, -.89, z, .62, 1.7, .62, r.a);
        b.part("light", 0xffd89a, x, 1.15, z, .21, .21, .21);
      }
      if (i === count) continue;
      const mid = local(r, u + r.w / (2 * count), v);
      if (clearOfStreet.has(mid.x, mid.z)) continue;
      for (const y of [.47, 1.03]) b.box(color, mid.x, y, mid.z, r.w / count + .04, .08, .085, r.a);
      if (skinny) b.box(cream, mid.x, .55, mid.z, 2.93, .1, .11, r.a, .32);
      if (Math.abs(r.c * r.s) < .01)
        b.land.block(mid.x, mid.z, Math.abs(r.c) * r.w / count + .09, Math.abs(r.s) * r.w / count + .09, false);
    }
  }
  if (skinny) magere(b);
}

function cycle(b: Studio, r: Strip, color: number) {
  for (const u of [-.58, .58]) {
    const p = local(r, u, 0);
    b.part("wheel", iron, p.x, .354, p.z, .71, .71, .71, r.a);
    for (let i = 0; i < 6; i++) b.box(0xb0b7b7, p.x, .35, p.z, .012, .66, .012, r.a, i * Math.PI / 6);
    const fork = local(r, u - .08, 0);
    b.box(color, fork.x, .58, fork.z, .039, .51, .046, r.a, .32);
  }
  for (const [u, y, h, roll] of [[-.26, .37, .63, 1.64], [-.36, .61, .62, -.66], [-.16, .64, .67, .22],
    [.16, .54, .68, -.8], [.42, .99, .37, .1], [-.19, .95, .26, 1.58]]) {
    const p = local(r, u, 0);
    b.box(y === .95 ? iron : color, p.x, y, p.z, .05, h, .057, r.a, roll);
  }
  const bar = local(r, .39, 0);
  b.box(iron, bar.x, 1.17, bar.z, .041, .041, .58, r.a);
}

function boat(b: Studio, r: Strip, color: number, cabin: boolean) {
  b.box(color, r.x, -.93, r.z, 9.7, .94, 2.96, r.a);
  b.box(cream, r.x, -.55, r.z, 9.9, .14, 3.08, r.a);
  b.part("boards", 0xfff2d6, r.x, -.45, r.z, 9.4, .12, 2.78, r.a);
  for (const side of [-1, 1]) {
    const end = local(r, side * 4.8, 0);
    b.part("ball", color, end.x, -.83, end.z, 3, .95, 2.98, r.a);
    const rail = local(r, 0, side * 1.41);
    b.box(color, rail.x, -.31, rail.z, 9.6, .31, .13, r.a);
    for (const u of [-3, 0, 3]) {
      const tire = local(r, u, side * 1.58);
      b.part("wheel", iron, tire.x, -.63, tire.z, .63, .63, .8, r.a);
    }
  }
  if (cabin) {
    b.box(0x477585, r.x, .34, r.z, 6.7, 1.6, 2.54, r.a);
    b.box(cream, r.x, 1.19, r.z, 7.2, .21, 2.87, r.a);
    for (let i = -3; i <= 3; i++) {
      const p = local(r, 1.1 * i, 0);
      b.box(cream, p.x, .43, p.z, .087, 1.45, 2.59, r.a);
    }
  } else for (let i = -3; i <= 3; i += 2) {
    const seat = local(r, i, 0);
    b.box(0xae7143, seat.x, -.16, seat.z, .54, .11, 2.89, r.a);
  }
  const flag = local(r, -4.4, 0);
  b.box(iron, flag.x, .7, flag.z, .05, 2.2, .05, r.a);
  const cloth = local(r, -4.8, 0);
  [0x294e89, cream, 0xb13030].forEach((c, i) => b.box(c, cloth.x, 1.28 + i * .18, cloth.z, .84, .18, .025, r.a));
}

function tree(b: Studio, x: number, z: number, h: number, foliage: number) {
  b.part("post", 0x644333, x, h * .27, z, h * .049, h * .54, h * .049);
  for (const s of [-1, 1]) {
    b.box(0x624333, x + s * h * .086, h * .43, z, .2, h * .29, .2, 0, -s * .66);
    b.part("crown", foliage, x + s * h * .15, h * .65, z + s * .56, h * .55, h * .63, h * .57, s, s * .42);
  }
  b.part("crown", foliage, x, h * .86, z, h * .55, h * .53, h * .65);
  b.land.block(x, z, h * .046, h * .046);
}

function lamp(b: Studio, x: number, z: number) {
  b.box(iron, x, 1.65, z, .1, 3.3, .1);
  b.box(iron, x, .36, z, .27, .72, .27);
  b.box(brass, x, 3.34, z, .34, .12, .34);
  b.part("light", 0xffe196, x, 3.69, z, .39, .61, .39);
  b.part("spire", iron, x, 4.15, z, .83, .43, .83);
  b.land.block(x, z, .25, .25, false);
}

export function quays(b: Studio) {
  const rand = random(1715);
  const leaves = () => [0x688d3c, 0x4e7639, 0x739847, 0xabc259, 0x46703a, 0x8daa46][Math.floor(rand() * 6)];
  const colors = [0x813533, 0x264555, 0x3b765d, 0x29353b, 0xc35739];
  for (const r of bridges) bridge(b, r);
  for (const r of canals) for (const side of [-1, 1]) {
    const count = Math.ceil(r.w / 4);
    for (let i = 0; i < count; i++) {
      const u = ((i + .5) / count - .5) * r.w;
      const edge = local(r, u, side * (r.d / 2 + .02));
      const test = local(r, u, side * (r.d / 2 + .7));
      if (water(test.x, test.z)) continue;
      b.box(0x724835, edge.x, -.72, edge.z, r.w / count + .01, 1.42, .44, r.a);
      b.box(0xaaa59a, edge.x, -.05, edge.z, r.w / count + .01, .1, .6, r.a);
      const rack = local(r, u, side * (r.d / 2 + 1.21));
      if (i % 8 === 4 && clear(rack.x, rack.z)) {
        cycle(b, rect(rack.x, rack.z, 2, 1, r.a + rand() * .2), colors[i % 5]);
      }
      if (i % 10 !== 5 || rand() < .23) continue;
      const mooring = local(r, u, side * (r.d / 2 - 2.65));
      const hull = rect(mooring.x, mooring.z, 12, 3, r.a);
      if ([-7, 0, 7].every(dx => {
        const p = local(hull, dx, 0);
        return water(p.x, p.z) && !clearOfStreet.has(p.x, p.z);
      })) boat(b, hull, colors[Math.floor(rand() * 5)], rand() < .59);
    }
  }
  for (const r of streets) {
    for (let u = 9 - r.w / 2, i = 0; u < r.w / 2; u += 21, i++) {
      for (const side of [-1, 1]) {
        const p = local(r, u, 6.28 * side);
        if (!clear(p.x, p.z)) continue;
        if (i % 3 === (side < 0 ? 0 : 1)) lamp(b, p.x, p.z);
        else if (rand() < .68) tree(b, p.x, p.z, 6.4 + rand() * 5, leaves());
        else if (rand() < .19) cycle(b, rect(p.x, p.z, 2, 1, r.a), colors[i % 5]);
      }
    }
  }
  for (const r of green) for (let i = 0; i < r.w * r.d / 790; i++) {
    const p = local(r, (rand() - .5) * r.w, (rand() - .5) * r.d);
    if (!clear(p.x, p.z)) continue;
    tree(b, p.x, p.z, 7 + rand() * 9, rand() < .08 ? 0xf5beb8 : leaves());
  }
}
