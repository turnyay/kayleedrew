import * as THREE from "three";
import type { Outfit } from "../../shared/protocol";
import { TEX, matte } from "./textures";

export type AvatarRig = {
  group: THREE.Group;
  torso: THREE.Mesh;
  outer: THREE.Mesh;
  bucket: THREE.Group;
  beanie: THREE.Group;
  glasses: THREE.Group;
  charm: THREE.Group;
  hairCap: THREE.Object3D;
  bangs: THREE.Object3D;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftArmMesh: THREE.Mesh;
  rightArmMesh: THREE.Mesh;
};

type Mats = {
  skin: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  flannel: THREE.MeshStandardMaterial;
  sweater: THREE.MeshStandardMaterial;
  slicker: THREE.MeshStandardMaterial;
  trench: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  boot: THREE.MeshStandardMaterial;
  khaki: THREE.MeshStandardMaterial;
  beanie: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  charm: THREE.MeshStandardMaterial;
  face: THREE.MeshStandardMaterial;
  lens: THREE.MeshStandardMaterial;
};

let mats: Mats | null = null;

function materials(): Mats {
  if (mats) return mats;
  mats = {
    skin: matte("#e7b894", undefined, { roughness: 0.62 }),
    shirt: matte("#355e70"),
    pants: matte("#2a3c52"),
    flannel: matte("#ffffff", TEX.plaid(), { roughness: 0.9 }),
    sweater: matte("#fff6ec", TEX.knit(), { roughness: 0.95 }),
    slicker: matte("#f0c400", undefined, { roughness: 0.28, metalness: 0.14 }),
    trench: matte("#ffffff", TEX.wool(), { roughness: 0.88 }),
    hair: matte("#3a2416", undefined, { roughness: 0.7 }),
    boot: matte("#241910", undefined, { roughness: 0.55 }),
    khaki: matte("#c2a36b"),
    beanie: matte("#6e2f3a", TEX.knit()),
    frame: matte("#5c3418"),
    charm: matte("#e4c56a", undefined, { emissive: "#b8860b", emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.28 }),
    face: matte("#ffffff", TEX.face(), { roughness: 0.7 }),
    lens: matte("#d5f2f6", undefined, { transparent: true, opacity: 0.4, roughness: 0.05, metalness: 0.1 }),
  };
  return mats;
}

