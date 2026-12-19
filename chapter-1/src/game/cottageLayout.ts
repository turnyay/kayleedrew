import { site } from "./geo";

// On the inland house footprint near the midpoint of Bruin Street.
// Local +Z looks over the front porch, lawn, street and then Isthmus Bay.
// Facing the cottage from Bruin: forward is −Z, right is +X.
export const DOORS = {
  garden: { x: -2.4, z: -4.7, side: -1 },
  street: { x: 0, z: 4.7, side: 1 },
};
export type Door = keyof typeof DOORS;
const step = site("cottage");
const yaw = 2.089562755;
const c = Math.cos(yaw),
  s = Math.sin(yaw);
export const CABIN = {
  x: step.x - 7 * s,
  z: step.z - 7 * c,
  y: 4.45,
  yaw,
  radius: 14,
  key: "cottage" as const,
};

/** Right of the bedroom wing, from the inland edge of Bruin to the garage. */
export const DRIVE = {
  x: 13.55,
  halfW: 1.72,
  roadZ: 15.85,
  garageZ: -24.55,
  garageHalfW: 2.3,
  garageHalfD: 2.6,
};

// Include the far garage corner and a margin for vegetation and wall collisions.
export const LOT_RADIUS = Math.hypot(DRIVE.x + DRIVE.garageHalfW + 1, Math.abs(DRIVE.garageZ) + DRIVE.garageHalfD + 1.4);

export const PORCH = { halfW: 6.56, top: 0.0525, edge: 8.2, stepEnd: 9.4 };
export const DECK = { x: -0.9, halfW: 3.6, top: 0.22, edge: -8.25, stepEnd: -8.95 };
export const GRILL = { x: 1.15, z: -6.1, w: 1.78, d: 0.76 };
export const GARDEN_PATH = { x: DOORS.garden.x, z: -10.35, halfW: 0.78 };

// Both wings project one full bedroom beyond the main room's garden wall.
const rear = DOORS.garden.z - 3.1;
const front = 4.4;
export const WING = {
  rear, front,
  depth: front - rear,
  center: (front + rear) / 2,
  bathFront: DOORS.garden.z + 2.3,
  bathBack: DOORS.garden.z,
};

