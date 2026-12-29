import * as T from "three";
import { random } from "./city";

type Pen = CanvasRenderingContext2D;
export function paint(w: number, h: number, draw: (pen: Pen) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function masonry(ctx: Pen, w: number, h: number, x: number, y: number, color: string) {
  const rand = random(350);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  for (let j = 0; j < h; j += y) for (let i = (j / y % 2 ? -.5 : 0) * x; i < w; i += x) {
    ctx.fillStyle = `rgba(27,12,8,${rand() * .26 + .12})`;
    ctx.fillRect(i, j, x - .7, y - .65);
    ctx.fillStyle = "#ffedcb25";
    ctx.fillRect(i, j, x - .7, .62);
  }
}

export function paving(kind: "road" | "stone" | "grass" | "brick" | "wood") {
  return paint(512, 512, ctx => {
    const rand = random(89);
    if (kind === "grass") {
      ctx.fillStyle = "#87a256";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 62000; i++) {
        ctx.fillStyle = rand() < .5 ? "#28481231" : "#eee9a33b";
        ctx.fillRect(rand() * 512, rand() * 512, 1, 4);
      }
    } else if (kind === "wood") {
      masonry(ctx, 512, 512, 256, 21, "#bf8b54");
      ctx.fillStyle = "#4217082a";
      for (let i = 0; i < 1300; i++) ctx.fillRect(rand() * 512, rand() * 512, rand() * 150, rand() * 1.8);
    } else if (kind === "brick") masonry(ctx, 512, 512, 32, 13, "#c57656");
    else if (kind === "stone") masonry(ctx, 512, 512, 43, 25.6, "#c8b5a1");
    else {
      masonry(ctx, 512, 512, 13, 25.6, "#ad8b7f");
      for (const y of [0, 512]) {
        ctx.fillStyle = "#af423d55";
        ctx.fillRect(0, y - 87, 512, 174);
        ctx.fillStyle = "#efe0c198";
        for (let i = 0; i < 512; i += 128) ctx.fillRect(i, y === 0 ? 87 : 422, 48, 3);
        ctx.fillStyle = "#f9eed98c";
        ctx.fillRect(0, y - 6, 512, 12);
      }
      for (const y of [218, 294]) {
        ctx.fillStyle = "#33242056";
        ctx.fillRect(0, y, 512, 5);
        ctx.fillStyle = "#f6f2e16a";
        ctx.fillRect(0, y, 512, 1);
      }
    }
  });
}

const signs = [
  "BROOD & BANKET", "BOEKEN", "DE KAASMARKT", "KOFFIEHUIS",
  "ROZEN & TULPEN", "DE GROENE KAT", "FIETSEN", "DE OUDE HAVEN",
  "APOTHEEK", "ATELIER", "DE ZWAAN", "BAKKERIJ", "VINTAGE", "GRACHT CAFÉ", "DE LEPEL", "KAARTEN",
];

// Four by four shopfront atlas. The upper storeys have individual sash
// windows, deep reveals, lace curtains, fanlights and stone lintels.
export function shopfronts() {
  return paint(2048, 2048, c => {
    const rand = random(1834);
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate((i % 4) * 512, Math.floor(i / 4) * 512);
      c.beginPath();
      c.rect(0, 0, 512, 512);
      c.clip();
      const fill = (color: string, x: number, y: number, w: number, h: number) => {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
      };
      const trim = "#ffefd1", oak = ["#22453d", "#742f26", "#293849", "#403429", "#28565c"][i % 5];
      masonry(c, 512, 512, 17, 5, ["#974b36", "#ba7050", "#514541", "#d29d78", "#6e3930", "#f5ead3", "#704234", "#442f2d"][i % 8]);
      for (const x of [8, 499]) {
        fill("#2215158c", x + 4, 0, 8, 512);
        fill("#53595b", x, 0, 7, 512);
        fill("#bbc0b7", x + 1, 0, 2, 512);
      }
      const window = (x: number, y: number, w: number, h: number, shop = false) => {
        fill("#311b19a8", x - 8, y - 3, w + 16, h + 11);
        fill(trim, x - 5, y - 3, w + 10, h + 6);
        fill(oak, x, y, w, h);
        const glass = c.createLinearGradient(x, y, x + .3 * w, y + h);
        glass.addColorStop(0, "#18212a");
        glass.addColorStop(.42, rand() > .78 ? "#d99555" : "#6491a1");
        glass.addColorStop(1, "#18202b");
        c.fillStyle = glass;
        c.fillRect(x + 4, y + 3, w - 8, h - 6);
        if (shop) {
          for (let k = 0; k < 2; k++) {
            const top = y + h - 5 - k * 26;
            fill("#a2714c", x, top, w, 3);
            for (let u = 7; u < w - 15; u += 15) {
              const height = 5 + rand() * 14;
              fill(["#ffc269", "#c05137", "#8e9862", "#f9efd4"][Math.floor(rand() * 4)], x + u, top - height, 12, height);
            }
          }
        } else {
          fill("#fff4df91", x + 5, y + 4, w * .16, h - 8);
          fill("#fbf1df75", x + w * .78, y + 4, w * .16, h - 8);
        }
        fill(trim, x, y + h * .35, w, 4);
        fill(trim, x, y + h * .7, w, 1.5);
        fill(trim, x + w / 2, y, 2.6, h);
        fill(trim, x - 12, y + h + 3, w + 24, 4);
      };
      const cols = i % 3 === 0 ? 4 : 3;
      for (let row = 0; row < 3; row++) for (let col = 0; col < cols; col++) {
        const x = 32 + col * 448 / cols, w = 448 / cols;
        window(x + w * .18, 24 + row * 111, w * .64, 74 + row * 6);
        if (i % 2) fill(trim, x + w * .42, 9 + row * 111, w * .16, 10);
      }
      fill(oak, 12, 349, 488, 163);
      fill(trim, 9, 347, 494, 6);
      fill("#b89160", 25, 383, 462, 2);
      c.textAlign = "center";
      c.font = "bold 23px Georgia, serif";
      c.fillStyle = trim;
      c.fillText(signs[i], 256, 377);
      for (const x of [38, 303]) window(x, 396, 171, 87, true);
      fill(trim, 223, 392, 66, 120);
      fill(oak, 228, 395, 56, 117);
      window(236, 400, 40, 50);
      fill("#100c0a67", 235, 461, 42, 39);
      fill("#f6c776", 271, 465, 6, 5);
      fill("#423229", 0, 506, 512, 6);
      c.restore();
    }
  });
}