export function createAvatar(): AvatarRig {
  const m = materials();
  const group = new THREE.Group();
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.46, 4, 8);
  const armGeo = new THREE.CapsuleGeometry(0.065, 0.36, 4, 8);

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.9, 0);
  rightLeg.position.set(0.12, 0.9, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, m.pants);
  const rightLegMesh = new THREE.Mesh(legGeo, m.pants);
  leftLegMesh.position.y = -0.34;
  rightLegMesh.position.y = -0.34;
  leftLeg.add(leftLegMesh);
  rightLeg.add(rightLegMesh);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.24), m.shirt);
  torso.position.y = 1.16;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), m.shirt);
  collar.position.set(0, 1.4, 0.08);

  const outer = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.3), m.trench);
  outer.position.y = 1.08;
  outer.visible = false;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), m.skin);
  neck.position.y = 1.46;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), m.skin);
  head.position.y = 1.64;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), m.face);
  face.position.set(0, 1.63, 0.155);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), m.skin);
  nose.position.set(0, 1.6, 0.175);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), m.hair);
  hairCap.position.y = 1.68;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), m.hair);
  hairBack.scale.set(1.02, 1.15, 0.85);
  hairBack.position.set(0, 1.58, -0.04);
  const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), m.hair);
  bangs.position.set(0, 1.74, 0.06);
  const hair: THREE.Group = new THREE.Group();
  hair.add(hairCap, hairBack);

  const bucket = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 16), m.khaki);
  brim.position.y = 1.78;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 12), m.khaki);
  crown.position.y = 1.86;
  bucket.add(brim, crown);
  bucket.visible = false;

  const beanie = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.65), m.beanie);
  cap.position.y = 1.74;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m.beanie);
  pom.position.y = 1.92;
  beanie.add(cap, pom);
  beanie.visible = false;

  const glasses = new THREE.Group();
  const leftLens = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 14), m.frame);
  const rightLens = leftLens.clone();
  leftLens.position.set(-0.06, 1.66, 0.16);
  rightLens.position.set(0.06, 1.66, 0.16);
  const leftGlass = new THREE.Mesh(new THREE.CircleGeometry(0.042, 12), m.lens);
  const rightGlass = leftGlass.clone();
  leftGlass.position.set(-0.06, 1.66, 0.165);
  rightGlass.position.set(0.06, 1.66, 0.165);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.012), m.frame);
  bridge.position.set(0, 1.66, 0.16);
  const templeL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.12), m.frame);
  const templeR = templeL.clone();
  templeL.position.set(-0.11, 1.66, 0.1);
  templeR.position.set(0.11, 1.66, 0.1);
  glasses.add(leftLens, rightLens, leftGlass, rightGlass, bridge, templeL, templeR);
  glasses.visible = false;

  const charm = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 10), m.charm);
  ring.position.set(0.24, 1.02, 0.14);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), m.charm);
  drop.position.set(0.24, 0.94, 0.14);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.04, 6), m.charm);
  lamp.position.set(0.24, 0.98, 0.14);
  charm.add(ring, drop, lamp);
  charm.visible = false;

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.32, 1.32, 0);
  rightArm.position.set(0.32, 1.32, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, m.shirt);
  const rightArmMesh = new THREE.Mesh(armGeo, m.shirt);
  leftArmMesh.position.y = -0.26;
  rightArmMesh.position.y = -0.26;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), m.skin);
  const rightHand = leftHand.clone();
  leftHand.position.y = -0.5;
  rightHand.position.y = -0.5;
  leftArm.add(leftArmMesh, leftHand);
  rightArm.add(rightArmMesh, rightHand);

  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), m.boot);
  const bootR = bootL.clone();
  bootL.position.set(-0.12, 0.05, 0.04);
  bootR.position.set(0.12, 0.05, 0.04);

  group.add(leftLeg, rightLeg, torso, collar, outer, neck, head, face, nose, hair, bangs, bucket, beanie, glasses, charm, leftArm, rightArm, bootL, bootR);
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  face.castShadow = false;
  return { group, torso, outer, bucket, beanie, glasses, charm, hairCap: hair, bangs, leftLeg, rightLeg, leftArm, rightArm, leftArmMesh, rightArmMesh };
}

export function applyOutfit(rig: AvatarRig, outfit: Outfit): void {
  const m = materials();
  if (outfit.torso === "flannel") rig.torso.material = m.flannel;
  else if (outfit.torso === "sweater") rig.torso.material = m.sweater;
  else rig.torso.material = m.shirt;
  rig.torso.scale.set(outfit.torso === "sweater" ? 1.1 : 1, outfit.torso === "sweater" ? 1.06 : 1, outfit.torso === "sweater" ? 1.14 : 1);

  rig.outer.visible = outfit.outer !== null;
  if (outfit.outer === "slicker") {
    rig.outer.material = m.slicker;
    rig.outer.scale.set(1.16, 1.32, 1.22);
    rig.outer.position.y = 0.98;
  } else if (outfit.outer === "trench") {
    rig.outer.material = m.trench;
    rig.outer.scale.set(1.08, 1.62, 1.12);
    rig.outer.position.y = 0.86;
  }

  const sleeve = outfit.outer === "slicker" ? m.slicker : outfit.outer === "trench" ? m.trench : outfit.torso === "flannel" ? m.flannel : outfit.torso === "sweater" ? m.sweater : m.shirt;
  rig.leftArmMesh.material = sleeve;
  rig.rightArmMesh.material = sleeve;

  rig.bucket.visible = outfit.hat === "bucket-hat";
  rig.beanie.visible = outfit.hat === "beanie";
  rig.hairCap.visible = outfit.hat === null;
  rig.bangs.visible = outfit.hat === null;
  rig.glasses.visible = outfit.glasses;
  rig.charm.visible = outfit.charm;
}

export function animateWalk(rig: AvatarRig, moving: boolean, time: number): void {
  const swing = moving ? Math.sin(time * 8) * 0.55 : 0;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.7;
  rig.rightArm.rotation.x = swing * 0.7;
  rig.group.position.y = moving ? Math.abs(Math.sin(time * 8)) * 0.04 : 0;
}
