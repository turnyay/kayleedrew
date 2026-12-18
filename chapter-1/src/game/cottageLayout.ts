import { site } from "./geo";

// The house faces Bruin Street at its arc-length midpoint. Local +Z looks
// out over Isthmus Bay. The street and deck doors share one floor plan.
export const DOORS = {
  street: { x: -2.4, z: -4.7, side: -1 },
  deck: { x: 0, z: 4.7, side: 1 },
};
export type Door = keyof typeof DOORS;
const step = site("cottage");
const yaw = 2.089562755;
const c = Math.cos(yaw),
  s = Math.sin(yaw);
export const CABIN = {
  x: step.x + 2.4 * c + 5.4 * s,
  z: step.z - 2.4 * s + 5.4 * c,
  y: 2.85,
  yaw,
  radius: 8,
  key: "cottage" as const,
};

export function cabinLocal(x: number, z: number) {
  const dx = x - CABIN.x,
    dz = z - CABIN.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function cabinWorld(x: number, z: number) {
  return { x: CABIN.x + x * c + z * s, z: CABIN.z - x * s + z * c };
}

export function inRoom(x: number, z: number) {
  const p = cabinLocal(x, z);
  return Math.abs(p.x) < 6.2 && Math.abs(p.z) < 4.7;
}

/** Way out to the road from inside the cottage or behind the house. */
export function porchPath(x: number, z: number) {
  const p = cabinLocal(x, z);
  if (Math.abs(p.x) > 8 || p.z > 10 || p.z < -4.7) return [];
  if (inRoom(x, z)) return [cabinWorld(-2.4, -3.6), step];
  const side = p.x < 0 ? -7.3 : 7.3;
  return [cabinWorld(side, Math.max(p.z, 5.6)), cabinWorld(side, -6.3)];
}
export type CottagePropKind =
  "bed" | "desk" | "fireplace" | "wardrobe" | "window" | "rug" | "clock" | "hooks" | "chair" | "corkboard" | "lamp";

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
  { id: "bed", kind: "bed", x: -4.2, y: 0, z: 1.6, note: "A quilt the colour of cedar bark." },
  { id: "desk", kind: "desk", x: -3.6, y: 0, z: -3.1, note: "Case desk. The glasses live here." },
  { id: "corkboard", kind: "corkboard", x: -3.6, y: 1.7, z: -4.35, note: "String, pins, and a sketch of the bluff." },
  { id: "fireplace", kind: "fireplace", x: 0.2, y: 0, z: -4.2, note: "Limestone mantel." },
  { id: "clock", kind: "clock", x: 0.2, y: 1.55, z: -3.85, note: "Winds between afternoon and starlight." },
  { id: "wardrobe", kind: "wardrobe", x: 3.8, y: 0, z: -3.3, note: "Mirror faces the room." },
  { id: "window", kind: "window", x: 2.8, y: 1.6, z: 4.7, note: "Isthmus Bay through the lake windows." },
  { id: "chair", kind: "chair", x: -1.5, y: 0, z: 0.4, note: "The plaid flannel is draped here." },
  { id: "hooks", kind: "hooks", x: 4.4, y: 1.4, z: 1.8, note: "Key, bucket hat, and the trail pack." },
  { id: "lamp", kind: "lamp", x: 2.2, y: 0, z: 1.2, note: "A oil lamp that never quite smokes." },
];
