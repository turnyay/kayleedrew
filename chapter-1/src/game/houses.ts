import * as T from "three";
import { metres, site, type GeoCollection } from "./geo";
import { CABIN, cabinLocal } from "./cottageLayout";
import { rng } from "./wilds";

type XY = { x: number; z: number };
type XYZ = [number, number, number];
type Footprint = { outline: XY[]; minX: number; maxX: number; minZ: number; maxZ: number };

// One atlas: clapboard, brick, shop windows, domestic sash, doors, awnings and roof.
// Drawn once so a whole Main Street of surveyed footprints stays cheap to render.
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
      // Display goods and a mid-mullion like the hardware / bakery fronts on Main.
      for (let i = 0; i < 14; i++) {
        const a = x + (i * w) / 14,
          b = 10 + r() * 34;
        rect(a, y + h - b, w * 0.065, b, i % 3 ? "#b87f52" : "#dac383");
      }
      rect(x, y + h * 0.22, w, 4, "#ebe5c9");
      rect(x + w * 0.48, y, 4, h, "#deded5");
      for (const u of [0.18, 0.68]) {
        rect(x + w * u, y + h * 0.34, w * 0.14, h * 0.16, "#f4f0df88");
      }
    } else {
      for (const a of [x, x + w * 0.8]) rect(a, y, w * 0.2, h, "#f6f6dd55");
      rect(x, y + h * 0.5, w, 4, "#f5f1e5");
    }
    for (let i = 1; i < (shop ? 4 : 2); i++) rect(x + (i * w) / (shop ? 4 : 2) - 1.5, y, 3, h, "#deded5");
    rect(x - 9, y + h + 5, w + 18, 5, "#e7d6ba");
  }
  const paints = ["#f3ebd7", "#e8f0ea", "#cad2cc", "#f7f1e4"];
  for (let k = 0; k < 16; k++) {
    ctx.save();
    ctx.translate((k % 4) * 256, Math.floor(k / 4) * 256);
    ctx.beginPath();
    ctx.rect(0, 0, 256, 256);
    ctx.clip();
    rect(0, 0, 256, 256, "#efece4");
    if (k < 12) {
      const brick = k >= 8;
      const paint = brick ? ["#ad6048", "#9a5340", "#b56b52", "#8d4a38"][k % 4] : paints[k % 4];
      rect(0, 0, 256, 256, paint);
      for (let y = 0; y < 256; y += brick ? 8 : 15) {
        rect(0, y, 256, 1, brick ? "#f9d7b6aa" : "#1c25344d");
        rect(0, y + 1, 256, 1, "#2b303022");
        rect(0, y + (brick ? 7 : 14), 256, 1, "#ffffff52");
        if (brick)
          for (let x = y % 16 ? 0 : -15; x < 256; x += 30) {
            rect(x, y, 1, 8, "#f9d7b699");
            rect(x + 1, y + 1, 29, 7, `rgba(65,21,18,${r() * 0.31})`);
          }
      }
      if (k % 4 === 1) {
        // Paired upper sash + shutters, typical of the residential side streets.
        glass(48, 42, 72, 88, false);
        glass(148, 42, 72, 88, false);
        for (const side of [18, 128, 228]) {
          rect(side, 38, 22, 100, "#283f3e");
          for (let j = 44; j < 132; j += 6) rect(side + 3, j, 16, 2, "#74847c");
        }
      } else if (k % 4 === 2) {
        rect(74, 40, 108, 216, "#fff5d8");
        rect(81, 48, 94, 208, "#5b3623");
        glass(94, 62, 68, 70, false);
        for (const a of [91, 134]) rect(a, 158, 31, 84, "#704736");
        rect(156, 148, 8, 8, "#f1c878");
        rect(88, 36, 80, 14, "#c9b48a");
      } else if (k % 4 === 3) {
        // Full-width shopfront with striped awning band along the top.
        glass(10, 68, 236, 150, true);
        for (let i = 0; i < 12; i++) {
          rect(8 + i * 20, 28, 18, 34, i % 2 ? "#2f5f74" : "#d8c39a");
        }
        rect(8, 24, 240, 8, "#f4efe2");
        rect(8, 60, 240, 6, "#1c2534");
      }
      const shade = ctx.createLinearGradient(0, 0, 0, 42);
      shade.addColorStop(0, "#06152772");
      shade.addColorStop(1, "#16272800");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 256, 42);
    } else if (k === 12) {
      for (let y = 0; y < 256; y += 16)
        for (let x = y % 32 ? -32 : 0; x < 256; x += 64) {
          const v = Math.floor(163 + r() * 70);
          rect(x, y, 64, 16, `rgb(${v},${v},${v})`);
          rect(x, y, 64, 2, "#18233788");
          rect(x, y, 2, 16, "#18233744");
        }
    } else if (k === 13) {
      // Striped fabric awning used on the commercial apron faces.
      for (let i = 0; i < 16; i++) rect(i * 16, 0, 16, 256, i % 2 ? "#2f5f74" : "#e6d7b2");
      rect(0, 0, 256, 18, "#f7f1e4");
      rect(0, 238, 256, 18, "#1c2534");
    } else if (k === 14) {
      // False-front parapet with a painted sign band.
      rect(0, 0, 256, 256, "#efe6d4");
      for (let y = 0; y < 256; y += 14) rect(0, y, 256, 1, "#1c253433");
      rect(18, 70, 220, 96, "#1f3d4a");
      rect(28, 82, 200, 72, "#f4efe2");
      for (let i = 0; i < 7; i++) rect(40 + i * 26, 98, 16, 40, "#2f5f7488");
      rect(0, 0, 256, 22, "#d7c7a4");
      rect(0, 234, 256, 22, "#d7c7a4");
    } else {
      rect(0, 0, 256, 256, "#d9d2c4");
      for (let y = 0; y < 256; y += 10) rect(0, y, 256, 2, "#8a8072");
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

function area(pts: XY[]) {
  let sum = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) sum += pts[j].x * pts[i].z - pts[i].x * pts[j].z;
  return Math.abs(sum) * 0.5;
}

