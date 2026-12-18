/**
 * Kaylee's cottage on Isthmus Bay.
 * Move these props to restyle the cottage later without rewriting the chapter.
 * X is east, Z is south, Y is up. The open side of the cutaway faces +Z (the camera).
 */
export type CottagePropKind =
  | "bed"
  | "desk"
  | "fireplace"
  | "wardrobe"
  | "window"
  | "rug"
  | "clock"
  | "hooks"
  | "chair"
  | "corkboard"
  | "lamp";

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
  { id: "window", kind: "window", x: 0.1, y: 1.6, z: -4.7, note: "Isthmus Bay through the back wall." },
  { id: "chair", kind: "chair", x: -1.5, y: 0, z: 0.4, note: "The plaid flannel is draped here." },
  { id: "hooks", kind: "hooks", x: 4.4, y: 1.4, z: 1.8, note: "Key, bucket hat, and the trail pack." },
  { id: "lamp", kind: "lamp", x: 2.2, y: 0, z: 1.2, note: "A oil lamp that never quite smokes." },
];
