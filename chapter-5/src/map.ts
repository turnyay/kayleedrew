import type { Point } from "../../shared/routes";
import type { Place, Region } from "../../shared/travel/model";

export const bounds = 2200;
const p = (x: number, z: number) => ({ x, z });
const hut = "M2 10 12 2 22 10M5 8V21H19V8M10 21V14H14V21";
const tree = "M12 2 4 12H7L3 18H21L17 12H20ZM12 18V23";
const span = "M2 18V5M22 18V5M2 6Q12 19 22 6M2 16H22M7 11V16M17 11V16";
const place = (name: string, x: number, z: number, icon = hut, yaw = 0): Place => ({ name, x, z, icon, yaw });
export const places = {
  home: place("Casa Colibrí", -44, 84),
  rescue: place("Wildlife Rescue Centre", 10, 84),
  reserve: place("Reserve Office", 10, 48),
  canopy: place("Canopy Crossing", 24, 2, tree),
  bridge: place("Morpho Bridge", 70, -34, span, -Math.PI / 2),
  radio: place("Radio Hut", 106, -34),
  relay: place("Parrot Relay", 121, -81, "M6 21 12 3 18 21M8 16H16M4 4Q0 8 4 12M20 4Q24 8 20 12"),
  sluice: place("Floodgates", 90, -130, span, Math.PI / 2),
  grove: place("Cecropia Grove", 17, -153, tree),
  cafe: place("Café Tucán", -96, 84),
  market: place("Cacao Market", 110, 84),
  library: place("Mariposa Library", -44, 48),
  beach: place("Playa Luna", -3, 124, "M2 14Q7 9 12 14T22 14M2 19Q7 14 12 19T22 19M6 9A6 6 0 0 1 18 9", Math.PI),
  garden: place("Butterfly Garden", -136, -20, tree),
  mirador: place("Mirador del Sol", -360, -430, tree, Math.PI),
  ridge: place("Cloud Forest", -980, -1320, tree),
  lodge: place("Tapir Lookout", 650, -875, tree),
  reef: place("Punta Coral", 1250, 710, span, Math.PI),
  cape: place("Cabo Verde", -1440, 790, tree, Math.PI),
};

export const rooms = ["home", "rescue", "reserve", "radio", "cafe", "market", "library"] as const;
export type Room = typeof rooms[number];
export const plots = rooms.map(key => ({ key, x: places[key].x, z: places[key].z - 12 }));
export const shops = [
  [-70, 72, "Panadería"], [-18, 72, "Las Flores"], [38, 72, "Correo"],
  [-96, 36, "La Luna"], [-70, 36, "Artesanía"], [-18, 36, "Helados"],
  [110, 36, "Farmacia"], [136, 36, "Los Cocos"], [136, 72, "Bicicletas"],
] as const;
export function room(x: number, z: number) {
  for (const site of plots)
    if (Math.abs(x - site.x) < 8 && Math.abs(z - site.z) < 6) return site.key;
}

export const roads: Region["roads"] = [];
export const passages: [Point, Point][] = [];
const road = (name: string, ...points: Point[]) => roads.push({ name, points });
const { home, rescue, reserve, canopy, bridge, radio, relay, sluice, grove, cafe, market, library,
  beach, garden, mirador, ridge, lodge, reef, cape } = places;
const columns = [-115, -83, -57, -31, -4, 24, 50, 91, 123, 150];
const south = columns.map(x => p(x, 84)), north = columns.map(x => p(x, 48));
const westToEast = (a: Point, b: Point) => a.x - b.x;
road("Avenida Cacao", ...[...south, cafe, home, rescue, market, p(70, 84)].sort(westToEast));
road("Calle Ceiba", ...[...north.slice(0, 7), library, reserve].sort(westToEast));
road("Plaza del Mercado", ...north.slice(7));
const lanes = ["Calle Oeste", "Paseo del Café", "Calle Mora", "Calle Azul", "Alameda", "Sendero de Huellas",
  "Ribera Oeste", "Ribera Este", "Calle del Mercado", "Camino del Mar"];
