import * as T from "three";
import { createWalker } from "./avatar";
import { cabinWorld } from "./cottageLayout";
import { roadCar } from "./streets";
import { metres } from "./geo";
import type { Landscape } from "./landscape";
import { Population } from "../../../shared/ambient/population";

type Point = { x: number; z: number };
const point = (x: number, z: number) => new T.Vector2(x, z);
const local = (x: number, z: number) => {
  const p = cabinWorld(x, z);
  return point(p.x, p.z);
};

// Offset the centreline at each bend by intersecting the two lane edges.
function lane(points: T.Vector2[], width: number, closed = false) {
  const n = points.length;
  return points.map((p, i) => {
    const a = p.clone().sub(points[(i + n - 1) % n]).normalize();
    const b = points[(i + 1) % n].clone().sub(p).normalize();
    if (!closed && !i) a.copy(b);
    if (!closed && i === n - 1) b.copy(a);
    const scale = width / (1 + a.dot(b));
    return point(p.x - (a.y + b.y) * scale, p.y + (a.x + b.x) * scale);
  });
}

// Keep the long straightaways straight; round only the ends and junctions.
// CurvePath samples by distance so short segments don't slow the traffic down.
function circuit(points: T.Vector2[], radius: number) {
  const path = new T.CurvePath<T.Vector2>();
  const bends = points.map((p, i) => {
    const inset = (other: T.Vector2) => p.clone().lerp(other, Math.min(0.5, radius / p.distanceTo(other)));
    return new T.QuadraticBezierCurve(inset(points.at(i - 1)!), p, inset(points[(i + 1) % points.length]));
  });
  bends.forEach((bend, i) => {
    bend.arcLengthDivisions = 12;
    path.add(bend);
    path.add(new T.LineCurve(bend.v2, bends[(i + 1) % bends.length].v0));
  });
  const length = path.getLength();
  return { length, at: (meters: number) => path.getPoint(((meters + length) % length) / length) };
}

function roundTrip(points: T.Vector2[], width: number, radius: number) {
  return circuit([...lane(points, width), ...lane([...points].reverse(), width)], radius);
}

type Route = ReturnType<typeof circuit>;
type Ground = (x: number, z: number) => number;
type Actor = {
  root: T.Object3D;
  route: Route;
  distance: number;
  speed: number;
  leader?: Actor;
  pose: (distance: number, dx: number, dz: number) => void;
};

/** Ambient actors are scenery, independent of quest NPCs and walking targets. */
export class StreetLife {
  readonly group = new T.Group();
  private readonly actors: Actor[] = [];
  private readonly visitors: Population;
  private lastTime = 0;

  constructor(land: Landscape) {
    const ground: Ground = (x, z) => land.ground(x, z);
    const visitors = new Population(
      1,
      { foot: ground, free: (x, z) => !land.insideBuilding(x, z) },
      (x, z) => ground(x, z) < 0.16,
    );
    this.visitors = visitors;
    this.group.add(visitors.cast.group);
    const random = Math.random;
    const actors = this.actors;
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const cars = [0x286193, 0xab3831, 0xe1ded0, 0x344e41, 0x65707c, 0xc49141].map((color, i) =>
      roadCar(color, i % 2 === 0, material));
    function drive(route: Route, count: number, speed: number, start: number) {
      const traffic: Actor[] = [];
      for (let i = 0; i < count; i++) {
        const root = cars[i % cars.length].clone();
        root.name = "Passing car";
        const pose = (_distance: number, dx: number, dz: number) => {
          const { x, z } = root.position;
          const front = ground(x + dx * 1.39, z + dz * 1.39);
          const rear = ground(x - dx * 1.39, z - dz * 1.39);
          root.position.y = (front + rear) / 2 + 0.018;
          root.rotation.set(Math.atan2(front - rear, 2.78), Math.atan2(-dx, -dz), 0, "YXZ");
        };
        traffic.push({ root, route, distance: start + route.length * i / count, speed, pose });
      }
      traffic.forEach((car, i) => car.leader = traffic[(i + 1) % count]);
      actors.push(...traffic);
    }
    // Main, Scott, Helen and Moore form a through loop in both directions.
    const main = [point(-388.53, 206.78), point(-356.45, 297.19), point(-346.61, 324.63),
      point(-304.5, 434.04), point(-296.39, 458.04), point(-250.82, 583.83)];
    const town = [...main, point(-109.77, 535.1), point(-164.6, 384.59), point(-208.72, 268.39), point(-250.5, 153.14)];
    drive(circuit(lane(town, 1.76, true), 6), 7, 8.1, 94);
    drive(circuit(lane([...town].reverse(), 1.76, true), 6), 6, 7.4, 38);
    const bruin = [local(102, 9.13), local(24.5, 17.5), local(-103, 17.5)];
    const shore = [...bruin, point(-91.49, -134.65), point(-141.01, -100.6), point(-180.01, -66.55),
      point(-265.65, 41.95), point(-278, 59)];
    drive(roundTrip(shore, 1.19, 4.2), 6, 5.8, 66);

    visitors.line(cabinWorld(-102, 17.5), cabinWorld(23, 17.5), "bike", 108, 4.2, 2.22);
    visitors.line(cabinWorld(25, 17.5), cabinWorld(101, 9.13), "bike", 118, 4.4, 2.22);
    for (let i = 1; i < main.length; i++) {
      const a = main[i - 1], b = main[i];
      visitors.line({ x: a.x, z: a.y }, { x: b.x, z: b.y }, "bike", 105, 5.1, 3.27);
    }
    visitors.chat(65, -71, 3, 0, true);
    visitors.line({ x: 56, z: -80 }, { x: 105, z: -54 }, "leash", 91, 1.26, 0.38);
    // A few hikers on longer mapped trail stretches, not the cliff edge.
    for (const { properties, geometry } of land.geo.features) {
      if (properties.kind !== "trail" || geometry.type !== "LineString") continue;
      const points = geometry.coordinates.map(([lon, lat]) => metres(lon, lat));
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        if (Math.hypot(a.x - b.x, a.z - b.z) > 57 && Math.abs(ground(a.x, a.z) - ground(b.x, b.z)) < 6)
          visitors.line(a, b, "walker", 190, 1.08, 0.23);
      }
    }

