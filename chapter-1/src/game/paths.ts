import { metres, site, type GeoCollection } from "./geo";
import { porchPath } from "./cottageLayout";

export type Point = { x: number; z: number };
type Node = Point & { edges: Node[] };
const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

// The surveyed line goes behind the modelled cave and right up to the drop.
// Approach these two landmarks from the playable side of the rock instead.
const approaches = [
  { anchor: site("cave"), gate: { x: -226.4, z: -568.3 }, via: { x: -218.6, z: -553.56 }, radius: 9 },
  { anchor: site("lookout"), gate: { x: 1803.4, z: -1676.9 }, via: { x: 1807.72, z: -1678.82 }, radius: 4 },
];

/** Street and footpath centre lines from the offline vector extract.
 * Junctions share a node; crossing lines aren't connected by proximity. */
export class Paths {
  private readonly segments: [Node, Node, string][] = [];
  constructor(geo: GeoCollection) {
    const nodes = new Map<string, Node>();
    const node = ([lon, lat]: number[]) => {
      const key = `${lon},${lat}`;
      if (!nodes.has(key)) nodes.set(key, { ...metres(lon, lat), edges: [] });
      return nodes.get(key)!;
    };
    for (const { geometry, properties } of geo.features) {
      if (geometry.type !== "LineString" || !["street", "trail"].includes(properties.kind)) continue;
      const chain = geometry.coordinates.map(node);
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1],
          b = chain[i];
        if (a === b) continue;
        a.edges.push(b);
        b.edges.push(a);
        this.segments.push([a, b, properties.name ?? ""]);
      }
    }
  }

  streetAt(p: Point) {
    const stop = this.nearest(p);
    return stop && length(p, stop.point) < 10 ? stop.name : "";
  }

  private nearest(p: Point) {
    let best = Infinity,
      hit: { a: Node; b: Node; point: Point; name: string } | undefined;
    for (const [a, b, name] of this.segments) {
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
      const point = { x: a.x + dx * t, z: a.z + dz * t };
      const d = length(point, p);
      if (d < best) {
        best = d;
        hit = { a, b, point, name };
      }
    }
    return hit;
  }

  route(from: Point, to: Point): Point[] {
    const porch = porchPath(from.x, from.z);
    if (porch.length) {
      const street = porch[porch.length - 1];
      return [...porch, ...this.route(street, to)];
    }
    const entry = approaches.find((p) => length(p.anchor, from) < p.radius);
    const exit = approaches.find((p) => length(p.anchor, to) < p.radius);
    const start = this.nearest(entry?.via ?? from),
      end = this.nearest(exit?.via ?? to);
    if (!start || !end || length(from, to) < 18) return [to];
    const first = entry ? [entry.gate, start.point] : [start.point];
    const last = exit ? [end.point, exit.gate, to] : [end.point, to];
    if (start.a === end.a && start.b === end.b) return [...first, ...last];
    const cost = new Map<Node, number>(),
      prev = new Map<Node, Node>(),
      open = new Set<Node>();
    for (const p of [start.a, start.b]) {
      cost.set(p, length(start.point, p));
      open.add(p);
    }
    while (open.size) {
      let at: Node | undefined,
        score = Infinity;
      for (const p of open) {
        const d = cost.get(p)! + length(p, end.point);
        if (d < score) {
          at = p;
          score = d;
        }
      }
      if (!at) break;
      if (at === end.a || at === end.b) {
        const route: Point[] = [];
        while (at) {
          route.push({ x: at.x, z: at.z });
          at = prev.get(at);
        }
        return [...first, ...route.reverse(), ...last];
      }
      open.delete(at);
      for (const p of at.edges) {
        const d = cost.get(at)! + length(at, p);
        if (d >= (cost.get(p) ?? Infinity)) continue;
        cost.set(p, d);
        prev.set(p, at);
        open.add(p);
      }
    }
    return [];
  }
}
