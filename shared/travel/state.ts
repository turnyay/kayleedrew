import type { Difficulty } from "../../chapter-3/shared/protocol";
import { EMPTY_OUTFIT, parseOutfit, wardrobe, type Outfit } from "./clothes";
import type { Case, Chapter, Region, Step } from "./model";
import { carries, type Progress } from "./protocol";

export const editions = {
  4: {
    title: "The Skyline Switch",
    area: "Toronto",
    subtitle: "CityPlace · Downtown · Harbourfront",
    day: "Summer day",
    night: "City lights",
    endingTitle: "Above the skyline",
    gear: "blades",
    ride: "Rollerblading",
    teaser: "From Fort York Boulevard to the top of the CN Tower, follow the trail of a switch in the city.",
  },
  5: {
    title: "The Sloth in the Storm",
    area: "Costa Rica",
    subtitle: "Rainforest · Pacific coast",
    day: "Tropical day",
    night: "Rainforest night",
    endingTitle: "Back in the canopy",
    gear: undefined,
    ride: "",
    teaser: "A storm has separated a baby sloth from its mother. Find a safe way to reunite them.",
  },
  6: {
    title: "The Wooden Shoe Cipher",
    area: "Amsterdam",
    subtitle: "Canal ring · Museum quarter",
    day: "Spring day",
    night: "Canal lights",
    endingTitle: "A pair at last",
    gear: "bike",
    ride: "Cycling",
    teaser: "A pair of wooden shoes holds a secret. Trace the marks of a maker through Amsterdam’s canals.",
  },
};

export type Save = Progress & {
  name: string;
  mode: Difficulty;
  zone: string;
  x: number;
  z: number;
  yaw: number;
  outfit: Outfit;
  visited: string[];
  notes: { id: string; title: string; body: string }[];
  uvOn: boolean;
  cardTo: string;
  cardMessage: string;
};

type Meta = { kind: "wear" | "clue"; name: string; blurb: string };
export class CaseFile {
  readonly meta: Record<string, Meta> = Object.create(null);
  readonly finds: Step[];
  readonly clothes: ReturnType<typeof wardrobe>;
  readonly edition: (typeof editions)[Chapter];
  readonly key: string;
  readonly clues: string[];
  constructor(
    readonly chapter: Chapter,
    readonly region: Region,
    readonly story: Case,
  ) {
    this.key = `kaylee-drew-chapter-${chapter}-v1`;
    this.edition = editions[chapter];
    this.clothes = wardrobe(chapter);
    this.finds = [...story.steps, ...(story.extras ?? [])];
    this.meta.brief = { kind: "clue", name: "Case file", blurb: story.intro };
    for (const step of this.finds) {
      if (carries(step)) this.meta[step.id] = { kind: "clue", name: step.item ?? step.label, blurb: step.text };
    }
    this.clues = Object.keys(this.meta);
    for (const w of this.clothes) this.meta[w.id] = { kind: "wear", name: w.name, blurb: w.blurb };
  }

  tasks = (data: Save) => this.story.steps.map((s) => ({ id: s.id, text: s.task, done: data.flags.includes(s.id) }));
  next(data: Save) {
    return this.story.steps.find((s) => !data.flags.includes(s.id));
  }
  fresh(name: string, mode: Difficulty): Save {
    const { x, z, yaw } = this.region.places.home;
    return {
      name,
      mode,
      zone: "home",
      visited: ["home"],
      x,
      z,
      yaw: (yaw ?? 0) + Math.PI,
      time: "day",
      flags: [],
      puzzles: [],
      items: ["brief"],
      outfit: { ...EMPTY_OUTFIT },
      uvOn: false,
      notes: [{ id: "brief", title: this.edition.title, body: this.story.intro }],
      cardTo: name,
      cardMessage: `Greetings from ${this.edition.area}! Case closed. — ${name}`,
    };
  }

  // The notebook is reconstructed from the local case file, including for
  // players joining a room after a discovery.
  updateNotes(data: Save) {
    const notes = data.flags.flatMap((id) => {
      const step = this.finds.find((s) => s.id === id);
      if (id === "ending-seen") return [{ id: "ending", title: this.edition.endingTitle, body: this.story.ending }];
      return step ? [{ id, title: step.item ?? step.label, body: step.text }] : [];
    });
    data.notes = [...notes.reverse(), { id: "brief", title: this.edition.title, body: this.story.intro }];
  }

  persist(data: Save) {
    try {
      localStorage.setItem(this.key, JSON.stringify({ ...data, notes: undefined }));
    } catch {
      // Private browsing with blocked storage must still permit a full case.
    }
  }
  load(): Save | null {
    try {
      const d: Save = JSON.parse(localStorage.getItem(this.key) ?? "null");
      if (!d || ![d.x, d.z, d.yaw].every(Number.isFinite) || !Object.hasOwn(this.region.places, d.zone)) return null;
      if (typeof d.name !== "string" || !["junior", "senior"].includes(d.mode)) return null;
      const outfit = parseOutfit(d.outfit, this.chapter);
      if (!outfit || ![d.items, d.flags, d.puzzles, d.visited].every(Array.isArray)) return null;
      d.items = d.items.filter((id) => this.meta[id]);
      d.outfit = outfit;
      this.updateNotes(d);
      return d;
    } catch {
      return null;
    }
  }
}
