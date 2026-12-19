import type { PuzzleId } from "../../shared/protocol";
import { atlas } from "./atlas";
import { BLADE_WORD, REGISTER_CODE, TUNE, tasks, type Goal } from "./content";
import type { SaveState } from "./state";
import type { Interface } from "./ui";
import type { Hotspot, World } from "./world";

type Objective = Exclude<Goal, "done">;
const targets: Record<Objective, string> = {
  briefing: "npc:innkeeper",
  kit: "pickup:field-kit",
  notice: "inspect:notice",
  hearth: "puzzle:hearth",
  register: "puzzle:register",
  telegram: "inspect:telegram",
  token: "pickup:brass-token",
  ledger: "inspect:ledger",
  bedside: "inspect:bedside",
  violinist: "npc:violinist",
  violin: "puzzle:violin",
  skis: "inspect:skis",
  patroller: "npc:patroller",
  locker: "inspect:locker",
  skates: "puzzle:skates",
  lantern: "pickup:cracked-lantern",
  ice: "inspect:ice",
  archivist: "npc:archivist",
  seal: "pickup:wax-seal",
  postmaster: "npc:postmaster",
  tape: "pickup:relay-tape",
  engineer: "npc:engineer",
  clerk: "npc:clerk",
  vault: "puzzle:vault",
  ending: "npc:innkeeper",
};

// Use the mounted controls and their normal validation, including the last
// submit. A broken puzzle must stop the run, not silently award its reward.
function puzzleInputs(id: PuzzleId): string[] {
  const repeat = (control: string, n: number) => Array<string>(n).fill(control);
  switch (id) {
    case "hearth":
      return [1, 1, 2, 3, 1, 1, 2, 1, 1].flatMap((n, i) => repeat(`tile-${i}`, n));
    case "register":
      return [...REGISTER_CODE].flatMap((digit, i) => repeat(`digit-up-${i}`, Number(digit)));
    case "violin":
      return [...TUNE].map((note) => `note-${note}`);
    case "skates":
      return [...BLADE_WORD].map((_, i) => `blade-${i}`);
    case "vault":
      return [
        ...repeat("vault-forward", BLADE_WORD.length),
        "vault-pin",
        ...repeat("vault-back", TUNE.length),
        "vault-pin",
        ...repeat("vault-forward", Number(REGISTER_CODE[2]) + Number(REGISTER_CODE[3])),
        "vault-pin",
      ];
  }
}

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
          const answer = multiple && (this.lastId === "npc:engineer" || state.puzzles.includes("vault")) ? 1 : 0;
          this.inputs = [phase === "talk" ? `choice-${answer}` : "puzzle-close"];
          this.wait = Math.min(8, 1.5 + (panel.textContent?.length ?? 0) / 40);
        }
      }
      if ((this.wait -= dt) > 0) return;
      const id = this.inputs[0];
      if (!id) return stop(`Check ${this.lastId}: the panel didn’t advance.`);
      const control = ui.modal.querySelector<HTMLButtonElement | HTMLSelectElement>(`[data-testid="${id}"]`);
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
      this.wait = id.startsWith("note-") || id === "vault-pin" ? 0.48 : 0.22;
      if (control instanceof HTMLSelectElement) {
        control.value = BLADE_WORD[Number(id.split("-")[1])];
        control.dispatchEvent(new Event("change", { bubbles: true }));
      } else control.click();
      return;
    }

    if (this.panel) {
      this.panel = undefined;
      this.wait = 0.5;
      if (this.switchedOnUv && state.items.includes("rental-slip")) {
        this.switchedOnUv = false;
        if (state.uvOn) this.host.uv();
      }
    }
    if (world.following) return;
    if (this.target && world.withinReach(this.target)) world.faceTarget(this.target, dt);
    if ((this.wait -= dt) > 0) return;
    const list = tasks(state);
    const next = list.find((task) => !task.done);
    if (!next || next.id === "done" || state.flags.includes("ending-seen")) return stop("Case complete.");
    // Pick up the optional equipment when passing the hall on the first outing.
    const rental =
      !state.items.includes("downhill-skis") && world.inside && world.zone === "hall" && !state.flags.includes("patroller");
    const id = rental ? "pickup:downhill-skis" : targets[next.id];
    const night = next.id === "clerk" || next.id === "vault";
    const day = next.id === "violinist" || next.id === "patroller";
    if ((night && state.time === "day") || (day && state.time === "night")) {
      this.host.clock();
      this.wait = 1;
      return;
    }
    if (this.target?.id === id && world.withinReach(this.target)) {
      if (next.id === "locker" && !state.uvOn) {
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
    ui.autoStatus(`${count}/${list.length} · ${rental ? "Collect skis in Timber Hall." : next.text}`);
    if (approach.path.length) {
      atlas.routeTo(approach.path[approach.path.length - 1]);
      world.follow(approach.path);
    }
    this.wait = 0.85;
  }
}