    const shirts = ["#b44238", "#156a6d", "#d69727", "#375581", "#785080", "#438566"];
    const skins = ["#d99a76", "#efb08b", "#975339", "#c48457"];
    const hair = ["#733d27", "#292023", "#bf863d", "#553022"];
    const pick = (colors: string[]) => colors[Math.floor(random() * colors.length)];
    function stroll(route: Route, start: number, kind: "Dog walker" | "Family" | "Pedestrian", lift = 0) {
      const root = new T.Group();
      root.name = kind;
      // Stagger the family so they fit on a single sidewalk.
      const members = (kind === "Family" ? [[-0.29, 0], [0.27, 0.62], [0.25, -0.69]] : [[0, 0]]).map(([x, z], i) => {
        const scale = i === 1 ? 0.65 : 0.92 + random() * 0.11;
        const walker = createWalker(pick(shirts), pick(skins), pick(hair), kind === "Dog walker");
        walker.group.scale.setScalar(scale);
        walker.group.position.set(x, 0, z);
        root.add(walker.group);
        return { ...walker, scale, phase: random() * Math.PI * 2 };
      });
      function pose(distance: number, dx: number, dz: number) {
        root.rotation.y = Math.atan2(dx, dz);
        for (const { group, scale, phase, walk } of members) {
          const { x, z } = group.position;
          const step = phase + distance * 4.85 / scale;
          group.position.y = ground(root.position.x + dz * x + dx * z, root.position.z - dx * x + dz * z)
            + lift - 0.029 * Math.sin(step) ** 2;
          walk(step);
        }
      }
      actors.push({ root, route, distance: start, speed: 1.08 + random() * 0.31, pose });
    }
    const verge = roundTrip(lane([...bruin].reverse(), -2.78), 0.17, 0.8);
    stroll(verge, 94, "Dog walker");
    stroll(verge, 166, "Family");
    stroll(verge, 338, "Pedestrian");
    for (const side of [-1, 1]) {
      const sidewalk = roundTrip(lane(main, side * 5.8), 0.2, 1);
      stroll(sidewalk, 110 + 20 * side, side > 0 ? "Family" : "Dog walker", 0.1);
      for (let i = 1; i <= 5; i++) stroll(sidewalk, i * 132 + random() * 50 + 65, "Pedestrian", 0.1);
    }
    const apron = roundTrip([point(55, -82), point(106, -55.5)], 0.48, 1);
    stroll(apron, 6, "Family");
    stroll(apron, 64, "Pedestrian");
    for (const { root } of actors) this.group.add(root);
  }

  update(clock: number, player: Point, night = false) {
    this.visitors.update(clock, player.x, player.z, night);
    const dt = clock - this.lastTime;
    this.lastTime = clock;
    let nearby = false;
    for (const [index, actor] of this.actors.entries()) {
      const { root, route, speed, pose, leader } = actor;
      let advance = dt * speed;
      if (leader) {
        // Yield to the player and to stopped cars in this lane without
        // introducing solid obstacles into the player's walking routes.
        const gap = (leader.distance - actor.distance + route.length) % route.length;
        advance *= T.MathUtils.smoothstep(gap, 6, 12);
        const here = route.at(actor.distance);
        const offset = point(player.x - here.x, player.z - here.y);
        if (offset.lengthSq() < 100) {
          const ahead = route.at(actor.distance + 1).sub(here).normalize();
          const along = offset.dot(ahead);
          if (along > 0 && Math.abs(offset.cross(ahead)) < 1.15) {
            advance *= T.MathUtils.smoothstep(along, 3.6, 9);
          }
        }
      }
      const distance = actor.distance += advance;
      const p = route.at(distance);
      const dist2 = (p.x - player.x) ** 2 + (p.y - player.z) ** 2;
      root.visible = (!night || index % 3 === 0) && dist2 < 150 ** 2;
      if (!root.visible) continue;
      nearby ||= dist2 < 32 ** 2;
      const tangent = route.at(distance + 0.35).sub(route.at(distance - 0.35)).normalize();
      root.position.set(p.x, 0, p.y);
      pose(distance, tangent.x, tangent.y);
    }
    return this.visitors.cast.refreshShadows(clock, nearby);
  }
}