columns.forEach((_, i) => {
  if (i === 5) road(lanes[i], south[i], p(24, 59), north[i]);
  else road(lanes[i], south[i], north[i]);
});
// The clay prints are on the north verge behind the post office.
road("Patio del Correo", p(24, 59), p(36, 59), p(44, 59), p(50, 48));
road("Playa Luna", south[4], p(-6, 100), beach, p(18, 121), p(41, 108), south[6]);
road("Palm Walk", south[0], p(-101, 106), p(-62, 102), p(-6, 100));
road("Service Path", north[5], p(23, 24), canopy, p(40, -23), p(50, -34));
road("Morpho Bridge", p(50, -34), bridge, p(90, -34), radio, p(121, -34));
road("Parrot Trail", p(121, -34), p(121, -53), relay, p(99, -112), sluice);
road("Sluice Bridge", sluice, p(70, -130), p(50, -130), p(28, -149), grove, p(17, -162));
road("Howler Loop", p(50, -130), p(39, -94), p(48, -62), p(50, -34), p(44, 7), north[6]);
road("Otter Bank", sluice, p(85, -84), p(90, -34), p(99, 7), north[7]);
road("Orchid Road", north[9], p(155, 2), p(121, -34));
road("Blue Morpho Path", north[0], p(-126, 16), garden, p(-75, -11), p(-34, -27), p(0, -6), canopy);
road("Fern Walk", north[3], p(-32, 9), p(-34, -27), p(-40, -98), p(-10, -143), grove);
road("Puma Ridge", garden, p(-200, -106), p(-192, -216), p(-320, -308), mirador);
road("Sendero del Sol", p(-10, -143), p(-100, -235), p(-192, -216));
road("Toucan Rise", mirador, p(-530, -645), p(-700, -696), p(-845, -1040), ridge);
road("Cloud Forest Traverse", ridge, p(-1550, -1510), p(-1940, -1870), p(-1260, -2050),
  p(-610, -1890), p(-235, -1690), p(-20, -1680), p(160, -1680), p(710, -1830),
  p(1240, -2050), p(1920, -1690), p(1820, -950), p(1150, -740), lodge);
road("Tapir Trail", relay, p(270, -220), p(345, -486), p(580, -600), lodge,
  p(430, -1190), p(160, -1680));
road("Upper Rapids", mirador, p(-102, -591), p(-20, -680), p(160, -680), p(345, -486));
road("Cabo Verde Road", south[0], p(-255, 45), p(-476, 155), p(-843, 376), p(-1110, 430),
  cape, p(-2040, 830), p(-1800, 0), p(-1890, -720), p(-1550, -1510));
road("Scarlet Macaw Trail", p(-1890, -720), p(-1230, -560), p(-700, -696));
road("Punta Coral Road", south[9], p(355, 123), p(520, 243), p(753, 290), p(1008, 520),
  reef, p(1820, 858), p(2030, 170), p(1660, -170), p(1820, -950));
road("Orchid Pass", p(1660, -170), p(820, -310), p(580, -600));
for (const { key, x, z } of plots) {
  const entrance = p(x, z + 4), centre = p(x, z + 1);
  passages.push([places[key], entrance], [entrance, centre]);
  for (const side of [-1, 1]) {
    const aisle = p(x + side * 5, z + 1), front = p(x + side * 5, z + 4);
    passages.push([centre, aisle], [aisle, front], [front, entrance]);
  }
}

export const crossings = [84, -34, -130, -680, -1680];
export const coast = (x: number) =>
  148 + 1420 * x * x / (x * x + 850 ** 2) + 20 * Math.sin(x * .018) + 9 * Math.sin(x * .043) + 70 * Math.sin(x * .003);
