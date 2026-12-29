import type { Hotspot } from "./world";
import type { Point } from "./routes";

export type TestControls = {
  world: {
    halt(): void;
    following: boolean;
    withinReach(target: Hotspot): boolean;
    faceTarget(target: Point, dt: number): void;
    approach(id: string): { target: Hotspot; path: Point[] } | null;
    follow(points: Point[]): void;
  };
  ui: { modal: HTMLElement; autoStatus(text: string): void };
  interact(id: string): void;
  clock(): void;
  uv(): void;
  stop(reason: string): void;
};

type Host<State, Puzzle> = TestControls & {
  atlas: { routeTo(point?: Point): void };
  goal(state: State): { id: string; status: string; uv?: boolean; night?: boolean } | undefined;
  puzzleInputs(puzzle: Puzzle): readonly string[];
  choice?(id: string): number;
};

/** Frame-driven so pauses, slow devices and closing a panel never leave a
 * delayed click behind. Only the game itself writes progress and saves. */
export class AutoTest<State extends { time: string; uvOn: boolean }, Puzzle extends string> {
  private target?: Hotspot;
  private lastId = "";
  private attempts = 0;
  private wait = 0;
  private panel?: Element;
  private inputs: string[] = [];
  private highlighted?: HTMLElement;
  private switchedOnUv = false;

  constructor(private host: Host<State, Puzzle>) {}

  cancel() {
    this.highlighted?.classList.remove("auto-focus");
    this.highlighted = undefined;
    this.host.world.halt();
    this.host.atlas.routeTo();
  }

  tick(dt: number, state: State, phase: string, puzzle: Puzzle | null) {
    const { world, ui, stop } = this.host;
    if (phase === "ending" || phase === "fatal") return;
    if (phase !== "play") {
      const panel = ui.modal.firstElementChild;
      if (!panel) return stop("Missing story panel.");
      if (this.panel !== panel) {
        this.panel = panel;
        if (phase === "puzzle" && puzzle) {
          this.inputs = [...this.host.puzzleInputs(puzzle), "puzzle-submit"];
          this.wait = 1.5;
        } else {
          const multiple = !!panel.querySelector('[data-testid="choice-1"]');
          const answer = multiple ? (this.host.choice?.(this.lastId) ?? 0) : 0;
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
      if (this.switchedOnUv && !this.host.goal(state)?.uv) {
        this.switchedOnUv = false;
        if (state.uvOn) this.host.uv();
      }
    }
    if (world.following) return;
    if (this.target && world.withinReach(this.target)) world.faceTarget(this.target, dt);
    if ((this.wait -= dt) > 0) return;
    const goal = this.host.goal(state);
    if (!goal) return stop("Case complete.");
    const { id, night } = goal;
    if (night !== undefined && night !== (state.time === "night")) {
      this.host.clock();
      this.wait = 1;
      return;
    }
    if (this.target?.id === id && world.withinReach(this.target)) {
      if (goal.uv && !state.uvOn) {
        this.switchedOnUv = true;
        this.host.uv();
        this.wait = 1;
        return;
      }
      this.target = undefined;
      this.host.atlas.routeTo();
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
    ui.autoStatus(goal.status);
    if (approach.path.length) {
      this.host.atlas.routeTo(approach.path[approach.path.length - 1]);
      world.follow(approach.path);
    }
    this.wait = 0.85;
  }
}