/** One mesh per neighbourhood. Footprints stay surveyed; materials and bay
 * rhythm follow Lion's Head Main Street more closely than a string of prefabs. */
export function houses(group: T.Group, geo: GeoCollection, floor: (x: number, z: number) => number) {
  const blocks = new Map<string, Block>(),
    index = new Map<string, Footprint[]>();
  const cell = (v: number) => Math.floor(v / 32);
  const cafe = site("cafe"),
    main = site("main");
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
    const spanX = fp.maxX - fp.minX,
      spanZ = fp.maxZ - fp.minZ,
      footprint = area(pts);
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
    const nearMain = dist(street, cx, cz) < 34 ** 2;
    const commercial = cz > 190 && cz < 620 && nearMain;
    // School / arena / grocery footprints stay as blocks, not endless shopfronts.
    const institutional = footprint > 520 || Math.max(spanX, spanZ) > 34;
    const surveyed = properties.height ?? 4 + rand() * 2.2;
    // Lion's Head is mostly one- and two-storey; keep Main Street under a modest cornice.
    const top = Math.min(surveyed, bungalow ? 5.35 : commercial ? 8.4 : institutional ? 9.2 : 7.6);
    const storeys = Math.max(1, Math.min(commercial || institutional ? 2 : 3, Math.round((top - 1) / 3)));
    const brickRow = commercial && !institutional && (cx < main.x || Math.abs(cz - main.z) < 40) && rand() > 0.42;
    const wallType = brickRow || (commercial && rand() > 0.48) ? 8 : rand() < 0.5 ? 4 : 0;
    const wallPalette = commercial
      ? ["#f7f1e4", "#efe6d4", "#dbe7e3", "#f4d59e", "#c9d6cf", "#e7d2b4"]
      : ["#f9ece0", "#cbb7a0", "#dbe7e3", "#edf3ed", "#c0d0cf", "#f4d59e"];
    const wall = new T.Color(wallPalette[Math.floor(rand() * wallPalette.length)]);
    const roof = new T.Color(
      commercial
        ? ["#4a5056", "#5c4840", "#6e4036", "#3d5558"][Math.floor(rand() * 4)]
        : ["#444a50", "#755447", "#994737", "#38585a", "#687686"][Math.floor(rand() * 5)],
    );
    const trim = new T.Color("#f9edda"),
      shadow = new T.Color("#716d65"),
      awning = new T.Color(["#2f5f74", "#8c3c32", "#3f6b4e", "#c9b48a"][Math.floor(rand() * 4)]);
    const storiesHeight = T.MathUtils.clamp(top / (storeys + (commercial ? 0.18 : 0.33)), commercial ? 3.05 : 2.65, commercial ? 3.55 : 3.7);
    const eave = base + storiesHeight * storeys;
    // False-front shops keep a shallow roof; houses keep a real gable.
    const rise = commercial && !institutional
      ? T.MathUtils.clamp(0.35 + rand() * 0.45, 0.3, 0.85)
      : T.MathUtils.clamp(top - storiesHeight * storeys, 0.56, 3.2);
    const parapet = commercial && !institutional ? 0.95 + rand() * 0.45 : 0;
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
      // Shop units on Main are wider than a house bay; institutions keep a coarser rhythm.
      const bay = i === front && commercial && !institutional ? 5.15 : institutional ? 4.4 : 3.25;
      const count = Math.max(1, Math.round(len / bay));
      const store = i === front && commercial && !institutional;
      const anchor = Math.hypot((a.x + b.x) / 2 - cafe.x, (a.z + b.z) / 2 - cafe.z) < 1;
      batch.face(pt(0, base - 5), pt(1, base - 5), pt(1, base + 0.1), pt(0, base + 0.1), 0, shadow);
      for (let j = 0; j < count; j++) {
        const bayWall = wall.clone().offsetHSL((j % 3) * 0.01 - 0.01, 0, (j % 2) * 0.03 - 0.015);
        for (let f = 0; f < storeys; f++) {
          const lo = j / count,
            hi = (j + 1) / count,
            y = base + f * storiesHeight,
            h = y + storiesHeight;
          const door = i === front && f === 0 && j === Math.floor(count / 2);
          const shopBay = store && f === 0 && !institutional;
          // Street-facing shops get display glass; every other Main Street elevation
          // still gets sash windows so long blank motel walls don't face the walk.
          const streetSide = commercial && !institutional && (i === front || nearMain);
          const tile =
            wallType +
            (anchor ? 0 : door ? 2 : shopBay ? 3 : streetSide || (!institutional && len > 2.8) ? 1 : len < 2.45 ? 0 : 1);
          batch.face(pt(lo, y), pt(hi, y), pt(hi, h), pt(lo, h), tile, bayWall);
          // Pilasters break a long front into individual Lion's Head shop widths.
          if (store && j > 0 && f === 0) {
            const u = lo;
            batch.face(pt(u, y, 0.04), pt(u + 0.015, y, 0.04), pt(u + 0.015, eave + parapet, 0.04), pt(u, eave + parapet, 0.04), wallType, trim);
          }
        }
      }
      if (i === front && parapet > 0) {
        batch.face(pt(0, eave), pt(1, eave), pt(1, eave + parapet), pt(0, eave + parapet), 14, wall);
        batch.face(pt(0, eave + parapet, 0.05), pt(1, eave + parapet, 0.05), pt(1, eave + parapet + 0.12, 0.05), pt(0, eave + parapet + 0.12, 0.05), 0, trim);
      }
      if (i === front && !anchor && len > 3.2) {
        const apron = store ? 1.05 : 0.32,
          y = base + storiesHeight * (store ? 0.9 : 0.83);
        batch.face(pt(0, y), pt(1, y), pt(1, y - (store ? 0.55 : 0.37), apron), pt(0, y - (store ? 0.55 : 0.37), apron), store ? 13 : 12, store ? awning : roof);
        batch.face(
          pt(0, y - (store ? 0.68 : 0.5), apron),
          pt(1, y - (store ? 0.68 : 0.5), apron),
          pt(1, y - (store ? 0.55 : 0.37), apron),
          pt(0, y - (store ? 0.55 : 0.37), apron),
          0,
          trim,
        );
      }
      // Split the gable exactly at the projected ridge.
      const breaks = across(a) * across(b) < 0 ? [0, across(a) / (across(a) - across(b)), 1] : [0, 1];
      for (let j = 1; j < breaks.length; j++) {
        const lo = breaks[j - 1],
          hi = breaks[j];
        const h = (u: number) => peak({ x: a.x + dx * u, z: a.z + dz * u });
        if (i === front && parapet > 0) continue;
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
              [p.x, peak(p) + (commercial && !institutional ? parapet * 0.15 : 0), p.z],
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