export function cabinLocal(x: number, z: number) {
  const dx = x - CABIN.x,
    dz = z - CABIN.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function cabinWorld(x: number, z: number) {
  return { x: CABIN.x + x * c + z * s, z: CABIN.z - x * s + z * c };
}

// Both halls run inland, between the living room and the bedroom doors.
// The same wall segments define the visible partitions, movement and camera.
type Rect = { x: number; z: number; w: number; d: number };
const alongZ = (x: number, start: number, end: number): Rect =>
  ({ x, z: (start + end) / 2, w: 0.18, d: end - start });
const alongX = (z: number, start: number, end: number): Rect =>
  ({ x: (start + end) / 2, z, w: end - start, d: 0.18 });
export const ROOM_DOORS = [
  { x: 7.95, z: 1.35 }, { x: 7.95, z: -4.75 },
  { x: -7.95, z: -3.55 }, { x: -7.95, z: -5.85 },
];
export const HALF_OPENING = 0.78;
function partition(x: number, end: number) {
  const [front, back] = ROOM_DOORS.filter((door) => door.x === x);
  return [
    alongZ(x, WING.rear, back.z - HALF_OPENING),
    alongZ(x, back.z + HALF_OPENING, front.z - HALF_OPENING),
    alongZ(x, front.z + HALF_OPENING, end),
  ];
}
// Window centres are measured along each facade (X at the ends, Z at the sides).
// Only the render geometry is cut: the sills still block players and cameras.
export const FACADES = [-1, 1].flatMap((side) => [
  {
    wall: alongZ(side * 11.4, WING.rear - 0.09, side < 0 ? WING.bathBack : WING.center), side,
    window: side < 0 ? { center: -6.02, width: 1.56, sill: 1.04 } : { center: -4.46, width: 2.12, sill: 0.9 },
  },
  {
    wall: alongZ(side * 11.4, side < 0 ? WING.bathBack : WING.center, WING.front + 0.09), side,
    window: side < 0 ? { center: -3.97, width: 0.98, sill: 1.25 } : { center: 1.04, width: 2.12, sill: 0.9 },
  },
  {
    wall: alongX(WING.front, side * 8.8 - 2.6, side * 8.8 + 2.6), side: 1,
    window: { center: side < 0 ? -9.05 : 9.6, width: side < 0 ? 2.4 : 2.04, sill: 0.9 },
  },
  {
    wall: alongX(WING.rear, side * 8.8 - 2.6, side * 8.8 + 2.6), side: -1,
    window: { center: side * 9.6, width: 2.04, sill: 0.9 },
  },
]);
export const PARTITIONS = [
  ...[-1, 1].flatMap((side) => [
    // Only enclose the extensions; the halls stay open to the main room.
    alongZ(side * 6.2, WING.rear, DOORS.garden.z),
    alongZ(side * 6.2, WING.front, 4.75),
  ]),
  ...partition(7.95, WING.front),
  alongX(WING.center, 7.95, 11.4),
  ...partition(-7.95, WING.bathFront),
  alongX(WING.bathFront, -11.4, -7.95),
  alongX(WING.bathBack, -11.4, -7.95),
];
const WING_WALLS = [...PARTITIONS, ...FACADES.map(({ wall }) => wall)];

export const BEDROOMS = [
  { x: 10.25, z: 3.35, dresserX: 10.61, dresserZ: WING.center + 0.44 },
  { x: 10.25, z: WING.rear + 1.05, dresserX: 10.25, dresserZ: WING.center - 0.44 },
  { x: -10.25, z: WING.rear + 0.87, dresserX: -10.25, dresserZ: WING.bathBack - 0.39 },
];
export const RACK = { x: 8.99, z: WING.center + 0.43, w: 1.85, d: 0.56, bottom: 0.17, rail: 1.74, top: 1.95 };
export const COUNTER = { x: -9.675, z: WING.bathFront + 0.49, w: 3.08, d: 0.76 };
export const DINING = { x: -8.95, z: 3.12, w: 1.95, d: 0.95 };
export const CHAIRS = [-1, 1].flatMap((side) => [-1, 1].map((seat) => ({
  x: DINING.x + seat * 0.52, z: DINING.z + side * 0.72, w: 0.46, d: 0.46, side,
})));
export const VANITY = { x: -10.96, z: WING.bathFront - 0.62, w: 0.62, d: 0.88 };
export const TOILET = { x: -10.92, z: WING.bathBack + 0.56, w: 0.72, d: 0.48 };
export const SOFA = { x: 3.87, z: 0.38, w: 2.64, d: 1.04 };
export const RECLINERS = [-1, 1].map((side) => ({
  x: SOFA.x + side * 1.23, z: -1.92, w: 1.12, d: 1.66, side,
}));
export const TV_STAND = { x: 3.8, z: -4.05, w: 2.06, d: 0.52 };
const furniture: Rect[] = [
  SOFA, ...RECLINERS, TV_STAND, RACK,
  COUNTER, DINING, ...CHAIRS, VANITY, TOILET,
  ...BEDROOMS.flatMap(({ x, z, dresserX, dresserZ }) => [
    { x, z, w: 1.95, d: 1.18 },
    { x: dresserX, z: dresserZ, w: 1.28, d: 0.55 },
  ]),
];
function touches(rect: Rect, x: number, z: number, clearance: number) {
  return Math.abs(x - rect.x) < rect.w / 2 + clearance && Math.abs(z - rect.z) < rect.d / 2 + clearance;
}

export function onCottageFloor(x: number, z: number, clearance = 0) {
  return Math.abs(x) <= 6.2
    ? Math.abs(z) < 4.7 - clearance
    : Math.abs(x) < 11.4 - clearance && z > WING.rear + clearance && z < WING.front - clearance;
}

export function insideWalls(x: number, z: number, clearance: number) {
  return onCottageFloor(x, z, clearance) && !WING_WALLS.some((wall) => touches(wall, x, z, clearance));
}

export function inRoom(x: number, z: number) {
  const p = cabinLocal(x, z);
  return insideWalls(p.x, p.z, 0);
}

export function indoorWalk(x: number, z: number): boolean {
  if (!insideWalls(x, z, 0.32)) return false;
  if (Math.abs(x) > 1.64 && Math.abs(x) < 5.62 && z > 3.33) return false; // window seats
  return !furniture.some((item) => touches(item, x, z, 0.3));
}

/** Exterior shell / collision footprint including wings and garage. */
export function inCottageShell(x: number, z: number) {
  return (Math.abs(x) < 6.55 && Math.abs(z) < 5.08) ||
    (Math.abs(x) > 5.82 && Math.abs(x) < 11.78 && z > WING.rear - 0.38 && z < WING.front + 0.45) ||
    (Math.abs(x - DRIVE.x) < DRIVE.garageHalfW + 0.35 && Math.abs(z - DRIVE.garageZ) < DRIVE.garageHalfD + 0.35);
}

export function atGrill(x: number, z: number) {
  return touches(GRILL, x, z, 0.3);
}

/** Way out to the road from inside the cottage or behind the house. */
export function porchPath(x: number, z: number) {
  const p = cabinLocal(x, z);
  if (Math.abs(p.x) > 15.5 || p.z < DRIVE.garageZ - DRIVE.garageHalfD || p.z > 4.7) return [];
  if (inRoom(x, z)) {
    const route = [];
    const side = Math.sign(p.x);
    if (Math.abs(p.x) > 7.95 && (side > 0 || p.z < WING.bathFront)) {
      const divider = side > 0 ? WING.center : WING.bathBack;
      const door = ROOM_DOORS.find((door) =>
        Math.sign(door.x) === side && (door.z > divider) === (p.z > divider))!;
      route.push(cabinWorld(side * 8.65, door.z), cabinWorld(side * 7.05, door.z));
    } else if (p.x < -7.95) {
      // Pass the table on the open side of the kitchen.
      route.push(cabinWorld(p.x, 1.25), cabinWorld(-7.05, 1.25));
    }
    if (Math.abs(p.x) > 6.2) route.push(cabinWorld(side * 7.05, 2.35), cabinWorld(side * 5.3, 2.35));
    else if (p.x > 1.85 && p.z < 1.25) {
      // Use the aisle beside the lounge, or pass between the two footrests.
      const aisle = p.x > SOFA.x + 0.8 ? 6.05 : 1.7;
      if (p.z < -3.05 || Math.abs(p.x - SOFA.x) < 0.38) {
        route.push(cabinWorld(SOFA.x, p.z), cabinWorld(SOFA.x, -0.46));
      }
      route.push(cabinWorld(aisle, -0.62), cabinWorld(aisle, 2.35));
    }
    return [...route, cabinWorld(0, 3.6), step];
  }
  // Stay outside the deck rail when leaving the garden or either side yard.
  const side = p.x < -11.4 ? -12.2 : DRIVE.x;
  const route = [];
  if (p.z < DOORS.garden.z && Math.abs(p.x) < 11.78) {
    if (p.z > DECK.edge && Math.abs(p.x - DECK.x) <= DECK.halfW) {
      // Go around the barbecue to reach the steps in line with the garden door.
      const clearZ = DECK.edge + 0.7;
      if (p.z > GRILL.z + GRILL.d / 2 + 0.3) route.push(cabinWorld(GARDEN_PATH.x, p.z));
      else if (p.x > GRILL.x) route.push(cabinWorld(p.x, clearZ));
      route.push(cabinWorld(GARDEN_PATH.x, clearZ), cabinWorld(GARDEN_PATH.x, GARDEN_PATH.z));
    } else {
      route.push(cabinWorld(p.x, GARDEN_PATH.z));
    }
    route.push(cabinWorld(side, GARDEN_PATH.z));
  }
  return [...route, cabinWorld(side, 17.5)];
}
export type CottagePropKind =
  "bed" | "desk" | "fireplace" | "tv" | "window" | "rug" | "clock" | "hooks" | "chair" | "corkboard" | "lamp";

export type CottageProp = {
  id: string;
  kind: CottagePropKind;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  note?: string;
};

export const COTTAGE_PROPS: CottageProp[] = [
  { id: "rug", kind: "rug", x: 0, y: 0.02, z: 0.2, note: "Braided wool, lake-stained at the edges." },
  { id: "bed", kind: "bed", x: BEDROOMS[0].x, y: 0, z: BEDROOMS[0].z, note: "A quilt the colour of cedar bark." },
  { id: "desk", kind: "desk", x: -3.6, y: 0, z: -3.1, note: "Case desk. The glasses live here." },
  { id: "corkboard", kind: "corkboard", x: -3.6, y: 1.7, z: -4.35, note: "String, pins, and a sketch of the bluff." },
  { id: "fireplace", kind: "fireplace", x: 0.2, y: 0, z: -4.2, note: "Limestone mantel." },
  { id: "clock", kind: "clock", x: 0.2, y: 1.55, z: -3.85, note: "Winds between afternoon and starlight." },
  { id: "tv", kind: "tv", x: TV_STAND.x, y: 1.34, z: TV_STAND.z },
  { id: "window", kind: "window", x: 2.8, y: 1.6, z: 4.7, note: "Isthmus Bay through the lake windows." },
  { id: "chair", kind: "chair", x: -1.5, y: 0, z: 0.4, note: "The plaid flannel is draped here." },
  { id: "hooks", kind: "hooks", x: 4.4, y: 1.4, z: 1.8, note: "Key, bucket hat, and the trail pack." },
  { id: "lamp", kind: "lamp", x: 2.2, y: 0, z: 1.2, note: "A oil lamp that never quite smokes." },
];
