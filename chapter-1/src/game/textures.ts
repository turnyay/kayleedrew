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
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = 1;
  cache.set(key, texture);
  return texture;
}

export const TEX = {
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
    paint("stone", 64, 64, (ctx) => {
      const tones = ["#d9d3c6", "#c3bdb0", "#e7e1d4", "#a9a396", "#8f8b82", "#b7c2a4"];
      ctx.fillStyle = "#cfc8ba";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 48; i += 1) {
        ctx.fillStyle = tones[i % tones.length] ?? "#cfc8ba";
        ctx.fillRect((i * 13) % 60, (i * 9) % 60, 6 + (i % 4), 4 + (i % 3));
      }
      ctx.fillStyle = "#6f7a62";
      for (let i = 0; i < 10; i += 1) ctx.fillRect((i * 17) % 60, (i * 11) % 60, 3, 2);
    }),
  plaster: () =>
    paint("plaster", 128, 128, (ctx) => {
      ctx.fillStyle = "#f3eadc";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 80; i += 1) {
        ctx.fillStyle = i % 3 ? "rgba(140,110,80,0.08)" : "rgba(255,255,255,0.2)";
        ctx.fillRect((i * 17) % 128, (i * 29) % 128, 3, 2);
      }
      ctx.strokeStyle = "rgba(120,90,60,0.12)";
      ctx.strokeRect(2, 2, 124, 124);
    }),
  caprock: () =>
    paint("caprock", 128, 128, (ctx) => {
      ctx.fillStyle = "#d5d0c4";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 70; i += 1) {
        ctx.fillStyle = i % 3 === 0 ? "#c3beb2" : i % 3 === 1 ? "#e6e1d6" : "#b7b1a4";
        ctx.beginPath();
        ctx.ellipse((i * 37) % 120 + 4, (i * 19) % 120 + 4, 8 + (i % 5), 5 + (i % 3), i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(90,80,70,0.28)";
      ctx.beginPath();
      ctx.moveTo(4, 20);
      ctx.lineTo(70, 48);
      ctx.lineTo(120, 36);
      ctx.moveTo(10, 90);
      ctx.lineTo(110, 78);
      ctx.stroke();
    }),
  sand: () =>
    paint("sand", 128, 128, (ctx) => {
      ctx.fillStyle = "#e7d3aa";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 220; i += 1) {
        const shade = i % 4 === 0 ? "#c9b48a" : i % 4 === 1 ? "#f3e6c8" : "#d7c39a";
        ctx.fillStyle = shade;
        ctx.fillRect((i * 19) % 128, (i * 11) % 128, 2, 1);
      }
      ctx.fillStyle = "#b7b1a4";
      for (let i = 0; i < 16; i += 1) ctx.fillRect((i * 37) % 120, (i * 23) % 120, 4, 3);
      ctx.fillStyle = "#f7f1e4";
      for (let i = 0; i < 10; i += 1) ctx.fillRect((i * 41) % 120, (i * 17) % 110, 3, 2);
    }),
  dirt: () =>
    paint("dirt", 64, 64, (ctx) => {
      const tones = ["#6e5134", "#8a6844", "#5a4028", "#a07850", "#7a6248"];
      ctx.fillStyle = "#6a4e32";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 70; i += 1) {
        ctx.fillStyle = tones[i % tones.length] ?? "#6a4e32";
        ctx.fillRect((i * 11) % 62, (i * 7) % 62, 3 + (i % 3), 2);
      }
    }),
  grass: () =>
    paint("grass", 64, 64, (ctx) => {
      const tones = ["#5f8a3e", "#7ea84f", "#3f6a32", "#c6b15a", "#6f9444", "#2f5528"];
      ctx.fillStyle = "#679143";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 90; i += 1) {
        ctx.fillStyle = tones[i % tones.length] ?? "#679143";
        ctx.fillRect((i * 9) % 62, (i * 5) % 62, 2, 3 + (i % 3));
      }
    }),
  blade: () =>
    paint("blade", 32, 64, (ctx) => {
      ctx.clearRect(0, 0, 32, 64);
      ctx.fillStyle = "#6f9148";
      ctx.beginPath();
      ctx.moveTo(16, 62);
      ctx.quadraticCurveTo(30, 28, 18, 2);
      ctx.quadraticCurveTo(8, 30, 16, 62);
      ctx.fill();
      ctx.fillStyle = "#d2c27a";
      ctx.fillRect(15, 6, 2, 12);
    }),
  shingle: () =>
    paint("shingle", 128, 128, (ctx) => {
      ctx.fillStyle = "#5c4034";
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0, row = 0; y < 128; y += 16, row += 1) {
        const shift = row % 2 ? 16 : 0;
        for (let x = -16; x < 128; x += 32) {
          ctx.fillStyle = (x + row) % 3 ? "#6a4a38" : "#4a3228";
          ctx.fillRect(x + shift, y, 30, 14);
          ctx.strokeStyle = "#2c1c14";
          ctx.strokeRect(x + shift, y, 30, 14);
        }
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
  wool: () =>
    paint("wool", 64, 64, (ctx) => {
      ctx.fillStyle = "#c4a574";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "rgba(90,60,30,0.25)";
      for (let y = 0; y < 64; y += 3) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(64, y + 1);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,236,210,0.15)";
      for (let i = 0; i < 20; i += 1) ctx.fillRect((i * 13) % 64, (i * 9) % 64, 2, 2);
    }),
  pineBark: () =>
    paint("pineBark", 64, 128, (ctx) => {
      ctx.fillStyle = "#8d7b6e";
      ctx.fillRect(0, 0, 64, 128);
      ctx.strokeStyle = "#5c4e44";
      ctx.lineWidth = 2;
      for (let y = 4; y < 128; y += 14) {
        ctx.beginPath();
        ctx.moveTo(2, y);
        ctx.lineTo(30, y + 6);
        ctx.lineTo(62, y - 2);
        ctx.stroke();
        ctx.fillStyle = "#6a5b50";
        ctx.fillRect(8, y + 2, 18, 6);
      }
    }),
  cedarBark: () =>
    paint("cedarBark", 64, 128, (ctx) => {
      ctx.fillStyle = "#7a4b36";
      ctx.fillRect(0, 0, 64, 128);
      ctx.strokeStyle = "#4a2c1e";
      for (let x = 3; x < 64; x += 6) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 2, 40, x - 2, 80, x + 1, 128);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(160,90,60,0.35)";
      for (let i = 0; i < 18; i += 1) ctx.fillRect((i * 11) % 60, (i * 19) % 120, 4, 10);
    }),
  pineLeaf: () =>
    paint("pineLeaf", 64, 64, (ctx) => {
      ctx.fillStyle = "#2f6a3e";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#1d4a2c";
      for (let i = 0; i < 28; i += 1) {
        ctx.beginPath();
        ctx.moveTo((i * 9) % 64, (i * 7) % 64);
        ctx.lineTo((i * 9) % 64 + 8, (i * 7) % 64 - 6);
        ctx.stroke();
      }
      ctx.strokeStyle = "#6ea36a";
      for (let i = 0; i < 16; i += 1) {
        ctx.beginPath();
        ctx.moveTo((i * 13) % 64, (i * 5) % 64);
        ctx.lineTo((i * 13) % 64 + 5, (i * 5) % 64 + 4);
        ctx.stroke();
      }
    }),
  cedarLeaf: () =>
    paint("cedarLeaf", 64, 64, (ctx) => {
      ctx.fillStyle = "#1c4634";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#2f6a48";
      for (let i = 0; i < 30; i += 1) ctx.fillRect((i * 11) % 60, (i * 9) % 60, 6, 3);
      ctx.fillStyle = "#8a7044";
      for (let i = 0; i < 10; i += 1) ctx.fillRect((i * 17) % 60, (i * 13) % 60, 3, 2);
    }),
  face: () =>
    paint("face", 128, 128, (ctx) => {
      ctx.fillStyle = "#e7b894";
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#f3d0b4";
      ctx.fillRect(28, 28, 72, 64);
      ctx.fillStyle = "#f7f4ef";
      ctx.beginPath();
      ctx.ellipse(46, 58, 14, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(82, 58, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a2a22";
      ctx.beginPath();
      ctx.ellipse(46, 58, 6, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(82, 58, 6, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a120e";
      ctx.beginPath();
      ctx.arc(46, 58, 3, 0, Math.PI * 2);
      ctx.arc(82, 58, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(49, 55, 2, 2);
      ctx.fillRect(85, 55, 2, 2);
      ctx.strokeStyle = "#6a4030";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(32, 46);
      ctx.quadraticCurveTo(46, 42, 58, 48);
      ctx.moveTo(70, 48);
      ctx.quadraticCurveTo(84, 42, 98, 46);
      ctx.stroke();
      ctx.fillStyle = "rgba(180,100,90,0.28)";
      ctx.beginPath();
      ctx.ellipse(36, 74, 8, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(92, 74, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c48a78";
      ctx.beginPath();
      ctx.moveTo(64, 62);
      ctx.quadraticCurveTo(68, 74, 62, 78);
      ctx.stroke();
      ctx.strokeStyle = "#a85a58";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(52, 92);
      ctx.quadraticCurveTo(64, 100, 76, 92);
      ctx.stroke();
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
      ctx.fillText(label, 256, 68);
    });
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    return texture;
  },
};

export function matte(color: string, map?: THREE.Texture, extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, map, roughness: 0.86, metalness: 0.04, ...extra });
}
