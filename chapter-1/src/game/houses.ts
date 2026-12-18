import * as T from "three";
import { metres, site, type GeoCollection } from "./geo";
import { CABIN, cabinLocal } from "./cottageLayout";
import { rng } from "./wilds";

type XY = { x: number; z: number };
type XYZ = [number, number, number];
type Footprint = { outline: XY[]; minX: number; maxX: number; minZ: number; maxZ: number };

// One atlas: clapboard, brick, shop windows, domestic sash windows, door and roof.
// Drawing these into the shared texture keeps a street of houses inexpensive.
function siding() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const ctx = c.getContext("2d")!,
    r = rng(4952);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function glass(x: number, y: number, w: number, h: number, shop: boolean) {
    rect(x - 6, y - 4, w + 12, h + 15, "#0c182366");
    rect(x - 5, y - 5, w + 10, h + 10, "#fff8e6");
    const sky = ctx.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, "#a6c3c2");
    sky.addColorStop(0.36, "#657f87");
    sky.addColorStop(0.55, "#324b4d");
    sky.addColorStop(1, "#203138");
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 11; i++) {
      const dx = x + w * r(),
        dy = y + h * (0.3 + r() * 0.42);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx - 10, y + h);
      ctx.lineTo(dx + 14, y + h);
      ctx.fillStyle = "#162e2e40";
      ctx.fill();
    }
    if (shop) {
      for (let i = 0; i < 12; i++) {
        const a = x + (i * w) / 12,
          b = 8 + r() * 25;
        rect(a, y + h - b, w * 0.07, b, i % 3 ? "#b87f52" : "#dac383");
      }
      rect(x, y + h * 0.26, w, 3, "#ebe5c9");
    } else {
      for (const a of [x, x + w * 0.8]) rect(a, y, w * 0.2, h, "#f6f6dd55");
      rect(x, y + h * 0.5, w, 4, "#f5f1e5");
    }
    for (let i = 1; i < (shop ? 4 : 2); i++) rect(x + (i * w) / (shop ? 4 : 2) - 1.5, y, 3, h, "#deded5");
    rect(x - 9, y + h + 5, w + 18, 5, "#e7d6ba");
  }
  for (let k = 0; k < 16; k++) {
    ctx.save();
    ctx.translate((k % 4) * 256, Math.floor(k / 4) * 256);
    ctx.beginPath();
    ctx.rect(0, 0, 256, 256);
    ctx.clip();
    rect(0, 0, 256, 256, "#efece4");
    if (k < 12) {
      const brick = k >= 8;
      const paint = brick ? "#ad6048" : k >= 4 ? "#cad2cc" : "#f3ebd7";
      rect(0, 0, 256, 256, paint);
      for (let y = 0; y < 256; y += brick ? 8 : 16) {
        rect(0, y, 256, 1, brick ? "#f9d7b6aa" : "#1c25344d");
        rect(0, y + 1, 256, 1, "#2b303022");
        rect(0, y + (brick ? 7 : 15), 256, 1, "#ffffff52");
        if (brick)
          for (let x = y % 16 ? 0 : -15; x < 256; x += 30) {
            rect(x, y, 1, 8, "#f9d7b699");
            rect(x + 1, y + 1, 29, 7, `rgba(65,21,18,${r() * 0.31})`);
          }
      }
      if (k % 4 === 1) {
        glass(72, 59, 112, 119, false);
        for (const side of [34, 193]) {
          rect(side, 55, 29, 133, "#283f3e");
          for (let j = 59; j < 184; j += 6) rect(side + 3, j, 23, 2, "#74847c");
        }
      } else if (k % 4 === 2) {
        rect(74, 55, 108, 201, "#fff5d8");
        rect(81, 62, 94, 194, "#5b3623");
        glass(94, 76, 68, 70, false);
        for (const a of [91, 134]) rect(a, 171, 31, 67, "#704736");
        rect(156, 160, 8, 8, "#f1c878");
      } else if (k % 4 === 3) glass(16, 46, 224, 161, true);
      const shade = ctx.createLinearGradient(0, 0, 0, 42);
      shade.addColorStop(0, "#06152772");
      shade.addColorStop(1, "#16272800");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 256, 42);
    } else {
      for (let y = 0; y < 256; y += 16)
        for (let x = y % 32 ? -32 : 0; x < 256; x += 64) {
          const v = Math.floor(163 + r() * 70);
          rect(x, y, 64, 16, `rgb(${v},${v},${v})`);
          rect(x, y, 64, 2, "#18233788");
          rect(x, y, 2, 16, "#18233744");
        }
    }
    ctx.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

