import { makeRouter } from "../../../shared/routes";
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

export function createRouter(clear: (x: number, z: number) => boolean): GeoCollection["route"] {
  const shortcuts = [-10, -7, -4, 0, 4, 9, 13, 18].flatMap((x) => [-4, 0, 4, 9].map((z) => ({ x, z })));
  return makeRouter(clear, BOUNDS, LANDINGS, [...TRAILS, ...passages], shortcuts);
}
