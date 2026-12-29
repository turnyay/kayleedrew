import * as THREE from "three";
import { createLocal } from "../../chapter-2/src/game/avatar";
import { TEX } from "../../chapter-2/src/game/textures";
import { worldClass, type Hotspot } from "../world";
import { animateRide, applyOutfit, createAvatar, gearModel } from "./avatar";
import type { Outfit } from "./clothes";
import type { Landscape } from "./landscape";
import type { Step } from "./model";
import type { CaseFile, Save } from "./state";

const cube = new THREE.BoxGeometry();
const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const brass = "#dfa953",
  ink = "#163846",
  paper = "#fff0ce",
  leather = "#833f30";
const palette = new Map<string, THREE.MeshStandardMaterial>();
function part(
  parent: THREE.Group,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  geo: THREE.BufferGeometry = cube,
) {
  if (!palette.has(color))
    palette.set(
      color,
      new THREE.MeshStandardMaterial({
        color,
        roughness: color === brass ? 0.33 : 0.81,
        metalness: color === brass ? 0.45 : 0,
      }),
    );
  const mesh = new THREE.Mesh(geo, palette.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function satchel(color: string) {
  const g = new THREE.Group();
  part(g, color, 0, 0.28, 0, 0.65, 0.48, 0.35);
  part(g, color, 0, 0.49, 0.04, 0.69, 0.14, 0.39);
  for (const s of [-1, 1]) {
    part(g, leather, 0.21 * s, 0.3, 0.2, 0.064, 0.49, 0.08);
    part(g, brass, 0.21 * s, 0.25, 0.254, 0.085, 0.09, 0.024);
  }
  part(g, leather, 0, 0.56, 0, 1, 1, 1, new THREE.TorusGeometry(0.105, 0.025, 6, 20));
  return g;
}

function exhibit(step: Step) {
  const g = new THREE.Group();
  if (step.prop === "none") {
    // A landmark model in the landscape already represents this clue.
    const hit = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.93;
    hit.scale.set(1.1, 1.86, 1.1);
    g.add(hit);
    return g;
  }
  if (step.kind === "pickup" && step.id === "field-kit") return satchel("#c34232");
  const type = step.prop ?? (step.puzzle ? "box" : step.kind === "inspect" ? "sign" : "book");
  const accent = step.puzzle ? "#1c645e" : ink;
  if (type === "sign") {
    for (const s of [-1, 1]) part(g, ink, s * 0.49, 0.79, 0, 0.07, 1.58, 0.08);
    part(g, brass, 0, 1.43, 0, 1.64, 0.58, 0.1);
    const map = TEX.sign(step.label);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, 0.45),
      new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#998c7c", side: THREE.DoubleSide }),
    );
    plaque.position.set(0, 1.43, 0.056);
    g.add(plaque);
    return g;
  }
  part(g, ink, 0, 0.055, 0, 0.62, 0.11, 0.57);
  part(g, accent, 0, 0.49, 0, 0.32, 0.89, 0.31);
  part(g, brass, 0, 0.87, 0, 0.74, 0.055, 0.53);
  part(g, leather, 0, 0.93, 0, 0.89, 0.085, 0.62);
  if (type === "book") {
    for (const s of [-1, 1]) {
      part(g, ink, s * 0.18, 1.01, 0, 0.38, 0.08, 0.49).rotation.z = 0.15 * s;
      part(g, paper, s * 0.18, 1.06, 0, 0.35, 0.06, 0.45).rotation.z = 0.15 * s;
      for (let i = 0; i < 5; i++)
        part(g, leather, s * 0.18, 1.093, i * 0.068 - 0.16, 0.22, 0.005, 0.013).rotation.z = 0.15 * s;
    }
    part(g, "#d33241", 0, 1.09, 0.09, 0.03, 0.01, 0.37);
  } else if (type === "key") {
    part(g, brass, -0.19, 1.2, 0, 1, 1, 1, new THREE.TorusGeometry(0.105, 0.035, 8, 24));
    part(g, brass, 0.1, 1.2, 0, 0.4, 0.055, 0.07);
    for (const x of [0.17, 0.26]) part(g, brass, x, 1.14, 0, 0.055, 0.11, 0.07);
    part(g, ink, 0, 1.075, 0, 0.033, 0.2, 0.032);
  } else if (type === "lens") {
    part(g, brass, 0, 1.16, 0, 0.055, 0.42, 0.055, cylinder);
    for (const [z, r] of [
      [0, 0.31],
      [0.21, 0.27],
      [-0.23, 0.38],
    ]) {
      part(g, z === 0 ? brass : ink, 0, 1.39, z, r, 0.26, r, cylinder).rotation.x = Math.PI / 2;
    }
    part(g, "#5cacbd", 0, 1.39, 0.345, 0.2, 0.024, 0.2, cylinder).rotation.x = Math.PI / 2;
  } else {
    part(g, accent, 0, 1.21, 0, 0.73, 0.47, 0.45);
    part(g, brass, 0, 1.46, 0, 0.77, 0.055, 0.48);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.158;
      part(g, paper, x, 1.24, 0.24, 0.118, 0.06, 0.118, cylinder).rotation.x = Math.PI / 2;
      part(g, ink, x, 1.24, 0.28, 0.022, 0.094, 0.018).rotation.z = i * 0.72;
    }
    if (type === "radio") part(g, ink, 0.22, 1.65, 0, 0.03, 0.6, 0.03).rotation.z = -0.28;
    else part(g, brass, 0, 1.08, 0.23, 0.12, 0.09, 0.04);
  }
  return g;
}

