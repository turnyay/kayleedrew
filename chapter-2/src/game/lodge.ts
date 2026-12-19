import * as THREE from "three";
import { RACK_ITEMS, type ItemId } from "../../shared/protocol";
import { createAvatar, createLocal, makeSki, rackItem } from "./avatar";
import { ITEM_META } from "./content";
import { buildHotel } from "./hotel";
import type { Landscape } from "./landscape";
import type { SaveState } from "./state";
import { TEX, matte } from "./textures";
import type { Hotspot } from "./world";

export function buildLodge(land: Landscape) {
  const group = new THREE.Group();
  const hotspots: Hotspot[] = [];
  const cube = new THREE.BoxGeometry();
  const timber = matte("#e4ad82", TEX.plank());
  const oak = matte("#ffddab", TEX.wood());
  const beam = matte("#4b3027"),
    iron = matte("#243338"),
    pine = matte("#1e4944");
  const stone = matte("#938f87", TEX.stone()),
    snow = matte("#e7f4ff");
  const red = matte("#a13230"),
    brass = matte("#e3ae54", undefined, { metalness: 0.4, roughness: 0.32 });
  const ivory = matte("#fff1cd"),
    quilt = matte("#e0997c", TEX.plaid());
  const gold = new THREE.MeshBasicMaterial({ color: "#ffdc8a" });
  const glass = matte("#f5c77c", undefined, { emissive: "#ffb448", emissiveIntensity: 0.63 });
  const floorMap = TEX.plank().clone();
  floorMap.repeat.set(10, 4);
  const floor = matte("#bb8a63", floorMap);

  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    parent: THREE.Object3D = group,
  ) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function prop(x: number, y: number, z: number) {
    const model = new THREE.Group();
    model.position.set(x, y, z);
    group.add(model);
    return model;
  }
  function hot(mesh: THREE.Object3D, id: string, label: string, x = mesh.position.x, z = mesh.position.z) {
    const kind = id === "clock" ? "clock" : (id.split(":")[0] as Hotspot["kind"]);
    const target: Hotspot = { id, kind, label, x, z, mesh };
    hotspots.push(target);
    mesh.userData.hot = target;
    return mesh;
  }
  function sign(label: string, x: number, y: number, z: number, width = 2, angle = 0) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), matte("#ffffff", TEX.sign(label)));
    face.position.set(x, y, z);
    face.rotation.y = angle;
    group.add(face);
    return face;
  }
  function lamp(x: number, y: number, z: number, parent: THREE.Object3D = group) {
    box(x, y, z, 0.28, 0.4, 0.28, gold, parent);
    for (const side of [-1, 1]) {
      box(x, y + side * 0.23, z, 0.4, 0.075, 0.4, iron, parent);
      for (const az of [-1, 1]) box(x + side * 0.145, y, z + az * 0.145, 0.03, 0.42, 0.03, brass, parent);
    }
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow(),
        color: "#ffb446",
        opacity: 0.47,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.set(x, y, z);
    halo.scale.setScalar(1.65);
    parent.add(halo);
  }
  function wall(x: number, z: number, w: number, d: number) {
    land.block(x, z, w, d);
    box(x, 6.1, z, w, 4.2, d, timber);
    for (let i = 0; i <= 12; i++) box(x, 4.09 + i * 0.33, z, w + 0.02, 0.025, d + 0.02, beam);
    for (const y of [4.16, 7.84]) box(x, y, z, w + 0.1, 0.26, d + 0.1, beam);
  }
  function windowAt(x: number, z: number, width = 2) {
    box(x, 6.12, z, width + 0.3, 2.2, 0.46, beam);
    box(x, 6.12, z, width, 1.92, 0.5, glass);
    box(x, 6.12, z, 0.08, 2, 0.54, beam);
    for (const s of [-1, 1]) box(x, 6.12 + s * 0.36, z, width, 0.07, 0.54, beam);
    box(x, 5, z, width + 0.47, 0.14, 0.69, oak);
    box(x, 5.11, z + Math.sign(z) * 0.37, width + 0.4, 0.09, 0.16, snow);
  }
  // Gabled roofs, chunky exposed rafters and a continuous cap of snow.
  function roof(x: number, y: number, z: number, half: number, rise: number, length: number, rotate = false) {
    const slope = Math.atan2(rise, half);
    const root = prop(x, y, z);
    if (rotate) root.rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) {
      for (const [lift, mat] of [
        [0, beam],
        [0.27, snow],
      ] as const) {
        box((s * half) / 2, lift + rise / 2, 0, Math.hypot(half, rise) + 0.16, 0.32, length, mat, root).rotation.z =
          -s * slope;
      }
      for (let i = 0; i < 8; i++) {
        const h = rise * (1 - i / 8);
        box(0, rise - h + rise / 16, s * (length / 2 - 1.1), (2 * h * half) / rise - 0.2, rise / 8, 0.18, timber, root);
      }
      box(0, 0, s * (length / 2 - 0.9), half * 1.9, 0.31, 0.34, beam, root);
      box(0, rise / 2, s * (length / 2 - 0.9), 0.24, rise, 0.3, beam, root);
      for (const side of [-1, 1])
        box(
          side * half * 0.24,
          rise * 0.25,
          s * (length / 2 - 0.9),
          Math.hypot(half * 0.5, rise * 0.5),
          0.2,
          0.24,
          beam,
          root,
        ).rotation.z = -side * slope;
    }
    return root;
  }
  box(4, 3.98, 0, 24, 0.15, 14, floor);
  // Keep the passage between the hearth and reception clear up to the hotel landing.
  const landing = 1.35;
  const west = landing - 1.3,
    east = landing + 1.3;
  wall((west - 8) / 2, -7, west + 8, 0.28);
  wall((east + 16) / 2, -7, 16 - east, 0.28);
  for (const x of [west - 0.1, east + 0.1]) box(x, 5.5, -7, 0.2, 3, 0.46, beam);
  box(landing, 7.42, -7, 3, 1.06, 0.43, beam);
  sign("North Wing · 101–108", landing, 7.38, -6.77, 2.86);
  sign("Timber Hall", landing, 7.38, -7.23, 2.86, Math.PI);
  for (const [x, w] of [
    [-4.85, 6.3],
    [8.85, 14.3],
  ])
    wall(x, 7, w, 0.28);
  for (const x of [-8, 16]) wall(x, 0, 0.28, 14);
  for (const s of [-1, 1]) wall(6, s * 4.35, 0.25, 5.3);
  box(6, 7.55, 0, 0.35, 1.1, 3.5, beam);
  for (const x of [-5.3, 3.9, 8.5, 13.4]) windowAt(x, 7);
  for (const z of [-7, -3.5, 0, 3.5, 7]) {
    box(4, 8, z, 24, 0.31, 0.32, beam);
    for (const x of [-8, 6, 16]) box(x, 6, z, 0.48, 4.25, 0.48, beam);
  }
  box(4, 8.22, 0, 24, 0.22, 14, oak);
  roof(-1, 7.95, 0, 8.05, 4.35, 16.5);
  roof(11, 7.98, 0, 7.85, 2.55, 12, true);
  // Louvred attic windows light the gable above the porch.
  for (const x of [-2.2, -1, 0.2]) {
    box(x, 10.19, 7.41, 1.08, 1.64, 0.18, beam);
    box(x, 10.19, 7.52, 0.92, 1.48, 0.08, glass);
    box(x, 10.19, 7.58, 0.06, 1.49, 0.05, beam);
    box(x, 10.19, 7.58, 0.93, 0.06, 0.05, beam);
  }
  for (const x of [9, 13.51]) {
    box(x, 9, 6.04, 2.65, 2.1, 2.65, timber);
    box(x, 9.29, 7.39, 1.7, 1.36, 0.11, beam);
    box(x, 9.29, 7.47, 1.52, 1.19, 0.09, glass);
    box(x, 9.29, 7.54, 0.07, 1.19, 0.05, beam);
    box(x, 9.29, 7.54, 1.53, 0.07, 0.05, beam);
    roof(x, 10, 5.55, 1.61, 1.1, 4.84);
  }
  for (const x of [-5.3, 3.9, 8.5, 13.4]) {
    for (const s of [-1, 1]) {
      box(x + 1.46 * s, 6.12, 7.17, 0.5, 2.15, 0.15, pine);
      for (const y of [5.33, 6.89]) box(x + 1.46 * s, y, 7.26, 0.47, 0.08, 0.06, iron);
    }
    box(x, 4.87, 7.36, 2.36, 0.32, 0.31, beam);
    box(x, 5.05, 7.52, 2.42, 0.17, 0.24, snow);
  }
  box(-1.4, 10, -6, 1.65, 6.5, 1.3, stone);
  box(-1.4, 13.22, -6, 1.98, 0.3, 1.58, beam);
  box(-1.4, 13.45, -6, 2.04, 0.2, 1.65, snow);
  const smoke = Array.from({ length: 10 }, () => {
    const puff = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: TEX.glow(), color: "#c7d1e1", transparent: true, depthWrite: false }),
    );
    group.add(puff);
    return puff;
  });
  roof(0, 7.08, 8.4, 3.7, 2.3, 4.3);
  sign("Frostpine Lodge", 0, 7.17, 10.58, 4.7);
  const porchLight = new THREE.PointLight("#ffad51", 38, 11);
  porchLight.position.set(0, 6.35, 11.85);
  group.add(porchLight);
  for (const side of [-1, 1]) {
    const x = side * 2.86;
    box(x, 5.59, 9.65, 0.37, 3.24, 0.37, beam);
    box(x, 4.42, 9.65, 0.77, 0.88, 0.77, stone);
    land.block(x, 9.65, 0.77, 0.77);
    lamp(x, 6.08, 9.99);
    box(side * 1.74, 5.5, 7, 0.24, 3, 0.52, beam);
    for (const d of [-1, 1]) {
      const door = box(side * 1.8, 5.33, 7.75, 0.16, 2.62, 1.6, pine);
      door.rotation.y = side * 0.12;
      box(side * (1.8 + d * 0.09), 5.95, 7.75, 0.06, 1, 1.13, glass).rotation.y = door.rotation.y;
    }
  }
  box(0, 7.33, 7, 3.65, 1.35, 0.4, timber);
  sign("Guest Wing  ›", 5.79, 7.32, 0, 2.5, -Math.PI / 2);
  sign("Lake & Trails", 0, 7.27, 6.77, 2.8, Math.PI);

  // Great hall. The fire, mantle and mosaic form one generous click target.
  const hearth = prop(-1.4, 4.06, -5.97);
  box(0, 2, 0, 3.44, 4, 1.43, stone, hearth);
  box(0, 0.86, 0.72, 2.2, 1.55, 0.08, iron, hearth);
  box(0, 1.96, 0.84, 3.79, 0.21, 0.58, oak, hearth);
  box(0, 0.14, 0.95, 3.76, 0.27, 1.04, stone, hearth);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      box((i - 1) * 0.44, 2.44 + j * 0.44, 0.75, 0.41, 0.41, 0.09, [pine, ivory, red, brass][(3 * i + j) % 4], hearth);
  for (const s of [-1, 1]) {
    box(0, 0.44, 1.03, 1.75, 0.16, 0.14, beam, hearth).rotation.z = 0.16 * s;
    lamp(s * 1.32, 2.35, 0.8, hearth);
  }
  const flames = Array.from({ length: 9 }, (_, i) => {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 1, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? "#ff8822" : "#ffe186" }),
    );
    flame.position.set((i - 4) * 0.18, 0.77, 0.9 + (i % 2) * 0.12);
    hearth.add(flame);
    return flame;
  });
  const fire = new THREE.PointLight("#ff8332", 12, 8);
  fire.position.set(0, 1.2, 1.72);
  hearth.add(fire);
  hot(hearth, "puzzle:hearth", "Hearth tiles", -1.4, -4.9);
  land.block(-1.4, -5.95, 3.8, 2.9);

  for (const x of [0, 11]) {
    const chandelier = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.055, 6, 18), iron);
    chandelier.rotation.x = Math.PI / 2;
    chandelier.position.set(x, 6.99, 0);
    group.add(chandelier);
    box(x, 7.55, 0, 0.04, 1.1, 0.04, brass);
    for (let i = 0; i < 6; i++) lamp(x + Math.cos((i * Math.PI) / 3), 7.2, Math.sin((i * Math.PI) / 3));
    const glow = new THREE.PointLight("#ffcd83", 18, 10);
    glow.position.set(x, 6.94, 0);
    group.add(glow);
  }
  function rug(x: number, z: number, w: number, d: number) {
    box(x, 4.065, z, w, 0.02, d, red);
    box(x, 4.08, z, w - 0.2, 0.02, d - 0.2, brass);
    box(x, 4.095, z, w - 0.34, 0.02, d - 0.34, pine);
    for (const s of [-1, 1])
      for (let i = -2; i <= 2; i++)
        box(x + (i * w) / 6, 4.11, z + s * (d / 2 - 0.48), 0.23, 0.01, 0.23, ivory).rotation.y = Math.PI / 4;
  }
  rug(-0.5, 0.2, 5.4, 6.6);
  rug(10.6, 0, 5.6, 5.2);
  function desk(x: number, z: number, w: number, h = 0.88) {
    box(x, 4 + h, z, w, 0.14, 1, oak);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(x + a * (w / 2 - 0.15), 4 + h / 2, z + b * 0.38, 0.14, h, 0.14, beam);
    land.block(x, z, w, 1, false);
  }
  desk(3.55, -3.38, 3.25);
  box(3.55, 4.48, -3.03, 3.1, 0.8, 0.12, timber);
  sign("Reception", 3.55, 4.52, -2.94, 1.7);
  const register = prop(3.1, 4.97, -3.31);
  box(0, 0.1, 0, 0.88, 0.22, 0.62, red, register);
  for (const x of [-0.33, 0.33]) box(x, 0.11, 0, 0.07, 0.24, 0.65, brass, register);
  for (let i = 0; i < 4; i++) box(-0.15 + i * 0.1, 0.14, 0.33, 0.08, 0.14, 0.07, ivory, register);
  hot(register, "puzzle:register", "Lodge register", 3.1, -2.78);
  lamp(4.75, 5.23, -3.35);
  const clock = prop(-3.93, 4.06, -6.34);
  box(0, 1, 0, 0.73, 2, 0.69, beam, clock);
  box(0, 0.82, 0.37, 0.09, 1.02, 0.05, brass, clock);
  for (const [r, y, mat] of [
    [0.32, 1.68, ivory],
    [0.19, 0.53, brass],
  ] as const) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 24), mat);
    disc.position.set(0, y, 0.41);
    clock.add(disc);
  }
  box(0, 1.8, 0.42, 0.03, 0.24, 0.02, iron, clock);
  box(0.09, 1.68, 0.42, 0.18, 0.03, 0.02, iron, clock);
  hot(clock, "clock", "Wind the lodge clock");
  land.block(clock.position.x, clock.position.z, 0.73, 0.69);
  const board = prop(-7.64, 5.61, -1.56);
  box(0, 0, 0, 0.17, 1.58, 2.47, oak, board);
  for (let i = 0; i < 5; i++) {
    const y = i % 2 ? 0.22 : -0.16,
      z = (i - 2) * 0.42;
    box(0.11, y, z, 0.03, 0.65, 0.38, ivory, board).rotation.x = i * 0.09 - 0.2;
    box(0.14, y + 0.26, z, 0.03, 0.06, 0.06, red, board);
    for (let j = 0; j < 5; j++) box(0.14, y + 0.1 - j * 0.06, z, 0.01, 0.014, 0.23, beam, board);
  }
  hot(board, "inspect:notice", "Notice board");
  sign("Notices", -7.5, 6.64, -1.56, 1.82, Math.PI / 2);
  desk(-4.25, 1, 2.28);
  const pack = prop(-4.12, 4.96, 1);
  box(0, 0.29, 0, 0.68, 0.53, 0.4, pine, pack);
  box(0, 0.47, 0.22, 0.68, 0.18, 0.07, oak, pack);
  box(0, 0.34, 0.28, 0.09, 0.15, 0.04, brass, pack);
  for (const s of [-1, 1]) box(s * 0.2, 0.29, 0, 0.064, 0.58, 0.47, beam, pack);
  lamp(-5, 5.24, 1);
  hot(pack, "pickup:field-kit", ITEM_META["field-kit"].name);
  sign("Field kit", -4.25, 4.76, 1.52, 1.34);
  const runners = prop(-2.78, 5.04, 6.36);
  for (const side of [-1, 1]) {
    const ski = makeSki(runners);
    ski.position.x = side * 0.19;
    ski.rotation.set(-Math.PI / 2, side * 0.12, 0);
    ski.scale.x = 1.35;
  }
  box(-2.78, 4.12, 6.48, 1.11, 0.14, 0.6, oak);
  box(-2.78, 5.25, 6.65, 1.11, 0.16, 0.25, beam);
  land.block(-2.78, 6.48, 1.11, 0.6, false);
  hot(runners, "pickup:downhill-skis", ITEM_META["downhill-skis"].name);
  sign("Ski rental", -2.78, 6.62, 6.79, 1.66, Math.PI);
  for (const x of [-5.5, 3.85]) {
    box(x, 4.4, 5.39, 2.7, 0.61, 0.84, pine);
    box(x, 4.68, 5.85, 2.7, 1.18, 0.25, pine);
    for (const s of [-1, 1]) box(x + s * 0.95, 4.94, 5.5, 0.5, 0.53, 0.14, quilt).rotation.x = 0.18;
    land.block(x, 5.49, 2.7, 1.16, false);
  }

  // Guest wing: the mirror's mannequin shares Kaylee's equipped fabrics.
  const reflection = createAvatar();
  reflection.group.position.set(14.03, 4.17, -6.41);
  group.add(reflection.group);
  box(14.03, 5.29, -6.76, 1.56, 2.55, 0.13, brass);
  box(14.03, 5.29, -6.67, 1.39, 2.4, 0.08, matte("#a8ced9"));
  land.block(14.03, -6.52, 1.56, 0.48);
  desk(9.28, -4.42, 2.52);
  const violin = prop(9.23, 4.98, -4.33);
  box(0, 0.09, 0, 1.42, 0.21, 0.54, beam, violin);
  box(0, 0.2, 0, 1.46, 0.07, 0.56, brass, violin);
  for (const x of [-0.35, -0.06]) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8), oak);
    body.scale.set(1, 0.46, 1);
    body.position.set(x, 0.3, 0);
    violin.add(body);
  }
  box(0.22, 0.36, 0, 0.83, 0.05, 0.085, iron, violin);
  hot(violin, "puzzle:violin", "Violin box");
  for (const z of [-2.65, 2.65]) {
    box(14.43, 4.35, z, 2.52, 0.58, 1.75, oak);
    box(14.43, 4.74, z, 2.52, 0.23, 1.75, ivory);
    box(14, 4.88, z, 1.77, 0.11, 1.83, quilt);
    box(15.24, 4.96, z, 0.49, 0.21, 1.15, ivory);
    land.block(14.43, z, 2.52, 1.83, false);
  }
  desk(14.45, 0, 1.4);
  const diary = prop(14.18, 4.98, 0);
  box(0, 0, 0, 0.39, 0.09, 0.58, red, diary);
  box(0, 0.05, 0, 0.18, 0.012, 0.26, ivory, diary);
  lamp(14.91, 5.23, 0);
  hot(diary, "inspect:bedside", "Bedside diary");
  box(10.48, 5.95, 5.7, 4.7, 0.1, 0.12, brass);
  box(10.48, 4.27, 5.7, 4.7, 0.18, 0.88, oak);
  for (const x of [8.19, 12.77]) box(x, 5.14, 5.7, 0.14, 2.04, 0.16, beam);
  land.block(10.48, 5.7, 4.7, 0.88);
  RACK_ITEMS.forEach((id, i) => {
    const item = rackItem(id);
    item.position.set(8.8 + i * 1.12, i < 2 ? 5.93 : 4.38, 5.7);
    item.rotation.y = Math.PI;
    item.scale.setScalar(1.28);
    group.add(item);
    hot(item, `pickup:${id}`, ITEM_META[id].name);
  });
  function parcel(id: ItemId, x: number, y: number, z: number, mat: THREE.Material) {
    const folded = prop(x, y, z);
    for (let i = 0; i < 3; i++) box(0, 0.06 + i * 0.119, 0, 0.64, 0.115, 0.43, mat, folded);
    box(0, 0.18, 0, 0.07, 0.38, 0.45, ivory, folded);
    hot(folded, `pickup:${id}`, ITEM_META[id].name);
  }
  parcel("cable-knit", -5.5, 4.72, 5.28, ivory);
  parcel("holly-flannel", 13.7, 4.94, 2.65, red);
  parcel("tartan-trousers", 13.7, 4.94, -2.65, quilt);

  // Open-front boathouse and skating bench on the west shore.
  roof(-36, 3.95, 24, 4.7, 2.45, 8.7, true);
  box(-39, 2.24, 24, 0.23, 3.5, 7.72, pine);
  land.block(-39, 24, 0.23, 7.72);
  for (const s of [-1, 1]) {
    const z = 24 + 3.69 * s;
    box(-36, 2.24, z, 6.25, 3.5, 0.25, pine);
    land.block(-36, z, 6.25, 0.25);
    for (const x of [-39, -36, -33]) box(x, 2.24, z, 0.36, 3.5, 0.42, beam);
    lamp(-32.72, 3.22, z);
  }
  sign("Boathouse", -32.5, 4.14, 24, 3.9, Math.PI / 2);
  const locker = prop(-37.64, 0.6, 21.44);
  box(0, 1.08, 0, 1.11, 2.16, 1.08, red, locker);
  for (let i = 0; i < 5; i++) box(0.57, 1.82 - i * 0.065, 0, 0.045, 0.03, 0.71, iron, locker);
  box(0.58, 1, 0.31, 0.1, 0.32, 0.07, brass, locker);
  land.block(-37.64, 21.44, 1.11, 1.08);
  hot(locker, "inspect:locker", "Skate locker");
  box(-36, 0.95, 25.32, 1.12, 0.7, 3.28, oak);
  land.block(-36, 25.32, 1.12, 3.28, false);
  const skates = prop(-36, 1.31, 24.93);
  for (const s of [-1, 1]) {
    const z = s * 0.28;
    box(0, 0.07, z, 0.87, 0.09, 0.055, iron, skates);
    box(0, 0.25, z, 0.7, 0.25, 0.34, ivory, skates);
    box(-0.18, 0.49, z, 0.36, 0.35, 0.34, ivory, skates);
    for (let i = 0; i < 3; i++) box(0.01, 0.37 + i * 0.085, z, 0.08, 0.031, 0.36, red, skates);
  }
  hot(skates, "puzzle:skates", "Engraved skate blades");
  parcel("windbreaker", -36, 1.31, 26.35, red);

  // Patrol shelter and the lamp trail down to the ice.
  roof(38, 20.95, -34.5, 3.7, 1.82, 4.8);
  for (const x of [35.24, 40.76]) {
    box(x, 19.48, -32.9, 0.29, 3.12, 0.29, beam);
    land.block(x, -32.9, 0.29, 0.29);
    lamp(x, 20.3, -32.64);
  }
  box(38, 19.48, -35.79, 5.86, 3.12, 0.22, red);
  land.block(38, -35.79, 5.86, 0.22);
  box(38, 19.78, -35.6, 1.54, 0.49, 0.12, ivory);
  box(38, 19.78, -35.6, 0.49, 1.54, 0.13, ivory);
  sign("Pine Ridge", 38, 21, -32.02, 3.21);
  const skis = prop(39.8, 18, -31.65);
  for (const s of [-1, 1]) {
    box(s * 0.18, 1.12, 0, 0.18, 2.3, 0.11, red, skis).rotation.z = 0.22 * s;
    box(s * 0.18, 1.06, 0.13, 0.14, 0.25, 0.2, iron, skis);
  }
  box(0, 1.54, 0.2, 1.22, 0.63, 0.07, oak, skis);
  hot(skis, "inspect:skis", "Ski patrol sign");
  hot(sign("Ski patrol", 39.8, 19.54, -31.4, 1.21), "inspect:skis", "Ski patrol sign");
  parcel("trail-boots", 36, 18, -31, beam);
  for (const [x, z] of [
    [-2, 17],
    [2, 21],
    [-2, 27],
    [2, 33],
    [-2, 39],
    [-12, 14],
    [-24, 18],
    [15, 13],
    [28, 10],
    [33, -7],
    [36, -20],
  ]) {
    const y = land.foot(x, z);
    box(x, y + 0.73, z, 0.14, 1.56, 0.14, beam);
    lamp(x, y + 1.73, z);
  }
  const ice = prop(4.45, 0, 41);
  box(0, 0.79, 0, 0.11, 1.56, 0.11, beam, ice);
  box(0, 1.47, 0, 2.01, 0.56, 0.12, red, ice);
  hot(ice, "inspect:ice", "Ice warning");
  hot(sign("Thin ice", 4.45, 1.47, 40.92, 1.85, Math.PI), "inspect:ice", "Ice warning");
  const vault = prop(0, 0, 47);
  for (let i = 0; i < 4; i++) box(0, 0.18 + i * 0.35, 0, 2.31 - i * 0.29, 0.35, 2.31 - i * 0.29, stone, vault);
  box(0, 0.71, -0.98, 1.13, 0.89, 0.24, iron, vault);
  for (let i = 0; i < 4; i++) box(-0.38 + i * 0.25, 0.71, -1.13, 0.18, 0.3, 0.07, brass, vault);
  lamp(0, 1.67, 0, vault);
  land.block(0, 47, 2.31, 2.31, false);
  hot(vault, "puzzle:vault", "Lantern vault", 0, 46);
  const broken = prop(-2.38, 0.07, 44.5);
  lamp(0, 0.25, 0, broken);
  box(0, 0.24, 0.16, 0.04, 0.41, 0.02, iron, broken).rotation.z = 0.46;
  broken.scale.setScalar(1.5);
  broken.rotation.y = 2.85;
  broken.rotation.z = -0.33;
  hot(broken, "pickup:cracked-lantern", ITEM_META["cracked-lantern"].name);

  function local(role: string, label: string, x: number, z: number, shirt: string, hair: string, yaw: number) {
    const model = createLocal(`npc:${role}`, shirt, hair);
    model.position.set(x, land.foot(x, z), z);
    model.rotation.y = yaw;
    group.add(model);
    return hot(model, `npc:${role}`, label);
  }
  local("innkeeper", "Innkeeper", 0.84, -1.44, "#713037", "#50372d", -0.23);
  const clerk = local("clerk", "Night clerk", 4.48, -2.06, "#2e5053", "#322325", -0.67);
  const violinist = local("violinist", "Retired violinist", 10.9, -3.22, "#753657", "#cdc7bf", -0.45);
  const patroller = local("patroller", "Ski patroller", 36.72, -31.6, "#c63034", "#6b4733", 0.27);

  buildHotel(
    land,
    { box, prop, hot, sign, roof, lamp, desk },
    { timber, oak, beam, pine, iron, stone, snow, red, brass, ivory, quilt, glass },
  );
  local("porter", "Hotel porter", 0, -10.21, "#822e3a", "#493027", 0.66);

  // Batch the fixed architectural pieces, leaving independently pickable groups intact.
  const batches = new Map<THREE.Material, THREE.Mesh[]>();
  group.updateMatrixWorld(true);
  group.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.geometry !== cube) return;
    for (let parent: THREE.Object3D | null = obj; parent; parent = parent.parent) if (parent.userData.hot) return;
    if (!batches.has(obj.material)) batches.set(obj.material, []);
    batches.get(obj.material)!.push(obj);
  });
  for (const [material, parts] of batches) {
    const batch = new THREE.InstancedMesh(cube, material, parts.length);
    parts.forEach((part, i) => {
      batch.setMatrixAt(i, part.matrixWorld);
      part.removeFromParent();
    });
    batch.castShadow = batch.receiveShadow = true;
    group.add(batch);
  }
  return {
    group,
    hotspots,
    reflection,
    sync(state: SaveState) {
      clerk.visible = state.time === "night";
      violinist.visible = patroller.visible = !clerk.visible;
      glass.emissiveIntensity = clerk.visible ? 1.7 : 0.52;
      porchLight.intensity = clerk.visible ? 52 : 8;
      for (const h of hotspots) if (h.kind === "pickup") h.mesh.visible = !state.items.some((id) => h.id === `pickup:${id}`);
    },
    animate(t: number, x: number, z: number) {
      fire.intensity = 13 + Math.sin(t * 13) + Math.cos(t * 19);
      smoke.forEach((puff, i) => {
        const age = (t * 0.13 + i * 0.1) % 1;
        puff.position.set(-1.4 + age * age * 5 + 0.19 * Math.sin(t + i), 13.44 + age * 6, -6);
        puff.scale.setScalar(1.6 + age * 4);
        puff.material.opacity = 0.36 * (1 - age);
      });
      flames.forEach((flame, i) => (flame.scale.y = 0.66 + 0.24 * Math.sin(t * 7 + i * 17) + 0.13 * Math.cos(t * 10 + i)));
      reflection.group.visible = x > 6 && x < 16 && Math.abs(z) < 7;
    },
  };
}
