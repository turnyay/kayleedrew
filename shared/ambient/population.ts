import { MathUtils } from "three";
import { Cast, type Kind } from "./cast";
import type { Point } from "../routes";

type Surface = {
  foot(x: number, z: number): number;
  free(x: number, z: number): boolean;
};
type Traveller = {
  kind: Kind;
  seed: number;
  distance: number;
  late: boolean;
};
type Lane = Point & {
  dx: number;
  dz: number;
  length: number;
  radius: number;
  speed: number;
  lift: number;
  actors: Traveller[];
  last: number;
};
type Cluster = Point & { seed: number; count: number; lift: number; late: boolean };
type PlayRun = Point & { rx: number; rz: number; seed: number; speed: number };
const tau = Math.PI * 2;
const stroll: Kind[] = [
  "walker",
  "friends",
  "walker",
  "leash",
  "walker",
  "family",
  "walker",
  "friends",
  "walker",
  "walker",
  "walker",
  "friends",
];

/** Ambient actors never become interaction targets, navigation obstacles or save data. */
export class Population {
  readonly cast;
  private lanes: Lane[] = [];
  private clusters: Cluster[] = [];
  private runs: PlayRun[] = [];
  private seed: number;
  private wheels: (Point & { dx: number; dz: number })[] = [];

