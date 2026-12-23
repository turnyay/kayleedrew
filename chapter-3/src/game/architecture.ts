import * as THREE from "three";
import type { Landscape } from "./landscape";
import { matte, TEX } from "./textures";

export type Finish = string | THREE.MeshStandardMaterial;

// Staggered courses with a sunlit lip. Tint the same relief for clay, slate and brick.
export function courses() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const pen = tile.getContext("2d")!;
  pen.fillStyle = "#67564b";
  pen.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 4; i++) {
      const x = i * 64 + (j % 2) * 32;
      const y = j * 32;
      const value = 185 + ((i * 13 + j * 31 + 50) % 65);
      pen.fillStyle = `rgb(${value},${value},${value})`;
      pen.fillRect(x, y, 62, 30);
      pen.fillStyle = "rgba(255,246,213,.42)";
      pen.fillRect(x, y, 62, 2);
      pen.fillStyle = "rgba(67,40,26,.23)";
      pen.fillRect(x, y + 26, 62, 4);
    }
  }
  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function surface(tint: string, source: THREE.Texture, u: number, v: number) {
  const map = source.clone();
  map.repeat.set(u, v);
  return matte(tint, map);
}

// Work in local coordinates (including rotated walls and stands). Only the batches
// survive construction; each location can be culled independently of the others.
export function architecture(land: Landscape) {
  const group = new THREE.Group();
  const cube = new THREE.BoxGeometry();
  const sphere = new THREE.SphereGeometry(0.5, 10, 6);
  const foliage = new THREE.DodecahedronGeometry(0.5);
  const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  const taper = new THREE.CylinderGeometry(0.34, 0.5, 1, 12);
  const cone = new THREE.ConeGeometry(0.5, 1, 12);
  const spire = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
  const ring = new THREE.TorusGeometry(0.46, 0.04, 6, 32);
  const plane = new THREE.PlaneGeometry();
  const pediment = new THREE.Shape();
  pediment.moveTo(-0.5, -0.5);
  pediment.lineTo(0.5, -0.5);
  pediment.lineTo(0, 0.5);
  pediment.closePath();
  const triangle = new THREE.ExtrudeGeometry(pediment, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  const paint = matte("#ffffff");
  const colors = new Map<string, THREE.Color>();
  const signs = new Map<string, THREE.MeshStandardMaterial>();
  const batches = new Map<string, {
    shape: THREE.BufferGeometry;
    material: THREE.MeshStandardMaterial;
    parts: { node: THREE.Object3D; tint: string }[];
  }>();
  const origin = new THREE.Vector3();
  let frame = new THREE.Group();

  function site(name: string, at: { x: number; y: number; z: number }, draw: () => void) {
    origin.set(at.x, at.y, at.z);
    draw();
    frame.updateMatrixWorld();
    const model = new THREE.Group();
    model.name = name;
    model.position.copy(origin);
    for (const { shape, material, parts } of batches.values()) {
      const mesh = new THREE.InstancedMesh(shape, material, parts.length);
      parts.forEach(({ node, tint }, i) => {
        mesh.setMatrixAt(i, node.matrixWorld);
        if (material === paint) {
          if (!colors.has(tint)) colors.set(tint, new THREE.Color(tint));
          mesh.setColorAt(i, colors.get(tint)!);
        }
      });
      mesh.castShadow = !material.transparent && shape !== plane;
      mesh.receiveShadow = !material.transparent;
      model.add(mesh);
    }
    group.add(model);
    frame.clear();
    batches.clear();
  }

  function within(x: number, y: number, z: number, yaw: number, draw: () => void) {
    const parent = frame;
    frame = new THREE.Group();
    frame.position.set(x, y, z);
    frame.rotation.y = yaw;
    parent.add(frame);
    draw();
    frame = parent;
  }

  function block(x: number, z: number, w: number, d: number, tall = true) {
    frame.updateWorldMatrix(true, false);
    const centre = new THREE.Vector3(x, 0, z).applyMatrix4(frame.matrixWorld).add(origin);
    const m = frame.matrixWorld.elements;
    land.block(centre.x, centre.z, Math.abs(m[0]) * w + Math.abs(m[8]) * d, Math.abs(m[2]) * w + Math.abs(m[10]) * d, tall);
  }

  function part(shape: THREE.BufferGeometry, x: number, y: number, z: number, w: number, h: number, d: number, finish: Finish) {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    node.scale.set(w, h, d);
    frame.add(node);
    const material = typeof finish === "string" ? paint : finish;
    const key = `${shape.id}:${material.id}`;
    if (!batches.has(key)) batches.set(key, { shape, material, parts: [] });
    batches.get(key)!.parts.push({ node, tint: typeof finish === "string" ? finish : "" });
    return node;
  }

  function solid(shape: THREE.BufferGeometry) {
    return (x: number, y: number, z: number, w: number, h: number, d: number, finish: Finish) =>
      part(shape, x, y, z, w, h, d, finish);
  }
  const box = solid(cube);
  const post = solid(cylinder);
  function disc(x: number, y: number, z: number, size: number, depth: number, finish: Finish) {
    const node = post(x, y, z, size, depth, size, finish);
    node.rotation.x = Math.PI / 2;
    return node;
  }
  function beam(x: number, y: number, z: number, endX: number, endY: number, endZ: number, thickness: number, finish: Finish) {
    const direction = new THREE.Vector3(endX - x, endY - y, endZ - z);
    const node = box((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2, thickness, direction.length(), thickness, finish);
    node.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, direction.normalize());
    return node;
  }
  function sign(text: string, x: number, y: number, z: number, w: number) {
    if (!signs.has(text)) {
      const map = TEX.sign(text);
      signs.set(text, matte("#ffffff", map, { emissiveMap: map, emissive: "#ffe4b1", emissiveIntensity: 0.27 }));
    }
    part(plane, x, y, z, w, w / 4, 1, signs.get(text)!);
  }
  return {
    group, site, within, block, box, beam, post, disc, sign,
    ball: solid(sphere), tuft: solid(foliage), hip: solid(spire), peak: solid(cone),
    wedge: solid(triangle), drum: solid(taper), hoop: solid(ring),
  };
}
