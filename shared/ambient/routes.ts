import type { Point } from "../routes";
import type { Population } from "./population";

type StreetMap = { TRAILS: [Point, Point][]; TRAIL_NAMES: string[] };
const p = (x: number, z: number) => ({ x, z });

// The atlas splits a street at every crossing, entrance and landmark. Join
// straight stretches back together so traffic passes through intersections.
function streets(map: StreetMap) {
  const lines: { a: Point; b: Point; name: string }[] = [];
  map.TRAILS.forEach(([a, b], i) => {
    const prev = lines.at(-1),
      name = map.TRAIL_NAMES[i];
    if (
      prev &&
      prev.name === name &&
      prev.b.x === a.x &&
      prev.b.z === a.z &&
      (a.x - prev.a.x) * (b.x - a.x) + (a.z - prev.a.z) * (b.z - a.z) > 0 &&
      Math.abs((a.x - prev.a.x) * (b.z - a.z) - (a.z - prev.a.z) * (b.x - a.x)) < 0.001
    )
      prev.b = b;
    else lines.push({ a, b, name });
  });
  return lines;
}

export function populate(pop: Population, chapter: number, map: StreetMap) {
  const lines = streets(map);
  if (chapter === 2) {
    // No motor traffic in the snowbound valley. Most visitors stay by the
    // boathouse and the front steps; skiers have the long runs to themselves.
    for (const { a, b, name } of lines) {
      if (name === "Lake Walk") pop.line(a, b, "mix", 24, 1.12, 0.59);
      else if (name === "Pine Ridge") pop.line(a, b, "skier", 56, 4.7, 0.68);
      else if (/Cedar Run|Summit|Silver Trail|Birch Loop/.test(name)) {
        if (Math.hypot(b.x - a.x, b.z - a.z) > 64) pop.line(a, b, "skier", 224, 6.2, 0.64);
      } else if (Math.hypot(b.x - a.x, b.z - a.z) > 91) pop.line(a, b, "walker", 258, 1.06, 0.38);
    }
    pop.line(p(-25, 22), p(-3, 13), "leash", 56, 1.19, 0.5);
    pop.chat(-4, 11, 3, 0, true);
    pop.chat(6, 13, 2);
    pop.chat(-26, 27, 2);
    pop.chat(-391, -229, 2);
    pop.chat(345, -399, 3);
    pop.chat(-311, 341, 2);
    return;
  }
  if (chapter === 3) {
    for (const { a, b, name } of lines) {
      if (name.endsWith("Trail") || /Run|Track|Cliff|Traverse|Ridge/.test(name)) {
        if (Math.hypot(b.x - a.x, b.z - a.z) > 80) pop.line(a, b, "walker", 225, 1.21, 0.42);
        continue;
      }
      const main = name === "Main Street",
        harbour = name === "Reed Walk";
      if (main || name === "Rose Lane" || name === "Station Road") pop.line(a, b, "car", 164, 5.4, 1.18);
      else if (!harbour) pop.line(a, b, "bike", 173, 3.75, 1.07);
      if (a.z === b.z) {
        for (const s of [-1, 1]) {
          if (name === "Rose Lane" && s === 1) pop.line(a, b, "family", 240, 1.11, 0.28, 3.08);
          else pop.line(a, b, "mix", main ? 64 : harbour ? 86 : 120, 1.26, 0.28, 3.08 * s);
        }
      } else pop.line(a, b, "mix", 170, 1.22, 0.29, 3.04);
    }
    pop.line(p(-81, 425), p(80, 425), "leash", 142, 1.37, 0.76);
    pop.chat(6, 326, 3, 0, true);
    pop.chat(-32, 373, 3, 0, true);
    pop.chat(12, 421, 2);
    return;
  }
  if (chapter === 4) {
    for (const { a, b, name } of lines) {
      const busy = /King Street|Fort York|Bremner|Spadina|Queen|Front Street|Yonge/.test(name);
      // The parked cars occupy the outer 6.99 m bays. Keep moving traffic
      // inside the white line and walkers behind the street trees.
      pop.line(a, b, "car", busy ? 63 : 109, 9.2, name === "King Street West" ? 4.55 : 2.18, 0, 0.04);
      if (name !== "King Street West") pop.line(a, b, "bike", busy ? 117 : 216, 5.6, 4.72, 0, 0.04);
      for (const s of [-1, 1]) pop.line(a, b, "mix", busy ? 32 : 74, 1.39, 0.67, 11.71 * s, 0.078);
    }
    // Harbour promenade, tower plaza and the paths through Canoe Landing.
    pop.line(p(-1960, 492), p(2110, 492), "mix", 27, 1.37, 0.9, 0, 0.08);
    pop.line(p(667, -12), p(667, -110), "mix", 23, 1.19, 0.68);
    pop.line(p(674, -10), p(674, -108), "friends", 54, 1.27, 0.77);
    pop.line(p(-290, 19), p(-290, 212), "mix", 57, 1.21, 0.49, 0, 0.064);
    pop.line(p(0, 87), p(0, 218), "leash", 86, 1.35, 0.54, 0, 0.064);
    pop.chat(660, -87, 3, 0, true);
    pop.chat(106, -621, 2);
    pop.chat(335, -15, 3, 0, true);
    pop.chat(736, 487, 3, 0, true);
    // The fenced run is x -40..14, z 28..82. Leave Pickle and the
    // handler, film tag, hoops, slalom poles and both gates unobstructed.
    pop.chase(-8, 42, 13, 5, 0.47);
    pop.chase(-14, 57, 8, 5, 0.64);
    pop.chase(4, 66, 6, 9, 0.52);
    pop.chase(-30, 42, 6, 7, 0.59);
    pop.line(p(-35, 34), p(-35, 76), "leash", 44, 1.22, 0.83, 0, 0.07);
    pop.chat(-12, 34, 3, 0.07, true);
    pop.chat(8, 49, 2, 0.07);
    pop.chat(-25, 67, 2, 0.07);
    return;
  }
  if (chapter === 5) {
    // Village lanes give way to foot traffic on the reserve trails.
    for (const { a, b, name } of lines) {
      if (/Avenida Cacao|Calle Ceiba|Plaza del Mercado/.test(name)) {
        if (name === "Calle Ceiba") pop.line(a, b, "car", 157, 4.2, 1.08);
        else pop.line(a, b, "bike", 92, 3.66, 0.85);
        for (const s of [-1, 1]) pop.line(a, b, "mix", 104, 1.18, 0.27, 2.68 * s);
      } else if (/Playa Luna|Palm Walk|Blue Morpho/.test(name)) pop.line(a, b, "mix", 132, 1.17, 0.46);
      else if (/Puma Ridge|Sendero del Sol|Tapir Trail|Toucan Rise|Punta Coral|Cabo Verde/.test(name))
        pop.line(a, b, "walker", 420, 1.08, 0.41);
    }
    pop.line(p(-91, 87), p(-18, 87), "leash", 141, 1.24, 0.43);
    pop.chat(99, 80, 3, 0, true);
    pop.chat(-89, 89, 2, 0, true);
    pop.chat(7, 119, 2);
    pop.chat(-130, -19, 2);
    return;
  }
  for (const { a, b, name } of lines) {
    // Central Amsterdam favours bikes, including the canal ring. Cars
    // use only the wider through roads, never the park or the market.
    const central = /gracht|Dam|Rokin|Reestraat|Haarlemmer|Amstel|Leidsestraat|Kerkstraat|Zeedijk/.test(name);
    const arterial = /Overtoom|Weesperzijde|Ceintuurbaan|Stadhouderskade|Bilderdijkstraat|Kattenburgerstraat/.test(
      name,
    );
    if (arterial) pop.line(a, b, "car", 168, 7.1, 1.19);
    pop.line(a, b, "bike", central ? 32 : 67, 5.34, arterial ? 2.73 : 1.41);
    for (const s of [-1, 1]) pop.line(a, b, "mix", central ? 48 : 98, 1.36, 0.43, 3.86 * s);
  }
  for (const [x, z] of [
    [-233, -239],
    [142, -468],
    [55, -430],
    [344, -1091],
    [-802, -463],
    [36, 173],
    [-363, 1309],
    [-120, 1066],
    [-1131, 1305],
    [594, -460],
    [497, 1645],
    [-1205, -458],
  ])
    pop.chat(x, z, 3, 0, z === 173 || z === -430 || z === -458);
  pop.line(p(-1380, 1336), p(-996, 1336), "leash", 135, 1.25, 0.76);
  pop.line(p(-94, -437), p(161, -437), "mix", 29, 1.2, 0.82);
  pop.line(p(224, -1068), p(429, -1068), "mix", 34, 1.31, 0.7);
}
