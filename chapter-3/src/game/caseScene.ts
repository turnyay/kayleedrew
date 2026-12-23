import * as THREE from "three";
import { type ItemId, type ZoneId, type PuzzleId, isItemId } from "../../shared/protocol";
import { createLocal } from "../../../chapter-2/src/game/avatar";
import { skate } from "./avatar";
import { ITEM_META, personName } from "./content";
import { SITES, roomZone } from "./geo";
import type { Landscape } from "./landscape";
import { createRemi } from "./remi";
import type { SaveState } from "./state";
import { TEX, matte } from "./textures";
import { buildVillage } from "./village";
import type { Hotspot } from "./world";

const residents: [ZoneId, string, string, string, string][] = [
  ["home", "neighbour", "archivist", "#944568", "#cec0aa"],
  ["market", "florist", "courier", "#376a52", "#9a5031"],
  ["bakery", "baker", "innkeeper", "#cc6642", "#553433"],
  ["station", "porter", "porter", "#364766", "#373234"],
  ["mill", "miller", "engineer", "#98482b", "#30211a"],
  ["orchard", "grower", "patroller", "#7c8739", "#f8b566"],
  ["glasshouse", "botanist", "photographer", "#447675", "#392527"],
  ["tower", "keeper", "postmaster", "#70473e", "#9d9280"],
  ["fair", "vendor", "clerk", "#2c7491", "#171312"],
  ["theatre", "dresser", "violinist", "#853561", "#65291e"],
  ["inn", "innkeeper", "archivist", "#496539", "#221719"],
  ["inn", "suspect", "clerk", "#762746", "#201823"],
];
const finds: Partial<Record<ZoneId, ItemId[]>> = {
  home: ["field-kit", "trail-skates"],
  market: ["berry-gingham", "canvas-shoes"],
  bakery: ["treat-tin", "berry-beret"],
  station: ["ink-stripe"],
  mill: ["ginger-plaid", "mud-boots"],
  orchard: ["sun-hat", "apple-biscuit"],
  glasshouse: ["fern-shirt", "moss-cords"],
  tower: ["plum-mac"],
  fair: ["fair-cap", "rose-specs"],
  theatre: ["stage-cape"],
  inn: ["orchard-coat"],
  boathouse: ["family-photo"],
};
const puzzles: [ZoneId, PuzzleId, string][] = [
  ["home", "tracks", "Garden prints"],
  ["station", "tickets", "Luggage locker"],
  ["mill", "press", "Stencil press"],
  ["tower", "chimes", "Musical latch"],
  ["boathouse", "kennel", "Pet carrier"],
];
const brass = "#f7b748",
  oak = "#6b3927",
  cream = "#fff0c4",
  red = "#c53a48",
  blue = "#244f76",
  pine = "#1b5650";
const cube = new THREE.BoxGeometry(),
  cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const palette = new Map<string, THREE.Material>();
