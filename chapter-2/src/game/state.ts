import {
  EMPTY_OUTFIT,
  isFlagKey,
  isItemId,
  isPuzzleId,
  isZoneId,
  parseOutfit,
  type Difficulty,
  type FlagKey,
  type ItemId,
  type Outfit,
  type PuzzleId,
  type TimeOfDay,
  type ZoneId,
} from "../../shared/protocol";
import { flagNote, ITEM_META, REWARDS } from "./content";

export type Note = { id: string; title: string; body: string };

export type SaveState = {
  version: 1;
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

const KEY = "kaylee-drew-frostpine-v1";

function itemNote(id: ItemId): Note {
  const { name, blurb } = ITEM_META[id];
  return { id, title: name, body: blurb };
}

/** Winter equivalents of unlocked clothes only. Never change the first chapter's save. */
export function suitcase(): ItemId[] {
  const winter: Record<string, ItemId> = {
    flannel: "holly-flannel", sweater: "cable-knit", slicker: "windbreaker",
    "sailor-top": "alpine-thermal", "sunset-shirt": "alpine-thermal",
    "cargo-pants": "snow-pants", "plum-cords": "tartan-trousers",
    sneakers: "lodge-shoes", "rain-boots": "trail-boots",
    "ball-cap": "ice-club-cap", sunhat: "ice-club-cap", "bucket-hat": "ice-club-cap",
  };
  try {
    const unlocked = JSON.parse(localStorage.getItem("kaylee-drew-ch1") ?? "null")?.items;
    if (!Array.isArray(unlocked)) return [];
    return [...new Set(Object.entries(winter).filter(([key]) => unlocked.includes(key)).map(([, value]) => value))];
  } catch {
    return [];
  }
}

export function freshState(name: string, mode: Difficulty): SaveState {
  return {
    version: 1,
    name,
    mode,
    time: "day",
    zone: "hall",
    x: 0,
    z: 0,
    yaw: 0,
    spawn: "default",
    items: ["lodge-letter", "peacoat", "knit-toque", "lantern-charm"],
    outfit: { ...EMPTY_OUTFIT, outer: "peacoat", hat: "knit-toque", charm: true },
    flags: [],
    puzzles: [],
    visited: ["hall"],
    notes: [itemNote("lodge-letter")],
    uvOn: false,
    hints: {},
    cardTo: name || "Kaylee",
    cardMessage: "From Lion’s Head to Frostpine Lodge, every mystery is better with you. Merry Christmas!",
  };
}

export class GameState {
  data: SaveState;
  private safe = { x: 0, z: 0, yaw: 0 };
  private listeners = new Set<() => void>();

  constructor(data: SaveState) {
    this.data = data;
    this.markSafe();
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
    const { x, z, yaw } = this.data;
    this.safe = { x, z, yaw };
  }

  restoreSafe(): void {
    // Only rewind movement. A partner may have found a clue during Second Chance.
    Object.assign(this.data, this.safe);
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

  gain(item: ItemId): boolean {
    if (this.has(item)) return false;
    this.data.items.push(item);
    if (ITEM_META[item].kind === "clue") this.addNote(itemNote(item));
    this.touch();
    return true;
  }

  flag(key: FlagKey): void {
    if (this.flagged(key)) return;
    this.data.flags.push(key);
    this.addNote(flagNote(key));
    this.touch();
  }

  solve(id: PuzzleId): boolean {
    if (this.solved(id)) return false;
    this.data.puzzles.push(id);
    if (!this.gain(REWARDS[id])) this.touch();
    return true;
  }
}

export function loadSave(): SaveState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveState;
    if (!parsed || parsed.version !== 1 || !parsed.name || !isZoneId(parsed.zone)) return null;
    if (![parsed.x, parsed.z, parsed.yaw].every(Number.isFinite)) return null;
    parsed.outfit = parseOutfit(parsed.outfit) ?? freshState(parsed.name, parsed.mode).outfit;
    parsed.items = Array.isArray(parsed.items) ? parsed.items.filter(isItemId) : [];
    parsed.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    parsed.visited = Array.isArray(parsed.visited) ? parsed.visited.filter(isZoneId) : ["hall"];
    parsed.flags = Array.isArray(parsed.flags) ? parsed.flags.filter(isFlagKey) : [];
    parsed.puzzles = Array.isArray(parsed.puzzles) ? parsed.puzzles.filter(isPuzzleId) : [];
    parsed.hints = parsed.hints && typeof parsed.hints === "object" ? parsed.hints : {};
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}
