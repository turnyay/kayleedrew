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
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

export const TEX = {
  glow: () =>
    paint("glow", 64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }),
  alpineStripe: () =>
    paint("alpineStripe", 16, 256, (ctx) => {
      ctx.fillStyle = "#f7f3ea";
      ctx.fillRect(0, 0, 16, 256);
      ctx.fillStyle = "#c22b3c";
      for (let y = 0; y < 256; y += 48) ctx.fillRect(0, y, 16, 20);
      ctx.fillStyle = "#1f2f57";
      for (let y = 28; y < 256; y += 48) ctx.fillRect(0, y, 16, 6);
    }),
  tartan: () =>
    paint("tartan", 64, 64, (ctx) => {
      ctx.fillStyle = "#1e3358";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(38,92,64,0.85)";
      for (let i = 0; i < 64; i += 16) {
        ctx.fillRect(i, 0, 7, 64);
        ctx.fillRect(0, i, 64, 7);
      }
      ctx.fillStyle = "#d9b44a";
      for (let i = 11; i < 64; i += 16) {
        ctx.fillRect(i, 0, 1, 64);
        ctx.fillRect(0, i, 64, 1);
      }
    }),
  wood: () =>
    paint("wood", 256, 256, (ctx) => {
      ctx.fillStyle = "#8d5b34";
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 32) {
        const tone = x % 64 === 0 ? "#6e4322" : x % 64 === 32 ? "#a56b3c" : "#7a4e2a";
        ctx.fillStyle = tone;
        ctx.fillRect(x, 0, 30, 256);
        ctx.strokeStyle = "rgba(40,18,8,0.35)";
        ctx.strokeRect(x, 0, 30, 256);
        ctx.strokeStyle = "rgba(255,220,170,0.08)";
        for (let y = 8; y < 256; y += 14) {
          ctx.beginPath();
          ctx.moveTo(x + 4, y);
          ctx.bezierCurveTo(x + 10, y + 6, x + 18, y - 4, x + 26, y + 2);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(30,14,6,0.35)";
        ctx.beginPath();
        ctx.ellipse(x + 16, 40 + (x % 50), 3, 8, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  plank: () =>
    paint("plank", 256, 128, (ctx) => {
      const tones = ["#c4a27a", "#a8845c", "#d2b48a", "#8d6846", "#b8956c"];
      for (let x = 0, i = 0; x < 256; x += 32, i += 1) {
        ctx.fillStyle = tones[i % tones.length] ?? "#b08960";
        ctx.fillRect(x, 0, 30, 128);
        ctx.fillStyle = "rgba(60,36,18,0.45)";
        ctx.fillRect(x + 30, 0, 2, 128);
        ctx.strokeStyle = "rgba(80,48,24,0.25)";
        for (let y = 6; y < 128; y += 9) {
          ctx.beginPath();
          ctx.moveTo(x + 3, y);
          ctx.lineTo(x + 26, y + ((i + y) % 5) - 2);
          ctx.stroke();
        }
        ctx.fillStyle = "#5c4030";
        ctx.fillRect(x + 8, 18, 2, 2);
        ctx.fillRect(x + 20, 96, 2, 2);
      }
    }),
  stone: () =>
    paint("stone", 128, 128, (ctx) => {
      ctx.fillStyle = "#c9c2b2";
      ctx.fillRect(0, 0, 128, 128);
      const blobs = ["#b7b1a2", "#ddd6c8", "#a39c8e", "#e7e1d4", "#8f9784", "#d2c6b0"];
      for (let i = 0; i < 36; i += 1) {
        const x = (i * 47) % 128;
        const y = (i * 29) % 128;
        const r = 10 + (i % 5) * 4;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, blobs[i % blobs.length] ?? "#c9c2b2");
        g.addColorStop(1, "rgba(201,194,178,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  plaid: () =>
    paint("plaid", 64, 64, (ctx) => {
      ctx.fillStyle = "#8f2e2a";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#1f3d32";
      for (let i = 0; i < 64; i += 8) {
        ctx.fillRect(i, 0, 3, 64);
        ctx.fillRect(0, i, 64, 3);
      }
      ctx.fillStyle = "#e6d3a1";
      for (let i = 4; i < 64; i += 8) {
        ctx.fillRect(i, 0, 1, 64);
        ctx.fillRect(0, i, 64, 1);
      }
    }),
  knit: () =>
    paint("knit", 64, 64, (ctx) => {
      ctx.fillStyle = "#ead7c0";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#c3ae93";
      ctx.lineWidth = 1;
      for (let y = 4; y < 64; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 64; x += 8) ctx.quadraticCurveTo(x + 4, y + (x % 16 === 0 ? 3 : -3), x + 8, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "#f7efe4";
      for (let y = 8; y < 64; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 64; x += 8) ctx.quadraticCurveTo(x + 4, y + (x % 16 === 0 ? -2 : 2), x + 8, y);
        ctx.stroke();
      }
    }),
  sign(label: string): THREE.CanvasTexture {
    const texture = paint(`sign:${label}`, 512, 128, (ctx) => {
      ctx.fillStyle = "#6b3f22";
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = "#8a5a32";
      for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 512, 2);
      ctx.strokeStyle = "#e6d3a1";
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = "#f4ead4";
      ctx.font = "600 48px Palatino, Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 256, 68, 470);
    });
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    return texture;
  },
};

export function matte(color: string, map?: THREE.Texture, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map: map ?? null, roughness: 0.86, metalness: 0.04, ...extra });
}
