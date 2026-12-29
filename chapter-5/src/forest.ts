import * as T from "three";
import { bounds, coast, ground, places, plots, roads, shops, soil } from "./map";
import { paint, Palette, randomStream, type XYZ } from "./render";
import { story } from "./story";

const greens = ["#63994b", "#326b42", "#5c913f", "#88ae49", "#469766", "#397a38"];
const ochres = ["#795844", "#655443", "#876e53", "#614f3f"];
const tau = 2 * Math.PI;

function textures(b: Palette) {
  const rng = randomStream(903);
  const bark = paint(256, ctx => {
    ctx.fillStyle = "#e2d7bd";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 4 ? "#563f332b" : "#fff9cb48";
      ctx.fillRect(256 * rng(), 300 * rng() - 44, 1 + 3 * rng(), rng() * 44);
    }
  }, true);
  bark.repeat.y = 3;
  b.shape("trunk", new T.CylinderGeometry(.32, .56, 1, 7, 1, true), new T.MeshLambertMaterial({ map: bark }));
  const card = (name: string, geo: T.BufferGeometry, texture: T.Texture, shadow = true) =>
    b.shape(name, geo, new T.MeshLambertMaterial({ map: texture, alphaTest: .36, side: T.DoubleSide }), shadow);
  const crown = paint(512, ctx => {
    // Small overlapping sprays with ragged edges; the holes cast broken shade.
    for (let i = 0; i < 310; i++) {
      const a = rng() * tau, r = Math.sqrt(rng()) * 197;
      const x = 256 + r * Math.sin(a), y = 256 + r * Math.cos(a);
      ctx.fillStyle = "#778978";
      ctx.beginPath();
      ctx.ellipse(x, y, 28, 20, a, 0, tau);
      ctx.fill();
      for (let j = 0; j < 40; j++) {
        const v = Math.floor(240 - y * .21 - rng() * 65);
        ctx.fillStyle = `rgb(${v},${v + 12},${v - 15})`;
        const turn = rng() * tau;
        ctx.beginPath();
        ctx.ellipse(x + 34 * Math.sin(turn) * rng(), y + 34 * Math.cos(turn) * rng(), 6 + 11 * rng(), 6, turn, 0, tau);
        ctx.fill();
      }
    }
  });
  card("crown", new T.PlaneGeometry(), crown);
  // Curved along the midrib, folded across it. The same geometry carries
  // deeply split palm fronds and glossy banana leaves.
  const leaf = new T.PlaneGeometry(1, 1, 2, 4);
  const pos = leaf.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) + .5;
    pos.setXYZ(i, pos.getX(i), t, .59 * t * t + .24 * Math.abs(pos.getX(i)) * t);
  }
  leaf.computeVertexNormals();
  for (const kind of ["palm", "banana"]) {
    const map = paint(256, ctx => {
      ctx.lineCap = "round";
      for (let i = 0; i < 80; i++) {
        const t = i / 80, y = t * 215;
        const width = (106 + 17 * rng()) * Math.pow(Math.sin(t * Math.PI), .68);
        for (const side of [-1, 1]) {
          ctx.strokeStyle = side < 0 ? (i % 3 ? "#e7efd4" : "#f8ffd0") : (i % 2 ? "#a7c08a" : "#bfce9e");
          ctx.lineWidth = kind === "palm" ? 1.9 : 4.5;
          ctx.beginPath();
          ctx.moveTo(128, y);
          ctx.quadraticCurveTo(128 + side * width * .65, y + 4, 128 + side * width, y + 30 + 6 * rng());
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#ffffb3";
      ctx.fillRect(126, 0, 4, 256);
    });
    card(kind, leaf, map);
  }
}

// Keep an unbroken clearing around paths and reserve approach space around
// all the fixed props, including future steps and optional finds.
function clearings() {
  const reserved = [...Object.values(places), ...story.steps, ...(story.extras ?? []), ...story.wardrobe];
  const segments = roads.flatMap(({ points }, i) => points.slice(1).map((b, j) => {
    const a = points[j], vx = b.x - a.x, vz = b.z - a.z;
    return { a, vx, vz, len2: vx * vx + vz * vz, radius: i < 13 ? 3.5 : 2.45 };
  }));
  return (x: number, z: number, pad: number) => {
    if (soil(x, z) < .58 || coast(x) - z < 8) return false;
    if (Math.abs(x) < 200 && Math.abs(z) < 200) {
      if (Math.abs(x - 17) < 7 && Math.abs(z + 164) < 7) return false;
      for (const site of plots)
        if (Math.abs(x - site.x) < 10 + pad && Math.abs(z - site.z) < 9 + pad) return false;
      for (const [sx, sz] of shops)
        if (Math.abs(x - sx) < 8 + pad && Math.abs(z - sz) < 7 + pad) return false;
    }
    for (const point of reserved)
      if ((x - point.x) ** 2 + (z - point.z) ** 2 < (2.7 + pad) ** 2) return false;
    for (const { a, vx, vz, len2, radius } of segments) {
      const dx = x - a.x, dz = z - a.z;
      const t = Math.max(0, Math.min(1, (dx * vx + dz * vz) / len2));
      if ((dx - t * vx) ** 2 + (dz - t * vz) ** 2 < (radius + pad) ** 2) return false;
    }
    return true;
  };
}

export function forest(b: Palette) {
  textures(b);
  const rng = randomStream(501);
  const allowed = clearings();
  const green = () => greens[Math.floor(rng() * greens.length)];
  function fan(x: number, y: number, z: number, scale: number, palm: boolean) {
    const count = palm ? 11 : 6;
    for (let i = 0; i < count; i++) {
      const size = scale * (.73 + .38 * rng());
      b.put(palm ? "palm" : "banana", green(), x, y, z, size * .49, size, size, i * 2.4, .04 + i / count * 1.35);
    }
  }
  function tree(x: number, z: number, h: number, detail: boolean) {
    const y = soil(x, z), w = h * (.025 + .026 * rng());
    const palm = detail && (coast(x) - z < 55 || rng() < .14);
    const bark = ochres[Math.floor(rng() * ochres.length)];
    const top: XYZ = [x + (rng() - .5) * h * .22, y + h, z + (rng() - .5) * h * .22];
    b.beam(bark, [x, y - .65, z], top, w, "trunk");
    b.land.block(x, z, w, w);
    if (palm) {
      fan(...top, Math.min(h * .48, 5.3), true);
      for (let i = 0; i < 4; i++)
        b.put("ball", "#8f912e", top[0] + .26 * Math.sin(i * 1.57), top[1] - .25, top[2] + .26 * Math.cos(i * 1.57), .34, .45, .34);
      return;
    }
    if (!detail) {
      const tint = green(), angle = rng() * tau;
      for (const yaw of [angle, angle + Math.PI / 2])
        b.put("crown", tint, ...top, h * 1.35, h * .93, 1, yaw, .32);
      return;
    }
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + rng(), dx = Math.sin(a), dz = Math.cos(a);
      const end: XYZ = [top[0] + h * .23 * dx, top[1] - rng() * h * .21, top[2] + h * .23 * dz];
      b.beam(bark, [x * .43 + top[0] * .57, y + h * .57, z * .43 + top[2] * .57], end, w * .49, "trunk");
      b.beam(bark, [x + dx * w * 1.9, y - .22, z + dz * w * 1.9], [x, y + 2.3 * w, z], w * .58, "trunk");
      const tint = green();
      b.put("crown", tint, ...end, h * .68, h * .53, 1, a, .18);
      b.put("crown", tint, ...end, h * .77, h * .69, 1, a, 1.22);
      if (rng() < .28) b.beam("#536432", end, [end[0] + .32, y + 3 + rng() * 3, end[2]], .066);
    }
    b.put("crown", green(), ...top, h * .82, h * .64, 1, rng() * tau);
  }
  b.distance(320, 850);
  for (let x = -bounds; x < bounds; x += 19) {
    for (let z = -bounds; z < coast(x); z += 19) {
      const tx = x + rng() * 18, tz = z + rng() * 18;
      if (Math.max(Math.abs(tx), Math.abs(tz)) < 211 || !allowed(tx, tz, 2)) continue;
      tree(tx, tz, 14 + 20 * rng(), false);
    }
  }
  b.distance(96, 226);
  for (let x = -212; x < 212; x += 8) {
    for (let z = -212; z < 212; z += 8) {
      const tx = x + rng() * 7, tz = z + rng() * 7;
      if (!allowed(tx, tz, 1.45)) continue;
      tree(tx, tz, coast(tx) - tz < 55 ? 6 + rng() * 6 : 9 + 13 * rng(), true);
    }
  }
  b.distance(64, 84);
  for (let i = 0; i < 7100; i++) {
    const x = rng() * 390 - 195, z = rng() * 368 - 203;
    if (!allowed(x, z, .15)) continue;
    const y = ground(x, z), scale = .35 + rng() ** 2 * 1.8;
    fan(x, y - .03, z, scale, false);
    if (rng() < .14) {
      b.beam("#406e28", [x, y, z], [x, y + 1.35, z], .035);
      for (let j = 0; j < 6; j++)
        b.put("ball", j > 3 ? "#ffbd22" : "#f44621", x + (j % 2 ? .08 : -.08), y + 1 + .075 * j, z,
          .25, .12, .12, 0, 0, j % 2 ? .44 : -.44);
    }
  }
  b.distance(128, 300);
}
