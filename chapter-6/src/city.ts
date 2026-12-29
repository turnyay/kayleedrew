import type { Point } from "../../shared/routes";
import type { Region } from "../../shared/travel/model";

export const bounds = 2200;
export const places: Region["places"] = {
  home: { name: "De Twee Zolen • workshop", x: -220, z: -226 },
  centraal: { name: "Amsterdam Centraal", x: 320, z: -1082 },
  dam: { name: "Dam Square", x: 120, z: -450 },
  palace: { name: "Royal Palace", x: 40, z: -450 },
  waag: { name: "Nieuwmarkt • De Waag", x: 600, z: -450 },
  jordaan: { name: "Jordaan • barrel organ studio", x: -1190, z: -450 },
  anne: { name: "Anne Frank House", x: -838, z: -550 },
  west: { name: "Westerkerk", x: -771, z: -450 },
  ring: { name: "Canal Ring • Herengracht", x: -562, z: -230 },
  flowers: { name: "Bloemenmarkt", x: 20, z: 178 },
  bridge: { name: "Magere Brug", x: 860, z: 790 },
  amstel: { name: "Amstel • Hermitage gardens", x: 940, z: 440 },
  nemo: { name: "NEMO • Oosterdok", x: 1250, z: -795 },
  mill: { name: "De Gooyer windmill", x: 1730, z: -230 },
  rijks: { name: "Rijksmuseum", x: -140, z: 1080 },
  gogh: { name: "Van Gogh Museum", x: -350, z: 1320 },
  park: { name: "Vondelpark", x: -1120, z: 1320 },
  concert: { name: "Concertgebouw", x: -300, z: 1650 },
  pijp: { name: "De Pijp • Albert Cuypmarkt", x: 510, z: 1650 },
};

// South-facing façades. Interior locations use the same datum as the street,
// so that walking, cycling, clicks and the atlas all agree at thresholds.
export type Site = { id: string; x: number; front: number; w: number; d: number; h: number; open: boolean };
export const sites: Site[] = [];
function site(id: string, w: number, d: number, h: number, open = false, x = places[id].x, front = places[id].z - 14) {
  sites.push({ id, x, front, w, d, h, open });
}
site("home", 20, 17, 13, true, -220, -244);
site("centraal", 196, 44, 21, true, 320, -1094);
site("palace", 116, 72, 27, true);
site("kerk", 56, 82, 26, false, -86, -464);
site("waag", 46, 37, 13);
site("jordaan", 23, 19, 12, true);
site("anne", 13, 22, 13, false, -813, -562);
site("west", 54, 42, 22);
site("amstel", 110, 47, 16);
site("nemo", 92, 57, 25);
site("mill", 21, 21, 14);
site("rijks", 166, 69, 23, true);
site("gogh", 90, 55, 18, true);
site("concert", 76, 50, 21);
export const roomWidth = 18, roomDepth = 16;
export function room(x: number, z: number) {
  for (const s of sites)
    if (s.open && Math.abs(x - s.x) < roomWidth / 2 && z < s.front && z > s.front - roomDepth) return s.id;
}

