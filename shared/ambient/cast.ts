import * as T from "three";
import { roadCar } from "../../chapter-1/src/game/streets";

export type Kind = "walker" | "friends" | "family" | "leash" | "bike" | "car" | "skier";
type XYZ = [number, number, number];
const sides = [-1, 1];
const coats = [0x187580, 0xf6b637, 0xc64047, 0x3965ae, 0x9267bc, 0xec8760, 0x28745e, 0xf4ebda, 0x602e54, 0x59b4be];
const skin = [0x955233, 0xd89266, 0xf3b98d, 0xb66e49, 0x673c30, 0xe5a679];
const hair = [0x2d2124, 0x75412c, 0x362421, 0xe3b465, 0x9a5034, 0xb9aca2];
const fur = [0xc47732, 0x49332c, 0xf6d58d, 0x32323c, 0xf5e9d7, 0xaa522a];
const dark = 0x202635,
  cream = 0xfff1da,
  metal = 0xbac5c1;
const up = new T.Vector3(0, 1, 0);

// Batch by shape instead of by actor. A crowd uses the same small set of draw
// calls as a single family, with no per-person materials or scene graph nodes.
export class Cast {
  readonly group = new T.Group();
  private readonly batches: T.InstancedMesh[] = [];
  private readonly matte = new T.MeshLambertMaterial();
  private readonly box = this.batch(new T.BoxGeometry(), 768);
  private readonly round = this.batch(new T.SphereGeometry(0.5, 8, 5), 2200);
  private readonly tube = this.batch(new T.CylinderGeometry(0.5, 0.5, 1, 6), 2800);
  private readonly tyre = this.batch(new T.TorusGeometry(0.325, 0.026, 6, 20).rotateY(Math.PI / 2), 120);
  private readonly glow = this.batch(new T.BoxGeometry(), 160, new T.MeshBasicMaterial());
  private readonly cars: T.InstancedMesh[] = [];
  private readonly frame = new T.Object3D();
  private readonly part = new T.Object3D();
  private readonly vector = new T.Vector3();
  private readonly tint = new T.Color();
  private close = false;
  private nearby = false;
  private lastShadow = -Infinity;

  constructor(
    private readonly winter: boolean,
    vehicles: boolean,
  ) {
    this.group.name = "Street life";
    if (vehicles) {
      const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      for (const [i, paint] of [0x246198, 0xf4eadb, 0xb53a36, 0x344451, 0x56847d, 0xf3af33].entries()) {
        this.cars.push(this.batch(roadCar(paint, i % 2 === 0, material).geometry, 24, material));
      }
    }
  }

  private batch(geometry: T.BufferGeometry, limit: number, material: T.Material = this.matte) {
    const mesh = new T.InstancedMesh(geometry, material, limit);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false; // The route sampler already culls by distance.
    mesh.castShadow = mesh.receiveShadow = !(material instanceof T.MeshBasicMaterial);
    this.group.add(mesh);
    this.batches.push(mesh);
    return mesh;
  }

  begin() {
    this.nearby = false;
    for (const mesh of this.batches) mesh.count = 0;
  }

  // The worlds normally cache shadows while the camera is stationary.
  refreshShadows(clock: number, otherNearby = false) {
    if (!(this.nearby || otherNearby) || clock - this.lastShadow < 1 / 15) return false;
    this.lastShadow = clock;
    return true;
  }

  finish() {
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (!attr) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }

