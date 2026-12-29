import * as THREE from "three";
import { createAtlas } from "../atlas";
import { makeRouter, type Point } from "../routes";
import type { Region, Scenery, Terrain } from "./model";
import type { CaseFile, Save } from "./state";

type Block = { x: number; z: number; halfW: number; halfD: number; tall: boolean };
const cell = (x: number, z: number) => Math.floor(x / 8) * 2048 + Math.floor(z / 8);

// Join coincident intersections from independently authored streets, including
// the door-to-door segments used by guided walks but not printed on the map.
function network(region: Region) {
  const nodes = new Map<string, Point>();
  const point = (p: Point) => {
    const key = `${p.x},${p.z}`;
    if (!nodes.has(key)) nodes.set(key, p);
    return nodes.get(key)!;
  };
  const TRAILS: [Point, Point][] = [],
    TRAIL_NAMES: string[] = [];
  for (const { name, points } of region.roads) {
    for (let i = 1; i < points.length; i++) {
      const a = point(points[i - 1]),
        b = point(points[i]);
      if (a === b) continue;
      TRAILS.push([a, b]);
      TRAIL_NAMES.push(name);
    }
  }
  const edges = TRAILS.slice();
  for (const [a, b] of region.passages ?? []) if (point(a) !== point(b)) edges.push([point(a), point(b)]);
  const LANDINGS: Record<string, Point & { yaw: number }> = {};
  const ZONE_LABEL: Record<string, string> = {};
  for (const [id, p] of Object.entries(region.places)) {
    LANDINGS[id] = { x: p.x, z: p.z, yaw: p.yaw ?? 0 };
    ZONE_LABEL[id] = p.name;
  }
  return {
    edges,
    LANDINGS,
    ZONE_LABEL,
    TRAILS,
    TRAIL_NAMES,
    BOUNDS: region.bounds,
    roomZone: region.room,
    inRoom: (x: number, z: number) => !!region.room(x, z),
  };
}

export class Landscape implements Terrain {
  readonly group = new THREE.Group();
  readonly scenery: Scenery;
  readonly floor: THREE.Object3D;
  readonly map: ReturnType<typeof network>;
  readonly geo: { route: (start: Point, end: string | Point) => Point[] };
  private blocks = new Map<number, Block[]>();

  constructor(readonly region: Region) {
    this.map = network(region);
    this.scenery = region.build(this);
    this.floor = this.scenery.floor;
    const clear = (x: number, z: number) => this.free(x, z) && !region.water(x, z);
    this.geo = { route: makeRouter(clear, region.bounds, this.map.LANDINGS, this.map.edges) };
  }
  block(x: number, z: number, width: number, depth: number, tall = true) {
    const b = { x, z, halfW: width / 2, halfD: depth / 2, tall };
    for (let i = Math.floor((x - b.halfW - 0.4) / 8); i <= Math.floor((x + b.halfW + 0.4) / 8); i++) {
      for (let j = Math.floor((z - b.halfD - 0.4) / 8); j <= Math.floor((z + b.halfD + 0.4) / 8); j++) {
        const k = i * 2048 + j;
        if (!this.blocks.has(k)) this.blocks.set(k, []);
        this.blocks.get(k)!.push(b);
      }
    }
  }
  blocked(x: number, z: number, camera = false) {
    const margin = camera ? 0.14 : 0.23;
    return (
      this.blocks
        .get(cell(x, z))
        ?.some(
          (b) => (b.tall || !camera) && Math.abs(x - b.x) < b.halfW + margin && Math.abs(z - b.z) < b.halfD + margin,
        ) ?? false
    );
  }
  free(x: number, z: number) {
    return Math.max(Math.abs(x), Math.abs(z)) < this.region.bounds && !this.blocked(x, z);
  }
  foot(x: number, z: number) {
    return this.region.ground(x, z);
  }
}

const icons = {
  home: "M2 11 12 3 22 11M5 9V21H19V9M10 21V14H14V21",
  civic: "M2 9 12 3 22 9H2M5 12V18M10 12V18M14 12V18M19 12V18M2 21H22",
  water: "M12 8A3 3 0 1 0 12 2A3 3 0 1 0 12 8V21M7 11H17M3 14Q4 20 12 21Q20 20 21 14",
  tree: "M12 2 4 13H7L3 18H21L17 13H20ZM12 18V22",
  tower: "M12 2V8M8 8H16L14 11H10ZM10 11 7 21H17L14 11M4 21H20",
  shop: "M3 10 5 4H19L21 10Q20 15 16 11Q12 15 8 11Q4 15 3 10M5 13V21H19V13M10 21V16H14V21",
  pin: "M12 22Q1 12 5 6Q12 -2 19 6Q23 12 12 22M15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9",
};
function symbol(key: string, name: string, icon?: string) {
  if (icon?.startsWith("M")) return icon;
  if (icon && Object.hasOwn(icons, icon)) return icons[icon as keyof typeof icons];
  if (key === "home") return icons.home;
  if (/museum|palace|station|theatre|square|hall|church|kerk/i.test(name)) return icons.civic;
  if (/tower|lookout|view/i.test(name)) return icons.tower;
  if (/park|forest|garden|trail|tree|reserve|orchard/i.test(name)) return icons.tree;
  if (/water|lake|river|harbour|bridge|beach|canal|brug|gracht|pier|dock/i.test(name)) return icons.water;
  if (/shop|market|café|mill|markt|studio/i.test(name)) return icons.shop;
  return icons.pin;
}
export function makeAtlas(file: CaseFile, land: Landscape) {
  const { region, chapter, edition } = file;
  const symbols = Object.fromEntries(
    Object.entries(region.places).map(([key, p]) => [key, symbol(key, p.name, p.icon)]),
  );
  return createAtlas<string, Save>({
    geo: land.map,
    zones: Object.keys(region.places),
    ground: region.ground,
    canVisit: (zone, state) => state.visited.includes(zone),
    symbols,
    title: edition.area,
    subtitle: edition.subtitle,
    legend: `Gold · Your route &nbsp; / &nbsp; ${chapter === 5 ? "Dashed · Trails" : "Ivory · Streets"} &nbsp; / &nbsp; Blue · Water`,
    origin: "the local survey grid",
    elevationLabel: chapter === 5 ? "above sea level" : "above street level",
    streets: chapter !== 5,
    town:
      chapter === 5
        ? {
            centre: { x: 0, z: -15 },
            width: 380,
            height: 360,
            streetSegments: 0,
            contains: (x, z) => Math.abs(x) < 190 && Math.abs(z + 15) < 180,
          }
        : undefined,
    hazard: region.water,
    warning: "Deep water",
    buildings: region.buildings,
    water: region.draw,
    low: chapter === 5 ? [110, 162, 105] : [175, 192, 156],
    high: [235, 216, 162],
  });
}
