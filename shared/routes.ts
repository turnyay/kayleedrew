export type Point = { x: number; z: number };
// Build once after the lodge furniture has been placed. The compass requests
// a new route every six metres, but only the two endpoint connections move.
export function makeRouter<Zone extends string>(
  clear: (x: number, z: number) => boolean,
  bounds: number,
  landings: Record<Zone, Point>,
  edges: [Point, Point][],
  shortcuts: Point[] = [],
): (start: Point, end: Zone | Point) => Point[] {
  const nodes: Point[] = [{ x: 0, z: 0 }, ...new Set(edges.flat())]; // slot 0 reserved for the walker
  const links: number[][] = nodes.map(() => []);
  function link(i: number, j: number) {
    links[i].push(j);
    links[j].push(i);
  }
  function visible(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 5);
    for (let i = 1; i <= n; i++) {
      if (!clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    }
    return true;
  }
  // Subdivide long stretches so turning around mid-walk doesn't require
  // walking all the way to the next landmark first.
  for (const [a, b] of edges) {
    let last = nodes.indexOf(a);
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 16);
    for (let i = 1; i < n; i++) {
      nodes.push({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n });
      links.push([]);
      link(last, nodes.length - 1);
      last = nodes.length - 1;
    }
    link(last, nodes.indexOf(b));
  }
  const extras = nodes.length;
  for (const p of shortcuts)
    if (clear(p.x, p.z)) {
      nodes.push(p);
      links.push([]);
    }
  for (let i = extras; i < nodes.length; i++)
    for (let j = 1; j < i; j++) {
      if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z) < 10 && visible(nodes[i], nodes[j])) link(i, j);
    }
  return (start, end) => {
    const finish = typeof end === "string" ? landings[end] : end;
    if (Math.abs(finish.x) >= bounds || Math.abs(finish.z) >= bounds || !clear(finish.x, finish.z)) return [];
    const points = nodes.slice();
    points[0] = start;
    const neighbors = links.slice();
    // Only probe local spurs. A distant destination should follow the marked
    // trail instead of cutting a straight line through steep, unmarked woods.
    function connect(point: Point, index: number) {
      const candidates = points
        .map((p, i) => ({ i, d: Math.hypot(p.x - point.x, p.z - point.z) }))
        .filter(({ i }) => i !== index)
        .sort((a, b) => a.d - b.d);
      let count = 0;
      for (const { i, d } of candidates) {
        if (count && (d > 23 || count >= 6)) break;
        if (visible(point, points[i])) {
          neighbors[index].push(i);
          neighbors[i] = [...neighbors[i], index];
          count++;
        }
      }
    }
    let goal = points.findIndex((p, i) => i > 0 && p.x === finish.x && p.z === finish.z);
    neighbors[0] = [];
    connect(start, 0);
    if (goal < 0) {
      goal = points.length;
      points.push(finish);
      neighbors.push([]);
      connect(finish, goal);
    }
    const distance = points.map(() => Infinity);
    distance[0] = 0;
    const previous: number[] = [];
    const pending = new Set<number>([0]);
    while (pending.size) {
      let i = -1;
      for (const id of pending) if (i < 0 || distance[id] < distance[i]) i = id;
      if (i === goal) {
        const result = [];
        while (i !== 0) {
          result.unshift(points[i]);
          i = previous[i];
        }
        return result;
      }
      pending.delete(i);
      for (const j of neighbors[i]) {
        const cost = Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z);
        const total = distance[i] + cost * (i === 0 || i >= extras || j >= extras ? 1.65 : 1);
        if (total >= distance[j]) continue;
        distance[j] = total;
        previous[j] = i;
        pending.add(j);
      }
    }
    return [];
  };
}
