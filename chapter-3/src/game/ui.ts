import portrait from "../../../chapter-1/src/art/remi.svg";
import type { ZoneId } from "../../shared/protocol";
import { caseInterface } from "../../../shared/interface";
import { atlas } from "./atlas";
import { CLUES, ITEM_META, WARDROBE, tasks } from "./content";
import type { SaveState } from "./state";
export { esc } from "../../../shared/interface";

export class Interface extends caseInterface<ZoneId, SaveState>({
  chapter: 3,
  title: "The Case of Missing Remi",
  teaser: "An open garden gate. A trail of muddy footprints. Who took your little Yorkie?",
  area: "Bramblewick",
  night: "Lantern Night",
  endingTitle: "Four paws home",
  homeLabel: "Take Remi home",
  portrait,
  glasses: "rose-specs",
  charm: "heart-locket",
  gear: "trail-skates",
  clues: CLUES,
  wardrobe: WARDROBE,
  meta: ITEM_META,
  tasks,
  atlas,
}) {}
