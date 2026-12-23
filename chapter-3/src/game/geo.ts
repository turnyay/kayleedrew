import { ZONES, type ZoneId } from "../../shared/protocol";
import { makeRouter, type Point } from "../../../shared/routes";

export type { Point };
export const BOUNDS = 600;
export const SHORE = 440;
export const TOWN_Y = 3;
export const inTown = (x: number, z: number) => Math.abs(x) <= 115 && z >= 248 && z < SHORE;
export const ZONE_LABEL: Record<ZoneId, string> = {
  home: "Rose Cottage",
  market: "Market Square",
  bakery: "Honeybun Bakery",
  station: "Old Station",
  post: "Post Office",
  mill: "Cider Mill",
  pass: "Split Pine Pass",
  orchard: "Russet Orchard",
  glasshouse: "Fern Glasshouse",
  tower: "Clock Tower",
  fair: "Lantern Fair",
  theatre: "Velvet Theatre",
  inn: "Lantern Inn",
  boathouse: "Reed Boathouse",
};
export const SITES: Record<ZoneId, Point & { y: number }> = {
  home: { x: -38, z: 276, y: TOWN_Y },
  post: { x: -78, z: 276, y: TOWN_Y },
  station: { x: -78, z: 320, y: TOWN_Y },
  bakery: { x: -38, z: 320, y: TOWN_Y },
  market: { x: 0, z: 320, y: TOWN_Y },
  tower: { x: 36, z: 320, y: TOWN_Y },
  theatre: { x: 76, z: 320, y: TOWN_Y },
  fair: { x: -38, z: 366, y: TOWN_Y },
  inn: { x: 36, z: 366, y: TOWN_Y },
  boathouse: { x: 0, z: 406, y: TOWN_Y },
  mill: { x: -295, z: -44, y: 26 },
  pass: { x: -310, z: -200, y: 59 },
  orchard: { x: -75, z: -396, y: 108 },
  glasshouse: { x: 240, z: -179, y: 55 },
};
export const rooms = ZONES.filter((key) => !["market", "fair", "orchard", "pass"].includes(key));
// The atlas and the 3D street frontage share the same additional plots.
export const lots: { x: number; z: number; name: string; facesNorth: boolean }[] = [];
function row(z: number, facesNorth: boolean, xs: number[], names: string[] = []) {
  xs.forEach((x, i) => lots.push({ x, z, facesNorth, name: names[i] ?? "" }));
}
row(276, false, [-7, 7, 29, 43, 69, 83]);
row(296, true, [-86, -70, -46, -30, -7, 7, 29, 43, 69, 83]);
row(
  320,
  false,
  [-91, -65, -51, -25, 24, 48, 63, 89],
  ["Outfitters", "Hardware", "Tea Room", "Bramble Books", "Jeweller", "Apothecary", "Records", "The Gazette"],
);
row(
  340,
  true,
  [-86, -70, -46, -30, -7, 7, 29, 43, 69, 83],
  ["Tailor", "Barber", "Pies", "Florist", "General Store", "Town Hall", "Coffee", "Pottery", "Costumes", "Tickets"],
);
row(366, false, [-86, -70, -7, 7, 69, 83]);
row(386, true, [-86, -70, -46, -30, -7, 7, 29, 43, 69, 83]);
row(
  406,
  false,
  [-86, -70, -46, -30, 29, 43, 69, 83],
  ["Boatworks", "Canvas", "Tackle", "Lake Tours", "Chandlery", "Fish Market", "Ice Cream", "Canoes"],
);
export function roomZone(x: number, z: number) {
  return rooms.find((key) => Math.abs(x - SITES[key].x) < 8 && Math.abs(z - SITES[key].z) < 6);
}
export const inRoom = (x: number, z: number) => roomZone(x, z) !== undefined;
export const deepWater = (_x: number, z: number) => z >= SHORE;
export const LANDINGS = Object.fromEntries(
  ZONES.map((key) => [key, { x: SITES[key].x, z: SITES[key].z + 10, yaw: 0 }]),
) as Record<ZoneId, Point & { yaw: number }>;