export const point = (x: number, z: number) => ({ x, z });
type Pair = [number, number];
export type Strip = Point & { w: number; d: number; a: number; c: number; s: number };
// Local +x follows a street, +z points towards its right bank.
export function rect(x: number, z: number, w: number, d: number, a = 0): Strip {
  return { x, z, w, d, a, c: Math.cos(a), s: Math.sin(a) };
}
export function local(r: Strip, u: number, v: number) {
  return point(r.x + u * r.c - v * r.s, r.z + u * r.s + v * r.c);
}
export function inside(r: Strip, x: number, z: number, pad = 0) {
  const dx = x - r.x, dz = z - r.z;
  return Math.abs(dx * r.c + dz * r.s) <= r.w / 2 + pad && Math.abs(dz * r.c - dx * r.s) <= r.d / 2 + pad;
}
export function corners(r: Strip) {
  const u = r.w / 2, v = r.d / 2;
  return [local(r, -u, -v), local(r, u, -v), local(r, u, v), local(r, -u, v)];
}
export class Index {
  private cells = new Map<number, Strip[]>();
  add(r: Strip) {
    const w = (Math.abs(r.w * r.c) + Math.abs(r.d * r.s)) / 2;
    const d = (Math.abs(r.d * r.c) + Math.abs(r.w * r.s)) / 2;
    for (let i = Math.floor((r.x - w) / 64); i <= Math.floor((r.x + w) / 64); i++)
      for (let j = Math.floor((r.z - d) / 64); j <= Math.floor((r.z + d) / 64); j++) {
        const id = i * 256 + j;
        let list = this.cells.get(id);
        if (!list) this.cells.set(id, list = []);
        list.push(r);
      }
  }
  has(x: number, z: number) {
    const list = this.cells.get(Math.floor(x / 64) * 256 + Math.floor(z / 64));
    if (list) for (let i = 0; i < list.length; i++) if (inside(list[i], x, z)) return true;
    return false;
  }
}

export const canals: Strip[] = [], bridges: Strip[] = [], streets: Strip[] = [];
const wet = new Index(), deck = new Index();
export const water = (x: number, z: number) => wet.has(x, z) && !deck.has(x, z);
const raw: { name: string; a: Point; b: Point; cuts: number[] }[] = [];
function road(name: string, ...points: Pair[]) {
  for (let i = 1; i < points.length; i++) {
    const a = point(...points[i - 1]), b = point(...points[i]);
    raw.push({ name, a, b, cuts: [0, 1] });
    streets.push(rect((a.x + b.x) / 2, (a.z + b.z) / 2, Math.hypot(b.x - a.x, b.z - a.z), 10, Math.atan2(b.z - a.z, b.x - a.x)));
  }
}
function canal(width: number, ...points: Pair[]) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [X, Z] = points[i];
    const r = rect((x + X) / 2, (z + Z) / 2, Math.hypot(X - x, Z - z) + width * .42, width, Math.atan2(Z - z, X - x));
    canals.push(r);
    wet.add(r);
  }
}
canal(520, [-2600, -1570], [2600, -1570]);
canal(96, [790, -1350], [790, 2250]);
canal(50, [373, -1052], [373, -682]);
canal(24, [421, -630], [421, 200]);
canal(42, [1420, -1320], [1420, -60], [2070, 590], [2300, 590]);
canal(32, [-1430, -1320], [-1430, 480], [-870, 1040]);
canal(29, [-1880, -1320], [-1880, 725], [-2030, 875]);
canal(34, [1580, 2250], [1580, 1240], [790, 1240]);
canal(26, [790, 1840], [-350, 1840], [-710, 2200]);
canal(39, [-1930, 1510], [-1600, 1510], [-1540, 1450], [-1320, 1450]);
canal(51, [-1260, 1190], [-1060, 1190], [-990, 1260], [-810, 1260]);
const names = ["Singel", "Herengracht", "Keizersgracht", "Prinsengracht", "Singelgracht"];
for (const [i, r] of [380, 540, 700, 860, 1090].entries()) {
  const z = -80 + .4 * (r - 380), x = -180 - z;
  canal(26, [-r, -1310], [-r, z], [x, r - 180], [790, r - 180]);
  for (const side of [-1, 1]) {
    const d = side * 22, corner = side * 9;
    road(names[i], [-r - d, -1240], [-r - d, z + corner], [x - corner, r - 180 + d], [721, r - 180 + d]);
  }
}
road("De Ruijterkade", [-2020, -1240], [1960, -1240]);
road("Haarlemmerstraat", [-2020, -1080], [1960, -1080]);
road("Brouwersgracht", [-2020, -795], [1960, -795]);
road("Rozengracht", [-2020, -450], [120, -450]);
road("Damstraat", [120, -450], [1960, -450]);
road("Reestraat", [-2020, -230], [120, -230]);
road("Spuistraat", [120, -230], [1960, -230]);
road("Leidsestraat", [-2020, 80], [1960, 80]);
road("Kinkerstraat", [-2020, 430], [-1050, 430]);
road("Leidseplein", [-1400, 80], [-400, 1080]);
road("Sarphatistraat", [859, 440], [1960, 440]);
road("Kerkstraat", [120, 790], [1960, 790]);
road("Stadhouderskade", [-1530, 1080], [1960, 1080]);
road("Paulus Potterstraat", [-2020, 1320], [1960, 1320]);
road("Van Baerlestraat", [-2020, 1650], [1960, 1650]);
road("Ceintuurbaan", [-2020, 2020], [1960, 2020]);
road("Damrak", [320, -1080], [320, -795], [120, -450]);
road("Rokin", [120, -1080], [120, 2020]);
road("Nieuwezijds Voorburgwal", [-220, -1080], [-220, -795], [-160, -450], [-160, 80]);
road("Nieuwe Spiegelstraat", [-25, 80], [-25, 1320]);
road("Museumplein", [-140, 1080], [-140, 2020]);
road("Hobbemastraat", [-515, 1080], [-515, 2020]);
road("Vondelpark", [-2020, 1320], [-1680, 1120], [-1370, 1120], [-1120, 1320], [-920, 1530], [-515, 1320]);
road("Overtoom", [-2020, -1240], [-2020, 2020]);
road("Bilderdijkstraat", [-1530, -1240], [-1530, 1320]);
road("Westerstraat", [-1260, -1240], [-1260, 220]);
road("Zeedijk", [510, -1240], [510, 2020]);
road("Amstel", [721, -1240], [721, 2020]);
road("Weesperzijde", [859, -1240], [859, 2020]);
road("Plantage Middenlaan", [1130, -1240], [1130, 2020]);
road("Kattenburgerstraat", [1530, -1240], [1530, 2020]);
road("IJkade", [1960, -2020], [1960, 2020]);
road("Noordwal", [-2020, -2020], [1960, -2020]);
road("Westerdok", [-2020, -2020], [-2020, -1240]);
road("Westermarkt", [-838, -550], [-813, -550]);

