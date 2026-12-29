import type { Region } from "../../shared/travel/model";
import { City, floorMesh } from "./build";
import { condo, tower } from "./interiors";
import { districts, landmarks } from "./landmarks";
import { columns, ground, passages, places, roads, room, rows, shore, water } from "./layout";
import { cityBlocks, lots, parks } from "./streets";

export const region: Region = {
  bounds: 2200,
  places,
  roads,
  passages,
  ground,
  room,
  water,
  buildings() {
    const path = new Path2D();
    for (const [x, z, w, d] of [...lots, ...landmarks]) path.rect(x - w / 2, z - d / 2, w, d);
    path.moveTo(497, -141);
    path.ellipse(350, -141, 147, 115, 0, 0, 2 * Math.PI);
    path.moveTo(690, -140);
    path.arc(670, -140, 20, 0, 2 * Math.PI);
    path.rect(558, -178, 66, 113);
    path.rect(730, -260, 70, 164);
    return path;
  },
  draw(ctx, scale) {
    ctx.save();
    ctx.fillStyle = "#d9cbb1";
    ctx.fillRect(-2200, -2200, 4400, 4400);
    ctx.fillStyle = "#93b376";
    for (const [x, z, w, d] of parks) ctx.fillRect(x - w / 2, z - d / 2, w, d);
    ctx.fillStyle = "#bcac97";
    ctx.fillRect(-2200, -353, 3480, 58);
    ctx.fillRect(-2200, 267, 4400, 27);
    ctx.fillStyle = "#e9deca";
    for (const x of columns) ctx.fillRect(x - 9, -2200, 18, 2660);
    for (const z of rows) ctx.fillRect(-2200, z - 9, 4400, 18);
    ctx.fillRect(-2200, 484, 4400, 16);
    ctx.fillStyle = "#5493aa";
    ctx.beginPath();
    ctx.moveTo(-2200, 2200);
    for (const [i, [x, z]] of shore.entries()) {
      ctx.lineTo(x, z);
      ctx.lineTo(shore[i + 1]?.[0] ?? 2200, z);
    }
    ctx.lineTo(2200, 2200);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.4 / scale;
    ctx.strokeStyle = "#f3ead1";
    ctx.stroke();
    ctx.fillStyle = "#83a76e";
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.ellipse(-2260 + i * 500, 1770 + Math.sin(i) * 256, 400, 345, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(-2070, 1153, 1600, 334);
    ctx.fillStyle = "#6b7a76";
    ctx.fillRect(-2040, 1174, 1540, 44);
    ctx.restore();
  },
  title(camera, clock, narrow) {
    const a = 0.37 + 0.105 * Math.sin(clock * 0.077);
    const radius = narrow ? 1110 : 885;
    camera.position.set(603 - radius * Math.sin(a), 270 + 18 * Math.cos(clock * 0.09), -130 + radius * Math.cos(a));
    camera.lookAt(narrow ? 615 : 503, 184, -135);
    return narrow ? 53 : 49;
  },
  build(land) {
    const city = new City(land);
    const floor = floorMesh();
    floor.receiveShadow = true;
    land.group.add(floor);
    cityBlocks(city);
    condo(city);
    tower(city);
    const animate = districts(city);
    city.finish();
    return {
      floor,
      animate,
      sync({ time }) {
        city.night.value = time === "night" ? 1 : 0;
      },
    };
  },
};
