import * as THREE from "three";
import { ITEM_META } from "./content";
import type { Landscape } from "./landscape";
import { matte, TEX } from "./textures";

// Use the lodge's primitives so static pieces share its instance batches, while
// each item remains a separate raycast target that can disappear after pickup.
type Builders = {
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, parent?: THREE.Object3D): THREE.Mesh;
  prop(x: number, y: number, z: number): THREE.Group;
  hot(mesh: THREE.Object3D, id: string, label: string): void;
  sign(label: string, x: number, y: number, z: number, width: number): void;
  roof(x: number, y: number, z: number, half: number, rise: number, length: number, rotate?: boolean): void;
  lamp(x: number, y: number, z: number): void;
  desk(x: number, z: number, width: number): void;
};
type Palette = Record<
  "timber" | "oak" | "beam" | "pine" | "iron" | "stone" | "snow" | "red" | "brass" | "ivory" | "quilt" | "glass",
  THREE.Material
>;

export function buildHotel(land: Landscape, tools: Builders, materials: Palette) {
  const { box, prop, hot, sign, roof, lamp, desk } = tools;
  const { timber, oak, beam, pine, iron, stone, snow, red, brass, ivory, quilt, glass } = materials;
  const plum = matte("#824264", TEX.knit());
  const blue = matte("#365581");
  const lake = matte("#79b9c6");
  const linen = matte("#f4dfbd", TEX.knit());
  const tartan = matte("#ffffff", TEX.tartan());
  const sides = [-1, 1];
  const rooms = [
    { x: -21, id: "pickup:postcard", label: ITEM_META.postcard.name, color: pine, furnishing: "armchair" },
    { x: -15, id: "inspect:telegram", label: "Urgent telegram", color: red, furnishing: "books" },
    { x: -9, id: "pickup:plum-cardigan", label: ITEM_META["plum-cardigan"].name, color: plum, furnishing: "wardrobe" },
    { x: -3, id: "pickup:brass-token", label: ITEM_META["brass-token"].name, color: blue, furnishing: "trunk" },
    { x: 3, id: "pickup:aviators", label: ITEM_META.aviators.name, color: red, furnishing: "vanity" },
    { x: 9, id: "inspect:ledger", label: "Switchboard log", color: pine, furnishing: "books" },
    { x: 15, id: "pickup:pine-parka", label: ITEM_META["pine-parka"].name, color: blue, furnishing: "skis" },
    { x: 21, id: "pickup:trail-map", label: ITEM_META["trail-map"].name, color: plum, furnishing: "armchair" },
  ] as const;

  function panel(x: number, z: number, w: number, d: number) {
    land.block(x, z, w, d);
    box(x, 6.1, z, w, 4.2, d, timber);
    box(x, 4.6, z, w + 0.03, 1.15, d + 0.03, oak);
    for (const y of [4.15, 5.17, 7.93]) box(x, y, z, w + 0.08, 0.15, d + 0.08, beam);
  }

  const planks = TEX.plank().clone();
  planks.repeat.set(20, 3);
  box(0, 3.98, -12.5, 48, 0.15, 11, matte("#bb8a63", planks));
  box(0, 8.21, -12.5, 48, 0.26, 11, oak);
  panel(0, -17.76, 47.6, 0.26);
  for (const s of sides) panel(s * 23.81, -12.5, 0.26, 10.8);
  panel(-15.9, -7.19, 15.8, 0.26);
  panel(19.9, -7.19, 7.8, 0.26);
  for (const x of [-21, -15, -10, 18, 22]) {
    box(x, 6.24, -7.19, 2.84, 2, 0.32, beam);
    box(x, 6.24, -7.19, 2.6, 1.76, 0.34, glass);
    box(x, 6.24, -7.19, 0.08, 1.76, 0.37, beam);
    box(x, 6.55, -7.19, 2.6, 0.08, 0.37, beam);
  }
  // A red runner connects every threshold, with gold diamonds at the doors.
  box(0, 4.068, -9, 46.8, 0.02, 1.86, red);
  for (const s of sides) box(0, 4.083, -9 + s * 0.79, 46.5, 0.01, 0.053, brass);
  for (let x = -18; x <= 18; x += 6) {
    panel(x, -14.3, 0.2, 6.8);
    box(x, 7.92, -8.95, 0.24, 0.3, 3.8, beam);
    if (x !== 0) lamp(x, 6.36, -10.42);
  }
  sign("‹ 101–104  |  105–108 ›", 0, 6.49, -10.62, 2.87);
  // The porter's brass luggage trolley, tucked against the pier between 104 and 105.
  function trunk(x: number, y: number, z: number, w: number, d: number, mat: THREE.Material) {
    box(x, y, z, w, 0.51, d, mat);
    for (const s of sides) box(x + s * w * 0.31, y, z, 0.08, 0.54, d + 0.02, brass);
    box(x, y, z + d / 2, 0.24, 0.11, 0.06, beam);
  }
  box(-0.87, 4.24, -10.21, 1.07, 0.13, 0.72, iron);
  for (const s of sides) {
    box(-0.87 + s * 0.49, 5.05, -10.21, 0.05, 1.56, 0.05, brass);
    box(-0.87 + s * 0.39, 4.14, -10.21, 0.16, 0.16, 0.14, iron);
  }
  box(-0.87, 5.83, -10.21, 1.04, 0.06, 0.05, brass);
  trunk(-0.87, 4.57, -10.21, 0.91, 0.64, pine);
  trunk(-0.87, 5.1, -10.21, 0.73, 0.52, red);
  land.block(-0.87, -10.21, 1.07, 0.72);

  function furnish(room: (typeof rooms)[number], side: number) {
    const z = -13.86;
    const { x, color, furnishing } = room;
    // Local +Z faces the aisle on either side of the room.
    const model = prop(x + side * 2.31, 4.06, z);
    model.rotation.y = -side * Math.PI / 2;
    const piece = (u: number, y: number, v: number, w: number, h: number, d: number, mat: THREE.Material) =>
      box(u, y, v, w, h, d, mat, model);
    switch (furnishing) {
      case "armchair":
        piece(0, 0.32, 0, 1.33, 0.52, 1, color);
        piece(0, 0.88, -0.4, 1.33, 1.27, 0.22, color);
        for (const s of sides) piece(0.56 * s, 0.71, 0, 0.22, 0.33, 1, color);
        piece(0, 0.86, -0.16, 0.61, 0.55, 0.19, quilt).rotation.x = -0.18;
        land.block(model.position.x, z, 1, 1.33, false);
        break;
      case "books":
        piece(0, 1.19, -0.16, 1.84, 2.38, 0.51, beam);
        for (let row = 0; row < 4; row++) {
          const y = 0.25 + row * 0.54;
          piece(0, y, 0.1, 1.87, 0.08, 0.45, oak);
          for (let j = 0; j < 9 - row; j++) {
            const h = 0.31 + 0.05 * ((j + row) % 4);
            piece(-0.76 + j * 0.18, y + 0.04 + h / 2, 0.2, 0.16, h, 0.2, [color, ivory, blue, red][(j + row) % 4]);
          }
        }
        land.block(model.position.x, z, 0.82, 1.87);
        break;
      case "wardrobe":
        piece(0, 1.26, 0, 1.68, 2.52, 0.8, beam);
        piece(0, 2.54, 0, 1.92, 0.15, 0.92, oak);
        for (const s of sides) {
          piece(0.4 * s, 1.28, 0.4, 0.76, 2.26, 0.12, oak);
          piece(0.12 * s, 1.19, 0.48, 0.07, 0.3, 0.06, brass);
        }
        land.block(model.position.x, z, 0.92, 1.8);
        break;
      case "trunk":
        trunk(model.position.x, 4.33, z, 0.93, 1.7, beam);
        trunk(model.position.x, 4.87, z, 0.79, 1.37, color);
        land.block(model.position.x, z, 0.93, 1.7, false);
        break;
      case "vanity":
        piece(0, 0.46, 0, 1.73, 0.92, 0.78, oak);
        piece(0, 0.94, 0, 1.85, 0.1, 0.93, linen);
        piece(0, 1.76, -0.35, 1.28, 1.57, 0.12, brass);
        piece(0, 1.76, -0.27, 1.12, 1.4, 0.06, lake);
        for (const s of sides) piece(s * 0.64, 1.12, 0.14, 0.15, 0.26, 0.15, s < 0 ? plum : glass);
        land.block(model.position.x, z, 0.93, 1.85);
        break;
      case "skis":
        piece(0, 0.14, 0, 1.85, 0.28, 0.67, beam);
        piece(0, 1.21, -0.27, 1.8, 0.16, 0.21, oak);
        for (const s of sides) {
          piece(s * 0.34, 1.36, 0, 0.21, 2.36, 0.1, red).rotation.z = -s * 0.19;
          piece(s * 0.32, 1.25, 0.11, 0.21, 0.27, 0.14, iron);
          piece(s * 0.52, 2.3, 0.06, 0.22, 0.12, 0.02, ivory).rotation.z = -s * 0.19;
        }
        land.block(model.position.x, z, 0.67, 1.85);
    }
  }

  function display(room: (typeof rooms)[number], side: number) {
    const item = prop(room.x + side * 0.45, 4.96, -16.49);
    hot(item, room.id, room.label);
    const part = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) =>
      box(x, y, z, w, h, d, mat, item);
    const disc = (x: number, y: number, z: number, r: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.046, 20), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = Math.PI / 2;
      item.add(mesh);
      return mesh;
    };
    item.rotation.x = -0.29;
    switch (room.id) {
      case "pickup:postcard":
        part(0, 0.33, 0, 1, 0.66, 0.05, ivory);
        part(0, 0.33, 0.03, 0.9, 0.56, 0.02, lake);
        disc(0.27, 0.47, 0.052, 0.093, brass);
        for (const s of sides) part(s * 0.15, 0.24, 0.06, 0.36, 0.36, 0.02, s < 0 ? blue : pine).rotation.z = Math.PI / 4;
        part(0, 0.1, 0.08, 0.91, 0.2, 0.03, snow);
        break;
      case "inspect:telegram":
      case "inspect:ledger": {
        const book = room.id === "inspect:ledger";
        if (book) part(0, 0.41, -0.04, 1.36, 0.82, 0.11, red);
        for (const x of book ? [-0.31, 0.31] : [0]) {
          part(x, 0.41, 0.04, 0.6, 0.75, 0.045, ivory);
          part(x, 0.69, 0.07, 0.45, 0.05, 0.02, red);
          for (let i = 0; i < 6; i++) part(x, 0.59 - i * 0.08, 0.07, i % 3 ? 0.43 : 0.33, 0.018, 0.02, iron);
          if (book) part(x + 0.12, 0.37, 0.08, 0.017, 0.54, 0.02, red);
        }
        break;
      }
      case "pickup:plum-cardigan":
      case "pickup:pine-parka": {
        const coat = room.id === "pickup:pine-parka";
        const cloth = coat ? pine : plum;
        item.rotation.x = 0;
        part(0, 0.43, 0, 0.67, 0.86, 0.34, cloth);
        for (const s of sides) {
          part(s * 0.41, 0.45, 0, 0.2, 0.75, 0.29, cloth).rotation.z = s * 0.14;
          part(s * 0.13, 0.79, 0.18, 0.12, 0.36, 0.08, linen).rotation.z = -s * 0.76;
        }
        if (coat) part(0, 0.88, -0.03, 0.53, 0.32, 0.31, linen);
        part(0, 0.32, 0.18, 0.045, 0.64, 0.03, beam);
        for (let j = 0; j < 4; j++) part(0, 0.11 + j * 0.15, 0.21, 0.064, 0.064, 0.035, brass);
        break;
      }
      case "pickup:brass-token":
        part(0, 0.12, 0, 0.84, 0.21, 0.48, red);
        disc(0, 0.45, 0.09, 0.32, brass);
        disc(0, 0.45, 0.14, 0.2, beam);
        for (let j = 0; j < 3; j++) part(0, 0.45, 0.17, 0.31, 0.044, 0.02, brass).rotation.z = j * Math.PI / 3;
        for (let j = -2; j <= 2; j++)
          part(0.26 * Math.sin(j * 0.5), 0.45 + 0.26 * Math.cos(j * 0.5), 0.12, 0.045, 0.045, 0.02, iron);
        break;
      case "pickup:aviators":
        part(0, 0.11, 0, 1.09, 0.22, 0.5, oak);
        // Velvet case lid keeps the gap between the lenses clickable too.
        part(0, 0.42, -0.16, 1.09, 0.56, 0.09, plum);
        for (const s of sides) {
          disc(s * 0.24, 0.39, 0.1, 0.213, brass).scale.x = 1.05;
          disc(s * 0.24, 0.39, 0.15, 0.186, iron).scale.x = 1.05;
          part(s * 0.24, 0.47, 0.18, 0.16, 0.035, 0.025, lake).rotation.z = 0.4;
          part(s * 0.43, 0.45, -0.11, 0.035, 0.04, 0.42, brass);
        }
        part(0, 0.46, 0.13, 0.13, 0.05, 0.05, brass);
        break;
      case "pickup:trail-map":
        for (let j = -1; j <= 1; j++) {
          part(j * 0.39, 0.44, 0, 0.39, 0.88, 0.06, j ? ivory : linen);
          part(j * 0.39, 0.36 + j * 0.13, 0.04, 0.43, 0.12, 0.02, lake).rotation.z = 0.33;
          part(j * 0.39, 0.64, 0.05, 0.22, 0.22, 0.02, pine).rotation.z = Math.PI / 4;
        }
        for (let j = 0; j < 8; j++) part(-0.48 + j * 0.13, 0.22 + Math.sin(j) * 0.1, 0.08, 0.065, 0.065, 0.02, red);
    }
  }

  rooms.forEach((room, i) => {
    const { x, color } = room;
    const side = i % 2 ? -1 : 1;
    // Split the corridor wall at each door. The trim stays on the solid piers,
    // leaving a 2.6 m straight approach from the runner to the writing desk.
    for (const s of sides) {
      const span = Math.abs(x + s * 3) === 24 ? 1.54 : 1.7;
      panel(x + s * (1.3 + span / 2), -10.8, span, 0.24);
      box(x + s * 1.42, 5.36, -10.8, 0.24, 2.72, 0.44, beam);
      box(x + s * 1.42, 5.36, -10.56, 0.11, 2.68, 0.04, brass);
    }
    box(x, 7.24, -10.8, 2.6, 1.8, 0.24, timber);
    box(x, 6.79, -10.8, 3.34, 0.91, 0.45, color);
    sign(`Room ${101 + i}`, x, 6.79, -10.56, 3.03);
    box(x, 4.091, -9, 0.45, 0.015, 0.45, brass).rotation.y = Math.PI / 4;
    box(x, 4.103, -9, 0.31, 0.015, 0.31, color).rotation.y = Math.PI / 4;
    box(x, 4.07, -13.69, 2.1, 0.02, 4.6, brass);
    box(x, 4.085, -13.69, 1.97, 0.01, 4.47, color);

    // Window and curtains behind the writing desk.
    box(x, 6.21, -17.76, 3.23, 2.37, 0.37, beam);
    box(x, 6.21, -17.76, 3, 2.14, 0.4, glass);
    box(x, 6.21, -17.76, 0.09, 2.2, 0.45, beam);
    box(x, 6.58, -17.76, 3.1, 0.09, 0.45, beam);
    box(x, 7.51, -17.38, 4.6, 0.08, 0.1, brass);
    for (const s of sides) {
      box(x + s * 1.79, 6.09, -17.39, 0.67, 2.78, 0.17, color);
      box(x + s * 1.79, 5.68, -17.29, 0.72, 0.1, 0.06, brass);
      for (const dz of [-1, 0, 1]) box(x + s * 1.79 + dz * 0.22, 6.1, -17.31, 0.09, 2.77, 0.07, color);
    }
    desk(x, -16.65, 2.84);
    lamp(x - side * 1.07, 5.24, -16.65);
    display(room, side);

    const bed = x - side * 1.86;
    box(bed, 4.35, -14.19, 1.76, 0.54, 2.87, oak);
    box(bed, 4.72, -14.19, 1.8, 0.26, 2.87, ivory);
    box(bed, 4.92, -13.88, 1.83, 0.14, 2.26, color);
    box(bed, 5.01, -13.16, 1.85, 0.07, 0.51, i % 2 ? tartan : quilt);
    box(bed, 4.93, -15.28, 1.29, 0.2, 0.49, linen);
    box(bed, 4.82, -15.68, 1.87, 1.55, 0.14, beam);
    box(bed, 5.26, -15.59, 1.64, 0.44, 0.08, color);
    land.block(bed, -14.22, 1.87, 3.06, false);
    furnish(room, side);
  });

  // Recess the upper floors to give each bay a snow-capped balcony. The
  // lower central bays face the original roof, so only the wings project there.
  box(0, 11.58, -13, 46.6, 6.65, 8.8, timber);
  for (const y of [8.39, 11.61, 14.83]) box(0, y, -13, 47.12, 0.27, 9.12, beam);
  for (const s of sides) {
    box(s * 23.29, 11.63, -13, 0.38, 6.7, 8.86, stone);
    for (const z of [-15.44, -12.95, -10.46]) {
      for (const y of [9.97, 13.24]) {
        box(s * 23.49, y, z, 0.11, 2.03, 1.46, beam);
        box(s * 23.56, y, z, 0.06, 1.79, 1.24, glass);
        box(s * 23.6, y, z, 0.04, 1.85, 0.07, beam);
      }
    }
    box(s * 10.3, 16.59, -13.4, 1.14, 4.78, 1.48, stone);
    box(s * 10.3, 18.94, -13.4, 1.53, 0.26, 1.87, beam);
    box(s * 10.3, 19.18, -13.4, 1.58, 0.23, 1.94, snow);
  }
  for (const { x } of rooms) {
    for (const y of [9.97, 13.24]) {
      for (const s of sides) {
        const z = -13 + s * 4.43;
        box(x, y, z, 3.32, 2.35, 0.18, beam);
        box(x, y, z + s * 0.1, 3.04, 2.11, 0.08, glass);
        box(x, y + 0.42, z + s * 0.16, 3.12, 0.09, 0.08, beam);
        for (const a of sides) {
          box(x + a * 0.52, y, z + s * 0.16, 0.1, 2.16, 0.08, beam);
          box(x + a * 2, y, z + s * 0.1, 0.52, 2.25, 0.15, pine);
        }
      }
      if (y < 11 && x >= -9 && x <= 15) continue;
      box(x, y - 1.48, -7.86, 5.22, 0.23, 1.59, beam);
      box(x, y - 0.48, -7.2, 5.22, 0.13, 0.21, oak);
      box(x, y - 0.36, -7.2, 5.26, 0.13, 0.25, snow);
      for (const s of sides) {
        box(x + s * 2.47, y - 0.48, -7.85, 0.16, 0.13, 1.34, oak);
        box(x + s * 2.47, y - 0.96, -7.2, 0.18, 1, 0.18, beam);
      }
      for (let j = -2; j <= 2; j++) {
        for (const s of sides) box(x + j * 0.96, y - 0.96, -7.2, 0.11, 1.29, 0.11, beam).rotation.z = s * 0.81;
      }
    }
  }
  roof(0, 14.84, -12.5, 5.08, 2.92, 47.96, true);
  for (const x of [-18, 0, 18]) {
    roof(x, 14.84, -12.5, x ? 5.71 : 6.45, x ? 3.83 : 4.58, 10.87);
    if (x) {
      for (const s of sides) {
        box(x + s * 0.72, 16.4, -8.12, 1.08, 1.62, 0.25, beam);
        box(x + s * 0.72, 16.4, -7.97, 0.88, 1.43, 0.1, glass);
        box(x + s * 0.72, 16.51, -7.89, 0.88, 0.07, 0.06, beam);
      }
    } else {
      box(0, 16.39, -7.85, 6.35, 1.73, 0.23, beam);
      sign("FROSTPINE", 0, 16.39, -7.72, 6.15);
    }
  }
}