const locals = [
  "photographer",
  "clerk",
  "courier",
  "innkeeper",
  "engineer",
  "archivist",
  "violinist",
  "patroller",
  "postmaster",
  "porter",
];
const coats = ["#37617d", "#904452", "#297758", "#ae6925", "#674c78", "#494c6d", "#267e81"];
const hair = ["#49382c", "#bb804c", "#2e2024", "#adab9e", "#563129"];

function buildStage(file: CaseFile, land: Landscape) {
  const group = new THREE.Group(),
    hotspots: Hotspot[] = [];
  const markers = new Map<string, THREE.Mesh>();
  const uvMarks: THREE.Mesh[] = [];
  const gem = new THREE.OctahedronGeometry(0.13);
  const gold = new THREE.MeshBasicMaterial({ color: "#ffdc75" });
  const hiddenInk = new THREE.MeshBasicMaterial({ color: "#c895ff" });
  function add(
    id: string,
    label: string,
    kind: Hotspot["kind"],
    x: number,
    z: number,
    object: THREE.Object3D,
    uv = false,
  ) {
    const mesh = new THREE.Group();
    mesh.position.set(x, land.foot(x, z), z);
    mesh.add(object);
    const target = { id, label, kind, x, z, mesh };
    mesh.userData.hot = target;
    hotspots.push(target);
    group.add(mesh);
    const marker = new THREE.Mesh(gem, gold);
    marker.position.y = kind === "pickup" ? 1.52 : 2.25;
    marker.scale.y = 1.4;
    mesh.add(marker);
    markers.set(id, marker);
    if (uv) {
      const trace = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 28), hiddenInk);
      trace.rotation.x = Math.PI / 2;
      trace.position.y = 1.05;
      mesh.add(trace);
      uvMarks.push(trace);
    }
  }
  let person = 0;
  for (const step of file.finds) {
    const i = person + file.chapter;
    const object =
      step.kind === "npc"
        ? createLocal(`npc:${locals[person++ % locals.length]}`, coats[i % coats.length], hair[i % hair.length])
        : step.id === file.edition.gear
          ? gearModel(file.chapter)
          : exhibit(step);
    add(step.id, step.label, step.kind, step.x, step.z, object, step.uv);
  }
  file.clothes.forEach(({ id, name, color }, i) => {
    const { x, z } = file.story.wardrobe[i];
    const bag = satchel(color);
    part(bag, paper, 0.08, 0.4, 0.26, 0.14, 0.17, 0.015).rotation.z = 0.21;
    add(id, name, "pickup", x, z, bag);
  });
  let current: string | undefined;
  return {
    group,
    hotspots,
    sync(data: Save) {
      current = file.next(data)?.id;
      for (const h of hotspots) {
        h.mesh.visible = h.kind !== "pickup" || !data.items.includes(h.id);
        const marker = markers.get(h.id)!;
        marker.visible = h.id === current || (h.kind === "pickup" && !file.story.steps.some((s) => s.id === h.id));
        marker.scale.setScalar(h.id === current ? 1.18 : 0.67);
      }
      land.scenery.sync?.(data);
    },
    setUv(on: boolean) {
      for (const trace of uvMarks) trace.visible = on;
    },
    animate(t: number, x: number, z: number) {
      land.scenery.animate?.(t, x, z);
      for (const h of hotspots) {
        const near = (x - h.x) ** 2 + (z - h.z) ** 2 < 120 ** 2;
        const object = h.mesh.children[0];
        object.visible = near;
        if (!near || !h.mesh.visible) continue;
        if (h.kind === "npc") h.mesh.rotation.y = Math.atan2(x - h.x, z - h.z);
        const marker = markers.get(h.id)!;
        marker.rotation.y = t * 1.7;
        marker.position.y = (h.kind === "pickup" ? 1.52 : 2.27) + Math.sin(t * 2.7) * 0.095;
      }
    },
  };
}

export function makeWorld(canvas: HTMLCanvasElement, file: CaseFile, land: Landscape) {
  const { chapter, region, edition } = file;
  const World = worldClass<string, Outfit, Save, Landscape, "water">({
    chapter,
    geo: land.map,
    start: "home",
    districts: Object.keys(region.places),
    season: "summer",
    hazard: "water",
    danger: region.water,
    build: (ground) => buildStage(file, ground),
    createAvatar: () => createAvatar(chapter),
    applyOutfit,
    hasGear: (data) => !!edition.gear && data.items.includes(edition.gear),
    ride:
      chapter === 5
        ? undefined
        : {
            speed: chapter === 4 ? 17 : 21,
            animate: (rig, riding, clock) => animateRide(rig, chapter, riding, clock),
          },
    sound: () => "garden",
    accessible: (_, hot, x, z) => Math.abs(land.foot(x, z) - land.foot(hot.x, hot.z)) < 2.2,
    // The glass lift faces Lake Ontario. Keep the camera on the outside of
    // the concrete shaft, looking down toward the waterfront during the ride.
    liftView:
      chapter === 4
        ? (camera, x, y, z) => {
            camera.position.set(x, y + 1.7, z + 5);
            camera.lookAt(x, y * 0.55, z + 280);
          }
        : undefined,
    title: region.title,
  });
  return new World(canvas, land);
}
