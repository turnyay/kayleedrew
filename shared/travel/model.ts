import type * as THREE from "three";
import type { Point } from "../routes";

export type Chapter = 4 | 5 | 6;
export type Place = Point & { name: string; yaw?: number; icon?: string };
export type Step = Point & {
  id: string;
  zone: string;
  kind: "npc" | "inspect" | "pickup" | "puzzle";
  label: string;
  task: string;
  text: string;
  hint: string;
  item?: string;
  /** ID of the earlier discovery to show or use at this lead. */
  uses?: string;
  puzzle?: number;
  uv?: boolean;
  night?: boolean;
  prop?: "book" | "key" | "box" | "lens" | "sign" | "radio" | "none";
};
export type Case = {
  intro: string;
  ending: string;
  steps: Step[];
  // Optional finds in addition to the case itinerary.
  extras?: Step[];
  wardrobe: Point[];
};

export type Region = {
  bounds: number;
  places: Record<string, Place>;
  roads: { name: string; points: Point[] }[];
  passages?: [Point, Point][];
  ground(x: number, z: number): number;
  room(x: number, z: number): string | undefined;
  water(x: number, z: number): boolean;
  draw(ctx: CanvasRenderingContext2D, scale: number): void;
  buildings(): Path2D;
  title(camera: THREE.PerspectiveCamera, clock: number, narrow: boolean): number;
  build(land: Terrain): Scenery;
};
export type Terrain = {
  group: THREE.Group;
  block(x: number, z: number, width: number, depth: number, tall?: boolean): void;
};
export type Scenery = {
  floor: THREE.Object3D;
  animate?(time: number, x: number, z: number): void;
  sync?(state: { items: string[]; flags: string[]; time: "day" | "night" }): void;
};
