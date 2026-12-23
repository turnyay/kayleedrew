import type { PuzzleId } from "../../shared/protocol";
import { atlas } from "./atlas";
import { tasks } from "./content";
import { puzzleInputs } from "./puzzles";
import type { SaveState } from "./state";
import type { Interface } from "./ui";
import type { Hotspot, World } from "./world";

type Host = {
  world: World;
  ui: Interface;
  interact: (id: string) => void;
  clock: () => void;
  uv: () => void;
  stop: (reason: string) => void;
};

/** Frame-driven so pauses, slow devices and closing a panel never leave a
 * delayed click behind. Only the game itself writes progress and saves. */
export class AutoTest {
  private target?: Hotspot;
  private lastId = "";
  private attempts = 0;
  private wait = 0;
  private panel?: Element;
  private inputs: string[] = [];
  private highlighted?: HTMLElement;
  private switchedOnUv = false;

  constructor(private host: Host) {}

  cancel() {
    this.highlighted?.classList.remove("auto-focus");
    this.highlighted = undefined;
    this.host.world.halt();
    atlas.routeTo();
  }

  tick(dt: number, state: SaveState, phase: string, puzzle: PuzzleId | null) {
    const { world, ui, stop } = this.host;
    if (phase === "ending" || phase === "fatal") return;
    if (phase !== "play") {
      const panel = ui.modal.firstElementChild;
      if (!panel) return stop("Missing story panel.");
      if (this.panel !== panel) {
        this.panel = panel;
        if (phase === "puzzle" && puzzle) {
          this.inputs = [...puzzleInputs(puzzle), "puzzle-submit"];
          this.wait = 1.5;
        } else {
          const multiple = !!panel.querySelector('[data-testid="choice-1"]');
          const answer = multiple && this.lastId === "npc:suspect" ? 1 : 0;
          this.inputs = [phase === "talk" ? `choice-${answer}` : "puzzle-close"];
          this.wait = Math.min(8, 1.5 + (panel.textContent?.length ?? 0) / 40);
        }
      }
      if ((this.wait -= dt) > 0) return;
      const id = this.inputs[0];
      if (!id) return stop(`Check ${this.lastId}: the panel didn’t advance.`);
      const control = ui.modal.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
      if (!control || control.disabled) return stop(`Unavailable control: ${id}.`);
      if (control !== this.highlighted) {
        this.highlighted?.classList.remove("auto-focus");
        this.highlighted = control;
        control.classList.add("auto-focus");
        control.scrollIntoView({ block: "nearest" });
        this.wait = phase === "puzzle" ? 0.22 : 0.7;
        return;
      }
      this.inputs.shift();
      this.highlighted = undefined;
      control.classList.remove("auto-focus");
      this.wait = id.startsWith("note-") ? 0.48 : 0.22;
      control.click();
      return;
    }

    if (this.panel) {
      this.panel = undefined;
      this.wait = 0.5;
      if (this.switchedOnUv && state.items.includes("photo-plate")) {
        this.switchedOnUv = false;
        if (state.uvOn) this.host.uv();
      }
    }
    if (world.following) return;
    if (this.target && world.withinReach(this.target)) world.faceTarget(this.target, dt);
    if ((this.wait -= dt) > 0) return;
    const list = tasks(state);
    const next = list.find((task) => !task.done);
    if (!next || state.flags.includes("ending-seen")) return stop("Case complete.");
    const rental =
      !state.items.includes("trail-skates") && world.inside && world.zone === "home" && state.items.includes("field-kit");
    const id = rental ? "pickup:trail-skates" : next.target;
    const night = id === "npc:dresser" || id === "puzzle:kennel";
    if (night && state.time === "day") {
      this.host.clock();
      this.wait = 1;
      return;
    }
    if (this.target?.id === id && world.withinReach(this.target)) {
      if (next.target === "inspect:plate" && !state.uvOn) {
        this.switchedOnUv = true;
        this.host.uv();
        this.wait = 1;
        return;
      }
      this.target = undefined;
      atlas.routeTo();
      this.wait = 0.8;
      this.host.interact(id);
      return;
    }
    if (id !== this.lastId) {
      this.lastId = id;
      this.attempts = 0;
    }
    if (++this.attempts > 3) return stop(`No progress at ${id}.`);
    const approach = world.approach(id);
    if (!approach) return stop(`No clear route to ${id}.`);
    this.target = approach.target;
    const count = list.filter((task) => task.done).length;
    ui.autoStatus(`${count}/${list.length} · ${rental ? "Pick up trail skates at Rose Cottage." : next.text}`);
    if (approach.path.length) {
      atlas.routeTo(approach.path[approach.path.length - 1]);
      world.follow(approach.path);
    }
    this.wait = 0.85;
  }
}
