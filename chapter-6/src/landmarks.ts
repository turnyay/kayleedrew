import * as T from "three";
import { clearOfStreet, roomDepth, roomWidth, sites, type Site } from "./city";
import { Studio, brass, brick, cream, iron, slate } from "./studio";
import { paint } from "./paint";

const sandstone = 0xd9c5a8, teal = 0x34716c, red = 0xb6362b;
const titles: Record<string, string> = {
  home: "DE TWEE ZOLEN", centraal: "AMSTERDAM CENTRAAL", palace: "KONINKLIJK PALEIS",
  jordaan: "DRAAIORGELS • DE WIT", rijks: "RIJKSMUSEUM", gogh: "VAN GOGH MUSEUM",
  concert: "HET CONCERTGEBOUW", anne: "ANNE FRANK HUIS", waag: "DE WAAG",
  nemo: "NEMO", amstel: "AMSTELHOF", west: "WESTERKERK", kerk: "DE NIEUWE KERK",
};

// A lofted wooden shoe: the arch rises off the heel block, the pointed toe
// turns up and the back has a rolled lip around a recessed foot opening.
function clogs(b: Studio) {
  const slices = [
    [-.54, .16, .18, .008], [-.49, .084, .20, .1], [-.39, .025, .27, .165],
    [-.31, .012, .32, .184], [-.15, .012, .375, .189], [-.04, .041, .401, .186],
    [.04, .065, .36, .17], [.1, .065, .27, .16], [.18, .015, .218, .153],
    [.36, .015, .225, .151], [.46, .03, .245, .118], [.495, .08, .22, .042], [.5, .16, .17, .005],
  ];
  const pos: number[] = [], idx: number[] = [];
  for (const [i, [x, bottom, top, radius]] of slices.entries()) {
    for (let j = 0; j < 20; j++) {
      const angle = j * Math.PI / 10;
      const y = Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), .63);
      pos.push(x, bottom + (top - bottom) * (y + 1) * .5, radius * Math.sin(angle));
      if (!i) continue;
      const u = (i - 1) * 20 + j, v = (i - 1) * 20 + (j + 1) % 20;
      idx.push(u, v, u + 20, v, v + 20, u + 20);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const designs = [0xffbc1f, 0xe96e32, 0x458b94, 0xffd878, 0xd54337];
  const shoes = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: .52 }), 40);
  const dummy = new T.Object3D();
  let n = 0;
  function shoe(x: number, y: number, z: number, size: number, variant: number) {
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    shoes.setMatrixAt(n, dummy.matrix);
    shoes.setColorAt(n++, new T.Color(designs[variant % designs.length]));
    b.part("ball", 0x612f1a, x + size * .27, y + .224 * size, z, .32 * size, .043 * size, .24 * size);
    for (const s of [-1, 1]) {
      b.part("ball", red, x - .16 * size, y + .21 * size, z + s * .18 * size, .16 * size, .15 * size, .035 * size);
      b.part("ball", cream, x - .16 * size, y + .23 * size, z + s * .195 * size, .065 * size, .063 * size, .016 * size);
      b.box(teal, x - .16 * size, y + .112 * size, z + s * .175 * size, .023 * size, .088 * size, .022 * size);
    }
  }
  for (const x of [-226, -214]) {
    b.box(iron, x, .24, -242.4, 3.8, .45, 1.83);
    b.box(brass, x, .49, -242.4, 3.91, .07, 1.93);
    b.land.block(x, -242.4, 3.8, 1.83, false);
    shoe(x, .52, -242.4, 3.4, 0);
  }
  for (let row = 0; row < 3; row++) {
    const y = .61 + row * .89;
    b.part("boards", 0xffffff, -220, y, -259.2, 13, .124, .92);
    for (let i = 0; i < 10; i++) shoe(-225.4 + 1.2 * i, y + .063, -259.12, 1.02, (row + i) % 5);
  }
  shoes.count = n;
  shoes.castShadow = shoes.receiveShadow = true;
  b.land.group.add(shoes);
}

