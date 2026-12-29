import * as T from "three";
import type { Region } from "../../shared/travel/model";
import { bounds, draw, footprints, passages, places, roads, room, water } from "./city";
import { landmarks } from "./landmarks";
import { quays } from "./quays";
import { Studio, terraces } from "./studio";
import { surface } from "./surface";

// The title flyover uses a different viewpoint from the parked player.
let flyover: T.PerspectiveCamera | undefined;
export const region: Region = {
  bounds, places, roads, passages, room, water, draw,
  buildings: footprints,
  ground: () => 0,
  title(camera, clock, narrow) {
    // Drift above the Prinsengracht, framing the Westerkerk's blue crown
    // beyond the rows of wharf houses and the Rozengracht bridge.
    camera.position.set(-863 + 3 * Math.sin(clock * .075), 8 + 1.8 * Math.sin(clock * .09), -370 - 12 * Math.sin(clock * .06));
    camera.lookAt(narrow ? -836 : -845, 12, -463);
    flyover = camera;
    return narrow ? 75 : 64;
  },
  build(land) {
    const { floor, clock, daylight } = surface(land.group);
    const studio = new Studio(land);
    terraces(studio);
    landmarks(studio);
    quays(studio);
    studio.finish();
    const blocks = land.group.children.filter((object): object is T.InstancedMesh => object instanceof T.InstancedMesh)
      .map(block => {
        block.computeBoundingSphere();
        const { center, radius } = block.boundingSphere!;
        const view = /wheel/.test(block.name) ? 75 : /front|ridge|masonry/.test(block.name) ? 540 : 230;
        return { block, center, range: (radius + view) ** 2 };
      });
    let lastX = Infinity, lastZ = Infinity;
    return {
      floor,
      animate(time, x, z) {
        clock.value = time;
        if (flyover) {
          ({ x, z } = flyover.position);
          flyover = undefined;
        }
        if ((lastX - x) ** 2 + (lastZ - z) ** 2 < 100) return;
        lastX = x;
        lastZ = z;
        for (const { block, center, range } of blocks) {
          block.visible = (center.x - x) ** 2 + (center.z - z) ** 2 < range;
        }
      },
      sync(state) {
        const night = state.time === "night";
        daylight.value = night ? 0 : 1;
        studio.sync(night);
      },
    };
  },
};
