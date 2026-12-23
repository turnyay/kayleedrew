import * as THREE from "three";
import { createAvatar as rigCharacter, type AvatarRig } from "../../../chapter-2/src/game/avatar";
import type { Outfit } from "../../shared/protocol";
import { matte, TEX } from "./textures";

function dye(color: string, map?: THREE.Texture) {
  return matte(color, map, { vertexColors: true, flatShading: true, side: THREE.DoubleSide });
}
const fabric = {
  "honey-knit": dye("#f6ae39", TEX.knit()),
  "berry-gingham": dye("#e397c3", TEX.plaid()),
  "ink-stripe": dye("#81b4d6", TEX.alpineStripe()),
  "fern-shirt": dye("#33897c"),
  "orchard-coat": dye("#bf6c35"),
  "plum-mac": dye("#773959"),
  "stage-cape": dye("#a01835"),
  "midnight-jeans": dye("#243553"),
  "moss-cords": dye("#6b7546"),
  "ginger-plaid": dye("#ffaa69", TEX.tartan()),
  shirt: dye("#f7e1b1"),
  jeans: dye("#60759c"),
  berry: dye("#c52c57"),
  rose: dye("#fa7c9f"),
};

export function skate() {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.045, 0.33), matte("#633026"));
  const tire = new THREE.CylinderGeometry(0.043, 0.043, 0.038, 12);
  const rubber = matte("#273047"),
    hub = matte("#ffbd42");
  for (const side of [-1, 1])
    for (const z of [-0.106, 0.106]) {
      const wheel = new THREE.Mesh(tire, rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.057, -0.03, z);
      const cap = new THREE.Mesh(tire, hub);
      cap.scale.set(0.55, 1.1, 0.55);
      wheel.add(cap);
      frame.add(wheel);
    }
  return frame;
}

export function createAvatar(): AvatarRig {
  const rig = rigCharacter();
  // The shared gait plants both feet for a downhill glide. Swap the
  // runners for wheel frames at the same ankle joints.
  rig.skis = rig.skis.map((runner, i) => {
    runner.removeFromParent();
    const frame = skate();
    frame.position.set(0, -0.116, 0.038);
    frame.visible = false;
    rig.feet[i].add(frame);
    return frame;
  });
  rig.glasses.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.material = fabric.rose;
  });
  rig.charm.clear();
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.048);
  heart.bezierCurveTo(-0.1, 0.016, -0.035, 0.064, 0, 0.022);
  heart.bezierCurveTo(0.035, 0.064, 0.1, 0.016, 0, -0.048);
  const pendant = new THREE.Mesh(
    new THREE.ExtrudeGeometry(heart, { depth: 0.014, bevelSize: 0.004, bevelThickness: 0.004 }),
    matte("#e82b48"),
  );
  pendant.position.y = -0.05;
  rig.charm.add(pendant, new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 16), matte("#f6c66c")));
  return rig;
}

export function applyOutfit(rig: AvatarRig, outfit: Outfit) {
  const { torso, outer, hat, pants, footwear } = outfit;
  rig.torso.material = fabric[torso ?? "shirt"];
  rig.torso.visible = !outer;
  rig.knit.visible = !outer && torso === "honey-knit";
  rig.outer.visible = !!outer;
  if (outer) rig.outer.material = fabric[outer];
  rig.trench.visible = outer === "orchard-coat";
  rig.slicker.visible = outer === "plum-mac";
  for (const arm of [rig.leftArmMesh, rig.rightArmMesh]) {
    arm.material = outer ? rig.outer.material : rig.torso.material;
    arm.scale.set(outer ? 1.12 : 1, 1, outer ? 1.11 : 1);
  }
  for (const mesh of [...rig.trousers, ...rig.pockets]) mesh.material = fabric[pants ?? "jeans"];
  for (const mesh of rig.pockets) mesh.visible = pants === "moss-cords";
  const shoe = footwear === "mud-boots" ? "trail-boots" : footwear === "canvas-shoes" ? "lodge-shoes" : null;
  for (const { id, mesh } of rig.shoes) mesh.visible = id === shoe;
  rig.cap.visible = hat === "fair-cap";
  rig.sunhat.visible = hat === "sun-hat";
  rig.beanie.visible = false;
  rig.bucket.visible = hat === "berry-beret";
  (rig.bucket.children[0] as THREE.Mesh).material = fabric.berry;
  rig.hairCap.visible = rig.bangs.visible = !hat;
  rig.glasses.visible = outfit.glasses;
  rig.charm.visible = outfit.charm;
}