function hall(b: Studio, s: Site, color: number) {
  const { x, front: z, w, d, h, id } = s;
  const frame = id === "gogh" ? 0x607683 : id === "palace" ? sandstone : 0xffffff;
  const panel = (cx: number, cz: number, width: number, depth: number) => {
    if (width <= 0 || depth <= 0) return;
    b.part("masonry", color, cx, 2.25, cz, width, 4.5, depth);
    b.land.block(cx, cz, width, depth);
  };
  if (s.open) {
    panel(x, z - (d + roomDepth) / 2, w, d - roomDepth);
    for (const side of [-1, 1]) {
      panel(x + side * (w + roomWidth) / 4, z - roomDepth / 2, (w - roomWidth) / 2, roomDepth);
      panel(x + side * 5.75, z - .27, 6.5, .54);
      b.box(iron, x + side * 2.56, 2.24, z, .22, 4.5, .49);
      b.box(brass, x + side * 2.56, 4.2, z + .26, .38, .33, .28);
      b.box(cream, x + side * 8.94, 2.23, z - 8.1, .1, 4.45, 15.72);
      b.box(teal, x + side * 8.85, .58, z - 8.1, .18, 1.16, 15.72);
      for (const v of [3.5, 7.5, 11.5]) {
        b.box(brass, x + side * 8.79, 2.46, z - v, .12, 2.05, 2.81);
        b.box(id === "gogh" ? 0xedb83c : 0x557c86, x + side * 8.7, 2.46, z - v, .08, 1.86, 2.57);
        for (let k = -2; k <= 2; k++) {
          b.part("ball", id === "gogh" ? 0xc5682c : 0xc5b699, x + side * 8.66, 2.52 + Math.sin(k * 2) * .29, z - v + k * .47, .03, .64, .46);
        }
      }
      for (const u of [3, 7, 11, 15]) {
        b.box(0x744c36, x, 4.25, z - u, 18, .34, .24);
        b.box(brass, x + side * 4, 3.94, z - u, .15, .5, .15);
        b.part("light", cream, x + side * 4, 3.69, z - u, .76, .22, .76);
      }
    }
    b.part("boards", 0xfff6df, x, -.047, z - 8, roomWidth, .12, roomDepth);
    b.box(cream, x, 4.43, z - 8, roomWidth, .12, roomDepth);
    b.box(id === "palace" ? 0xd4c49e : 0x376363, x, 2.25, z - 15.96, 18, 4.5, .09);
    b.box(0x994439, x, .021, z - 8, 5.2, .014, 13);
    for (const side of [-1, 1]) b.box(brass, x + side * 2.4, .031, z - 8, .08, .01, 12.8);
    if (id !== "home") b.sign(titles[id], x, 2.76, z - 15.82, 8, .86);
    if (id === "jordaan") {
      for (let k = -16; k <= 16; k++) {
        const size = 1.2 + .94 * Math.abs(Math.sin(k * .23));
        b.part("post", brass, x + k * .39, size / 2, z - 15.3, .29, size, .29);
      }
    }
  } else panel(x, z - d / 2, w, d);
  const modern = id === "gogh" || id === "nemo";
  if (modern || id === "palace") b.box(frame, x, (h + 4.5) / 2, z - d / 2, w, h - 4.5, d);
  else b.part("masonry", color, x, (h + 4.5) / 2, z - d / 2, w, h - 4.5, d);
  b.box(cream, x, h, z - d / 2, w + .7, .56, d + .8);
  b.box(iron, x, 4.68, z - d / 2, w + .2, .24, d + .4);
  const cols = Math.max(3, Math.floor(w / 4.8)), rows = Math.round((h - 5) / 4.6), gap = w / cols;
  for (let row = 0; row < rows; row++) {
    const y = 5 + (row + .5) * (h - 5) / rows;
    for (let k = 0; k < cols; k++) {
      const xx = x + gap * (k - (cols - 1) / 2);
      const width = modern ? gap - .16 : gap * .53;
      b.box(cream, xx, y, z + .09, width + .24, 3.45, .22);
      b.box(modern ? 0x52818e : 0x2c4855, xx, y, z + .24, width, 3.12, .15);
      if (!modern) {
        b.box(sandstone, xx, y, z + .34, .1, 3.19, .13);
        b.box(cream, xx, y + .5, z + .34, width, .12, .13);
        b.box(cream, xx, y - 1.74, z + .32, width + .74, .22, .69);
      }
    }
  }
  for (let i = 0; i < cols; i++) {
    const u = (i - (cols - 1) / 2) * gap;
    if (Math.abs(u) < 3.5) continue;
    b.box(cream, x + u, 2.35, z + .1, gap * .76, 3.5, .35);
    b.box(0x2e5057, x + u, 2.35, z + .32, gap * .67, 3.1, .16);
    b.box(brass, x + u, 3, z + .47, gap * .67, .1, .14);
    for (const side of [-1, 1]) b.box(cream, x + u + side * .53, 2.35, z + .48, .08, 3.14, .09);
  }
  if (!s.open) b.box(iron, x, 2.25, z + .18, 4.5, 4.5, .24);
  if (titles[id]) b.sign(titles[id], x, 5.06, z + .77, Math.min(14, w * .58), 1.12);
}

