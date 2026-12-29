import type { Outfit, ZoneId } from "../../shared/protocol";
import { applyOutfit, createAvatar } from "./avatar";
import * as geo from "./geo";
import type { Landscape } from "./landscape";
import type { SaveState } from "./state";
import { worldClass } from "../../../shared/world";
export type { CursorKind, Hotspot } from "../../../shared/world";
import { buildLodge } from "./lodge";
import { buildOutposts } from "./outposts";
export class World extends worldClass<ZoneId, Outfit, SaveState, Landscape, "ice">({
  chapter: 2,
  geo,
  createAvatar,
  applyOutfit,
  start: "hall",
  districts: ["lake", "ridge", "boathouse", "meadow", "pass", "falls", "cedar", "birch", "summit"],
  season: "winter",
  hazard: "ice",
  danger: geo.thinIce,
  hasGear: (state) => state.items.includes("downhill-skis"),
  sound: (x, z) => (Math.hypot(x, z - 47) < 42 ? "lake" : "ridge"),
  build(land) {
    const lodge = buildLodge(land);
    lodge.group.add(buildOutposts(land, lodge.hotspots));
    return lodge;
  },
  approach(id) {
    return id === "inspect:notice" || id === "inspect:locker" || id === "puzzle:skates"
      ? Math.PI / 2
      : id === "inspect:bedside"
        ? -Math.PI / 2
        : ["pickup:downhill-skis", "pickup:cracked-lantern", "puzzle:vault", "inspect:ice"].includes(id)
          ? Math.PI
          : 0;
  },
  accessible(room, h, x, z) {
    if (room !== "hotel") return true;
    // The corridor and each suite have separate interaction areas.
    const suite = (x: number, z: number) => (z > -10.8 ? -1 : Math.floor((x + 24) / 6));
    return suite(h.x, h.z) === suite(x, z);
  },
  title(camera, clock, narrow) {
    const cam = camera.position;
    cam.set(-8 + 2 * Math.sin(clock * 0.09), 7.4, narrow ? 42 : 33);
    camera.lookAt(narrow ? 1.5 : -5, narrow ? 0 : 7.7, 4);
    return narrow ? 57 : 48;
  },
}) {
  get skiing() {
    return this.gliding;
  }
}
