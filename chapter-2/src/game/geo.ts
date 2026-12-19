import type { ZoneId } from "../../shared/protocol";

export type Point = { x: number; z: number };
export const ZONE_LABEL: Record<ZoneId, string> = {
  hall: "Timber Hall",
  wing: "Guest Wing",
  boathouse: "Boathouse",
  ridge: "Pine Ridge",
  lake: "Frozen Lake",
  hotel: "North Wing · 101–108",
  summit: "Summit Lodge",
  cedar: "Cedar Lodge",
  birch: "Birch Lodge",
  meadow: "Elk Meadow",
  pass: "Fox Pass",
  falls: "Silver Falls",
};

export const BOUNDS = 600;
export const LODGES = {
  summit: { x: 350, z: -410, y: 142 },
  cedar: { x: -395, z: -240, y: 76 },
  birch: { x: -315, z: 330, y: 22 },
};
export type LodgeKey = keyof typeof LODGES;
export const lodgeKeys = Object.keys(LODGES) as LodgeKey[];
const porch = ({ x, z }: Point) => ({ x, z: z + 10, yaw: 0 });

export const LANDINGS: Record<ZoneId, Point & { yaw: number }> = {
  hall: { x: 0, z: 4.6, yaw: 0 },
  wing: { x: 8.5, z: 0, yaw: -0.62 },
  boathouse: { x: -30.5, z: 24, yaw: Math.PI / 2 },
  ridge: { x: 38, z: -28, yaw: 0 },
  lake: { x: 0, z: 43, yaw: Math.PI },
  hotel: { x: 1.35, z: -9, yaw: Math.PI / 2 },
  cedar: porch(LODGES.cedar),
  summit: porch(LODGES.summit),
  birch: porch(LODGES.birch),
  meadow: { x: -200, z: -50, yaw: -1 },
  pass: { x: 420, z: -85, yaw: -1 },
  falls: { x: 182, z: 284, yaw: -0.72 },
};

export function roomZone(x: number, z: number): ZoneId | undefined {
  if (x > -24 && x < 24 && z > -18 && z <= -7) return "hotel";
  if (x > -8 && x < 16 && Math.abs(z) < 7) return x > 6 ? "wing" : "hall";
  return lodgeKeys.find((key) => Math.abs(x - LODGES[key].x) < 8 && Math.abs(z - LODGES[key].z) < 6);
}

export function inRoom(x: number, z: number) {
  return roomZone(x, z) !== undefined;
}

export function thinIce(x: number, z: number) {
  return (x - 14) ** 2 + (z - 43) ** 2 < 16;
}

// Metre coordinates are shared by the snow tracks, the walking graph and both maps.
const pt = (x: number, z: number): Point => ({ x, z });
const door = pt(0, 12),
  fork = pt(26, 16),
  west = pt(-52, 46),
  east = pt(226, -132),
  north = pt(87, -319);
const { wing, hall, hotel, boathouse, ridge, lake, meadow, cedar, birch, falls, pass, summit } = LANDINGS;
export const TRAILS: [Point, Point][] = [];
export const TRAIL_NAMES: string[] = [];
function trail(name: string, ...points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    TRAILS.push([points[i - 1], points[i]]);
    TRAIL_NAMES.push(name);
  }
}
trail("Lake Walk", door, lake, boathouse, door);
trail("Pine Ridge", door, fork, ridge);
trail("Elk Trail", boathouse, pt(-31, 34), west, pt(-84, 25), pt(-115, -22), pt(-171, -31), meadow);
trail("Cedar Run", meadow, pt(-241, -72), pt(-246, -113), pt(-310, -124), pt(-352, -185), pt(-398, -204), cedar);
trail(
  "West Traverse",
  cedar,
  pt(-461, -195),
  pt(-478, -78),
  pt(-433, 9),
  pt(-475, 123),
  pt(-438, 244),
  pt(-362, 353),
  birch,
);
trail("Birch Loop", west, pt(-112, 110), pt(-138, 205), pt(-223, 239), pt(-277, 325), birch);
trail("South Rim", birch, pt(-242, 412), pt(-175, 398), pt(-96, 478), pt(42, 437), pt(107, 333), falls);
trail("Silver Trail", lake, pt(-5, 50), pt(12, 79), pt(85, 126), pt(102, 203), pt(174, 249), falls);
trail("Fox Pass", falls, pt(201, 286), pt(281, 238), pt(387, 256), pt(440, 154), pt(414, 88), pt(465, 16), pass);
trail("East Spur", pass, pt(370, -109), pt(308, -66), east);
trail("Summit Approach", ridge, pt(92, -35), pt(135, -106), pt(184, -97), east);
trail("Summit Switchbacks", east, pt(244, -208), pt(318, -233), pt(286, -271), pt(359, -303), pt(308, -339), summit);
trail(
  "High Traverse",
  cedar,
  pt(-375, -230),
  pt(-335, -303),
  pt(-206, -326),
  pt(-145, -403),
  pt(-26, -369),
  north,
  pt(194, -402),
  pt(297, -381),
  summit,
);
trail("Spruce Cut", north, pt(31, -254), pt(59, -174), pt(17, -99), pt(29, -34), ridge);
trail("Lantern Trail", fork, pt(83, 42), pt(165, 9), pt(209, 48), pt(321, 14), pass);

