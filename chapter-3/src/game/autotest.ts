import type { PuzzleId } from "../../shared/protocol";
import { AutoTest as Playback, type TestControls } from "../../../shared/autotest";
import { atlas } from "./atlas";
import { tasks } from "./content";
import { puzzleInputs } from "./puzzles";
import type { SaveState } from "./state";
import type { World } from "./world";

export class AutoTest extends Playback<SaveState, PuzzleId> {
  constructor(host: TestControls & { world: World }) {
    super({
      ...host,
      atlas,
      puzzleInputs,
      choice: (id) => (id === "npc:suspect" ? 1 : 0),
      goal(state) {
        const list = tasks(state);
        const next = list.find((task) => !task.done);
        if (!next || state.flags.includes("ending-seen")) return;
        const rental =
          !state.items.includes("trail-skates") &&
          host.world.inside &&
          host.world.zone === "home" &&
          state.items.includes("field-kit");
        const id = rental ? "pickup:trail-skates" : next.target;
        const count = list.filter((task) => task.done).length;
        return {
          id,
          night: id === "npc:dresser" || id === "puzzle:kennel" || undefined,
          uv: id === "inspect:plate",
          status: `${count}/${list.length} · ${rental ? "Pick up trail skates at Rose Cottage." : next.text}`,
        };
      },
    });
  }
}
