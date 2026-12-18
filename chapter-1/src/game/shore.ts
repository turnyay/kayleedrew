import * as T from "three";
import { cabinWorld } from "./cottageLayout";
import { rng } from "./wilds";

// Small wave-rounded limestone chips, with shadows baked into a seamless
// tile. The larger stones are real geometry, positioned on the terrain below.
export function shingleTexture() {
  const canvas = document.createElement("canvas");
  const size = canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const random = rng(9142);
  ctx.fillStyle = "#786f62";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5900; i++) {
    const x = random() * size, y = random() * size;
    const a = 3 + random() * 7, b = a * (0.5 + random() * 0.44);
    const angle = random() * Math.PI;
    const l = 57 + 37 * Math.sqrt(random());
    for (const u of [x, x + (x < size / 2 ? size : -size)])
      for (const v of [y, y + (y < size / 2 ? size : -size)]) {
        if (u < -12 || v < -12 || u > size + 12 || v > size + 12) continue;
        const light = ctx.createLinearGradient(u, v - b, u, v + b);
        light.addColorStop(0, `hsl(47 12% ${l + 6}%)`);
        light.addColorStop(0.64, `hsl(39 9% ${l}%)`);
        light.addColorStop(1, `hsl(30 5% ${l - 25}%)`);
        ctx.beginPath();
        ctx.ellipse(u, v, a, b, angle, 0, Math.PI * 2);
        ctx.strokeStyle = "#473e36";
        ctx.stroke();
        ctx.fillStyle = light;
        ctx.fill();
      }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function dressBruin(group: T.Group, ground: (x: number, z: number) => number) {
  const r = rng(85312);
  const transform = new T.Object3D(), color = new T.Color();
  const stone = new T.IcosahedronGeometry(1);
  const material = new T.MeshLambertMaterial();
  // Cull short stretches independently. Only the damp lower bank has large
  // glacial boulders; the upper edge breaks into smaller white cobbles.
  for (let section = -96; section < 112; section += 16) {
    const count = Math.abs(section) < 48 ? 1650 : 720;
    const rocks = new T.InstancedMesh(stone, material, count);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const along = section + 16 * r();
      const p = cabinWorld(along, 24 + 24 * r());
      const h = ground(p.x, p.z);
      if (h > 2.04 + r() * 0.26 || h < -0.25) continue;
      const size = 0.085 + 0.19 * r() + (h < 1.25 && r() < 0.14 ? 0.52 * r() : 0);
      transform.position.set(p.x, h - 0.035, p.z);
      transform.rotation.set((r() - 0.5) * 0.56, r() * Math.PI, (r() - 0.5) * 0.46);
      transform.scale.set(size, size * (0.35 + 0.35 * r()), size * (0.55 + 0.47 * r()));
      transform.updateMatrix();
      rocks.setMatrixAt(n, transform.matrix);
      color.set(r() < 0.18 ? "#b6ab9e" : "#e6e4dc").multiplyScalar((0.56 + 0.58 * r()) * (h < 0.32 ? 0.62 : 1));
      rocks.setColorAt(n++, color);
    }
    rocks.count = n;
    rocks.name = "Bruin Street limestone";
    rocks.receiveShadow = true;
    group.add(rocks);
  }
}
