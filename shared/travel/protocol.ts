import { cleanCode, cleanName, type Difficulty } from "../../chapter-3/shared/protocol.js";
import { parseOutfit, wardrobe, type Outfit } from "./clothes.js";
import type { Case, Chapter, Step } from "./model";

type Spot = { zone: string; x: number; z: number };
type Pose = Spot & { yaw: number; outfit: Outfit };
export type Progress = { items: string[]; flags: string[]; puzzles: string[]; time: "day" | "night" };
export type ClientMsg =
  | { t: "create"; name: string; mode: Difficulty; outfit: Outfit }
  | { t: "join"; code: string; name: string; outfit: Outfit }
  | ({ t: "pose" } & Pose)
  | ({ t: "ping" } & Spot)
  | { t: "item" | "puzzle"; id: string }
  | { t: "flag"; key: string }
  | { t: "time"; time: Progress["time"] };
export type ServerMsg =
  | { t: "welcome"; code: string; you: string; mode: Difficulty; host: boolean }
  | ({ t: "progress" } & Progress)
  | ({ t: "peer"; id: string; name: string } & Pose)
  | { t: "peer-left" }
  | ({ t: "ping"; from: string } & Spot)
  | { t: "error"; message: string };

export const carries = (step: Step) => !!step.item || step.kind === "pickup";
const coordinate = (n: unknown): n is number => typeof n === "number" && Math.abs(n) < 3600;

// Keep the relay independent of the renderer. Validate discoveries against the
// same case file and clothing catalogue that populate the player's inventory.
export function roomProtocol(chapter: Chapter, story: Case) {
  const steps = [...story.steps, ...(story.extras ?? [])];
  const flags = new Set([...steps.map((s) => s.id), "ending-seen"]);
  const items = new Set([...steps.filter(carries).map((s) => s.id), ...wardrobe(chapter).map((w) => w.id)]);
  const puzzles = new Set(story.steps.filter((s) => s.puzzle).map((s) => `${chapter}-${s.puzzle}`));
  function parseClient(raw: unknown): ClientMsg | null {
    if (!raw || typeof raw !== "object") return null;
    const msg = raw as Record<string, unknown>;
    const { t, name, id, key, time, mode, x, z, yaw, zone } = msg;
    if (t === "item" && typeof id === "string" && items.has(id)) return { t, id };
    if (t === "puzzle" && typeof id === "string" && puzzles.has(id)) return { t, id };
    if (t === "flag" && typeof key === "string" && flags.has(key)) return { t, key };
    if (t === "time" && (time === "night" || time === "day")) return { t, time };
    if ((t === "join" || t === "create") && typeof name === "string") {
      const outfit = parseOutfit(msg.outfit, chapter);
      if (!outfit) return null;
      if (t === "create" && (mode === "junior" || mode === "senior")) return { t, mode, name: cleanName(name), outfit };
      if (t === "join" && typeof msg.code === "string") {
        const code = cleanCode(msg.code);
        if (code.length === 4) return { t, code, name: cleanName(name), outfit };
      }
    }
    if (typeof zone === "string" && /^[a-zA-Z][\w-]{0,48}$/.test(zone) && coordinate(x) && coordinate(z)) {
      if (t === "ping") return { t, zone, x, z };
      if (t === "pose" && coordinate(yaw)) {
        const outfit = parseOutfit(msg.outfit, chapter);
        if (outfit) return { t, zone, x, z, yaw, outfit };
      }
    }
    return null;
  }
  return { parseClient, startingZone: "home" };
}
