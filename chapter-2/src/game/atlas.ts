import { ZONES, type ZoneId } from "../../shared/protocol";
import { canVisit } from "./content";
import * as geo from "./geo";
import { ground } from "./terrain";
import { createAtlas } from "../../../shared/atlas";
import type { SaveState } from "./state";
import { LODGES } from "./geo";
const lodge = "M2 11 12 3 22 11M5 9V21H19V9M10 21V14H14V21M16 6V3H19V9";
const symbols = {
  hall: "M2 11 12 3 22 11M5 9V21H19V9M9 21V13H15V21M12 7V10M10.5 8.5H13.5",
  wing: "M3 5V21M21 21V12Q21 9 18 9H12V15M3 15H21M3 18H21M10 11A2.5 2.5 0 1 0 5 11A2.5 2.5 0 1 0 10 11",
  hotel: "M2 21H22M5 21V3H19V21M9 7H10M14 7H15M9 11H10M14 11H15M10 21V15H14V21",
  boathouse: "M12 8A3 3 0 1 0 12 2A3 3 0 1 0 12 8V21M7 11H17M3 14Q4 20 12 21Q20 20 21 14M2 17 3 14 6 16M18 16 21 14 22 17",
  ridge: "M2 18 10 5 15 13 18 9 22 18ZM7 10 10 12 13 10",
  lake: "M12 2V16M9 4 12 7 15 4M9 14 12 11 15 14M6 6 18 12M6 12 18 6M2 20Q5 17 9 20T16 20T22 20",
  summit: lodge,
  cedar: lodge,
  birch: lodge,
  falls: "M2 4H11Q17 4 17 10V15M2 8H10Q13 8 13 11V17M2 12H8V15M2 20Q5 17 9 20T16 20T22 20",
  pass: "M12 2V22M4 4H18L22 7 18 10H4ZM20 13H6L2 16 6 19H20Z",
  meadow: "M12 2 6 10H9L4 17H20L15 10H18ZM12 17V21M6 21H18",
};
export const atlas = createAtlas<ZoneId, SaveState>({
  geo,
  zones: ZONES,
  canVisit,
  ground,
  symbols,
  title: "Frostpine Valley",
  subtitle: "Frostpine Lodge · Winter trails",
  legend: "Dashed lines · Winter trails &nbsp; / &nbsp; Red circle · Thin ice",
  origin: "Timber Hall",
  hazard: geo.thinIce,
  warning: "Thin ice",
  danger: { x: 14, z: 43 },
  waterName: (p) => ((p.x / 32) ** 2 + ((p.z - 47) / 24) ** 2 <= 1 ? geo.ZONE_LABEL.lake : undefined),
  buildings() {
    const path = new Path2D("M-24 -18H24V-7H16V7H-8V-7H-24Z");
    path.rect(-39, 20, 6, 8);
    path.rect(35, -36, 6, 4);
    for (const { x, z } of Object.values(LODGES)) {
      path.rect(x - 8, z - 6, 16, 12);
    }
    return path;
  },
  water(ctx, scale) {
    ctx.ellipse(0, 47, 32, 24, 0, 0, Math.PI * 2);
    const ice = ctx.createRadialGradient(0, 47, 4, 0, 47, 32);
    ice.addColorStop(0, "#458ab1");
    ice.addColorStop(1, "#9ed9ee");
    ctx.fillStyle = ice;
    ctx.fill();
    ctx.lineWidth = 1.4 / scale;
    ctx.strokeStyle = "#e2faff";
    ctx.stroke();
  },
  low: [119, 165, 163],
  high: [243, 247, 254],
});