export const TRAILS: [Point, Point][] = [];
export const TRAIL_NAMES: string[] = [];
const p = (x: number, z: number) => ({ x, z });
function path(name: string, ...points: Point[]) {
  for (let i = 1; i < points.length; i++) {
    TRAILS.push([points[i - 1], points[i]]);
    TRAIL_NAMES.push(name);
  }
}
const { mill, pass, orchard, glasshouse } = LANDINGS;
export const avenues = [-100, -58, -18, 18, 56, 100];
export const streets = [286, 330, 376, 416];
const blocks = streets.map((z) => avenues.map((x) => p(x, z)));
export const streetNames = ["Rose Lane", "Main Street", "Lantern Street", "Reed Walk"];
export const avenueNames = ["Station Road", "Post Road", "Market Lane", "Bell Street", "Stage Lane", "East End"];
// Reuse intersection and doorway nodes so any block can be crossed on foot.
blocks.forEach((corners, i) => {
  const doors = Object.values(LANDINGS).filter((point) => point.z === streets[i]);
  path(streetNames[i], ...[...corners, ...doors].sort((a, b) => a.x - b.x));
});
avenues.forEach((_, i) => path(avenueNames[i], ...blocks.map((row) => row[i])));
export const streetSegments = TRAILS.length;
const west = blocks[0][0],
  east = blocks[0][4],
  green = blocks[0][2];
const ford = p(-242, 83),
  fork = p(-55, 64),
  ledge = p(155, -48),
  notch = p(-168, -253);
path("Old Mail Trail", west, p(-100, 241), p(-151, 206), p(-158, 158), ford, p(-290, 49), p(-336, 31), p(-321, -34), mill);
path("Split Pine Trail", mill, p(-263, -34), p(-240, -81), p(-319, -124), p(-365, -145), p(-342, -190), pass);
path("Apple Run", pass, p(-267, -190), p(-248, -254), notch, p(-201, -310), p(-126, -343), p(-106, -386), orchard);
path(
  "Nursery Ridge",
  orchard,
  p(-31, -386),
  p(35, -439),
  p(121, -392),
  p(123, -328),
  p(183, -279),
  p(213, -206),
  p(203, -169),
  glasshouse,
);
path(
  "Bell Trail",
  glasshouse,
  p(279, -169),
  p(283, -113),
  p(214, -92),
  ledge,
  p(191, 16),
  p(112, 63),
  p(143, 136),
  p(86, 193),
  p(56, 238),
  east,
);
path("Maple Track", green, p(-18, 243), p(27, 188), p(-11, 130), fork, p(-91, -11), p(-54, -115), p(-119, -181), notch);
path("Lower Traverse", ford, p(-171, 44), fork, p(54, 21), ledge);
path("Cliff Path", blocks[3][5], p(167, 409), p(266, 424), p(325, 376), p(381, 241), p(307, 175), p(178, 244), blocks[0][5]);

// Trail pins drop the detective outside, while precise waypoints can cross
// the threshold and approach either side of a display inside the building.
const passages: [Point, Point][] = [];
for (const key of ZONES) {
  const { x, z } = SITES[key];
  const door = p(x, z + 4),
    aisle = p(x, z + 0.5);
  passages.push([LANDINGS[key], door], [door, aisle]);
  for (const s of [-1, 1]) {
    passages.push([aisle, p(x + s * 4.6, z + 0.5)], [door, p(x + s * 5, z + 4)]);
  }
}
export type GeoCollection = { route: (start: Point, end: ZoneId | Point) => Point[] };
export function createRouter(clear: (x: number, z: number) => boolean): GeoCollection["route"] {
  return makeRouter(clear, BOUNDS, LANDINGS, [...TRAILS, ...passages]);
}