// Interior passages are navigable without printing ski tracks across the floors.
const lobby = pt(1.35, 0),
  centre = pt(0, 0);
const passages: [Point, Point][] = [
  [wing, lobby],
  [lobby, centre],
  [hall, centre],
  [hall, door],
  [lobby, hotel],
];
for (const direction of [-1, 1]) {
  let previous: Point = hotel;
  for (let i = 0; i < 4; i++) {
    const x = direction * (3 + i * 6);
    const threshold = pt(x, -9);
    passages.push([previous, threshold], [threshold, pt(x, -12.5)]);
    previous = threshold;
  }
}
for (const key of lodgeKeys) {
  const { x, z } = LODGES[key];
  passages.push([LANDINGS[key], pt(x, z + 1.5)]);
}
export type GeoCollection = { route: (start: Point, end: ZoneId | Point) => Point[] };

// Build once after the lodge furniture has been placed. The compass requests
// a new route every six metres, but only the two endpoint connections move.
export function createRouter(clear: (x: number, z: number) => boolean): GeoCollection["route"] {
  const edges = [...TRAILS, ...passages];
  const nodes: Point[] = [{ ...centre }, ...new Set(edges.flat())]; // slot 0 reserved for the walker
  const links: number[][] = nodes.map(() => []);
  function link(i: number, j: number) {
    links[i].push(j);
    links[j].push(i);
  }
  function visible(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 5);
    for (let i = 1; i <= n; i++) {
      if (!clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    }
    return true;
  }
  // Subdivide long stretches so turning around mid-walk doesn't require
  // walking all the way to the next landmark first.
  for (const [a, b] of edges) {
    let last = nodes.indexOf(a);
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 16);
    for (let i = 1; i < n; i++) {
      nodes.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
      links.push([]);
      link(last, nodes.length - 1);
      last = nodes.length - 1;
    }
    link(last, nodes.indexOf(b));
  }
  const extras = nodes.length;
  for (const x of [-10, -7, -4, 0, 4, 9, 13, 18])
    for (const z of [-4, 0, 4, 9]) {
      if (!clear(x, z)) continue;
      nodes.push({ x, z });
      links.push([]);
    }
  for (let i = extras; i < nodes.length; i++)
    for (let j = 1; j < i; j++) {
      if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) < 10 && visible(nodes[i], nodes[j])) link(i, j);
    }
  return (start, end) => {
    const finish = typeof end === "string" ? LANDINGS[end] : end;
    if (Math.abs(finish.x) >= BOUNDS || Math.abs(finish.z) >= BOUNDS || !clear(finish.x, finish.z)) return [];
    const points = nodes.slice();
    points[0] = start;
    const neighbors = links.slice();
    // Only probe local spurs. A distant destination should follow the marked
    // trail instead of cutting a straight line through steep, unmarked woods.
    function connect(point: Point, index: number) {
      const candidates = points
        .map((p, i) => ({ i, d: Math.hypot(p.x - point.x, p.z - point.z) }))
        .filter(({ i }) => i !== index)
        .sort((a, b) => a.d - b.d);
      let count = 0;
      for (const { i, d } of candidates) {
        if (count && (d > 23 || count >= 6)) break;
        if (visible(point, points[i])) {
          neighbors[index].push(i);
          neighbors[i] = [...neighbors[i], index];
          count++;
        }
      }
    }
    let goal = points.findIndex((p, i) => i > 0 && p.x === finish.x && p.z === finish.z);
    neighbors[0] = [];
    connect(start, 0);
    if (goal < 0) {
      goal = points.length;
      points.push(finish);
      neighbors.push([]);
      connect(finish, goal);
    }
    const distance = points.map(() => Infinity);
    distance[0] = 0;
    const previous: number[] = [];
    const pending = new Set<number>([0]);
    while (pending.size) {
      let i = -1;
      for (const id of pending) if (i < 0 || distance[id] < distance[i]) i = id;
      if (i === goal) {
        const result = [];
        while (i !== 0) {
          result.unshift(points[i]);
          i = previous[i];
        }
        return result;
      }
      pending.delete(i);
      for (const j of neighbors[i]) {
        const cost = Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z);
        const total = distance[i] + cost * (i === 0 || i >= extras || j >= extras ? 1.65 : 1);
        if (total >= distance[j]) continue;
        distance[j] = total;
        previous[j] = i;
        pending.add(j);
      }
    }
    return [];
  };
}
