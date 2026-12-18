import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

function paint(key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  draw(ctx, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

export const TEX = {
  wood: () =>
    paint("wood", 128, 128, (ctx) => {
      ctx.fillStyle = "#8a5a32";
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? "#6e4324" : "#a56b3e";
        ctx.fillRect(0, y, 128, 3);
        ctx.fillStyle = "rgba(40,20,8,0.25)";
        ctx.fillRect(20 + (y % 30), y, 8, 3);
      }
    }),
  plank: () =>
    paint("plank", 128, 64, (ctx) => {
      ctx.fillStyle = "#b08960";
      ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = "#7a5736";
      for (let x = 0; x < 128; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 64);
        ctx.stroke();
      }
    }),
  stone: () =>
    paint("stone", 128, 128, (ctx) => {
      ctx.fillStyle = "#c5c0b4";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = i % 2 ? "#a9a396" : "#ddd6c8";
        ctx.fillRect((i * 37) % 120, (i * 19) % 120, 18, 10);
      }
      ctx.fillStyle = "#7f8f72";
      ctx.fillRect(0, 0, 128, 10);
    }),
  plaster: () =>
    paint("plaster", 64, 64, (ctx) => {
      ctx.fillStyle = "#efe6d6";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(120,90,60,0.08)";
      for (let i = 0; i < 20; i += 1) ctx.fillRect((i * 13) % 64, (i * 9) % 64, 2, 2);
    }),
  sand: () =>
    paint("sand", 64, 64, (ctx) => {
      ctx.fillStyle = "#e6d2a8";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#c9b48a";
      for (let i = 0; i < 30; i += 1) ctx.fillRect((i * 17) % 64, (i * 11) % 64, 2, 1);
    }),
  dirt: () =>
    paint("dirt", 64, 64, (ctx) => {
      ctx.fillStyle = "#6d5136";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#8a6844";
      for (let i = 0; i < 24; i += 1) ctx.fillRect((i * 19) % 64, (i * 7) % 64, 6, 2);
    }),
  grass: () =>
    paint("grass", 64, 64, (ctx) => {
      ctx.fillStyle = "#6f8f52";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#87a864";
      for (let i = 0; i < 30; i += 1) ctx.fillRect((i * 11) % 64, (i * 5) % 64, 2, 4);
    }),
  shingle: () =>
    paint("shingle", 64, 64, (ctx) => {
      ctx.fillStyle = "#5c4034";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#3d291f";
      for (let y = 0; y < 64; y += 10) {
        ctx.strokeRect(0, y, 64, 10);
        ctx.strokeRect(y % 20 === 0 ? 0 : -8, y, 16, 10);
      }
    }),
  plaid: () =>
    paint("plaid", 64, 64, (ctx) => {
      ctx.fillStyle = "#8f2e2a";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#1f3d32";
      for (let i = 0; i < 64; i += 8) {
        ctx.fillRect(i, 0, 2, 64);
        ctx.fillRect(0, i, 64, 2);
      }
      ctx.fillStyle = "#e6d3a1";
      for (let i = 4; i < 64; i += 8) {
        ctx.fillRect(i, 0, 1, 64);
        ctx.fillRect(0, i, 64, 1);
      }
    }),
  knit: () =>
    paint("knit", 64, 64, (ctx) => {
      ctx.fillStyle = "#ead9c2";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#c3ae93";
      for (let y = 4; y < 64; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 64; x += 8) ctx.quadraticCurveTo(x + 4, y + (x % 16 === 0 ? 3 : -3), x + 8, y);
        ctx.stroke();
      }
    }),
  bark: () =>
    paint("bark", 64, 64, (ctx) => {
      ctx.fillStyle = "#5a3b28";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#3a2418";
      for (let x = 4; x < 64; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 2, 64);
        ctx.stroke();
      }
    }),
  sign(label: string): THREE.CanvasTexture {
    return paint(`sign:${label}`, 256, 64, (ctx) => {
      ctx.fillStyle = "#6b3f22";
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = "#e6d3a1";
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 56);
      ctx.fillStyle = "#f4ead4";
      ctx.font = "600 22px Palatino, Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 128, 34);
    });
  },
};

export function matte(color: string, map?: THREE.Texture, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map, roughness: 0.86, metalness: 0.04, ...extra });
}