function clock(b: Studio, x: number, y: number, z: number, size: number) {
  b.part("post", brass, x, y, z, size, .34, size, 0, 0, Math.PI / 2);
  b.part("post", iron, x, y, z + .18, size * .88, .22, size * .88, 0, 0, Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    b.box(cream, x + Math.sin(a) * .36 * size, y + Math.cos(a) * .36 * size, z + .31, .11, size * .1, .11, 0, -a);
  }
  b.box(cream, x, y + .15 * size, z + .39, .11, .31 * size, .12);
  b.box(cream, x + .13 * size, y, z + .39, .27 * size, .14, .12);
}

function landmark(b: Studio, s: Site) {
  const { x, front: z, w, h, d, id } = s;
  if (id === "mill") {
    b.land.block(x, z - 10, 21, 21);
    b.part("drum", 0x6c4536, x, 8, z - 10, 21, 16, 21);
    b.part("post", cream, x, 12, z - 10, 24, .72, 24);
    b.part("drum", 0x444339, x, 19, z - 10, 15, 14, 15);
    b.part("spire", iron, x, 28, z - 10, 13, 6, 13);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .53;
      const dx = Math.sin(a), dy = Math.cos(a);
      b.box(iron, x - dx * 8, 25 + dy * 8, z, .49, 17, .42, 0, a);
      b.box(cream, x - dx * 10 + dy * 1.4, 25 + dy * 10 + dx * 1.4, z, 2.55, 12.7, .15, 0, a);
      for (let k = 4; k <= 16; k++)
        b.box(0x684937, x - dx * k + dy * 1.45, 25 + dy * k + dx * 1.45, z + .12, 3, .11, .17, 0, a);
    }
    return;
  }
  hall(b, s, id === "anne" ? 0x564640 : id === "home" ? 0xe3ab82 : 0xffe0c4);
  if (id === "nemo" || id === "gogh") {
    b.part("drum", id === "gogh" ? 0xa8b6bc : teal, x, h + 2, z - d / 2, w * .98, 5, d);
    if (id === "gogh") {
      b.part("post", 0x84949a, x + 29, 8, z - 7, 29, 16, 29);
      b.land.block(x + 29, z - 7, 29, 29);
    } else b.box(teal, x, h + 5, z - d / 2, w + 2, 1.4, d, 0, .17);
    return;
  }
  if (["home", "jordaan", "anne"].includes(id)) {
    const profile = id === "home" ? "bell" : "step";
    b.part("ridge", slate, x, h, z - d / 2, w, 4, d);
    if (id !== "anne") {
      b.part(profile, cream, x, h, z, w, 6.4, .85);
      b.part(profile, brick, x, h, z + .42, w - 1, 6.05, .44);
      clock(b, x, h + 2.43, z + .74, 3.33);
      b.box(iron, x, h + 4.65, z + 2, .33, .31, 4);
    }
    return;
  }
  if (id === "west" || id === "kerk") {
    b.part("ridge", slate, x, h, z - d / 2, w, 14, d);
    b.part("step", sandstone, x, h, z, w, 16, .63);
    const xx = x - w * .32;
    b.part("masonry", 0xe4d5b3, xx, 21, z - 5.5, 12, 42, 13);
    clock(b, xx, 36, z + 1.16, 6.6);
    for (let i = 0; i < 3; i++) {
      const diameter = 14 - 2 * i;
      b.box(cream, xx, 42 + i * 10, z - 5, diameter + 1, 1.8, diameter + 1);
      b.part("post", i === 1 ? slate : sandstone, xx, 47 + i * 10, z - 5, diameter, 9, diameter);
      for (const side of [-1, 1]) b.box(cream, xx + side * diameter * .36, 47 + i * 10, z - 1, .7, 9, 1);
    }
    b.part("ball", id === "west" ? 0x2766b4 : slate, xx, 74, z - 5, 11, 9, 11);
    for (const y of [71, 76]) b.part("post", brass, xx, y, z - 5, 11, .9, 11);
    b.box(brass, xx, 81, z - 5, .55, 7, .55);
    b.box(brass, xx, 82, z - 5, 4, .6, .6);
    return;
  }
  if (id === "waag") {
    for (const side of [-1, 1]) for (const u of [4, d - 4]) {
      b.part("post", brick, x + side * 19, 9, z - u, 11, 18, 11);
      b.part("spire", slate, x + side * 19, 24, z - u, 12, 13, 12);
      b.part("ball", brass, x + side * 19, 30.5, z - u, .91, .91, .91);
    }
    b.part("ridge", slate, x, h, z - d / 2, w, 9, d);
    return;
  }
  if (id === "palace" || id === "concert") {
    const width = id === "palace" ? 42 : 38;
    b.box(slate, x, h + 1.36, z - d / 2, w, 2.3, d);
    b.part("ridge", cream, x, h + 1, z - 4, width + 6, 8, 16);
    b.part("ridge", sandstone, x, h + 1.3, z + 4.14, width + 1, 7, .32);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const xx = x + side * (4 + i * 5);
      b.part("post", cream, xx, h / 2, z + 2, 1.72, h, 1.72);
      b.box(sandstone, xx, h - 1.1, z + 2, 2.5, 1.45, 2.5);
      b.land.block(xx, z + 2, 1.72, 1.72);
    }
    b.box(cream, x, h, z + 1, width + 5, 1.44, 7);
    if (id === "palace") {
      b.part("post", sandstone, x, 35, z - 19, 16, 15, 16);
      b.part("ball", teal, x, 43, z - 19, 19, 15, 19);
      b.part("spire", brass, x, 53, z - 19, 2.7, 8, 2.7);
      clock(b, x, 39, z - 10.9, 5.4);
    }
    return;
  }
  b.box(slate, x, h + 1, z - d / 2, w + 1, 2, d + 1);
  if (id !== "centraal" && id !== "rijks") return;
  const station = id === "centraal";
  b.part("step", brick, x, h, z, 29, 11, 2);
  b.part("post", sandstone, x, h + 3.5, z + 1.2, 6, .48, 6, 0, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    const xx = x + side * (station ? 46 : 22);
    b.part("masonry", 0xfbe4d2, xx, h * .69, z - 6, 14, h * 1.38, 16);
    b.box(cream, xx, h * 1.38, z - 6, 15.5, 1.4, 17);
    b.part("spire", slate, xx, h * 1.38 + 9, z - 6, 20, 19, 20, Math.PI / 8);
    b.part("post", brass, xx, h * 1.38 + 19, z - 6, .33, 8, .33);
    for (const y of [5, 10, 15, 20]) {
      b.box(sandstone, xx, y, z + 2.19, 14.4, .66, .33);
      for (const u of [-3, 0, 3]) b.box(iron, xx + u, y - 2.45, z + 2.05, 1.4, 3.1, .32);
    }
    clock(b, xx, h + 3.49, z + 2.27, 6.9);
    b.land.block(xx, z + 1, 14, 2);
    for (let i = 0; i < 3; i++) {
      const top = x + side * (w / 2 - 11 - 12 * i);
      b.part("step", brick, top, h, z - 2, 10, 6, 6);
      b.box(cream, top, h + 2.82, z + 1.1, 1.56, 1.76, .53);
    }
  }
  if (station) {
    b.part("ball", 0x618389, x, 12, z - d - 12, 211, 39, 65);
    b.land.block(x, z - d - 21, 205, 42);
  }
}

