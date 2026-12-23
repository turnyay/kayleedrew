import { buildTerrain, ground } from "./terrain";
import { BOUNDS, inRoom, createRouter, deepWater, type GeoCollection } from "./geo";

type Block = { x: number; z: number; w: number; d: number; tall: boolean };
// The valley spans 300 four-metre cells per axis.
const cellKey = (x: number, z: number) => x * 512 + z;

export class Landscape {
  private terrain = buildTerrain();
  readonly group = this.terrain.group;
  readonly floor = this.terrain.floor;
  private forest = new Map<number, typeof this.terrain.obstacles>();
  private blocks = new Map<number, Block[]>();
  private router?: GeoCollection["route"];
  readonly geo: GeoCollection = {
    route: (start, end) => {
      this.router ??= createRouter((x, z) => !this.blocked(x, z, false, 0.25) && !deepWater(x, z));
      return this.router(start, end);
    },
  };

  constructor() {
    // Index trunks and boulders by the four-metre cells they overlap.
    for (const o of this.terrain.obstacles) {
      const r = o.radius + 0.4;
      for (let i = Math.floor((o.x - r) / 4); i <= Math.floor((o.x + r) / 4); i++) {
        for (let j = Math.floor((o.z - r) / 4); j <= Math.floor((o.z + r) / 4); j++) {
          const key = cellKey(i, j);
          if (!this.forest.has(key)) this.forest.set(key, []);
          this.forest.get(key)!.push(o);
        }
      }
    }
  }

  block(x: number, z: number, width: number, depth: number, tall = true) {
    this.router = undefined;
    const block = { x, z, w: width / 2, d: depth / 2, tall };
    for (let i = Math.floor((x - block.w - 0.4) / 4); i <= Math.floor((x + block.w + 0.4) / 4); i++) {
      for (let j = Math.floor((z - block.d - 0.4) / 4); j <= Math.floor((z + block.d + 0.4) / 4); j++) {
        const key = cellKey(i, j);
        if (!this.blocks.has(key)) this.blocks.set(key, []);
        this.blocks.get(key)!.push(block);
      }
    }
  }

  blocked(x: number, z: number, camera = false, margin = camera ? 0.14 : 0.23) {
    const key = cellKey(Math.floor(x / 4), Math.floor(z / 4));
    const cell = this.forest.get(key);
    if (cell?.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < (o.radius + margin) ** 2)) return true;
    return (
      this.blocks
        .get(key)
        ?.some((b) => (!camera || b.tall) && Math.abs(x - b.x) < b.w + margin && Math.abs(z - b.z) < b.d + margin) ?? false
    );
  }

  free(x: number, z: number) {
    return Math.abs(x) < BOUNDS && Math.abs(z) < BOUNDS && !this.blocked(x, z);
  }

  foot(x: number, z: number) {
    return ground(x, z) + (inRoom(x, z) ? 0.06 : 0);
  }
}

export async function loadLandscape() {
  return new Landscape();
}