export const river = (z: number) => 70 + 60 * Math.sin(Math.min(0, z + 180) * Math.PI / 500);
export const channel = (z: number) => 8 + Math.min(12, Math.max(0, -z - 200) * .05);
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
function relief(x: number, z: number) {
  const inland = coast(x) - z;
  const bank = Math.abs(x - river(z)) - channel(z);
  const range = Math.max(0, Math.hypot(x, z) - 205);
  const peaks = 1 + .32 * Math.sin(x * .007 + z * .005) + .27 * Math.cos(z * .008 - x * .004)
    + .09 * Math.sin(x * .02) * Math.sin(z * .024);
  const mountains = range * .087 * peaks * smooth(inland / 500) * smooth(bank / 470);
  const foot = 2 + mountains + smooth(range / 120) * smooth(bank / 60) * smooth(inland / 80)
    * (1.8 * Math.sin(x * .057 + z * .024) + 1.25 * Math.sin(z * .05));
  return Math.min(foot, Math.max(-4, inland * .09), Math.max(-2, bank * .6));
}

// Sample on a finer lattice in the village and estuary. Use exactly the same
// triangle split for walking, the clickable terrain and high-altitude routes.
function axis() {
  const values: number[] = [];
  const index = new Uint16Array(2 * bounds + 1);
  for (let i = -bounds; i < bounds; ) {
    const stride = i >= 48 && i < 92 ? 2 : i >= -232 && i < 232 ? 4 : 12;
    index.fill(values.length, i + bounds, i + bounds + stride);
    values.push(i);
    i += stride;
  }
  index[2 * bounds] = values.length - 1;
  values.push(bounds);
  return { values, index };
}
const { values: axisValues, index } = axis();
export const grid = axisValues;
const n = grid.length;
export const heights = new Float32Array(n * n);
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) heights[j * n + i] = relief(grid[i], grid[j]);

export function soil(x: number, z: number) {
  const i = index[Math.min(2 * bounds, Math.max(0, x + bounds)) | 0];
  const j = index[Math.min(2 * bounds, Math.max(0, z + bounds)) | 0];
  const u = (x - grid[i]) / (grid[i + 1] - grid[i]), v = (z - grid[j]) / (grid[j + 1] - grid[j]);
  const k = j * n + i;
  return u + v < 1
    ? heights[k] * (1 - u - v) + heights[k + 1] * u + heights[k + n] * v
    : heights[k + n + 1] * (u + v - 1) + heights[k + 1] * (1 - v) + heights[k + n] * (1 - u);
}
export function deck(z: number) {
  for (const centre of crossings) if (Math.abs(centre - z) <= 2.4) return centre;
}
export function ground(x: number, z: number) {
  if (x > 30 && x < 110) {
    const bridgeZ = deck(z);
    if (bridgeZ !== undefined && Math.abs(x - 70) <= channel(bridgeZ) + 8) return 2;
  }
  return soil(x, z);
}
export function water(x: number, z: number) {
  return ground(x, z) <= .05;
}
export function buildings() {
  const path = new Path2D();
  for (const { x, z } of plots) path.rect(x - 8, z - 6, 16, 12);
  for (const [x, z] of shops) path.rect(x - 7, z - 5, 14, 10);
  return path;
}
export const draw: Region["draw"] = (ctx, scale) => {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-bounds, bounds);
  for (let x = -bounds; x <= bounds; x += 4) ctx.lineTo(x, coast(x));
  ctx.lineTo(bounds, bounds);
  ctx.closePath();
  ctx.strokeStyle = "#eecf90";
  ctx.lineWidth = Math.max(3 / scale, 28);
  ctx.stroke();
  ctx.fillStyle = "#439eb1";
  ctx.fill();
  ctx.beginPath();
  for (let z = -bounds; z <= 210; z += 5) ctx.lineTo(river(z) - channel(z), z);
  for (let z = 210; z >= -bounds; z -= 5) ctx.lineTo(river(z) + channel(z), z);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#936439";
  for (const z of crossings) {
    const half = channel(z) + 8;
    ctx.fillRect(70 - half, z - 2.4, half * 2, 4.8);
  }
  ctx.restore();
};