// Split every crossing, including diagonal streets, into shared route nodes.
export const roads: Region["roads"] = [];
export const passages: [Point, Point][] = [];
const round = (x: number) => Math.round(x * 1000) / 1000;
for (const [i, line] of raw.entries()) {
  const { a, b } = line, dx = b.x - a.x, dz = b.z - a.z;
  for (const t of raw.slice(i + 1)) {
    const u = t.b.x - t.a.x, v = t.b.z - t.a.z, det = dx * v - dz * u;
    if (Math.abs(det) < 1e-6) continue;
    const x = t.a.x - a.x, z = t.a.z - a.z;
    const p = (x * v - z * u) / det, q = (x * dz - z * dx) / det;
    if (p < 0 || p > 1 || q < 0 || q > 1) continue;
    line.cuts.push(p);
    t.cuts.push(q);
  }
  for (const s of sites) if (s.open && a.z === b.z && s.x >= a.x && s.x <= b.x && Math.abs(a.z - s.front - 14) < .01) {
    line.cuts.push((s.x - a.x) / dx);
    passages.push([point(s.x, a.z), point(s.x, s.front - 11)]);
  }
  const points = line.cuts.sort((u, v) => u - v).map(t => point(round(a.x + dx * t), round(a.z + dz * t)))
    .filter((p, k, arr) => !k || p.x !== arr[k - 1].x || p.z !== arr[k - 1].z);
  roads.push({ name: line.name, points });
}

