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
    paint("dirt", 128, 128, (ctx) => {
      ctx.fillStyle = "#8a6844";
      ctx.fillRect(0, 0, 128, 128);
      const tones = ["#6a4a2e", "#a07850", "#5c3e28", "#c4a06a", "#7a5a3c", "#4e3422"];
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 41) % 128;
        const y = (i * 23) % 128;
        const r = 8 + (i % 6) * 3;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, tones[i % tones.length] ?? "#8a6844");
        g.addColorStop(1, "rgba(138,104,68,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  grass: () =>
    paint("grass", 128, 128, (ctx) => {
      ctx.fillStyle = "#7eae46";
      ctx.fillRect(0, 0, 128, 128);
      const tones = ["rgba(150,196,78,0.85)", "rgba(92,150,52,0.8)", "rgba(214,196,96,0.7)", "rgba(70,120,42,0.75)", "rgba(176,186,74,0.7)"];
      for (let i = 0; i < 22; i += 1) {
        const x = (i * 41) % 128;
        const y = (i * 27) % 128;
        const r = 22 + (i % 3) * 8;
        const g = ctx.createRadialGradient(x, y, 4, x, y, r);
        g.addColorStop(0, tones[i % tones.length] ?? "rgba(126,174,70,0.5)");
        g.addColorStop(1, "rgba(126,174,70,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  blade: () => {
    const texture = paint("blade", 64, 96, (ctx) => {
      ctx.clearRect(0, 0, 64, 96);
      const blades: [number, number, string][] = [
        [32, 10, "#f3f6df"],
        [24, 18, "#e7efd0"],
        [40, 16, "#f7f3d2"],
        [18, 28, "#e4ecd0"],
        [46, 26, "#f4f0c8"],
        [30, 8, "#fff8d8"],
        [36, 22, "#eef3d4"],
      ];
      for (const [tipX, tipY, color] of blades) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(32, 94);
        ctx.quadraticCurveTo(tipX - 6, 50, tipX, tipY);
        ctx.quadraticCurveTo(tipX + 5, 52, 32, 94);
        ctx.fill();
      }
    });
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  },
  flower: () => {
    const texture = paint("flower", 64, 64, (ctx) => {
      ctx.clearRect(0, 0, 64, 64);
      ctx.strokeStyle = "#dfe8c4";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(32, 62);
      ctx.quadraticCurveTo(34, 40, 32, 28);
      ctx.stroke();
      ctx.fillStyle = "#fff4c4";
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(32 + Math.cos(a) * 8, 24 + Math.sin(a) * 8, 6, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#e2b13a";
      ctx.beginPath();
      ctx.arc(32, 24, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  },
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
      ctx.fillStyle = "#e4efb8";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(70,110,40,0.28)";
      ctx.beginPath();
      ctx.ellipse(20, 42, 18, 12, 0.4, 0, Math.PI * 2);
      ctx.ellipse(46, 18, 14, 9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,250,210,0.45)";
      ctx.beginPath();
      ctx.ellipse(40, 12, 12, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }),
  cedarLeaf: () =>
    paint("cedarLeaf", 64, 64, (ctx) => {
      const g = ctx.createLinearGradient(0, 64, 0, 0);
      g.addColorStop(0, "#1a4030");
      g.addColorStop(0.55, "#2f6a48");
      g.addColorStop(1, "#8aaa62");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "rgba(80,50,30,0.25)";
      ctx.beginPath();
      ctx.ellipse(30, 36, 18, 8, 0.2, 0, Math.PI * 2);
      ctx.fill();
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