function part(
  group: THREE.Group,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  shape: THREE.BufferGeometry = cube,
) {
  if (!palette.has(color)) palette.set(color, matte(color));
  const mesh = new THREE.Mesh(shape, palette.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function label(g: THREE.Group, text: string, y: number, z: number, w: number) {
  const map = TEX.sign(text);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, w / 4),
    matte("#ffffff", map, { emissiveMap: map, emissive: "#ffdfaa", emissiveIntensity: 0.5 }),
  );
  mesh.position.set(0, y, z);
  g.add(mesh);
}
function desk(g: THREE.Group) {
  part(g, oak, 0, 0.46, 0, 1.4, 0.9, 0.75);
  part(g, pine, 0, 0.48, 0.38, 1.32, 0.76, 0.05);
  part(g, brass, 0, 0.91, 0, 1.55, 0.07, 0.87);
  part(g, oak, 0, 0.98, 0, 1.6, 0.09, 0.9);
}
function display(g: THREE.Group, id: string) {
  if (id === "dispatch") {
    for (const s of [-1, 1]) {
      part(g, red, 0.31 * s, 1.15, 0, 0.67, 0.13, 0.78).rotation.z = 0.18 * s;
      part(g, cream, 0.31 * s, 1.23, 0, 0.59, 0.08, 0.7).rotation.z = 0.18 * s;
      for (let i = 0; i < 5; i++) part(g, oak, 0.31 * s, 1.28, 0.11 * i - 0.23, 0.43, 0.008, 0.025).rotation.z = 0.18 * s;
    }
    part(g, red, 0.47, 1.32, 0.23, 0.13, 0.02, 0.13, cylinder);
  } else if (id === "tracks") {
    part(g, "#b77a55", 0, 1.06, 0, 1.36, 0.07, 0.7);
    for (let i = 0; i < 4; i++) part(g, oak, (i - 1.5) * 0.29, 1.1, i % 2 ? 0.13 : -0.13, 0.17, 0.02, 0.26, cylinder);
  } else if (id === "gate") {
    for (let i = -2; i <= 2; i++) part(g, "#528477", i * 0.23, 1.39, 0, 0.205, 0.72, 0.12);
    part(g, oak, 0, 1.45, 0.09, 1.28, 0.18, 0.07);
    part(g, brass, 0.18, 1.45, 0.15, 0.65, 0.095, 0.08).rotation.z = -0.13;
  } else if (id === "press") {
    for (const x of [-0.52, 0.52]) part(g, pine, x, 1.44, 0, 0.12, 0.88, 0.32);
    for (const y of [1.1, 1.82]) part(g, oak, 0, y, 0, 1.32, 0.13, 0.65);
    part(g, brass, 0, 1.77, 0, 0.1, 0.62, 0.1, cylinder);
    part(g, red, 0, 2.07, 0, 0.84, 0.075, 0.08);
    part(g, pine, 0, 1.38, 0, 0.95, 0.22, 0.5);
    label(g, "W B M F", 1.38, 0.26, 0.82);
  } else if (id === "chimes") {
    for (let i = -1; i <= 1; i++) {
      const h = 0.55 - i * 0.15;
      part(g, brass, i * 0.43, 1.13 + h / 2, 0, 0.34, h, 0.34, new THREE.CylinderGeometry(0.28, 0.5, 1, 16));
      part(g, oak, i * 0.43, 1.09, 0, 0.38, 0.1, 0.38, cylinder);
    }
  } else if (id === "tickets") {
    part(g, blue, 0, 1.52, 0, 1.22, 1, 0.68);
    part(g, "#46766e", 0, 1.52, 0.35, 1.08, 0.85, 0.04);
    for (let i = -1; i <= 1; i++) part(g, brass, 0, 1.8 + i * 0.08, 0.39, 0.65, 0.04, 0.03);
    label(g, "LOCKER 5", 1.4, 0.39, 0.8);
  } else if (id === "timetable" || id === "plate" || id === "family-photo") {
    part(g, oak, 0, 1.48, 0, 1.29, 0.95, 0.15);
    if (id === "timetable") {
      label(g, "Orchard Flyer", 1.69, 0.1, 1.17);
      label(g, "17:15  +25", 1.29, 0.1, 1.17);
    } else if (id === "plate") {
      part(g, "#262443", 0, 1.48, 0.08, 1.16, 0.82, 0.02);
      const mark = new THREE.Shape();
      mark.absarc(0, 0, 0.29, 0.94, Math.PI * 2 - 0.94, false);
      mark.absarc(0.24, 0, 0.245, Math.PI * 1.414, Math.PI * 0.586, true);
      const ink = new THREE.Mesh(new THREE.ShapeGeometry(mark), new THREE.MeshBasicMaterial({ color: "#d9d5ff" }));
      ink.position.set(0, 1.48, 0.1);
      ink.name = "Invisible ink";
      g.add(ink);
    } else {
      const portrait = new THREE.TextureLoader().load(new URL("../../../chapter-1/src/art/remi.svg", import.meta.url).href);
      portrait.colorSpace = THREE.SRGBColorSpace;
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.8), matte("#ffffff", portrait));
      photo.position.z = 0.081;
      photo.position.y = 1.48;
      g.add(photo);
    }
  } else if (id === "trail-skates") {
    for (const x of [-0.29, 0.29]) {
      const wheel = skate();
      wheel.scale.setScalar(2);
      wheel.position.set(x, 1.18, 0);
      wheel.rotation.y = 0.36;
      g.add(wheel);
      part(g, red, x, 1.36, 0, 0.25, 0.28, 0.56).rotation.y = 0.36;
    }
  } else if (id === "field-kit") {
    part(g, red, 0, 1.28, 0, 0.8, 0.5, 0.42);
    part(g, oak, 0, 1.55, 0, 0.35, 0.13, 0.11);
    part(g, cream, 0, 1.28, 0.22, 0.28, 0.08, 0.02);
    part(g, cream, 0, 1.28, 0.22, 0.08, 0.28, 0.02);
  } else if (id === "treat-tin" || id === "apple-biscuit") {
    part(g, red, 0, 1.29, 0, 0.55, 0.53, 0.55, cylinder);
    part(g, brass, 0, 1.57, 0, 0.61, 0.07, 0.61, cylinder);
    label(g, "TREATS", 1.29, 0.29, 0.48);
  } else {
    // Wrapped festival outfits. A gilded bow distinguishes wardrobe finds.
    const tint = [red, pine, "#7e3c6a", blue, "#cf7934"][id.length % 5];
    part(g, tint, 0, 1.27, 0, 0.77, 0.49, 0.61);
    part(g, tint, 0, 1.53, 0, 0.83, 0.11, 0.65);
    part(g, brass, 0, 1.31, 0, 0.11, 0.57, 0.67);
    for (const s of [-1, 1]) part(g, brass, 0.115 * s, 1.65, 0, 0.28, 0.085, 0.12).rotation.z = 0.45 * s;
  }
}

