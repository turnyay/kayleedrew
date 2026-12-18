import * as T from "three";
import { metres, type GeoCollection } from "./geo";
import { houses } from "./houses";
import { buildStreets } from "./streets";

type Floor = (x: number, z: number) => number;
type V = [number, number, number];
/** Add the village and the blaze posts in the same metre frame as the trails. */
export function buildVillage(group: T.Group, geo: GeoCollection, floor: Floor) {
  buildStreets(group, geo, floor);
  const pos: number[] = [],
    col: number[] = [];
  function face(color: string, a: V, b: V, c: V, d?: V) {
    const tone = new T.Color(color);
    const vertices = d ? [a, b, c, c, d, a] : [a, b, c];
    for (const p of vertices) {
      pos.push(...p);
      col.push(tone.r, tone.g, tone.b);
    }
  }
  for (const { geometry, properties } of geo.features) {
    if (properties.kind !== "trail" || geometry.type !== "LineString" || !properties.name) continue;
    const line = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
    let offset = 8;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.1) continue;
      const dx = (b.x - a.x) / len,
        dz = (b.z - a.z) / len;
      for (; offset < len; offset += 42) {
        const x = a.x + dx * offset - dz * 1.85,
          z = a.z + dz * offset + dx * 1.85,
          y = floor(x, z);
        const at = (u: number, h: number, v: number): V => [x - u * dz + v * dx, y + h, z + u * dx + v * dz];
        for (const sign of [-1, 1]) {
          const t = 0.085 * sign,
            f = 0.09 * sign;
          face("#694938", at(-0.085, -0.2, t), at(0.085, -0.2, t), at(0.085, 1.56, t), at(-0.085, 1.56, t));
          face("#846044", at(t, -0.2, -0.085), at(t, -0.2, 0.085), at(t, 1.56, 0.085), at(t, 1.56, -0.085));
          face(
            properties.name === "Bruce Trail" ? "#fffffa" : "#2876cf",
            at(-0.055, 1.28, f),
            at(0.055, 1.28, f),
            at(0.055, 1.48, f),
            at(-0.055, 1.48, f),
          );
        }
      }
      offset -= len;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return houses(group, geo, floor);
}
