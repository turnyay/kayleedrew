import * as T from "three";
import type { Point } from "../../shared/routes";
import { bounds, bridges, canals, corners, green, plazas, point, rect, streets, type Strip } from "./city";
import { paving } from "./paint";

// Subtract each canal from convex ground patches. Keep the outside slivers
// immediately and carry only the inside polygon through to the next edge.
function subtract(polygon: Point[], cut: Strip) {
  const pieces: Point[][] = [];
  for (const [u, v, half] of [
    [cut.c, cut.s, cut.w / 2], [-cut.c, -cut.s, cut.w / 2],
    [-cut.s, cut.c, cut.d / 2], [cut.s, -cut.c, cut.d / 2],
  ]) {
    const distance = (p: Point) => (p.x - cut.x) * u + (p.z - cut.z) * v - half;
    if (polygon.every(p => distance(p) >= 0)) return [polygon, ...pieces];
    const outside: Point[] = [], inside: Point[] = [];
    let prev = polygon[polygon.length - 1], d = distance(prev);
    for (const p of polygon) {
      const e = distance(p);
      if ((d > 0) !== (e > 0)) {
        const t = d / (d - e), q = point(prev.x + t * (p.x - prev.x), prev.z + t * (p.z - prev.z));
        outside.push(q);
        inside.push(q);
      }
      (e > 0 ? outside : inside).push(p);
      prev = p;
      d = e;
    }
    if (outside.length >= 3) pieces.push(outside);
    polygon = inside;
    if (polygon.length < 3) break;
  }
  return pieces;
}

function patches(group: T.Group, strips: Strip[], texture: Parameters<typeof paving>[0], layer: number, clip = true) {
  const coords: number[] = [], uv: number[] = [];
  for (const r of strips) {
    let faces = [corners(r)];
    if (clip) for (const c of canals) faces = faces.flatMap(face => subtract(face, c));
    for (const poly of faces) for (let i = 2; i < poly.length; i++) {
      for (const p of [poly[0], poly[i], poly[i - 1]]) {
        coords.push(p.x, 0, p.z);
        const x = p.x - r.x, z = p.z - r.z;
        uv.push((x * r.c + z * r.s) / 8, (z * r.c - x * r.s) / (texture === "road" ? r.d : 8) + .5);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({
    map: paving(texture), polygonOffset: true, polygonOffsetUnits: -layer * 2, polygonOffsetFactor: -layer,
  }));
  mesh.renderOrder = layer;
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function surface(group: T.Group) {
  const plane = new T.PlaneGeometry(bounds * 2.3, bounds * 2.3).rotateX(-Math.PI / 2);
  const floor = new T.Mesh(plane, new T.MeshBasicMaterial({ visible: false }));
  group.add(floor);
  patches(group, [rect(0, 0, 4900, 4900)], "stone", 0);
  patches(group, green, "grass", 1);
  patches(group, streets, "road", 2);
  patches(group, plazas, "stone", 3);
  patches(group, bridges, "wood", 4, false);

  const clock = { value: 0 }, daylight = { value: 1 };
  const canal = new T.MeshPhongMaterial({ color: 0x438892, specular: 0xbddacd, shininess: 60 });
  canal.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.uniforms.daylight = daylight;
    shader.vertexShader = `varying vec2 quay;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nquay = position.xz;");
    shader.fragmentShader = `varying vec2 quay; uniform float clock, daylight;\n${shader.fragmentShader}`
      .replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        vec2 p = quay;
        float r = sin(p.x * 4.0 + p.y * 9.0 + sin(p.y*3.0-clock)*2. + clock * 1.7)
          + 0.6 * cos(p.y * 17.0 + p.x * 3.0 - clock * 2.2)
          + 0.4 * sin(p.x * 31. + p.y * 8. + clock * 2.9);
        vec3 ripple = normalize(vec3(r * 0.084,1.,sin(r + p.x*5.+clock) * 0.11));
        normal = normalize(mat3(viewMatrix) * ripple);
        float shade = pow(1. - max(dot(normal, normalize(vViewPosition)),0.), 3.);
        diffuseColor.rgb *= 0.55 + r * 0.105;
        totalEmissiveRadiance += mix(vec3(.025,.043,.072),vec3(.34,.52,.65),daylight) * shade;
        totalEmissiveRadiance += vec3(.95,.57,.21) * pow(max(0.,cos(p.x*.57+r*.23)*cos(p.y*.25+r*.4)),22.) * (1.-daylight);
      `);
  };
  const water = new T.Mesh(plane, canal);
  water.position.y = -1.12;
  water.receiveShadow = true;
  group.add(water);
  return { floor, clock, daylight };
}