class Block {
  positions: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];
  vertex(p: XYZ, color: T.Color, tile: number, u: number, v: number) {
    this.positions.push(...p);
    this.colors.push(color.r, color.g, color.b);
    this.uvs.push(((tile % 4) + 0.01 + u * 0.98) / 4, 1 - (Math.floor(tile / 4) + 0.99 - v * 0.98) / 4);
  }
  face(a: XYZ, b: XYZ, c: XYZ, d: XYZ, tile: number, color: T.Color) {
    this.vertex(a, color, tile, 0, 0);
    this.vertex(b, color, tile, 1, 0);
    this.vertex(c, color, tile, 1, 1);
    this.vertex(c, color, tile, 1, 1);
    this.vertex(d, color, tile, 0, 1);
    this.vertex(a, color, tile, 0, 0);
  }
  mesh(material: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function inside({ outline, minX, maxX, minZ, maxZ }: Footprint, x: number, z: number) {
  if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
  let result = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i],
      b = outline[j];
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) result = !result;
  }
  return result;
}

/** One mesh per neighbourhood. The shell and the collider use the same
 * polygon, including extensions and recessed entrances. No string of prefab shops. */
export function houses(group: T.Group, geo: GeoCollection, floor: (x: number, z: number) => number) {
  const blocks = new Map<string, Block>(),
    index = new Map<string, Footprint[]>();
  const cell = (v: number) => Math.floor(v / 32);
  const cafe = site("cafe"), main = site("main");
  const roads: T.Line3[] = [];
  const street: T.Line3[] = [];
  for (const { geometry, properties } of geo.features) {
    if (properties.kind !== "street" || geometry.type !== "LineString" || !properties.name) continue;
    const pts = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i];
      const line = new T.Line3(new T.Vector3(a.x, 0, a.z), new T.Vector3(b.x, 0, b.z));
      roads.push(line);
      if (properties.name === "Main Street") street.push(line);
    }
  }
  const q = new T.Vector3(),
    nearest = new T.Vector3();
  const dist = (lines: T.Line3[], x: number, z: number) => {
    q.set(x, 0, z);
    let best = Infinity;
    for (const l of lines) best = Math.min(best, l.closestPointToPoint(q, true, nearest).distanceToSquared(q));
    return best;
  };
  for (const { geometry, properties } of geo.features) {
    if (properties.kind !== "building" || geometry.type !== "Polygon") continue;
    const pts = geometry.coordinates[0].slice(0, -1).map(([lon, lat]) => metres(lon, lat));
    const xs = pts.map((p) => p.x),
      zs = pts.map((p) => p.z);
    const fp = { outline: pts, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    // The walk-in cottage replaces this shell and supplies its own wall collisions.
    if (inside(fp, CABIN.x, CABIN.z)) continue;
    for (let i = cell(fp.minX); i <= cell(fp.maxX); i++)
      for (let j = cell(fp.minZ); j <= cell(fp.maxZ); j++) {
        const k = i + ":" + j;
        if (!index.has(k)) index.set(k, []);
        index.get(k)!.push(fp);
      }
    const cx = (fp.minX + fp.maxX) / 2,
      cz = (fp.minZ + fp.maxZ) / 2;
    const key = Math.floor(cx / 130) + ":" + Math.floor(cz / 130);
    if (!blocks.has(key)) blocks.set(key, new Block());
    const batch = blocks.get(key)!;
    const rand = rng(Math.abs(Math.round(cx * 13781 + cz * 7321)) + 1);
    const base = Math.max(0.12, floor(cx, cz));
    const lot = cabinLocal(cx, cz);
    // The tree canopy in the surface survey can make low cottages read as towers.
    const bungalow = Math.abs(lot.x) < 111 && lot.z > -20 && lot.z < 9;
    const top = Math.min(properties.height ?? 4 + rand() * 2.5, bungalow ? 5.35 : Infinity);
    const storeys = Math.max(1, Math.round((top - 1) / 3));
    const commercial = cz > 190 && cz < 620 && dist(street, cx, cz) < 29 ** 2;
    const brickRow = commercial && cx < main.x && Math.abs(cz - main.z) < 32;
    const wallType = brickRow || (commercial && rand() > 0.37) ? 8 : rand() < 0.55 ? 4 : 0;
    const wall = new T.Color(["#f9ece0", "#cbb7a0", "#dbe7e3", "#edf3ed", "#c0d0cf", "#f4d59e"][Math.floor(rand() * 6)]);
    const roof = new T.Color(["#444a50", "#755447", "#994737", "#38585a", "#687686"][Math.floor(rand() * 5)]);
    const trim = new T.Color("#f9edda"),
      shadow = new T.Color("#716d65");
    const storiesHeight = T.MathUtils.clamp(top / (storeys + 0.33), 2.65, 3.7);
    const eave = base + storiesHeight * storeys,
      rise = T.MathUtils.clamp(top - storiesHeight * storeys, 0.56, 3.2);
    const clockwise = T.ShapeUtils.isClockWise(pts.map((p) => new T.Vector2(p.x, p.z)));
    if (!clockwise) pts.reverse();
    let front = 0,
      best = Infinity,
      longest = 0,
      ridgeAngle = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length];
      const len = Math.hypot(a.x - b.x, a.z - b.z);
      if (len > longest) {
        longest = len;
        ridgeAngle = Math.atan2(b.z - a.z, b.x - a.x);
      }
      const distance = dist(commercial ? street : roads, (a.x + b.x) / 2, (a.z + b.z) / 2);
      if (distance < best && len > 2.6) {
        best = distance;
        front = i;
      }
    }
    const nx = -Math.sin(ridgeAngle),
      nz = Math.cos(ridgeAngle);
    const across = (p: XY) => (p.x - cx) * nx + (p.z - cz) * nz;
    const span = Math.max(1, ...pts.map((p) => Math.abs(across(p))));
    const peak = (p: XY) => eave + rise * (1 - Math.abs(across(p)) / span);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const pt = (u: number, h: number, out = 0): XYZ => [a.x + dx * u - (dz / len) * out, h, a.z + dz * u + (dx / len) * out];
      const count = Math.max(1, Math.round(len / 3.2));
      const store = i === front && commercial;
      const anchor = Math.hypot((a.x + b.x) / 2 - cafe.x, (a.z + b.z) / 2 - cafe.z) < 1;
      batch.face(pt(0, base - 5), pt(1, base - 5), pt(1, base + 0.1), pt(0, base + 0.1), 0, shadow);
      for (let j = 0; j < count; j++)
        for (let f = 0; f < storeys; f++) {
          const lo = j / count,
            hi = (j + 1) / count,
            y = base + f * storiesHeight,
            h = y + storiesHeight;
          const door = i === front && f === 0 && j === Math.floor(count / 2);
          const tile = wallType + (len < 2.45 || anchor ? 0 : door ? 2 : store && f === 0 ? 3 : 1);
          batch.face(pt(lo, y), pt(hi, y), pt(hi, h), pt(lo, h), tile, wall);
        }
      if (i === front && !anchor && len > 3.2) {
        const apron = store ? 0.85 : 0.28,
          y = base + storiesHeight * 0.83;
        batch.face(pt(0, y), pt(1, y), pt(1, y - 0.37, apron), pt(0, y - 0.37, apron), 13, roof);
        batch.face(pt(0, y - 0.5, apron), pt(1, y - 0.5, apron), pt(1, y - 0.37, apron), pt(0, y - 0.37, apron), 0, trim);
      }
      // Split the gable exactly at the projected ridge.
      const breaks = across(a) * across(b) < 0 ? [0, across(a) / (across(a) - across(b)), 1] : [0, 1];
      for (let j = 1; j < breaks.length; j++) {
        const lo = breaks[j - 1],
          hi = breaks[j];
        const h = (u: number) => peak({ x: a.x + dx * u, z: a.z + dz * u });
        batch.face(pt(lo, eave), pt(hi, eave), pt(hi, h(hi)), pt(lo, h(lo)), wallType, wall);
        batch.face(pt(lo, h(lo) - 0.16, 0.08), pt(hi, h(hi) - 0.16, 0.08), pt(hi, h(hi), 0.08), pt(lo, h(lo), 0.08), 0, trim);
      }
    }
    // Clip the roof triangles into two slopes. Concave footprints stay concave.
    const triangles = T.ShapeUtils.triangulateShape(
      pts.map((p) => new T.Vector2(p.x, p.z)),
      [],
    );
    for (const tri of triangles)
      for (const side of [-1, 1]) {
        const half: XY[] = [];
        for (let i = 0; i < 3; i++) {
          const a = pts[tri[i]],
            b = pts[tri[(i + 1) % 3]],
            da = across(a),
            db = across(b);
          if (da * side >= 0) half.push(a);
          if (da * db < 0) half.push({ x: a.x + ((b.x - a.x) * da) / (da - db), z: a.z + ((b.z - a.z) * da) / (da - db) });
        }
        for (let i = 2; i < half.length; i++)
          for (const p of [half[0], half[i - 1], half[i]]) {
            batch.vertex(
              [p.x, peak(p), p.z],
              roof,
              12,
              (p.x - fp.minX) / (fp.maxX - fp.minX),
              (p.z - fp.minZ) / (fp.maxZ - fp.minZ),
            );
          }
      }
  }
  const material = new T.MeshLambertMaterial({ map: siding(), vertexColors: true, side: T.DoubleSide });
  for (const block of blocks.values()) group.add(block.mesh(material));
  return (x: number, z: number) => index.get(cell(x) + ":" + cell(z))?.some((fp) => inside(fp, x, z)) ?? false;
}
