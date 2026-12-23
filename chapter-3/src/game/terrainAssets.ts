import * as THREE from "three";

const TAU = Math.PI * 2, mix = THREE.MathUtils.lerp;
const V = THREE.Vector3;
type Vertex = THREE.Vector3;

export function random(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
}

function hash(x: number, z: number) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = THREE.MathUtils.smoothstep(x - i, 0, 1), v = THREE.MathUtils.smoothstep(z - j, 0, 1);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// Only foliage, petals and stone take the per-instance wash. A single draw
// still gives every tree oak-brown bark, and every wildflower a green stem.
export function plantMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <color_vertex>", `
      #include <color_vertex>
      vColor.rgb = mix(color.rgb, vColor.rgb, uv.x);
    `);
  };
  return material;
}

class Paint {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private uv: number[] = [];
  private tint = new THREE.Color();
  wash = false;

  face(a: Vertex, b: Vertex, c: Vertex, color: number) {
    this.xyz.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const { r, g, b: blue } = this.tint.setHex(color);
    for (let k = 0; k < 3; k++) {
      this.rgb.push(r, g, blue);
      this.uv.push(this.wash ? 1 : 0, 0);
    }
  }

  band(lower: Vertex[], upper: Vertex[], color: number) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      this.face(lower[i], upper[i], lower[j], color);
      this.face(lower[j], upper[i], upper[j], color);
    }
  }

  cap(edge: Vertex[], tip: Vertex, color: number, underside = false) {
    edge.forEach((v, i) => {
      const next = edge[(i + 1) % edge.length];
      if (underside) this.face(v, next, tip, color);
      else this.face(v, tip, next, color);
    });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

function ring(n: number, x: number, y: number, z: number, radius: number, phase = 0) {
  return Array.from({ length: n }, (_, i) => {
    const angle = i * TAU / n + phase;
    return new V(x + radius * Math.cos(angle), y, z + radius * Math.sin(angle));
  });
}

// The same crooked bole and crown profile persist down to the last LOD.
export function broadleaf(level: 0 | 1 | 2) {
  const form = new Paint(), rand = random(542);
  const n = level === 0 ? 7 : 3;
  const base = ring(n, 0, -0.08, 0, 0.125);
  const fork = ring(n, -0.043, 0.32, 0, 0.082);
  const stem = ring(n, 0.04, 0.65, 0, 0.045);
  if (level === 0) {
    form.band(base, fork, 0x694333);
    form.band(fork, stem, 0x764836);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4;
      const start = ring(4, -0.035, 0.24 + i * 0.034, 0, 0.068);
      const end = ring(4, Math.cos(a) * 0.6, 0.52 + i * 0.023, Math.sin(a) * 0.6, 0.039);
      form.band(start, end, 0x77513b);
    }
  } else form.band(base, stem, 0x654335);

  form.wash = true;
  function crown(x: number, y: number, z: number, w: number, h: number, sides: number) {
    const phase = rand() * TAU;
    const hem = ring(sides, x, y - h * 0.34, z, w, phase);
    const cap = ring(sides, x, y + h * 0.51, z, w * 0.79, phase + 0.33);
    for (const p of [...hem, ...cap]) {
      p.x += w * (rand() - 0.5) * 0.21;
      p.y += h * (rand() - 0.5) * 0.37;
      p.z += w * (rand() - 0.5) * 0.21;
    }
    form.cap(hem, new V(x, y - h, z), 0x998695, true);
    form.band(hem, cap, 0xe4d7cc);
    form.cap(cap, new V(x - w * 0.11, y + h, z), 0xfff8e6);
  }
  if (level === 0) {
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4;
      crown(Math.cos(a) * 0.53, 0.55 + i * 0.042, Math.sin(a) * 0.53, 0.51, 0.191, 7);
    }
    crown(-0.08, 0.75, -0.08, 0.77, 0.25, 8);
  } else if (level === 1) {
    crown(0, 0.68, 0, 1, 0.32, 8);
  } else {
    const belt = ring(5, 0, 0.64, 0, 1.04);
    form.cap(belt, new V(0, 0.34, 0), 0xb6a49f, true);
    form.cap(belt, new V(0, 1, 0), 0xf5ebd6);
  }
  return form.geometry();
}

export function crag() {
  const form = new Paint(), rand = random(827);
  const base = ring(7, 0, -0.65, 0, 1);
  const rim = ring(7, 0, 0.55, 0, 0.92);
  for (const p of rim) {
    p.y += 0.27 * p.x + 0.24 * rand();
    p.z *= 0.78;
  }
  const cap = rim.map(p => new V(p.x * 0.73, p.y + 0.18, p.z * 0.76));
  form.wash = true;
  form.band(base, rim, 0x746861);
  form.band(rim, cap, 0xa39883);
  form.cap(cap, new V(0.23, 1.04, 0), 0x888c55);
  return form.geometry();
}

function blades(form: Paint, n: number, high: boolean) {
  const rand = random(915);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, x = Math.cos(a), z = Math.sin(a);
    const r = 0.37 * rand(), w = high ? 0.049 : 0.08;
    const lean = r + 0.09 + rand() * (high ? 0.18 : 0.42);
    form.face(new V(x * r - w * z, -0.19, z * r + w * x),
      new V(x * r + w * z, -0.19, z * r - w * x),
      new V(x * lean, 0.24 + (high ? 0.74 : 0.42) * rand(), z * lean),
      [0x8d9d39, 0x617e33, 0xc6ae4e, 0x758839][i % 4]);
  }
}

export function meadow() {
  const form = new Paint();
  blades(form, 9, false);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.31, z = i === 1 ? 0.18 : -0.12, y = [0.66, 0.91, 0.76][i];
    const centre = new V(x, y, z);
    form.face(new V(x * 0.71 - 0.042, -0.12, z), new V(x * 0.71 + 0.042, -0.12, z), centre, 0x4b742b);
    const petal = ring(10, x, y + 0.048, z, 0.155, i);
    petal.forEach((p, k) => {
      if (k % 2) p.lerp(centre, 0.46);
      p.y += (p.x - x) * 0.37;
    });
    form.wash = true;
    form.cap(petal, centre, 0xffffff);
    form.wash = false;
    form.cap(ring(5, x, y + 0.022, z, 0.054), new V(x, y + 0.067, z), 0xe59a27);
  }
  return form.geometry();
}

export function rushes() {
  const form = new Paint();
  blades(form, 22, true);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.19, z = i === 1 ? 0.12 : -0.13, y = 0.61 + i * 0.111;
    form.band(ring(3, x, -0.06, z, 0.016), ring(3, x, y, z, 0.01), 0x8b8727);
    const top = ring(5, x, y + 0.155, z, 0.027);
    form.band(ring(5, x, y, z, 0.031), top, 0x7a3e22);
    form.cap(top, new V(x, y + 0.177, z), 0xbb823a);
  }
  return form.geometry();
}

// Two successive ridges, lower on the opposite lakeshore. Follow the square
// playable field at the foot, then round out the skyline as the hills rise.
export function downs(far: boolean, bounds: number, ground: (x: number, z: number) => number) {
  const form = new Paint(), slices = 384, rows = far ? 7 : 12;
  let prev: Vertex[] = [];
  for (let j = far ? 0 : -1; j <= rows; j++) {
    const t = Math.max(j, 0) / rows;
    const row: Vertex[] = [];
    for (let i = 0; i < slices; i++) {
      const angle = i * TAU / slices + (far ? 0.18 : 0);
      const x = Math.cos(angle), z = Math.sin(angle);
      const extent = Math.max(Math.abs(x), z > 0 ? z * 0.71 : -z);
      // Tuck the first row beneath the map, then rise above its outer
      // edge before the field tiles end, including across the water.
      if (j < 0) {
        const foot = (bounds + 28) / extent;
        row.push(new V(x * foot, ground(x * foot, z * foot) - 6, z * foot));
        continue;
      }
      const spur = noise(x * 11 + t, z * 11 - t);
      const ridge = 0.74 * noise(x * 6, z * 6) + 0.26 * noise(x * 25, z * 25);
      const edge = (bounds + 100) / extent;
      const radius = mix(far ? 1270 : edge, (far ? 1660 : 1280) + 115 * spur, t);
      const base = far ? 5 : ground(x * edge, z * edge) + 8;
      const top = (far ? 242 + 286 * ridge : 96 + 197 * ridge) - z * (far ? 100 : 84);
      const y = mix(base, Math.max(base + 20, top), t) + 47 * (spur - 0.5) * Math.sin(Math.PI * t);
      row.push(new V(radius * x, y, radius * z));
    }
    if (prev.length) {
      for (let i = 0; i < slices; i++) {
        const k = (i + 1) % slices, p = row[i];
        const patch = noise(p.x / 109, p.z / 101) + 0.21 * t;
        const tint = far ? (patch > 0.74 ? 0x738693 : 0x65788c)
          : patch < 0.39 ? 0x526d54 : patch < 0.62 ? 0x72804c : patch < 0.84 ? 0xa18d54 : 0x977654;
        form.face(prev[i], prev[k], row[i], tint);
        form.face(row[i], prev[k], row[k], tint);
      }
    }
    prev = row;
  }
  const hills = new THREE.Mesh(form.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  hills.name = far ? "Blue fells" : "Bramblewick downs";
  return hills;
}
