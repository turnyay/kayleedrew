import * as T from "three";
import type { Region } from "../../shared/travel/model";
import { bounds, buildings, draw, ground, passages, places, roads, room, water } from "./map";
import { forest } from "./forest";
import { Palette, randomStream } from "./render";
import { surface } from "./surface";
import { family } from "./sloths";
import { landmarks, village } from "./village";

function wildlife(group: T.Group) {
  const rng = randomStream(94);
  const wings = new T.InstancedMesh(new T.SphereGeometry(.5, 6, 4), new T.MeshLambertMaterial({}), 168);
  const glints = new T.InstancedMesh(new T.OctahedronGeometry(.038), new T.MeshBasicMaterial({ color: 0xfff697 }), 84);
  const obj = new T.Object3D();
  const butterflies = Array.from({ length: 84 }, (_, i) => {
    const x = i < 22 ? -136 + rng() * 15 - 7.5 : rng() * 185 - 70;
    const z = i < 22 ? -20 + rng() * 12 - 6 : -170 + rng() * 195;
    const blue = new T.Color(i % 4 ? "#1daaff" : "#ffc637");
    wings.setColorAt(i * 2, blue);
    wings.setColorAt(i * 2 + 1, blue);
    return { x, z, y: ground(x, z) + .9 + 1.5 * rng() };
  });
  wings.frustumCulled = glints.frustumCulled = false;
  group.add(wings, glints);
  return (t: number, night: boolean) => {
    wings.visible = !night;
    glints.visible = night;
    butterflies.forEach(({ x, y, z }, i) => {
      const a = i + t * .77;
      obj.position.set(x + 1.6 * Math.cos(a), y + Math.sin(t * 2 + i) * .37, z + Math.sin(a * 2));
      if (night) {
        obj.scale.setScalar(.64 + .57 * Math.sin(t * 3 + i));
        obj.updateMatrix();
        glints.setMatrixAt(i, obj.matrix);
      } else {
        const angle = .6 + .77 * Math.sin(t * 19 + i);
        obj.scale.set(.18, .016, .124);
        for (const s of [-1, 1]) {
          obj.rotation.set(0, a, s * angle, "YXZ");
          obj.translateX(s * .082);
          obj.updateMatrix();
          wings.setMatrixAt(2 * i + (s > 0 ? 1 : 0), obj.matrix);
          obj.translateX(-s * .082);
        }
      }
    });
    (night ? glints : wings).instanceMatrix.needsUpdate = true;
  };
}

export const region: Region = {
  bounds, places, roads, passages, ground, room, water, draw, buildings,
  title(camera, clock, narrow) {
    const orbit = clock * .24;
    camera.position.set(13.52 + Math.sin(orbit) * .27, 3.84 + Math.sin(orbit * 2) * .057, 72.94);
    camera.lookAt(narrow ? 14 : 13.46, narrow ? 3.26 : 3.62, 71.36);
    return narrow ? 58 : 46;
  },
  build(land) {
    const { floor, clock } = surface(land.group);
    const b = new Palette(land);
    forest(b);
    village(b);
    landmarks(b);
    const sloths = family(b);
    b.finish();
    const flutter = wildlife(land.group);
    const lamp = new T.PointLight("#ffde9e", 4, 6);
    lamp.position.set(13.4, 4.42, 72.45);
    land.group.add(lamp);
    let night = false;
    return {
      floor,
      animate(time, x, z) {
        clock.value = time;
        b.view(x, z);
        sloths.animate(time);
        flutter(time, night);
      },
      sync({ flags, time }) {
        night = time === "night";
        sloths.sync(flags);
        if (flags.includes("sluices") || flags.includes("reunion") || flags.includes("ending-seen"))
          lamp.position.set(17.5, 5.7, -162.5);
        else lamp.position.set(13.4, 4.42, 72.45);
      },
    };
  },
};
