import type { Point } from "../../shared/routes";
import type { Region } from "../../shared/travel/model";

// Local survey grid, in metres. Fort York Blvd is the datum; north is -Z.
export const columns = [-2170, -1810, -1460, -1110, -805, -480, -160, 160, 540, 820, 1060, 1290, 1540, 1810, 2160];
export const rows = [-2160, -1830, -1480, -1200, -990, -780, -580, -380, 0, 240, 440];
const northSouth = [
  "Dufferin Street",
  "Gladstone Avenue",
  "Dovercourt Road",
  "Strachan Avenue",
  "Niagara Street",
  "Bathurst Street",
  "Portland Street",
  "Spadina Avenue",
  "Blue Jays Way",
  "Simcoe Street",
  "York Street",
  "Bay Street",
  "Yonge Street",
  "Church Street",
  "Jarvis Street",
];
const eastWest = [
  "College Street",
  "Dundas Street West",
  "Queen Street West",
  "Richmond Street West",
  "Adelaide Street West",
  "King Street West",
  "Wellington Street West",
  "Front Street West",
  "Fort York Boulevard",
  "Lake Shore Boulevard",
  "Queens Quay West",
];
export const places: Region["places"] = {
  home: { name: "Fort York Condo", x: 0, z: -18, yaw: 0 },
  park: { name: "CityPlace Dog Park", x: 0, z: 36, yaw: Math.PI },
  canoe: { name: "Canoe Landing", x: -290, z: 91 },
  fort: { name: "Fort York", x: -900, z: -92, icon: "civic" },
  king: { name: "King West", x: -438, z: -768, yaw: Math.PI / 2, icon: "shop" },
  square: { name: "Clarence Square", x: 96, z: -618 },
  theatre: { name: "Theatre District", x: 276, z: -768, yaw: Math.PI / 2 },
  dome: { name: "Rogers Centre", x: 356, z: -12, icon: "civic" },
  roundhouse: { name: "Roundhouse Park", x: 630, z: 69, yaw: Math.PI },
  plaza: { name: "CN Tower Plaza", x: 670, z: -100 },
  tower: { name: "CN Tower LookOut", x: 670, z: -129, yaw: -1.57 },
  station: { name: "Union Station", x: 948, z: -364, yaw: Math.PI },
  hall: { name: "Nathan Phillips Square", x: 1170, z: -1543 },
  market: { name: "St. Lawrence Market", x: 1980, z: -391, icon: "shop" },
  music: { name: "Toronto Music Garden", x: -320, z: 415 },
  harbour: { name: "Harbourfront Centre", x: 730, z: 485, yaw: Math.PI },
  ferry: { name: "Ferry Docks", x: 1430, z: 512, yaw: Math.PI },
};

type Pair = [number, number];
const roads: Region["roads"] = [];
const passages: [Point, Point][] = [];
const p = ([x, z]: Pair): Point => ({ x, z });
function path(...coords: Pair[]) {
  const points = coords.map(p);
  for (let i = 1; i < points.length; i++) passages.push([points[i - 1], points[i]]);
}

// Join spurs at actual graph nodes, including mid-block crossings.
path([0, 0], [0, -18], [0, -22], [4, -22], [10, -22], [10, -30], [10, -33], [8, -33], [0, -33], [-8, -33], [-8, -39]);
path([0, -33], [0, -39]);
path([8, -33], [8, -39]);
path([0, -22], [-5, -22]);
path([0, 0], [0, 36], [0, 52], [-20, 52], [-20, 64]);
path([0, 52], [0, 104], [0, 240]);
path([-290, 0], [-290, 85], [-290, 240]);
path([-900, 0], [-900, -100], [-805, -100]);
path([-445, -780], [-445, -768], [-420, -768], [-404, -768]);
path([96, -580], [96, -625], [112, -625], [160, -625]);
path([270, -780], [270, -768], [290, -768], [310, -768]);
path([350, 0], [350, -12], [374, -12]);
path([630, 0], [630, 75], [647, 75], [665, 75], [700, 75], [820, 75]);
path(
  [670, 0],
  [670, -100],
  [670, -112],
  [670, -120],
  [670, -129],
  [681, -129],
  [683, -140],
  [681, -150],
  [670, -153],
  [659, -150],
  [657, -140],
  [659, -129],
  [670, -129],
);
path([942, -380], [942, -364], [961, -364]);
path([1170, -1480], [1170, -1550]);
path([1980, -380], [1980, -397]);
path([-320, 440], [-320, 408]);
path([730, 440], [730, 492]);
path([1430, 440], [1430, 492], [1430, 520]);
for (const x of columns) path([x, 440], [x, 492]);
path(...[...columns, 730, 750, 775, 1430].sort((a, b) => a - b).map((x): Pair => [x, 492]));

function avenue(vertical: boolean, index: number, split?: [number, string]) {
  const fixed = (vertical ? columns : rows)[index];
  const stations = new Set(vertical ? rows : columns);
  for (const node of passages.flat()) {
    if ((vertical ? node.x : node.z) !== fixed) continue;
    const t = vertical ? node.z : node.x;
    if (t <= (vertical ? 440 : 2160)) stations.add(t);
  }
  const points = [...stations].sort((a, b) => a - b).map((t) => (vertical ? { x: fixed, z: t } : { x: t, z: fixed }));
  const name = (vertical ? northSouth : eastWest)[index];
  if (!split) roads.push({ name, points });
  else {
    const cut = points.findIndex((pt) => (vertical ? pt.z : pt.x) === split[0]);
    roads.push({ name, points: points.slice(0, cut + 1) }, { name: split[1], points: points.slice(cut) });
  }
}
columns.forEach((_, i) =>
  avenue(true, i, i === 6 ? [-380, "Dan Leckie Way"] : i === 8 ? [-380, "Rees Street"] : undefined),
);
rows.forEach((_, i) => avenue(false, i, i === 8 ? [160, "Bremner Boulevard"] : undefined));
export { roads, passages };

// Quay walls, slips and piers share one outline between the atlas, mesh and collision model.
export const shore: Pair[] = [
  [-2200, 605],
  [-1800, 557],
  [-1400, 625],
  [-1000, 545],
  [-810, 700],
  [-660, 556],
  [-495, 637],
  [-410, 536],
  [-240, 590],
  [120, 535],
  [200, 680],
  [355, 540],
  [465, 594],
  [550, 530],
  [628, 641],
  [812, 528],
  [945, 625],
  [1025, 530],
  [1160, 655],
  [1290, 563],
  [1385, 630],
  [1490, 530],
  [1650, 710],
  [1850, 520],
  [1990, 615],
];
export function water(x: number, z: number) {
  if (z <= 520) return false;
  for (let i = shore.length - 1; i >= 0; i--) if (x >= shore[i][0]) return z > shore[i][1];
  return true;
}

export function room(x: number, z: number) {
  if (x > -12 && x < 12 && z < -14 && z > -44) return "home";
  if (x > 650 && x < 690 && z <= -120 && z > -160 && (x - 670) ** 2 + (z + 140) ** 2 <= 400) return "tower";
  return undefined;
}

export function ground(x: number, z: number) {
  if (z >= -24 || z <= -160) return 0;
  if (x > -12 && x < 12 && z > -44) return z <= -30 ? 3.6 : x > 8 ? (-24 - z) * 0.6 : 0;
  return x > 650 && x < 690 && z <= -120 && (x - 670) ** 2 + (z + 140) ** 2 <= 400 ? 346 : 0;
}
