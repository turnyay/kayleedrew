import { ZONES, type ZoneId } from "../../shared/protocol";
import { canVisit } from "./content";
import * as geo from "./geo";
import { ground } from "./terrain";
import { createAtlas } from "../../../shared/atlas";
import type { SaveState } from "./state";
const symbols = {
  post: "M2 5H22V19H2ZM2 5L12 13L22 5M2 19L9 11M22 19L15 11",
  pass: "M2 19L10 4L15 13L18 8L23 19ZM7 10L10 12L13 10",
  home: "M2 11 12 3 22 11M5 9V21H19V9M10 21V14H14V21M16 6V3H19V9",
  market: "M3 10 5 4H19L21 10Q20 15 16 11Q12 15 8 11Q4 15 3 10M5 13V21H19V13M10 21V16H14V21",
  bakery: "M6 21V12C-3 6 8 1 12 5C19 1 26 8 18 12V21ZM7 16H17",
  station: "M6 18Q4 18 4 15V6Q4 3 8 3H16Q20 3 20 6V15Q20 18 18 18ZM4 11H20M8 14H9M15 14H16M8 18L5 22M16 18L19 22",
  mill: "M12 2V22M2 12H22M5 5L19 19M5 19L19 5M21 12A9 9 0 1 0 3 12A9 9 0 1 0 21 12",
  orchard: "M12 8C2 1 0 19 9 21L12 20L15 21C24 19 22 1 12 8M12 8Q12 2 17 2Q17 6 12 8",
  glasshouse: "M3 21V10L12 2L21 10V21ZM3 10H21M9 21V10L12 2L15 10V21",
  tower: "M12 6V12L16 14M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12",
  fair: "M12 2V6L22 13H2L12 6M4 13V21H20V13M9 21L12 13L15 21M12 2H18L12 5",
  theatre: "M3 3H21V21H3ZM10 3Q10 12 3 13Q8 13 8 21M14 3Q14 12 21 13Q16 13 16 21",
  inn: "M3 5V21M21 21V12Q21 9 18 9H12V15M3 15H21M3 18H21M10 11A2.5 2.5 0 1 0 5 11A2.5 2.5 0 1 0 10 11",
  boathouse: "M12 8A3 3 0 1 0 12 2A3 3 0 1 0 12 8V21M7 11H17M3 14Q4 20 12 21Q20 20 21 14M2 17 3 14 6 16M18 16 21 14 22 17",
};
export const atlas = createAtlas<ZoneId, SaveState>({
  geo,
  zones: ZONES,
  canVisit,
  ground,
  symbols,
  title: "Bramblewick",
  subtitle: "Harbour town · Mountain trails",
  legend: "Solid · Streets &nbsp; / &nbsp; Dashed · Trails &nbsp; / &nbsp; Blue · Deep water",
  origin: "the survey origin",
  town: { centre: { x: 0, z: 350 }, width: 240, height: 210, streetSegments: geo.streetSegments, contains: geo.inTown },
  hazard: geo.deepWater,
  warning: "Deep water",
  buildings() {
    const path = new Path2D();
    for (const { x, z } of geo.lots) path.rect(x - 4, z - 4.5, 8, 9);
    path.rect(-12, 304, 24, 5.5);
    path.rect(-46, 353, 16, 4);
    for (const x of [-54, 0, 64]) path.rect(x - 1.65, geo.SHORE, 3.3, 24);
    for (const key of geo.rooms) {
      const { x, z } = geo.SITES[key];
      path.rect(x - 8, z - 6, 16, 12);
    }
    return path;
  },
  water(ctx, scale) {
    ctx.fillStyle = "#e8d3a5";
    ctx.fillRect(-103, 266, 206, 157);
    ctx.fillStyle = "#c6a280";
    ctx.fillRect(-12, 309, 24, 17);
    const water = ctx.createLinearGradient(0, geo.SHORE, 0, geo.BOUNDS);
    water.addColorStop(0, "#8ccaca");
    water.addColorStop(1, "#386578");
    ctx.fillStyle = water;
    ctx.fillRect(-geo.BOUNDS, geo.SHORE, geo.BOUNDS * 2, geo.BOUNDS - geo.SHORE);
    ctx.strokeStyle = "#f3edc5";
    ctx.lineWidth = 1.7 / scale;
    ctx.moveTo(-geo.BOUNDS, geo.SHORE);
    ctx.lineTo(geo.BOUNDS, geo.SHORE);
    ctx.stroke();
  },
  low: [143, 170, 118],
  high: [250, 211, 151],
});
