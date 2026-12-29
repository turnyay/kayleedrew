import type { Outfit, ZoneId } from "../../shared/protocol";
import { applyOutfit, createAvatar } from "./avatar";
import * as geo from "./geo";
import type { Landscape } from "./landscape";
import type { SaveState } from "./state";
import { worldClass } from "../../../shared/world";
export type { CursorKind, Hotspot } from "../../../shared/world";
import { buildCase } from "./caseScene";
import { ZONES } from "../../shared/protocol";
export class World extends worldClass<ZoneId, Outfit, SaveState, Landscape, "water">({
  chapter: 3,
  geo,
  createAvatar,
  applyOutfit,
  start: "home",
  districts: ZONES,
  season: "autumn",
  hazard: "water",
  danger: geo.deepWater,
  hasGear: (state) => state.items.includes("trail-skates"),
  sound: (_x, z) => (z > 399 ? "lake" : "garden"),
  build: buildCase,
  title(camera, clock, narrow) {
    camera.position.set(-34 + 5 * Math.sin(clock * 0.065), narrow ? 41 : 30, narrow ? 396 : 369);
    camera.lookAt(narrow ? 8 : -6, narrow ? 3 : 10, 322);
    return narrow ? 62 : 53;
  },
}) {}