export function buildCase(land: Landscape) {
  const group = buildVillage(land);
  const hotspots: Hotspot[] = [];
  function hot(zone: ZoneId, dx: number, dz: number, mesh: THREE.Group, kind: Hotspot["kind"], key: string, name: string) {
    const x = SITES[zone].x + dx,
      z = SITES[zone].z + dz;
    mesh.position.set(x, land.foot(x, z), z);
    group.add(mesh);
    const target = { id: `${kind}:${key}`, label: name, kind, x, z, mesh };
    hotspots.push(target);
    mesh.userData.hot = target;
    return target;
  }
  for (const [zone, id, model, coat, hair] of residents) {
    const actor = createLocal(`npc:${model}`, coat, hair);
    const x = zone === "inn" ? (id === "suspect" ? 3 : -3) : 0;
    if (id === "suspect") {
      part(actor, "#2b1931", 0, 1.93, 0, 0.43, 0.32, 0.43, cylinder);
      part(actor, "#2b1931", 0, 1.79, 0, 0.63, 0.05, 0.63, cylinder);
      [red, blue, brass].forEach((color, i) => part(actor, color, 0, 1.89 - 0.034 * i, 0, 0.442, 0.034, 0.442, cylinder));
    }
    hot(zone, x, -2.65, actor, "npc", id, personName(id));
  }
  // Local directions are available even before the associated case objective.
  for (const [zone, x, z, id, model, color] of [
    ["market", -6.2, 6, "guide", "patroller", "#38526b"],
    ["post", -4, -2.6, "postmistress", "postmaster", "#b82942"],
    ["fair", 6, 6, "dancer", "violinist", "#c87530"],
    ["boathouse", 5.3, 6.85, "ferryman", "engineer", "#355c62"],
  ] as const) {
    const person = createLocal(`npc:${model}`, color, "#502e22");
    person.rotation.y = x > 0 ? -0.43 : 0.43;
    hot(zone, x, z, person, "npc", id, personName(id));
  }
  function table(zone: ZoneId, x: number, z: number, id: string, name: string, kind: "inspect" | "puzzle" | "pickup") {
    const g = new THREE.Group();
    const target = hot(zone, x, z, g, kind, id, name);
    const stand = new THREE.Group();
    stand.position.copy(g.position);
    group.add(stand);
    desk(stand);
    label(g, name, 0.62, 0.42, 1.19);
    display(g, id);
    land.block(target.x, target.z, 1.55, 0.88, false);
  }
  for (const [zone, items] of Object.entries(finds))
    items.forEach((item, i) => table(zone as ZoneId, i ? 4.8 : -4.8, 2.6, item, ITEM_META[item].name, "pickup"));
  table("home", -4, -2.8, "gate", "Gate latch", "inspect");
  table("station", -4, -2.8, "timetable", "Departures", "inspect");
  table("post", 0, -2.8, "dispatch", "Dispatch book", "inspect");
  const rail = new THREE.Group();
  const trailSign = hot("pass", 0, -2.8, rail, "inspect", "bow", "A bow caught on the trail sign");
  for (const s of [-1, 1]) part(rail, oak, s * 0.86, 0.96, 0, 0.15, 1.92, 0.15);
  part(rail, pine, 0, 1.43, 0, 2.22, 0.91, 0.15);
  label(rail, "Apple Run  →", 1.62, 0.081, 1.74);
  label(rail, "←  Cider Mill", 1.21, 0.081, 1.74);
  for (const s of [-1, 1]) {
    part(rail, red, s * 0.23, 1.05, 0.24, 0.5, 0.36, 0.14).rotation.z = 0.25 * s;
    part(rail, red, s * 0.12, 0.8, 0.22, 0.16, 0.48, 0.08).rotation.z = 0.4 * s;
  }
  part(rail, brass, 0, 1.05, 0.33, 0.18, 0.22, 0.08);
  land.block(trailSign.x, trailSign.z, 2.2, 0.3, false);
  table("glasshouse", 4, -2.8, "plate", "Glass negative", "inspect");
  for (const [zone, id, name] of puzzles) if (id !== "kennel") table(zone, 4, -2.8, id, name, "puzzle");

  const carrier = new THREE.Group(),
    grate = new THREE.Group();
  const lock = hot("boathouse", 0, -2.8, carrier, "puzzle", "kennel", "Pet carrier");
  land.block(lock.x, lock.z, 1.55, 1, false);
  part(carrier, red, 0, 0.48, -0.46, 1.5, 0.95, 0.09);
  for (const s of [-1, 1]) part(carrier, red, s * 0.71, 0.48, 0, 0.085, 0.95, 1);
  part(carrier, cream, 0, 0.09, 0, 1.48, 0.18, 1);
  part(carrier, red, 0, 0.96, 0, 1.54, 0.12, 1.06);
  part(carrier, oak, 0, 1.08, 0, 0.5, 0.13, 0.16);
  for (let i = -4; i <= 4; i++) part(grate, brass, i * 0.145, 0.54, 0.48, 0.028, 0.81, 0.028);
  label(grate, "FRAGILE", 0.53, 0.51, 0.84);
  carrier.add(grate);
  const remi = createRemi();
  // Stage the reveal beside the carrier, out from behind Kaylee's silhouette.
  const dog = hot("boathouse", 1.3, -1.95, remi.group, "npc", "remi", "Shake Remi’s treat tin");
  const lantern = new THREE.PointLight("#ffda9c", 0, 12);
  group.add(lantern);
  const ink = group.getObjectByName("Invisible ink")!;
  let rescued = false;
  let open = false;
  const regular = hotspots.filter((h) => h !== lock && h !== dog);
  const before = [...regular, lock],
    after = [...regular, dog];
  return {
    group,
    // Once she follows Kaylee, don't steal the interact key from nearby clues.
    get hotspots() {
      return rescued ? regular : open ? after : before;
    },
    sync(state: SaveState) {
      for (const h of hotspots) {
        const id = h.id.slice(7);
        if (h.kind === "pickup" && isItemId(id)) h.mesh.visible = !state.items.includes(id);
      }
      rescued = state.flags.includes("ending-seen");
      open = rescued || state.puzzles.includes("kennel");
      if (!rescued) {
        dog.x = SITES.boathouse.x + 1.3;
        dog.z = SITES.boathouse.z - 1.95;
        remi.group.position.set(dog.x, land.foot(dog.x, dog.z), dog.z);
      }
      grate.visible = !open;
      remi.group.visible = open;
    },
    setUv(on: boolean) {
      ink.visible = on;
    },
    animate(time: number, x: number, z: number) {
      // Reuse one warm lamp for all nine interiors.
      const room = roomZone(x, z);
      lantern.intensity = room ? 22 : 0;
      if (room) {
        const at = SITES[room];
        lantern.position.set(at.x + (room === "boathouse" ? 2 : 0), at.y + 3.35, at.z - 0.5);
      }
      if (!remi.group.visible) return;
      const pos = remi.group.position;
      const dx = x - pos.x,
        dz = z - pos.z,
        dist = Math.hypot(dx, dz);
      const moving = rescued && dist > 1.05;
      if (moving) {
        // Stay one stride behind and catch up immediately on fast travel.
        const amount = (dist - 1) / dist;
        const nx = pos.x + dx * amount,
          nz = pos.z + dz * amount;
        if (land.free(nx, nz)) {
          pos.x = nx;
          pos.z = nz;
        } else {
          pos.x = x;
          pos.z = z;
        }
        pos.y = land.foot(pos.x, pos.z);
        dog.x = pos.x;
        dog.z = pos.z;
      }
      if (dist > 0.1) remi.group.rotation.y = Math.atan2(dx, dz);
      remi.animate(time, moving, true);
    },
  };
}
