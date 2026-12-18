import * as T from "three";

const tau = Math.PI * 2;
const { sin, cos } = Math;
type Point = [number, number, number];
export const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Bake each population into one draw, including per-vertex light variation.
// Triangles are double sided, so we can build from either bank of a ridge.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  vertex(p: Point, c: T.Color, u: number, v: number) {
    this.positions.push(...p);
    this.colors.push(c.r, c.g, c.b);
    this.uv.push(u, v);
  }
  quad(a: Point, b: Point, c: Point, d: Point, low: T.Color, high = low) {
    this.vertex(a, low, 0, 0);
    this.vertex(b, low, 1, 0);
    this.vertex(c, high, 1, 1);
    this.vertex(c, high, 1, 1);
    this.vertex(d, high, 0, 1);
    this.vertex(a, low, 0, 0);
  }
  rod(a: Point, b: Point, bottom: number, top: number, color: T.Color, n = 6) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const frame = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
    const pt = (p: Point, r: number, i: number): Point => {
      const angle = (i * tau) / n;
      const v = new T.Vector3(cos(angle) * r, 0, sin(angle) * r).applyQuaternion(frame);
      return [p[0] + v.x, p[1] + v.y, p[2] + v.z];
    };
    for (let i = 0; i < n; i++)
      this.quad(
        pt(a, bottom, i),
        pt(a, bottom, i + 1),
        pt(b, top, i + 1),
        pt(b, top, i),
        color.clone().multiplyScalar(0.65 + 0.3 * cos(i * 4)),
        color,
      );
  }
  add(group: T.Group, map?: T.Texture, cast = true, wind?: { value: number }, tree = false) {
    if (!this.positions.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      map: map ?? null,
      alphaTest: map ? 0.41 : 0,
    });
    if (map && !tree) {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          float grain=dot(texture2D(map,vMapUv).rgb,vec3(.35,.48,.17));
          diffuseColor.rgb *= grain*4.;
        `,
        );
      };
    }
    if (wind || tree) {
      mat.customProgramCacheKey = () => `wild-${tree}-${!!wind}`;
      mat.onBeforeCompile = (shader) => {
        if (tree) {
          // Fade nearby trunks and boughs between Kaylee and the follow camera.
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            `
            #include <clipping_planes_fragment>
            float keep = smoothstep(1.5,3.9,vViewPosition.z);
            if (keep < fract(dot(gl_FragCoord.xy,vec2(.75488,.56984)))) discard;
          `,
          );
        }
        if (!wind) return;
        shader.uniforms.breeze = wind;
        shader.vertexShader =
          "uniform float breeze;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `
          #include <begin_vertex>
          float flutter = sin(position.z*.9+position.x*.74+breeze*1.55);
          transformed.x += uv.y * (.055*flutter + .022*sin(breeze*3.1+position.x*3.8));
          transformed.z += uv.y * .027*flutter;
        `,
          );
      };
    }
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

// Hand-drawn needle sprays, reused on the folded faces of every bough.
let needles: T.CanvasTexture | undefined;
function spray() {
  if (needles) return needles;
  const r = rng(158);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#bbbbad";
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.lineTo(62, 77);
  ctx.lineTo(44, 96);
  ctx.lineTo(34, 77);
  ctx.fill();
  for (let i = 0; i < 32; i++) {
    const y = 8 + i * 2.7,
      side = i % 2 ? 1 : -1;
    const span = (10 + Math.sin((y / 98) * Math.PI * 0.7) * 34) * (0.64 + r() * 0.36);
    for (let j = 0; j < 10; j++) {
      const t = j / 10;
      const x = 48 + side * t * span,
        py = y - t * 18;
      ctx.fillStyle = `hsl(65 14% ${55 + r() * 28 + t * 17}%)`;
      ctx.beginPath();
      ctx.moveTo(x, py + 6);
      ctx.lineTo(x + side * 8, py - 7 - r() * 7);
      ctx.lineTo(x + side * 3, py + 3);
      ctx.fill();
    }
  }
  needles = new T.CanvasTexture(canvas);
  needles.colorSpace = T.SRGBColorSpace;
  needles.magFilter = T.NearestFilter;
  return needles;
}

let leafMap: T.CanvasTexture | undefined;
function leafCluster() {
  if (leafMap) return leafMap;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!, r = rng(3523);
  // Overlapping leaflets with a broken silhouette and a sunlit upper edge.
  for (let i = 0; i < 560; i++) {
    const a = r() * tau, radius = 57 * Math.pow(r(), 0.63);
    const x = 64 + radius * cos(a), y = 64 + radius * sin(a);
    ctx.fillStyle = `hsl(66 12% ${42 + r() * 42 + (64 - y) * 0.24}%)`;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + 4 * r(), 2 + r() * 2, a + r() * 2, 0, tau);
    ctx.fill();
  }
  leafMap = new T.CanvasTexture(canvas);
  leafMap.colorSpace = T.SRGBColorSpace;
  return leafMap;
}

export class Wilds {
  private wood = new Batch();
  private foliage = new Batch();
  private leaves = new Batch();
  private grass = new Batch();
  private stone = new Batch();
  private random = rng(599);
  private surface: T.Texture;
  constructor(surface: T.Texture) {
    this.surface = surface;
  }
  finish(group: T.Group, time: { value: number }) {
    this.wood.add(group, undefined, true, undefined, true);
    this.stone.add(group, this.surface);
    this.foliage.add(group, spray(), true, time, true);
    if (this.leaves.positions.length) this.leaves.add(group, leafCluster(), true, time, true);
    this.grass.add(group, undefined, false, time);
  }

  private cluster(x: number, y: number, z: number, size: number, color: T.Color) {
    const shadow = color.clone().multiplyScalar(0.46);
    for (let i = 0; i < 3; i++) {
      const angle = i * tau / 3 + 0.2;
      const point = (u: number, v: number): Point => [
        x + size * (u * cos(angle) + v * sin(angle) * 0.44),
        y + size * v * 0.82,
        z + size * (u * sin(angle) - v * cos(angle) * 0.44),
      ];
      this.leaves.quad(point(-1,-1), point(1,-1), point(1,1), point(-1,1), shadow, color);
    }
  }

  hedge(x: number, y: number, z: number) {
    this.cluster(x, y + 0.24, z, 0.85, new T.Color("#96a849").multiplyScalar(0.75 + this.random() * 0.5));
  }

  maple(x: number, y: number, z: number, size: number) {
    const r = this.random, bark = new T.Color("#665447");
    const fork: Point = [x + 0.19 * size, y + 2.65 * size, z];
    this.wood.rod([x, y - 0.3, z], fork, 0.28 * size, 0.17 * size, bark, 8);
    const green = new T.Color("#64823a").lerp(new T.Color("#b7bd4f"), r() * 0.57);
    for (let j = 0; j < 10; j++) {
      const angle = j * 2.4, radius = size * (2.72 - j * 0.25);
      const tip: Point = [x + radius * cos(angle), y + size * (4.3 + j * 0.36), z + radius * sin(angle)];
      this.wood.rod(fork, tip, 0.106 * size, 0.035 * size, bark, 5);
      for (let k = 0; k < 8; k++) {
        const shift = () => (r() - 0.5) * 2.32 * size;
        this.cluster(tip[0] + shift(), tip[1] + shift(), tip[2] + shift(),
          (1 + r() * 0.83) * size, green.clone().multiplyScalar(0.7 + r() * 0.7 + j * 0.042));
      }
    }
  }

  tree(x: number, y: number, z: number, s: number, cedar: boolean) {
    const r = this.random,
      bark = new T.Color(cedar ? "#92674c" : "#825941");
    const height = (cedar ? 3.8 : 6.5) * s * (0.9 + r() * 0.24);
    const bend = (cedar ? 0.72 : 0.12) * s * (x < 0 ? -1 : 1);
    const axis = (t: number): Point => [x + bend * t * t, y + t * height, z + 0.18 * s * sin(t * 4)];
    this.wood.rod([x, y - 0.35 * s, z], axis(0.42), 0.24 * s, 0.14 * s, bark, 8);
    this.wood.rod(axis(0.42), axis(1), 0.15 * s, 0.018 * s, bark, 7);
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05;
      this.wood.rod(axis(0.095), [x + cos(a) * s * 0.79, y - 0.16 * s, z + sin(a) * s * 0.79], 0.15 * s, 0.042 * s, bark, 4);
    }
    const green = new T.Color(cedar ? "#658d53" : "#548358").multiplyScalar(0.9 + r() * 0.58);
    const sunlit = new T.Color(cedar ? "#aab755" : "#8fa95c");
    const count = cedar ? 39 : 64;
    for (let j = 0; j < count; j++) {
      const t = j / count,
        f = 0.29 + 0.71 * t,
        a = j * 2.4 + r() * 0.6;
      const [bx, by, bz] = axis(f);
      const length = (0.42 + 1.54 * (1 - t) ** 0.62) * s * (0.67 + r() * 0.46) * (cedar ? 0.78 : 1);
      const dx = cos(a) * length,
        dz = sin(a) * length;
      const lift = length * (cedar ? 0.32 : -0.23) + s * (r() - 0.42) * 0.57;
      const tip: Point = [bx + dx, by + lift, bz + dz];
      if (j % 3 === 0) this.wood.rod([bx, by, bz], tip, 0.054 * s, 0.009 * s, bark, 3);
      const at = (v: number, side: number): Point => [
        bx + dx * v + dz * side,
        by + lift * v + 0.16 * length * sin(v * Math.PI) - Math.abs(side) * length * 0.73,
        bz + dz * v - dx * side,
      ];
      const deep = green.clone().multiplyScalar(0.61 + t * 0.6);
      const pale = green
        .clone()
        .lerp(sunlit, 0.15 + 0.56 * t)
        .multiplyScalar(0.79 + r() * 0.5);
      this.foliage.quad(at(-0.08, -0.46), at(-0.08, 0.46), at(1.12, 0.27), at(1.12, -0.27), deep, pale);
      this.foliage.quad(
        at(0.12, -0.09),
        at(0.12, 0.09),
        [tip[0], tip[1] + 0.18 * s, tip[2]],
        [tip[0], tip[1] - 0.32 * s, tip[2]],
        deep,
        pale,
      );
    }
    return height;
  }

  meadow(count: number, area: number[], height: (x: number, z: number) => number, clear: (x: number, z: number) => boolean) {
    const [left, right, near, far] = area,
      r = this.random;
    const low = new T.Color("#394826");
    for (let i = 0; i < count; i++) {
      const cx = left + r() * (right - left),
        cz = near + r() * (far - near);
      if (clear(cx, cz)) continue;
      const light = 0.5 + 0.22 * sin(cx * 1.25 + cos(cz)) + 0.18 * sin(cz * 0.64) + 0.1 * r();
      const h = (0.14 + r() * 0.27) * (0.55 + light);
      const tips = new T.Color("#83a23f").lerp(new T.Color("#e7c86b"), light).multiplyScalar(0.74 + r() * 0.45);
      for (let j = 0; j < 8; j++) {
        const x = cx + r() * 0.55 - 0.275,
          z = cz + r() * 0.55 - 0.275,
          y = height(x, z) - 0.038;
        const angle = j * 2.4,
          dx = cos(angle) * 0.026,
          dz = sin(angle) * 0.026;
        const lean = 0.14 * r(),
          top = y + h * (0.57 + r() * 0.78);
        this.grass.vertex([x - dx, y, z - dz], low, 0, 0);
        this.grass.vertex([x + dx, y, z + dz], low, 1, 0);
        this.grass.vertex([x + lean - dz * 3, top, z + dx * 3], tips, 0.5, 1);
      }
    }
  }

  // Broken beds of dolostone. Shared cross-sections leave deep recessed seams.
  rock(x: number, y: number, z: number, rx: number, h: number, rz: number, moss = true) {
    const r = this.random,
      n = 9;
    const ring: Point[] = [];
    for (let i = 0; i < n; i++) {
      const a = (tau * (i + r() * 0.42)) / n;
      ring.push([cos(a) * rx * (0.81 + r() * 0.25), (r() - 0.5) * 0.14 * h, sin(a) * rz * (0.82 + r() * 0.27)]);
    }
    const at = (i: number, t: number, w: number): Point => {
      const [a, b, c] = ring[i % n];
      return [x + a * w, y + h * t + b, z + c * w];
    };
    const bands = [
      [0, 0.79],
      [0.32, 1],
      [0.38, 0.92],
      [0.41, 1.01],
      [0.83, 0.925],
      [1, 0.72],
    ];
    const limestone = new T.Color("#d3c5b1").multiplyScalar(0.76 + 0.4 * r());
    for (let i = 0; i < n; i++) {
      const tone = limestone.clone().multiplyScalar(0.77 + r() * 0.32);
      for (let j = 1; j < bands.length; j++) {
        const [l, w] = bands[j - 1],
          [u, v] = bands[j];
        const low = tone.clone().multiplyScalar([0, 0.34, 0.82, 0.43, 0.78, 1][j]);
        this.stone.quad(at(i, l, w), at(i + 1, l, w), at(i + 1, u, v), at(i, u, v), low, tone);
      }
      const cap = moss ? new T.Color("#869351").multiplyScalar(0.77 + r() * 0.36) : tone;
      this.stone.vertex(at(i, 1, 0.72), cap, 0, 0);
      this.stone.vertex(at(i + 1, 1, 0.72), cap, 1, 0);
      this.stone.vertex([x, y + h * 1.04, z], cap, 0.5, 1);
    }
  }
}