  private stamp(mesh: T.InstancedMesh, color: number) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.part.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.part.matrix.premultiply(this.frame.matrix));
    mesh.setColorAt(mesh.count++, this.tint.setHex(color));
  }

  private shape(
    mesh: T.InstancedMesh,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    pitch = 0,
    roll = 0,
  ) {
    this.part.position.set(x, y, z);
    this.part.rotation.set(pitch, 0, roll);
    this.part.scale.set(w, h, d);
    this.stamp(mesh, color);
  }

  private rod(color: number, a: XYZ, b: XYZ, width: number) {
    const v = this.vector.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.part.scale.set(width, v.length(), width);
    this.part.position.set(...a).addScaledVector(v, 0.5);
    this.part.quaternion.setFromUnitVectors(up, v.normalize());
    this.stamp(this.tube, color);
  }

  place(x: number, y: number, z: number, yaw: number, scale: number, close: boolean, pitch = 0) {
    this.close = close;
    this.nearby ||= close;
    this.frame.position.set(x, y, z);
    this.frame.rotation.set(pitch, yaw, 0, "YXZ");
    this.frame.scale.setScalar(scale);
    this.frame.updateMatrix();
  }

  vehicle(seed: number, night: boolean, braking: boolean) {
    // Chapter 1's painted sedan and wagon meshes face local -Z.
    const car = this.cars[seed % this.cars.length];
    if (car.count >= car.instanceMatrix.count) return;
    car.setMatrixAt(car.count++, this.frame.matrix);
    for (const s of sides) {
      if (night) this.shape(this.glow, 0xfff6cc, s * 0.67, 0.69, -2.24, 0.36, 0.14, 0.04);
      if (night || braking)
        this.shape(this.glow, braking ? 0xff3822 : 0xb52922, s * 0.66, 0.69, 2.23, 0.41, 0.17, 0.04);
    }
  }

  dog(seed: number, phase: number, time: number, running: boolean, ball = false) {
    const coat = fur[seed % fur.length],
      trim = seed % 3 ? 0x613a29 : dark;
    const bounce = Math.abs(Math.sin(phase)) * (running ? 0.075 : 0.023);
    const y = 0.37 + bounce;
    this.shape(this.round, coat, 0, y, 0, 0.34, 0.37, 0.81);
    this.shape(this.round, cream, 0, y, 0.24, 0.29, 0.34, 0.31);
    if (seed % 3 === 1) this.shape(this.round, trim, 0, y + 0.06, -0.098, 0.358, 0.297, 0.36);
    this.shape(this.round, coat, 0, y + 0.22, 0.31, 0.36, 0.35, 0.37);
    if (seed % 2 === 0) this.shape(this.round, cream, 0, y + 0.25, 0.436, 0.064, 0.191, 0.096);
    this.shape(this.tube, coats[seed % coats.length], 0, y + 0.115, 0.245, 0.322, 0.078, 0.322, -0.4);
    this.shape(this.round, cream, 0, y + 0.17, 0.46, 0.21, 0.14, 0.21);
    this.shape(this.round, dark, 0, y + 0.2, 0.552, 0.095, 0.077, 0.058);
    if (ball) this.shape(this.round, 0xc9ef26, 0, y + 0.092, 0.542, 0.15, 0.15, 0.15);
    const wag = Math.sin(time * 8 + seed) * 0.15;
    this.rod(coat, [0, y + 0.05, -0.3], [wag, y + 0.24, -0.5], 0.078);
    this.rod(cream, [wag, y + 0.24, -0.5], [wag * 1.25, y + 0.34, -0.51], 0.06);
    for (const s of sides) {
      const upright = seed % 2 === 0;
      this.shape(this.round, trim, s * 0.145, y + (upright ? 0.37 : 0.2), 0.29, 0.115, 0.245, 0.15, 0.2, -s * 0.33);
      if (this.close) {
        this.shape(this.round, dark, s * 0.077, y + 0.256, 0.462, 0.04, 0.048, 0.04);
        this.shape(this.round, cream, s * 0.077, y + 0.266, 0.479, 0.011, 0.013, 0.011);
      }
      for (const dir of sides) {
        const swing = s * dir * Math.sin(phase);
        const foot: XYZ = [
          s * 0.092,
          0.052 + Math.max(0, s * dir * Math.cos(phase)) * 0.08,
          dir * 0.22 + swing * (running ? 0.19 : 0.105),
        ];
        this.rod(coat, [s * 0.092, y, dir * 0.22], foot, 0.095);
        this.shape(this.round, cream, ...foot, 0.108, 0.1, 0.16);
      }
    }
  }

  person(kind: Kind, seed: number, phase: number, moving = 1) {
    const cycling = kind === "bike",
      skiing = kind === "skier",
      dogWalker = kind === "leash";
    const shirt = coats[seed % coats.length],
      accent = coats[(seed + 3) % coats.length];
    const face = skin[Math.floor(seed / 7) % skin.length],
      locks = hair[Math.floor(seed / 13) % hair.length];
    const pants = [0x284568, 0x34323e, 0x786244, 0x324a47][Math.floor(seed / 5) % 4];
    const bounce = moving * Math.abs(Math.sin(phase)) * 0.029;
    const height = cycling ? 0.97 : skiing ? 0.77 : 0.865 + bounce;
    const lean = cycling ? 0.14 : skiing ? 0.19 : 0;
    const head = height + 0.74;
    this.shape(this.round, shirt, 0, height + 0.26, lean * 0.5, 0.49, 0.69, 0.345, lean * 1.9);
    this.shape(this.tube, shirt, 0, height + 0.115, lean * 0.2, 0.43, 0.28, 0.34, lean * 1.9);
    this.shape(this.round, face, 0, head, lean, 0.33, 0.405, 0.345);
    this.shape(this.round, locks, 0, head + 0.08, lean - 0.045, 0.358, 0.321, 0.35);
    if (this.close) {
      for (const s of sides) this.shape(this.round, dark, s * 0.061, head + 0.013, lean + 0.155, 0.026, 0.036, 0.021);
      this.shape(this.round, 0xa25649, 0, head - 0.081, lean + 0.15, 0.068, 0.012, 0.015);
      this.shape(this.round, face, 0, head - 0.026, lean + 0.167, 0.05, 0.055, 0.05);
      this.shape(this.tube, cream, 0, height + 0.55, lean, 0.234, 0.045, 0.231);
    }
    if (this.winter || cycling || seed % 4 === 0) {
      this.shape(this.round, accent, 0, head + 0.156, lean, 0.39, 0.216, 0.404);
      if (this.winter) {
        this.shape(this.round, cream, 0, head + 0.28, lean, 0.12, 0.12, 0.12);
        this.shape(this.tube, accent, 0, height + 0.545, lean, 0.4, 0.108, 0.36);
      } else this.shape(this.round, accent, 0, head + 0.115, lean + 0.155, 0.34, 0.04, 0.27);
    } else if (seed % 3 === 1) {
      this.shape(this.round, locks, 0, head - 0.09, lean - 0.147, 0.33, 0.459, 0.226, 0.23);
    }
    if (seed % 3 === 0 || skiing) {
      this.shape(this.box, accent, 0, height + 0.295, lean * 0.5 - 0.19, 0.33, 0.424, 0.16, lean * 1.9);
      this.shape(this.box, dark, 0, height + 0.246, lean * 0.5 - 0.275, 0.27, 0.134, 0.042, lean * 1.9);
    }
    if (cycling) this.bicycle(accent, phase);
    for (const s of sides) {
      const stride = s * Math.sin(phase) * moving,
        rise = Math.max(0, s * Math.cos(phase)) * moving;
      const hip: XYZ = [s * 0.105, height, 0];
      const ankle: XYZ = cycling
        ? [s * 0.14, 0.427 + s * Math.cos(phase) * 0.165, 0.045 + stride * 0.165]
        : [s * 0.107, skiing ? 0.135 : 0.086 + rise * 0.115, stride * (skiing ? 0.108 : 0.302)];
      const knee: XYZ = [
        s * 0.116,
        (height + ankle[1]) * 0.5,
        cycling ? 0.32 + stride * 0.066 : skiing ? 0.218 : ankle[2] * 0.5 + 0.035 + rise * 0.146,
      ];
      this.rod(pants, hip, knee, 0.17);
      this.rod(pants, knee, ankle, 0.142);
      this.shape(this.round, dark, ankle[0], ankle[1] - 0.025, ankle[2] + 0.048, 0.176, 0.145, 0.32);
      const hand: XYZ = cycling
        ? [s * 0.269, 1.17, 0.536]
        : skiing
          ? [s * 0.35, 0.887, 0.22 + stride * 0.12]
          : dogWalker && s > 0
            ? [0.31, 0.97, 0.21]
            : [s * 0.29, height - 0.022, 0.025 - stride * 0.198];
      const elbow: XYZ = [s * 0.303, height + 0.246, cycling ? 0.298 : hand[2] * 0.45 - 0.049];
      this.rod(shirt, [s * 0.186, height + 0.464, lean], elbow, 0.159);
      this.rod(this.winter || seed % 2 ? shirt : face, elbow, hand, 0.115);
      this.shape(this.round, this.winter ? dark : face, ...hand, 0.127, 0.142, 0.124);
      if (skiing) {
        this.shape(this.box, accent, s * 0.115, 0.055, ankle[2], 0.11, 0.055, 1.74);
        this.shape(this.box, accent, s * 0.115, 0.094, ankle[2] + 0.93, 0.11, 0.055, 0.18, -0.51);
        this.rod(metal, hand, [s * 0.425, 0.035, -0.649 + stride * 0.12], 0.025);
      }
    }
    if (dogWalker) {
      this.rod(accent, [0.31, 0.97, 0.21], [0.472, 0.535, 0.71], 0.019);
      this.rod(accent, [0.472, 0.535, 0.71], [0.61, 0.46, 1.25], 0.019);
    }
  }

  private bicycle(paint: number, phase: number) {
    const hub: XYZ = [0, 0.35, 0.092],
      saddle: XYZ = [0, 0.888, -0.059],
      stem: XYZ = [0, 0.893, 0.558];
    for (const z of [-0.52, 0.612]) {
      this.shape(this.tyre, dark, 0, 0.351, z, 1, 1, 1);
      if (this.close) {
        for (let j = 0; j < 5; j++) {
          const a = phase * 2.4 + (j * Math.PI) / 5;
          this.shape(this.tube, metal, 0, 0.351, z, 0.012, 0.655, 0.012, a);
        }
        this.shape(this.tube, metal, 0, 0.351, z, 0.061, 0.14, 0.061, 0, Math.PI / 2);
      }
    }
    const rear: XYZ = [0, 0.351, -0.52];
    for (const joint of [rear, stem]) {
      this.rod(paint, hub, joint, 0.049);
      this.rod(paint, saddle, joint, 0.047);
    }
    this.rod(paint, hub, saddle, 0.055);
    this.rod(paint, [0, 0.351, 0.612], [0, 1.17, 0.536], 0.049);
    this.rod(dark, [-0.31, 1.17, 0.536], [0.31, 1.17, 0.536], 0.04);
    this.shape(this.round, dark, 0, 0.91, -0.035, 0.233, 0.112, 0.298);
    for (const s of sides) {
      const pedal: XYZ = [s * 0.14, 0.35 + s * Math.cos(phase) * 0.165, 0.092 + s * Math.sin(phase) * 0.165];
      this.rod(metal, hub, pedal, 0.036);
      this.shape(this.box, dark, ...pedal, 0.136, 0.038, 0.098);
    }
  }
}
