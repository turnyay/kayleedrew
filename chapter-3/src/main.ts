import { Game } from "./game/Game";
import { loadLandscape } from "./game/landscape";

const canvas = document.querySelector<HTMLCanvasElement>("#view");
const overlay = document.querySelector<HTMLElement>("#overlay");

if (!canvas || !overlay) {
  throw new Error("The chapter could not find its stage.");
}

loadLandscape().then(land => {
  new Game(canvas, overlay, land);
}).catch((error) => {
  overlay.textContent = error instanceof Error ? error.message : "The 3D stage could not start.";
});
