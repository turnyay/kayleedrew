import {
  EMPTY_OUTFIT,
  type Difficulty,
  type FlagKey,
  type ItemId,
  type Outfit,
  type PuzzleId,
  type TimeOfDay,
  type ZoneId,
} from "../../shared/protocol";

export type Note = { id: string; title: string; body: string };

export type SaveState = {
  version: 1;
  /** Absent on old saves with scene-local coordinates. Keep their clues, reset the landing. */
  coordinates?: "survey";
  cottageSite?: "inland";
  name: string;
  mode: Difficulty;
  time: TimeOfDay;
  zone: ZoneId;
  x: number;
  z: number;
  yaw: number;
  spawn: string;
  items: ItemId[];
  outfit: Outfit;
  flags: FlagKey[];
  puzzles: PuzzleId[];
  visited: ZoneId[];
  notes: Note[];
  uvOn: boolean;
  hints: Record<string, number>;
  cardTo: string;
  cardMessage: string;
};

const KEY = "kaylee-drew-ch1";

export function freshState(name: string, mode: Difficulty): SaveState {
  return {
    version: 1,
    name,
    mode,
    time: "day",
    zone: "cottage",
    x: 0,
    z: 1.2,
    yaw: 0,
    spawn: "default",
    items: [],
    outfit: { ...EMPTY_OUTFIT },
    flags: [],
    puzzles: [],
    visited: ["cottage", "downtown", "marina"],
    notes: [
      {
        id: "welcome",
        title: "A note on the blotter",
        body: "The bluff has a profile if you stand on the harbour dock. Start with the pack by the door. The town will argue about the rest.",
      },
    ],
    uvOn: false,
    hints: {},
    cardTo: name || "Kaylee",
    cardMessage: "The lion was watching the bay the whole time.",
  };
}

export class GameState {
  data: SaveState;
  safe: SaveState;
  private listeners = new Set<() => void>();

  constructor(data: SaveState) {
    this.data = data;
    this.safe = structuredClone(data);
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  touch(): void {
    this.persist();
    this.listeners.forEach((fn) => fn());
  }

  markSafe(): void {
    this.safe = structuredClone(this.data);
  }

  restoreSafe(): void {
    this.data = structuredClone(this.safe);
    this.touch();
  }

  persist(): void {
    localStorage.setItem(KEY, JSON.stringify(this.data));
  }

  has(item: ItemId): boolean {
    return this.data.items.includes(item);
  }

  flagged(key: FlagKey): boolean {
    return this.data.flags.includes(key);
  }

  solved(id: PuzzleId): boolean {
    return this.data.puzzles.includes(id);
  }

  addNote(note: Note): void {
    if (this.data.notes.some((entry) => entry.id === note.id)) return;
    this.data.notes.unshift(note);
  }

  gain(item: ItemId, note?: Note): boolean {
    if (this.has(item)) return false;
    this.data.items.push(item);
    if (note) this.addNote(note);
    this.touch();
    return true;
  }

  flag(key: FlagKey, note?: Note): void {
    if (!this.flagged(key)) this.data.flags.push(key);
    if (note) this.addNote(note);
    this.touch();
  }

  solve(id: PuzzleId, note?: Note): boolean {
    if (this.solved(id)) return false;
    this.data.puzzles.push(id);
    if (note) this.addNote(note);
    this.touch();
    return true;
  }
}

export function loadSave(): SaveState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveState;
    if (!parsed || parsed.version !== 1 || !parsed.name || !parsed.zone) return null;
    parsed.outfit = { ...EMPTY_OUTFIT, ...parsed.outfit };
    parsed.items = Array.isArray(parsed.items) ? parsed.items : [];
    parsed.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    parsed.visited = Array.isArray(parsed.visited) ? parsed.visited : ["cottage"];
    parsed.flags = Array.isArray(parsed.flags) ? parsed.flags : [];
    parsed.puzzles = Array.isArray(parsed.puzzles) ? parsed.puzzles : [];
    parsed.hints = parsed.hints && typeof parsed.hints === "object" ? parsed.hints : {};
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}