// Clip the road centreline against both canal axes. Include the shoulders
// for skew crossings, and merge touching spans at waterway junctions.
for (const r of streets) {
  const spans: Pair[] = [];
  for (const c of canals) {
    let lo = -r.w / 2, hi = r.w / 2;
    for (const [u, v, size] of [[c.c, c.s, c.w], [-c.s, c.c, c.d]]) {
      const t = (r.x - c.x) * u + (r.z - c.z) * v, slope = r.c * u + r.s * v;
      const half = size / 2 + .8 + Math.abs(r.c * v - r.s * u) * 5;
      if (Math.abs(slope) < 1e-7) {
        if (Math.abs(t) > half) hi = -Infinity;
      } else {
        lo = Math.max(lo, -t / slope - half / Math.abs(slope));
        hi = Math.min(hi, -t / slope + half / Math.abs(slope));
      }
    }
    if (lo < hi) spans.push([lo, hi]);
  }
  spans.sort(([a], [b]) => a - b);
  for (let i = 0; i < spans.length; i++) {
    const lo = spans[i][0];
    let hi = spans[i][1];
    while (i + 1 < spans.length && spans[i + 1][0] < hi + 2) hi = Math.max(hi, spans[++i][1]);
    const p = local(r, (lo + hi) / 2, 0), bridge = rect(p.x, p.z, hi - lo + 1, 12, r.a);
    bridges.push(bridge);
    deck.add(bridge);
  }
}

export const park = rect(-1270, 1350, 1430, 526);
export const green = [park, rect(-274, 1407, 456, 408), rect(1030, 520, 330, 292), rect(1328, 25, 350, 384)];
export const plazas = [
  rect(45, -458, 301, 113), rect(320, -1080, 234, 107), rect(587, -449, 124, 95),
  rect(-775, -451, 111, 105), rect(-140, 1080, 202, 96), rect(-350, 1320, 139, 80),
  rect(-300, 1650, 123, 82), rect(500, 1650, 207, 46), rect(20, 178, 164, 32),
];

export function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Plot houses in terraces; reserve sight lines around monuments and junctions.
// Checking whole lots against the exclusions prevents rotated roofs and walls
// from hanging out over the diagonal parts of the canal belt.
const reserved = new Index();
export const lots: Strip[] = [];
export const buildings = new Index();
export const clearOfStreet = new Index();
for (const r of [...streets, ...canals, ...green, ...plazas])
  reserved.add(rect(r.x, r.z, r.w + 3, r.d + 3, r.a));
for (const r of streets) clearOfStreet.add(rect(r.x, r.z, r.w + 8, 9, r.a));
for (const s of sites) {
  const r = rect(s.x, s.front - s.d / 2 + 5, s.w + 10, s.d + 20);
  reserved.add(r);
  buildings.add(r);
}
function terraces() {
  const rand = random(1631);
  for (const r of streets) for (const side of [-1, 1]) {
    let u = -r.w / 2 + 5;
    while (u < r.w / 2 - 8) {
      const w = 7.2 + rand() * 4.4, d = 12 + rand() * 6;
      const p = local(r, u + w / 2, side * (7.7 + d / 2 + rand() * .5));
      u += w + .09 + (rand() < .06 ? 3 : 0);
      const house = rect(p.x, p.z, w, d, side > 0 ? r.a + Math.PI : r.a);
      if (reserved.has(p.x, p.z) || buildings.has(p.x, p.z)) continue;
      if (corners(house).some(q => reserved.has(q.x, q.z) || buildings.has(q.x, q.z))) continue;
      lots.push(house);
      buildings.add(house);
    }
  }
}
terraces();

function polygon(path: Path2D | CanvasRenderingContext2D, r: Strip) {
  const [a, b, c, d] = corners(r);
  path.moveTo(a.x, a.z);
  path.lineTo(b.x, b.z);
  path.lineTo(c.x, c.z);
  path.lineTo(d.x, d.z);
  path.closePath();
}
export function footprints() {
  const path = new Path2D();
  for (const s of sites) path.rect(s.x - s.w / 2, s.front - s.d, s.w, s.d);
  for (const r of lots) polygon(path, r);
  return path;
}
export function draw(ctx: CanvasRenderingContext2D, scale: number) {
  ctx.save();
  for (const [list, color] of [[green, "#719761"], [plazas, "#ded1ae"], [canals, "#47899c"], [bridges, "#c5a878"]] as const) {
    ctx.beginPath();
    for (const r of list) polygon(ctx, r);
    if (list === canals) {
      ctx.lineWidth = Math.max(2, 1.5 / scale);
      ctx.strokeStyle = "#376b76";
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}