function market(b: Studio, x: number, z: number) {
  const palette = [red, 0xed9aba, 0xffd524, 0xd66632, 0x9868aa, cream];
  for (let t = -6; t <= 6; t++) {
    const xx = x + t * 9.1;
    if (clearOfStreet.has(xx, z)) continue;
    b.land.block(xx, z, 8.18, 3.2, false);
    b.part("boards", 0xffffff, xx, .51, z, 8.18, 1, 3.2);
    for (const side of [-1, 1]) b.box(iron, xx + side * 3.67, 1.68, z, .12, 3.36, .13);
    for (let i = -5; i <= 5; i++) {
      b.box(i % 2 ? cream : t % 2 ? red : teal, xx + i * .802, 3.42, z, .81, .14, 4.3, 0, 0, .12);
      for (let j = -1; j <= 1; j++) {
        const u = xx + i * .69, v = z + j * .88;
        b.part("drum", 0x638d45, u, 1.24, v, .72, .56, .71);
        for (let k = -1; k <= 1; k++)
          b.part("crown", palette[(t + i + 12) % 6], u + k * .23, 1.62 + .1 * (k % 2), v + Math.sin(i + k) * .16, .32, .59, .36);
      }
    }
  }
}

export function landmarks(b: Studio) {
  for (const s of sites) landmark(b, s);
  clogs(b);
  market(b, 20, 167.5);
  market(b, 510, 1639);
  b.sign("BLOEMENMARKT", 20, 3.56, 169.83, 8.1, .86);
  b.sign("ALBERT CUYPMARKT", 519.1, 3.56, 1641.33, 8.1, .86);
  // Dam's travertine memorial and the open bandstand in Vondelpark.
  b.land.block(165, -470, 11, 11);
  for (let i = 0; i < 5; i++) b.part("post", cream, 165, i * .29, -470, 13 - i, .33, 13 - i);
  b.part("drum", sandstone, 165, 12, -470, 5, 22, 5);
  b.part("post", 0x568567, -1120, 5, 1302, 15, .54, 15);
  b.part("spire", teal, -1120, 7.16, 1302, 16, 4.25, 16);
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4, x = -1120 + Math.sin(angle) * 6, z = 1302 + Math.cos(angle) * 6;
    b.part("post", cream, x, 2.5, z, .23, 5, .23);
    b.land.block(x, z, .23, .23);
  }
  const sign = paint(512, 128, ctx => {
    ctx.fillStyle = "#161e21";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.font = "36px sans-serif";
    ctx.fillText("Anne Frank Huis", 256, 75);
  });
  const plaque = new T.Mesh(new T.PlaneGeometry(2, .5), new T.MeshLambertMaterial({ map: sign }));
  plaque.position.set(-816, 1.74, -561.37);
  b.land.group.add(plaque);
}
