import * as THREE from "three";
import type { Outfit } from "../../shared/protocol";
import { TEX, matte } from "./textures";

export type AvatarRig = {
  group: THREE.Group;
  torso: THREE.Mesh;
  outer: THREE.Mesh;
  bucket: THREE.Mesh;
  beanie: THREE.Mesh;
  glasses: THREE.Group;
  charm: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
};

export function createAvatar(): AvatarRig {
  const group = new THREE.Group();
  const skin = matte("#e2b898");
  const pantsMat = matte("#2c3d55");
  const shirt = matte("#2f4f5f");
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.42, 3, 6);
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.34, 3, 6);

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.86, 0);
  rightLeg.position.set(0.12, 0.86, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.32;
  rightLegMesh.position.y = -0.32;
  leftLeg.add(leftLegMesh);
  rightLeg.add(rightLegMesh);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.24), shirt);
  torso.position.y = 1.12;
  torso.castShadow = true;

  const outer = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.3), matte("#d1b15a"));
  outer.position.y = 1.08;
  outer.visible = false;
  outer.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), skin);
  head.position.y = 1.52;
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), matte("#3a2418"));
  hair.position.y = 1.56;

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.1, 10), matte("#c2a36b"));
  bucket.position.y = 1.68;
  bucket.visible = false;
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), matte("#6e2f3a"));
  beanie.position.y = 1.64;
  beanie.visible = false;

  const glasses = new THREE.Group();
  const frame = matte("#6a3e22");
  const leftLens = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 10), frame);
  const rightLens = leftLens.clone();
  leftLens.position.set(-0.055, 1.53, 0.13);
  rightLens.position.set(0.055, 1.53, 0.13);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.01), frame);
  bridge.position.set(0, 1.53, 0.13);
  glasses.add(leftLens, rightLens, bridge);
  glasses.visible = false;

  const charm = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), matte("#e4c56a", undefined, { emissive: "#b8860b", emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 }));
  charm.position.set(0.22, 0.95, 0.12);
  charm.visible = false;

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.3, 1.28, 0);
  rightArm.position.set(0.3, 1.28, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, skin);
  const rightArmMesh = new THREE.Mesh(armGeo, skin);
  leftArmMesh.position.y = -0.24;
  rightArmMesh.position.y = -0.24;
  leftArm.add(leftArmMesh);
  rightArm.add(rightArmMesh);

  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.2), matte("#2a2118"));
  const bootR = bootL.clone();
  bootL.position.set(-0.12, 0.08, 0.03);
  bootR.position.set(0.12, 0.08, 0.03);

  group.add(leftLeg, rightLeg, torso, outer, head, hair, bucket, beanie, glasses, charm, leftArm, rightArm, bootL, bootR);
  return { group, torso, outer, bucket, beanie, glasses, charm, leftLeg, rightLeg, leftArm, rightArm };
}

export function applyOutfit(rig: AvatarRig, outfit: Outfit): void {
  if (outfit.torso === "flannel") {
    rig.torso.material = matte("#ffffff", TEX.plaid());
  } else if (outfit.torso === "sweater") {
    rig.torso.material = matte("#ffffff", TEX.knit());
  } else {
    rig.torso.material = matte("#2f4f5f");
  }
  rig.outer.visible = outfit.outer !== null;
  if (outfit.outer === "slicker") rig.outer.material = matte("#e1b000", undefined, { roughness: 0.35, metalness: 0.1 });
  if (outfit.outer === "trench") rig.outer.material = matte("#c4a574");
  rig.bucket.visible = outfit.hat === "bucket-hat";
  rig.beanie.visible = outfit.hat === "beanie";
  rig.glasses.visible = outfit.glasses;
  rig.charm.visible = outfit.charm;
}

export function animateWalk(rig: AvatarRig, moving: boolean, time: number): void {
  const swing = moving ? Math.sin(time * 8) * 0.55 : 0;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.7;
  rig.rightArm.rotation.x = swing * 0.7;
}
