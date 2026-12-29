import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Palette, randomStream, type XYZ } from "./render";

// Bake the little tufts, mask, muzzle, toes and claws into the joint they
// belong to; only the independently moving parts need separate draw calls.
function sloth(adult: boolean) {
  const rng = randomStream(adult ? 89 : 16);
  const root = new T.Group();
  root.name = adult ? "Chispa’s mother" : "Chispa";
  const fur = adult ? "#84604d" : "#b87d52";
  const honey = adult ? "#ac8967" : "#dfab79";
  const cream = "#ffebc2", mask = "#603a2c", nose = "#2d1e21";
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93 });
  const polished = new T.MeshStandardMaterial({ vertexColors: true, roughness: .2 });
  const bits: T.BufferGeometry[] = [];
  function add(geo: T.BufferGeometry, tint: string) {
    const count = geo.getAttribute("position").count, color = new T.Color(tint);
    const colors = new T.BufferAttribute(new Float32Array(count * 3), 3);
    for (let j = 0; j < count; j++) colors.setXYZ(j, color.r, color.g, color.b);
    geo.setAttribute("color", colors);
    bits.push(geo);
  }
  function oval(tint: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, roll = 0) {
    const cuts = rx + ry > .22 ? 24 : 10;
    add(new T.SphereGeometry(1, cuts, cuts * .67).scale(rx, ry, rz).rotateZ(roll).translate(x, y, z), tint);
  }
  function stroke(tint: string, radius: number, ...points: XYZ[]) {
    const line = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    add(new T.TubeGeometry(line, 12, radius, 8, false), tint);
  }
  function joint(parent: T.Object3D, x: number, y: number, z: number, glossy = false) {
    const mesh = new T.Mesh(mergeGeometries(bits), glossy ? polished : matte);
    bits.length = 0;
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  oval(fur, 0, 0, 0, .356, .48, .298);
  oval(honey, 0, -.035, .14, .311, .42, .23);
  for (const s of [-1, 1]) {
    oval(fur, s * .26, -.25, .145, .156, .24, .166, -s * .39);
    oval(honey, s * .217, -.346, .238, .141, .104, .13);
    for (let i = -1; i <= 1; i++) {
      const x = .21 * s + i * .05;
      stroke(cream, .016, [x, -.34, .34], [x, -.391, .394], [x, -.44, .364]);
    }
  }
  const body = joint(root, 0, 0, 0);
  oval(fur, 0, 0, 0, .456, .394, .342);
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2;
    oval(i % 4 ? fur : honey, .407 * Math.sin(angle), .348 * Math.cos(angle), .065 + rng() * .05,
      .035, .046 + rng() * .06, .045, -angle + .43);
  }
  oval(cream, 0, -.016, .136, .407, .323, .241);
  for (const s of [-1, 1]) {
    oval(mask, s * .226, -.051, .306, .181, .098, .048, -s * .49);
    oval(honey, s * .295, -.124, .3, .094, .046, .035, -s * .49);
    oval("#fab390", s * .218, -.134, .344, .055, .028, .018);
    if (adult) oval(cream, s * .091, .296, .215, .132, .033, .047, s * .57);
  }
  oval("#fff0d2", 0, -.107, .338, .167, .126, .084);
  oval(nose, 0, -.05, .409, .082, .055, .052);
  oval("#ab847d", -.021, -.029, .453, .025, .01, .005);
  stroke(mask, .009, [-.094, -.136, .406], [0, -.17, .413], [.094, -.136, .406]);
  const head = joint(body, 0, .413, .07);
  for (const s of [-1, 1]) {
    oval("#27161b", s * .163, 0, .36, .072, .078, .043);
    oval("#fffbed", s * .163 - .017, .025, .401, .019, .019, .008);
    oval("#f2d4bc", s * .163 + .024, -.024, .399, .008, .008, .007);
  }
  const eyes = joint(head, 0, -.006, 0, true);
  const arms = [-1, 1].map(s => {
    stroke(fur, .108, [0, 0, 0], [s * .13, -.18, .117], [s * .045, -.31, .34], [-s * .123, -.26, .445]);
    oval(honey, -s * .136, -.26, .449, .123, .098, .1);
    for (let i = -1; i <= 1; i++) {
      const y = -.26 + i * .047;
      stroke(cream, .018, [-s * .185, y, .5], [-s * .266, y, .502], [-s * .293, y, .448]);
    }
    return joint(body, s * .273, .209, .024);
  });
  function pose(t: number, cuddle: number) {
    const blink = Math.max(0, Math.cos(t * 1.42 + (adult ? 1.9 : 0)));
    eyes.scale.y = Math.max(.064, 1 - blink ** 166 - .7 * cuddle);
    body.position.y = Math.sin(2.1 * t) * .012;
    head.rotation.set(.06 * Math.sin(t) + .25 * cuddle, Math.sin(.81 * t) * .19,
      .12 * Math.cos(t * .7) + (adult ? -.22 : .25) * cuddle);
    arms.forEach((arm, i) => {
      arm.rotation.x = -.09 * Math.sin(t * 1.5 + i) - (adult ? .34 * cuddle : .11);
      arm.rotation.z = (i ? 1 : -1) * (adult ? .27 * (1 - cuddle) : .08);
    });
  }
  return { root, pose };
}

