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
import { LANDINGS } from "./geo";

export type Note = { id: string; title: string; body: string };

export type SaveState = {
  version: 1 | 2;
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

const KEY = "kaylee-drew-bramblewick-v1";

function itemNote(id: ItemId): Note {
  const { name, blurb } = ITEM_META[id];
  return { id, title: name, body: blurb };
}

/** Pack autumn equivalents, leaving the previous chapter’s inventory intact. */
export function suitcase(): ItemId[] {
  const carry: Record<string, ItemId> = {
    "plum-cardigan": "berry-gingham",
    "glacier-knit": "ink-stripe",
    "trail-boots": "mud-boots",
    "ice-club-cap": "fair-cap",
    aviators: "rose-specs",
  };
  try {
    const items = JSON.parse(localStorage.getItem("kaylee-drew-frostpine-v1") ?? "null")?.items;
    return Array.isArray(items)
      ? Object.entries(carry)
          .filter(([key]) => items.includes(key))
          .map(([, item]) => item)
      : [];
  } catch {
    return [];
  }
}

export function freshState(name: string, mode: Difficulty): SaveState {
  return {
    version: 2,
    name,
    mode,
    time: "day",
    zone: "home",
    x: LANDINGS.home.x,
    z: LANDINGS.home.z,
    yaw: Math.PI,
    spawn: "default",
    items: ["missing-poster", "honey-knit", "midnight-jeans", "heart-locket"],
    outfit: { ...EMPTY_OUTFIT, torso: "honey-knit", pants: "midnight-jeans", charm: true },
    flags: [],
    puzzles: [],
    visited: ["home"],
    notes: [itemNote("missing-poster")],
    uvOn: false,
    hints: {},
    cardTo: name || "Kaylee",
    cardMessage: "Home is wherever we can hear those tiny paws. Love, Kaylee & Remi.",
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

// Old world-space coordinates may now be in a wall or far from town.
// Keep completed leads, but resume safely at the relocated landmark.
export function migrateTownSave(state: SaveState) {
  if (state.version === 2) return state;
  const landing = LANDINGS[state.zone];
  Object.assign(state, { version: 2, x: landing.x, z: landing.z, yaw: landing.yaw + Math.PI });
  if (state.flags.includes("miller")) state.items.push("mail-route");
  if (state.flags.includes("grower")) state.items.push("trail-bow");
  state.notes = state.notes.map((note) =>
    isItemId(note.id) ? itemNote(note.id) : isFlagKey(note.id) ? flagNote(note.id) : note,
  );
  for (const id of ["mail-route", "trail-bow"] as const) {
    if (state.items.includes(id) && !state.notes.some((n) => n.id === id)) state.notes.unshift(itemNote(id));
  }
  return state;
}

export function loadSave(): SaveState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveState;
    if (!parsed || ![1, 2].includes(parsed.version) || !parsed.name || !isZoneId(parsed.zone)) return null;
    if (![parsed.x, parsed.z, parsed.yaw].every(Number.isFinite)) return null;
    parsed.outfit = parseOutfit(parsed.outfit) ?? freshState(parsed.name, parsed.mode).outfit;
    parsed.items = Array.isArray(parsed.items) ? parsed.items.filter(isItemId) : [];
    parsed.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    parsed.visited = Array.isArray(parsed.visited) ? parsed.visited.filter(isZoneId) : ["home"];
    parsed.flags = Array.isArray(parsed.flags) ? parsed.flags.filter(isFlagKey) : [];
    parsed.puzzles = Array.isArray(parsed.puzzles) ? parsed.puzzles.filter(isPuzzleId) : [];
    parsed.hints = parsed.hints && typeof parsed.hints === "object" ? parsed.hints : {};
    return migrateTownSave(parsed);
  } catch {
    return null;
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}