  constructor(
    chapter: number,
    private land: Surface,
    private danger: (x: number, z: number) => boolean,
    private readonly stops: readonly Point[] = [],
  ) {
    this.seed = chapter * 107;
    this.cast = new Cast(chapter === 2, chapter >= 3);
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private clear(x: number, z: number) {
    return this.land.free(x, z) && !this.danger(x, z);
  }

  // Shift sideways around the player and story props, not through them.
  // Use the lane normal so the chosen side stays stable during a pass.
  private bypass(x: number, z: number, fx: number, fz: number, ox: number, oz: number) {
    const dx = x - ox,
      dz = z - oz;
    if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return 0;
    const side = dx * fz - dz * fx;
    const shift = (side < 0 ? -1 : 1) * (1 - MathUtils.smoothstep(Math.hypot(dx, dz), 0.45, 2)) * 0.86;
    return shift && this.clear(x + fz * shift, z - fx * shift) ? shift : 0;
  }

  // A pair of parallel lanes with round turns. Split at obstacles during
  // construction so nobody cuts through a shop, bridge rail or parked tram.
  line(a: Point, b: Point, kind: Kind | "mix", spacing: number, speed: number, radius: number, offset = 0, lift = 0) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 6) return;
    const dx = (b.x - a.x) / length,
      dz = (b.z - a.z) / length;
    const x = a.x - dz * offset,
      z = a.z + dx * offset;
    const pad = kind === "car" ? 2.7 : kind === "bike" ? 1.25 : 1.4;
    const margin = kind === "car" ? 0.84 : kind === "bike" ? 0.24 : 0.45;
    const width = radius + margin;
    let start = 0;
    const samples = Math.ceil(length / 0.85);
    for (let i = 0; i <= samples; i++) {
      const d = (length * i) / samples;
      const px = x + dx * d,
        pz = z + dz * d;
      if (
        i < samples &&
        this.clear(px, pz) &&
        this.clear(px + dz * width, pz - dx * width) &&
        this.clear(px - dz * width, pz + dx * width) &&
        this.clear(px - dz * radius, pz + dx * radius) &&
        this.clear(px + dz * radius, pz - dx * radius)
      )
        continue;
      const span = d - start - 2 * pad - 2 * radius;
      if (span >= Math.max(3, Math.min(spacing * 0.33, 54))) {
        const circuit = 2 * span + tau * radius;
        const count = Math.max(1, Math.round(circuit / spacing));
        const phase = this.random();
        const actors: Traveller[] = [];
        for (let j = 0; j < count; j++) {
          const seed = Math.floor(this.random() * 1000000);
          actors.push({
            kind: kind === "mix" ? stroll[seed % stroll.length] : kind,
            seed,
            distance: ((j + phase * 0.7 + this.random() * 0.3) * circuit) / count,
            late: this.random() < (kind === "car" ? 0.65 : 0.38),
          });
        }
        this.lanes.push({
          x: x + dx * (start + pad + radius),
          z: z + dz * (start + pad + radius),
          dx,
          dz,
          length: span,
          radius,
          speed: speed * (0.89 + 0.22 * this.random()),
          actors,
          last: 0,
          lift,
        });
      }
      start = d + 0.85;
    }
  }

  // People socialising just off the path leave gates and clue markers open.
  chat(x: number, z: number, count = 3, lift = 0, late = false) {
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count;
      if (!this.clear(x + 0.78 * Math.sin(a), z + 0.78 * Math.cos(a))) return;
    }
    this.clusters.push({ x, z, count, seed: Math.floor(this.random() * 100000), lift, late });
  }

  chase(x: number, z: number, rx: number, rz: number, speed: number) {
    this.runs.push({ x, z, rx, rz, speed, seed: Math.floor(this.random() * 10000) });
  }

  update(time: number, x: number, z: number, night: boolean, camera?: Point) {
    const cast = this.cast;
    cast.begin();
    // Keep the follow camera clear even when a car stops directly behind
    // the player. Hidden vehicles still queue and yield normally.
    const cx = camera ? camera.x - x : 0;
    const cz = camera ? camera.z - z : 0;
    const depth = cx * cx + cz * cz;
    const inViewPath = (px: number, pz: number, radius: number) => {
      if (!depth) return false;
      const t = MathUtils.clamp(((px - x) * cx + (pz - z) * cz) / depth, 0, 1);
      return (px - x - cx * t) ** 2 + (pz - z - cz * t) ** 2 < radius ** 2;
    };
    this.wheels.length = 0;
    for (const lane of this.lanes) {
      const { dx, dz, length, radius: r, speed, lift } = lane;
      const along = (x - lane.x) * dx + (z - lane.z) * dz,
        cross = -(x - lane.x) * dz + (z - lane.z) * dx;
      const range = lane.actors[0].kind === "car" ? 144 : 85;
      if (Math.abs(cross) > range + r || along < -range - r || along > length + range + r) continue;
      // Fast-forward distant lanes on re-entry instead of simulating every
      // person across a city every frame.
      const elapsed = time - lane.last;
      const dt = Math.min(0.2, elapsed);
      lane.last = time;
      const half = length + Math.PI * r,
        circuit = 2 * half;
      for (const [index, actor] of lane.actors.entries()) {
        const { kind, seed } = actor;
        const motor = kind === "car",
          bike = kind === "bike",
          vehicle = motor || bike;
        const d = (actor.distance + speed * (elapsed - dt)) % circuit;
        actor.distance = (d + dt * speed) % circuit;
        if (night && !actor.late) continue;
        const dir = d < half ? 1 : -1;
        const u = d % half;
        const turn = Math.max(0, (u - length) / r);
        const cos = Math.cos(turn),
          sin = Math.sin(turn);
        const progress = u <= length ? u : length + r * sin;
        const t = dir === 1 ? progress : length - progress;
        if (Math.abs(t - along) > range) continue;
        const side = dir * r * cos;
        const dist2 = (t - along) ** 2 + (side - cross) ** 2;
        if (dist2 > range ** 2) continue;
        const px = lane.x + dx * t - dz * side,
          pz = lane.z + dz * t + dx * side;
        const fx = dir * (dx * cos + dz * sin),
          fz = dir * (dz * cos - dx * sin);
        const yaw = Math.atan2(fx, fz);
        let pace = 1;
        if (vehicle) {
          const brake = motor ? 3.9 : 1.8;
          const yieldTo = (ox: number, oz: number) => {
            const gap = (ox - px) * fx + (oz - pz) * fz;
            if (gap > 0 && gap < 11 && Math.abs((ox - px) * fz - (oz - pz) * fx) < (motor ? 1.7 : 1.08))
              pace = Math.min(pace, MathUtils.smoothstep(gap, brake, brake + 5));
          };
          if (dist2 < 121) yieldTo(x, z);
          // Traffic in the same lane queues behind a stopped vehicle even
          // when the leading car is later in the drawing order.
          for (let step = 1; step < lane.actors.length; step++) {
            const leader = lane.actors[(index + step) % lane.actors.length];
            if (night && !leader.late) continue;
            const gap = (leader.distance - d + circuit) % circuit;
            pace = Math.min(pace, MathUtils.smoothstep(gap, motor ? 5.6 : 2.4, motor ? 10 : 5));
            break;
          }
          for (const other of this.wheels) {
            yieldTo(other.x, other.z);
            // Give crossing cars room to clear the intersection.
            if (Math.abs(fx * other.dx + fz * other.dz) < 0.5) {
              yieldTo(other.x + other.dx * 3, other.z + other.dz * 3);
              yieldTo(other.x + other.dx * 6, other.z + other.dz * 6);
            }
          }
          if (motor) this.wheels.push({ x: px, z: pz, dx: fx, dz: fz });
          actor.distance = (d + speed * dt * pace) % circuit;
        }
        const close = dist2 < 32 ** 2;
        if (motor) {
          if (close && inViewPath(px, pz, 1.5)) continue;
          const front = this.land.foot(px + fx, pz + fz),
            back = this.land.foot(px - fx, pz - fz);
          cast.place(px, (front + back) * 0.5 + lift, pz, yaw + Math.PI, 1, close, Math.atan2(front - back, 2));
          cast.vehicle(seed, night, pace < 0.8);
        } else {
          const members = kind === "family" ? 3 : kind === "friends" ? 2 : 1;
          for (let i = 0; i < members; i++) {
            const offset = members === 1 ? 0 : (i ? 1 : -1) * 0.345;
            const stagger = i === 1 ? 0.42 : i === 2 ? -0.65 : 0;
            let mx = px + fz * offset + fx * stagger,
              mz = pz - fx * offset + fz * stagger;
            // Walk single file past narrow doorways and street furniture.
            if (members > 1 && !this.clear(mx, mz)) {
              mx = px + fx * stagger;
              mz = pz + fz * stagger;
            }
            let shift = bike ? 0 : this.bypass(mx, mz, fx, fz, x, z);
            if (!shift)
              for (const stop of this.stops) {
                shift = this.bypass(mx, mz, fx, fz, stop.x, stop.z);
                if (shift) break;
              }
            mx += fz * shift;
            mz -= fx * shift;
            if (close && inViewPath(mx, mz, 0.46)) continue;
            const scale = bike ? 1 : i === 2 ? 0.69 : 0.91 + ((seed + i * 7) % 15) / 100;
            const phase = seed + i * 11 + d * (bike ? 1.22 : kind === "skier" ? 0.72 : 4.85 / scale);
            const pitch =
              kind === "skier" ? Math.atan2(this.land.foot(mx - fx, mz - fz) - this.land.foot(mx + fx, mz + fz), 2) : 0;
            cast.place(mx, this.land.foot(mx, mz) + lift, mz, yaw, scale, close, pitch);
            cast.person(kind, seed + i * 79, phase);
            if (kind === "leash") {
              const dogX = mx + scale * (fx + 0.61 * fz),
                dogZ = mz + scale * (fz - 0.61 * fx);
              cast.place(dogX, this.land.foot(dogX, dogZ) + lift, dogZ, yaw, scale, close);
              cast.dog(seed, phase * 1.6, time, false);
            }
          }
        }
      }
    }
    for (const c of this.clusters) {
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d > 70 ** 2 || (night && !c.late)) continue;
      for (let i = 0; i < c.count; i++) {
        const a = (tau * i) / c.count,
          px = c.x + 0.78 * Math.sin(a),
          pz = c.z + 0.78 * Math.cos(a);
        if (inViewPath(px, pz, 0.46)) continue;
        const seed = c.seed + i * 83;
        cast.place(
          px,
          this.land.foot(px, pz) + c.lift,
          pz,
          a + Math.PI + 0.19 * Math.sin(time + seed),
          0.93 + i * 0.034,
          d < 32 ** 2,
        );
        cast.person("walker", seed, time * 2 + seed, 0.065);
      }
    }
    for (const run of this.runs) {
      if ((run.x - x) ** 2 + (run.z - z) ** 2 > 90 ** 2 || (night && run !== this.runs[0])) continue;
      for (let i = 0; i < 2; i++) {
        const clock = time * run.speed + run.seed;
        const a = clock + 0.32 * Math.sin(clock * 2) - i * (0.44 + 0.12 * Math.sin(clock * 3));
        const px = run.x + Math.sin(a) * run.rx,
          pz = run.z + Math.cos(a) * run.rz;
        const yaw = Math.atan2(Math.cos(a) * run.rx, -Math.sin(a) * run.rz);
        cast.place(px, this.land.foot(px, pz) + 0.069, pz, yaw, i ? 0.86 : 1.18, true);
        cast.dog(run.seed + i * 5, time * 12 + i, time, true, !i);
      }
    }
    cast.finish();
  }
}
