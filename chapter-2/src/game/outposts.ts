import * as THREE from "three";
import type { ItemId } from "../../shared/protocol";
import { createLocal } from "./avatar";
import { ITEM_META } from "./content";
import { LANDINGS, LODGES, lodgeKeys, TRAILS, TRAIL_NAMES, ZONE_LABEL, type Point } from "./geo";
import type { Landscape } from "./landscape";
import { matte, TEX } from "./textures";
import type { Hotspot } from "./world";

export function buildOutposts(land: Landscape, hotspots: Hotspot[]) {
  const valley = new THREE.Group();
  const cube = new THREE.BoxGeometry();
  const timber = matte("#e0ac7e", TEX.plank()),
    oak = matte("#ffdcaa", TEX.wood());
  const beam = matte("#4b3027"),
    iron = matte("#233239"),
    stone = matte("#aaa59d", TEX.stone());
  const cream = matte("#fff0cc"),
    snow = matte("#ebf7ff"),
    brass = matte("#edb454");
  const fir = matte("#1e5a4e"),
    wine = matte("#ac3444"),
    blue = matte("#35719b");
  const glow = matte("#ffca72", undefined, { emissive: "#ffa337", emissiveIntensity: 1.15 });
  const sides = [-1, 1];
  const station = (at: Point) => {
    const group = new THREE.Group();
    group.position.set(at.x, land.foot(at.x, at.z), at.z);
    valley.add(group);
    return group;
  };
  function box(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) {
    const mesh = new THREE.Mesh(cube, m);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  }
  function block(g: THREE.Group, x: number, z: number, w: number, d: number, tall = true) {
    land.block(g.position.x + x, g.position.z + z, w, d, tall);
  }
  function sign(g: THREE.Group, text: string, x: number, y: number, z: number, w: number) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), matte("#fff", TEX.sign(text)));
    face.position.set(x, y, z);
    g.add(face);
    return face;
  }
  function hot(g: THREE.Group, mesh: THREE.Group, kind: "pickup" | "npc", key: string, label: string) {
    const target = {
      mesh,
      kind,
      id: `${kind}:${key}`,
      label,
      x: g.position.x + mesh.position.x,
      z: g.position.z + mesh.position.z,
    };
    hotspots.push(target);
    mesh.userData.hot = target;
    g.add(mesh);
  }
  function local(g: THREE.Group, key: string, label: string, coat: string, hair: string, x: number, z: number) {
    const person = createLocal(`npc:${key}`, coat, hair);
    person.position.set(x, 0, z);
    person.rotation.y = Math.atan2(-x, 3 - z);
    hot(g, person, "npc", key, label);
    block(g, x, z, 0.5, 0.5, false);
  }
  function lantern(g: THREE.Group, x: number, y: number, z: number) {
    box(g, x, y, z, 0.3, 0.45, 0.3, glow);
    for (const s of sides) {
      box(g, x, y + s * 0.25, z, 0.44, 0.07, 0.44, iron);
      box(g, x + s * 0.14, y, z + 0.15, 0.035, 0.45, 0.035, brass);
    }
  }
  function display(g: THREE.Group, x: number, z: number, item: ItemId) {
    box(g, x, 0.91, z, 2.4, 0.14, 1.1, oak);
    for (const s of sides) box(g, x + s * 0.94, 0.46, z, 0.16, 0.92, 0.88, beam);
    box(g, x, 0.26, z, 2, 0.14, 0.85, timber);
    block(g, x, z, 2.4, 1.1, false);
    lantern(g, x - 0.87, 1.27, z);
    const p = new THREE.Group();
    p.position.set(x + 0.2, 1, z);
    hot(g, p, "pickup", item, ITEM_META[item].name);
    if (item === "wax-seal") {
      box(p, 0, 0.24, 0, 0.81, 0.5, 0.06, cream);
      box(p, 0, 0.24, 0.04, 0.16, 0.5, 0.025, wine);
      box(p, 0, 0.25, 0.08, 0.22, 0.22, 0.06, wine).rotation.z = Math.PI / 4;
      box(p, 0, 0.25, 0.12, 0.1, 0.1, 0.04, brass);
    } else if (item === "relay-tape") {
      box(p, 0, 0.3, 0, 0.94, 0.6, 0.15, iron);
      box(p, 0, 0.3, 0.09, 0.83, 0.42, 0.03, cream);
      for (const s of sides) {
        box(p, s * 0.225, 0.32, 0.12, 0.24, 0.24, 0.04, beam).rotation.z = Math.PI / 4;
        box(p, s * 0.225, 0.32, 0.15, 0.11, 0.11, 0.04, brass);
      }
      box(p, 0, 0.1, 0.11, 0.68, 0.075, 0.04, wine);
    } else if (item === "film-strip") {
      box(p, 0, 0.17, 0, 1, 0.34, 0.05, iron);
      for (let i = -1; i <= 1; i++) box(p, 0.31 * i, 0.17, 0.04, 0.26, 0.22, 0.04, brass);
    } else if (item === "summit-beanie") {
      box(p, 0, 0.17, 0, 0.48, 0.33, 0.46, blue);
      box(p, 0, 0.08, 0, 0.52, 0.09, 0.5, cream);
      box(p, 0, 0.38, 0, 0.14, 0.14, 0.14, snow);
    } else {
      const cloth = item === "berry-pants" ? wine : blue;
      box(p, 0, 0.11, 0, 0.84, 0.22, 0.56, cloth);
      for (const s of sides) box(p, s * 0.19, 0.3, 0, 0.33, 0.17, 0.54, cloth);
      box(p, 0, 0.38, 0.15, 0.74, 0.045, 0.085, cream);
    }
  }

  // Batch the fixed timberwork per site so a whole lodge can be culled at once.
  function batch(g: THREE.Group) {
    const parts = new Map<THREE.Material, THREE.Mesh[]>();
    for (const m of g.children) {
      if (!(m instanceof THREE.Mesh) || m.geometry !== cube) continue;
      if (!parts.has(m.material)) parts.set(m.material, []);
      parts.get(m.material)!.push(m);
    }
    for (const [mat, meshes] of parts) {
      const batch = new THREE.InstancedMesh(cube, mat, meshes.length);
      meshes.forEach((m, i) => {
        m.updateMatrix();
        batch.setMatrixAt(i, m.matrix);
        g.remove(m);
      });
      batch.castShadow = batch.receiveShadow = true;
      g.add(batch);
    }
  }

  for (const key of lodgeKeys) {
    const g = station(LODGES[key]);
    const accent = { cedar: fir, birch: wine, summit: blue }[key];
    const wall = (x: number, z: number, w: number, d: number) => {
      box(g, x, 2, z, w, 4, d, timber);
      block(g, x, z, w, d);
      for (let i = 1; i <= 12; i++) box(g, x, i * 0.32, z, w + 0.025, 0.028, d + 0.025, beam);
      for (const y of [0.17, 3.85]) box(g, x, y, z, w + 0.12, 0.26, d + 0.12, beam);
    };
    box(g, 0, -0.12, 0, 16, 0.24, 12, oak);
    box(g, 0, 4, 0, 16, 0.15, 12, timber);
    wall(0, -5.9, 16, 0.25);
    for (const s of sides) {
      wall(7.9 * s, 0, 0.25, 12);
      wall(s * 4.65, 5.9, 6.7, 0.25);
      for (const [y, mat] of [
        [5.45, beam],
        [5.73, snow],
      ] as const)
        box(g, s * 4.5, y, 0, 9.59, 0.32, 14.9, mat).rotation.z = -s * Math.atan(3 / 9);
      for (let i = 0; i < 12; i++) box(g, 0, 4.125 + i * 0.25, s * 5.9, 16 - i * 1.32, 0.25, 0.25, accent);
      box(g, 0, 4.12, s * 6.09, 16.6, 0.32, 0.24, beam);
      box(g, 0, 5.45, s * 6.11, 0.25, 2.98, 0.23, beam);
      for (const x of [-5.4, -2.8, 2.8, 5.4]) {
        box(g, x, 2.15, s * 5.9, 2.05, 2.22, 0.37, beam);
        box(g, x, 2.15, s * 5.9, 1.78, 1.95, 0.4, glow);
        box(g, x, 2.15, s * 5.9, 0.095, 2, 0.47, beam);
        box(g, x, 2.15, s * 5.9, 1.9, 0.09, 0.47, beam);
        box(g, x, 1.03, s * 6, 2.19, 0.17, 0.76, accent);
        box(g, x, 1.15, s * 6.26, 2.1, 0.12, 0.24, snow);
      }
      box(g, s * 1.29, 1.97, 5.9, 0.23, 3.94, 0.43, beam);
      lantern(g, s * 1.36, 2.28, 6.28);
      box(g, s * 1.22, 0.035, 1, 0.065, 0.02, 9, brass);
      for (const z of [-4, 0, 4]) box(g, 0, 3.82, z, 15.9, 0.27, 0.26, beam);
    }
    box(g, 0, 0.015, 1, 2.68, 0.03, 9, accent);
    sign(g, ZONE_LABEL[key], 0, 4.86, 6.31, 4.9);
    sign(g, { cedar: "Archives", birch: "Post Office", summit: "Signal Station" }[key], 0, 3.32, 6.16, 2.8);
    box(g, -7, 3.75, 0, 1.55, 7.5, 3, stone);
    block(g, -7, 0, 1.55, 3);
    box(g, -7, 7.59, 0, 1.86, 0.22, 3.27, snow);
    box(g, -6.18, 0.91, 0, 0.16, 1.72, 2.29, iron);
    box(g, -6.09, 0.66, 0, 0.14, 0.77, 1.88, glow);
    box(g, -6.17, 1.91, 0, 0.71, 0.2, 3.28, oak);
    for (let i = -4; i <= 4; i++) box(g, -5.99, 0.54, i * 0.22, 0.07, 0.99, 0.055, iron);
    // Book spines, mail pigeonholes or a bank of illuminated radio dials.
    box(g, 0, 1.48, -5.27, 5, 2.96, 0.72, beam);
    block(g, 0, -5.27, 5, 0.72);
    for (let row = 0; row < 4; row++) {
      const y = 0.48 + row * 0.64;
      box(g, 0, y - 0.3, -4.87, 5, 0.08, 0.57, oak);
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.53;
        if (key === "cedar") {
          box(g, x, y, -4.83, 0.26, 0.52, 0.28, [wine, blue, fir][(i + 4 + row) % 3]);
          box(g, x + 0.23, y - 0.06, -4.85, 0.17, 0.4, 0.25, cream);
          box(g, x, y + 0.1, -4.68, 0.25, 0.044, 0.04, brass);
        } else if (key === "birch") {
          box(g, x + 0.24, y, -4.85, 0.06, 0.64, 0.49, timber);
          if ((i + row) % 3) box(g, x, y - 0.13, -4.8, 0.38, 0.24, 0.12, cream);
        } else {
          box(g, x, y, -4.85, 0.48, 0.55, 0.29, iron);
          box(g, x, y + 0.1, -4.68, 0.32, 0.14, 0.06, (i + row) % 2 ? glow : blue);
          box(g, x, y - 0.1, -4.68, 0.1, 0.1, 0.06, brass);
        }
      }
    }
    if (key === "summit") {
      box(g, 2.4, 9, 0, 0.14, 7, 0.14, iron);
      for (let i = 0; i < 4; i++) box(g, 2.4, 10 + i * 0.64, 0, 3 - i * 0.5, 0.08, 0.09, brass);
      lantern(g, 2.4, 12.6, 0);
      local(g, "engineer", "Sol · Summit engineer", "#3978a6", "#24222d", -1, -2.7);
      display(g, 4.5, -2, "summit-beanie");
    } else if (key === "cedar") {
      local(g, "archivist", "Ada · Archivist", "#406955", "#dad2b9", -1, -2.7);
      display(g, 4.5, -2, "glacier-knit");
    } else {
      local(g, "postmaster", "Ren · Postmaster", "#923444", "#262036", -1, -2.7);
      display(g, 3, -2, "wax-seal");
    }
    for (const z of [1, 3.4]) {
      box(g, 5.8, 0.31, z, 2.4, 0.62, 1, accent);
      box(g, 5.8, 0.99, z + 0.43, 2.4, 0.93, 0.18, accent);
      box(g, 6.44, 0.89, z, 0.59, 0.5, 0.24, cream).rotation.x = 0.18;
      block(g, 5.8, z, 2.4, 1, false);
    }
    batch(g);
  }

  for (const key of ["meadow", "pass", "falls"] as const) {
    const g = station(LANDINGS[key]);
    // Open-sided shelter to the right of the trail, with space to walk behind it.
    for (const s of sides) {
      box(g, 4 + s * 1.96, 1.58, -1.65, 0.22, 3.25, 0.22, beam);
      block(g, 4 + s * 1.96, -1.65, 0.22, 0.22);
      box(g, 4 + s * 1.96, 1.58, -4.6, 0.22, 3.25, 0.22, beam);
      block(g, 4 + s * 1.96, -4.6, 0.22, 0.22);
    }
    box(g, 4, 3.22, -3.1, 4.9, 0.22, 4.19, beam);
    box(g, 4, 3.41, -3.1, 5, 0.23, 4.32, snow);
    box(g, 4, 1.6, -4.58, 4, 3.2, 0.14, timber);
    block(g, 4, -4.58, 4, 0.14);
    sign(g, ZONE_LABEL[key], 4, 2.91, -1.04, 3);
    display(g, 4, -2.65, key === "meadow" ? "film-strip" : key === "falls" ? "relay-tape" : "berry-pants");
    if (key === "meadow") {
      local(g, "photographer", "Iris · Photographer", "#af5645", "#54322d", 2.54, -0.65);
      for (const s of sides) box(g, 7 + s * 0.25, 0.72, -1, 0.07, 1.58, 0.07, iron).rotation.z = s * 0.35;
      box(g, 7, 1.58, -1, 0.69, 0.43, 0.34, beam);
      box(g, 7, 1.58, -0.74, 0.29, 0.29, 0.29, iron);
    } else if (key === "pass") {
      local(g, "courier", "Jules · Courier", "#ee973c", "#ad5621", 2.54, -0.65);
      for (const s of sides) box(g, 7 + s * 0.18, 1, -2, 0.22, 2.45, 0.12, wine).rotation.z = -0.18;
    } else {
      box(g, 6, 4.52, -4, 0.1, 4, 0.1, iron);
      for (let i = 0; i < 3; i++) box(g, 6, 5.5 + i * 0.37, -4, 1.7 - i * 0.3, 0.075, 0.08, iron);
      sign(g, "Weather Relay 3", 4, 1.99, -4.47, 2.7);
    }
    batch(g);
  }
  // A pair of coloured blazes stays visible in a blizzard. At the start
  // of each long route, the sign faces walkers arriving from the junction.
  const markers = new THREE.Group();
  valley.add(markers);
  const signed = new Set<string>();
  TRAILS.forEach(([a, b], i) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      d = Math.hypot(dx, dz);
    if (d < 35) return;
    const name = TRAIL_NAMES[i];
    for (let t = 10; t < d - 5; t += 32) {
      const x = a.x + (t * dx - 2.8 * dz) / d,
        z = a.z + (t * dz + 2.8 * dx) / d,
        y = land.foot(x, z);
      const label = !signed.has(name);
      box(markers, x, y + 0.72, z, 0.16, 1.84, 0.16, beam);
      for (const h of [1.24, 1.47]) box(markers, x, y + h, z, 0.19, 0.13, 0.19, h > 1.4 ? cream : wine);
      box(markers, x, y + 1.69, z, 0.24, 0.11, 0.24, snow);
      if (label) {
        signed.add(name);
        const face = sign(markers, name, x, y + 1.96, z, 2.95);
        face.rotation.y = Math.atan2(-dx, -dz);
        box(markers, x + (0.08 * dx) / d, y + 1.96, z + (0.08 * dz) / d, 2.96, 0.74, 0.12, beam).rotation.y =
          face.rotation.y;
      }
    }
  });
  batch(markers);
  return valley;
}