export function family(b: Palette) {
  const baby = sloth(false), mother = sloth(true);
  b.land.group.add(baby.root, mother.root);
  baby.root.scale.setScalar(.72);
  mother.root.scale.setScalar(1.18);
  // Low fork over the rehabilitation stand, with an uninterrupted sight
  // line from the last two story marks on the south side of the tree.
  const bark = "#967056";
  b.beam(bark, [14, 1.8, -165], [12, 17, -166], 1.43, "trunk");
  b.land.block(14, -165, 1.4, 1.4);
  b.beam(bark, [13.8, 3.12, -165], [18.5, 3.36, -164.5], .47, "trunk");
  b.beam(bark, [17.7, 3.33, -164.6], [19.6, 6.5, -165], .36, "trunk");
  b.beam(bark, [13.2, 9, -165], [21, 14, -164], .62, "trunk");
  for (let i = 0; i < 10; i++) {
    b.put("crown", i % 2 ? "#77a644" : "#497941", 16 + Math.sin(i * 2.4) * 5, 14 + i % 4, -165 + Math.cos(i * 2.4) * 5,
      11, 10, 1, i, .77);
    b.put("banana", "#91b74c", 19.55, 6.46, -165, 1, 2.34, 2.34, i * 2.4, i * .14);
  }
  b.put("box", "#865432", 16, 2.46, -163.9, 1.73, .92, 1.15);
  b.put("box", "#78b4a7", 16, 2.98, -163.9, 1.79, .16, 1.18);
  b.land.block(16, -163.9, 1.73, 1.15, false);
  let grove = false, solved = false, previous = 0, hug = 0;
  function sync(flags: string[]) {
    solved = flags.includes("reunion") || flags.includes("ending-seen");
    grove = solved || flags.includes("sluices");
    if (!solved) hug = 0;
  }
  function animate(t: number) {
    const dt = Math.min(.1, Math.max(0, t - previous));
    previous = t;
    if (solved) hug = Math.min(1, hug + dt / 2.4);
    const reach = T.MathUtils.smootherstep(hug, 0, 1);
    mother.root.visible = grove;
    mother.root.position.set(17.35 - reach * .24, 4.08 - .17 * Math.sin(hug * Math.PI), -164.48);
    mother.root.rotation.y = -.52 + .42 * reach;
    mother.pose(t, reach);
    if (grove) {
      baby.root.position.set(16 + reach * .98, 3.41 + .52 * reach + .14 * Math.sin(hug * Math.PI), -163.84 - reach * .16);
      baby.root.rotation.y = .65 - .77 * reach;
    } else {
      baby.root.position.set(14, 3.4, 71.31);
      baby.root.rotation.y = -.12;
    }
    baby.pose(t, reach);
  }
  animate(0);
  return { sync, animate };
}
