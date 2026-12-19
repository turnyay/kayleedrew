export const RACK_ITEMS = ["alpine-thermal", "snow-pants", "lodge-shoes", "ice-club-cap"] as const;
export type RackItem = (typeof RACK_ITEMS)[number];

export const CLUE_IDS = [
  "lodge-letter",
  "field-kit",
  "downhill-skis",
  "hearth-key",
  "carbon-copy",
  "cracked-lantern",
  "music-roll",
  "rental-slip",
  "blade-rubbing",
  "register-page",
  "postcard",
  "brass-token",
  "trail-map",
  "relay-tape",
  "wax-seal",
  "film-strip",
  "signal-key",
] as const;

export const WEAR_IDS = [
  "lantern-charm",
  "cable-knit",
  "holly-flannel",
  "peacoat",
  "windbreaker",
  "tartan-trousers",
  "trail-boots",
  "knit-toque",
  "plum-cardigan",
  "aviators",
  "pine-parka",
  "berry-pants",
  "summit-beanie",
  "glacier-knit",
  ...RACK_ITEMS,
] as const;

export const ITEM_IDS = [...CLUE_IDS, ...WEAR_IDS] as const;
export type ItemId = (typeof ITEM_IDS)[number];

export const PUZZLE_IDS = ["hearth", "register", "violin", "skates", "vault"] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

export const ZONES = [
  "hall",
  "wing",
  "hotel",
  "boathouse",
  "ridge",
  "lake",
  "meadow",
  "cedar",
  "birch",
  "falls",
  "pass",
  "summit",
] as const;
export type ZoneId = (typeof ZONES)[number];

export const FLAG_KEYS = [
  "briefing",
  "notice",
  "bedside",
  "violinist",
  "skis",
  "patroller",
  "clerk",
  "ice",
  "telegram",
  "ledger",
  "archivist",
  "postmaster",
  "engineer",
  "porter",
  "courier",
  "photographer",
  "ending-seen",
] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];

export type TimeOfDay = "day" | "night";
export type Difficulty = "junior" | "senior";

export const TORSOS = ["alpine-thermal", "cable-knit", "holly-flannel", "plum-cardigan", "glacier-knit"] as const;
export const OUTERS = ["peacoat", "windbreaker", "pine-parka"] as const;
export const PANTS = ["snow-pants", "tartan-trousers", "berry-pants"] as const;
export const FOOTWEAR = ["lodge-shoes", "trail-boots"] as const;
export const HATS = ["ice-club-cap", "knit-toque", "summit-beanie"] as const;

export type Outfit = {
  torso: (typeof TORSOS)[number] | null;
  outer: (typeof OUTERS)[number] | null;
  pants: (typeof PANTS)[number] | null;
  footwear: (typeof FOOTWEAR)[number] | null;
  hat: (typeof HATS)[number] | null;
  glasses: boolean;
  charm: boolean;
};

export const EMPTY_OUTFIT: Outfit = {
  torso: null,
  outer: null,
  pants: null,
  footwear: null,
  hat: null,
  glasses: false,
  charm: false,
};

export type ClientMsg =
  | { t: "create"; name: string; mode: Difficulty; outfit: Outfit }
  | { t: "join"; code: string; name: string; outfit: Outfit }
  | { t: "pose"; zone: ZoneId; x: number; z: number; yaw: number; outfit: Outfit }
  | { t: "item"; id: ItemId }
  | { t: "flag"; key: FlagKey }
  | { t: "puzzle"; id: PuzzleId }
  | { t: "time"; time: TimeOfDay }
  | { t: "ping"; zone: ZoneId; x: number; z: number };

export type ServerMsg =
  | { t: "welcome"; code: string; you: string; mode: Difficulty; host: boolean }
  | {
      t: "progress";
      items: ItemId[];
      flags: FlagKey[];
      puzzles: PuzzleId[];
      time: TimeOfDay;
    }
  | {
      t: "peer";
      id: string;
      name: string;
      zone: ZoneId;
      x: number;
      z: number;
      yaw: number;
      outfit: Outfit;
    }
  | { t: "peer-left"; id: string }
  | { t: "ping"; from: string; zone: ZoneId; x: number; z: number }
  | { t: "error"; message: string };

const ITEM_SET = new Set<string>(ITEM_IDS);
const PUZZLE_SET = new Set<string>(PUZZLE_IDS);
const ZONE_SET = new Set<string>(ZONES);
const FLAG_SET = new Set<string>(FLAG_KEYS);

export function isItemId(value: string): value is ItemId {
  return ITEM_SET.has(value);
}

export function isWear(id: ItemId): boolean {
  return (WEAR_IDS as readonly string[]).includes(id);
}

export function isPuzzleId(value: string): value is PuzzleId {
  return PUZZLE_SET.has(value);
}

export function isZoneId(value: string): value is ZoneId {
  return ZONE_SET.has(value);
}

export function isFlagKey(value: string): value is FlagKey {
  return FLAG_SET.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanName(value: string): string {
  const trimmed = value
    .replace(/[^\p{L}\p{N} '’.-]/gu, "")
    .trim()
    .slice(0, 24);
  return trimmed || "Kaylee";
}

export function cleanCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
}

function slot<T extends string>(value: unknown, allowed: readonly T[]): T | null | undefined {
  if (value === null || value === undefined) return null;
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : undefined;
}

export function parseOutfit(value: unknown): Outfit | null {
  if (!isRecord(value)) return null;
  const torso = slot(value.torso, TORSOS);
  const outer = slot(value.outer, OUTERS);
  const pants = slot(value.pants, PANTS);
  const footwear = slot(value.footwear, FOOTWEAR);
  const hat = slot(value.hat, HATS);
  if (torso === undefined || outer === undefined || pants === undefined || footwear === undefined || hat === undefined)
    return null;
  if (typeof value.glasses !== "boolean" || typeof value.charm !== "boolean") return null;
  return { torso, outer, pants, footwear, hat, glasses: value.glasses, charm: value.charm };
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) < 3600;
}

export function parseClient(raw: unknown): ClientMsg | null {
  if (!isRecord(raw) || typeof raw.t !== "string") return null;
  if (raw.t === "create") {
    if (typeof raw.name !== "string" || (raw.mode !== "junior" && raw.mode !== "senior")) return null;
    const outfit = parseOutfit(raw.outfit);
    if (!outfit) return null;
    return { t: "create", name: cleanName(raw.name), mode: raw.mode, outfit };
  }
  if (raw.t === "join") {
    if (typeof raw.name !== "string" || typeof raw.code !== "string") return null;
    const outfit = parseOutfit(raw.outfit);
    const code = cleanCode(raw.code);
    if (!outfit || code.length !== 4) return null;
    return { t: "join", name: cleanName(raw.name), code, outfit };
  }
  if (raw.t === "pose") {
    const zone = String(raw.zone);
    if (!isZoneId(zone) || !finite(raw.x) || !finite(raw.z) || !finite(raw.yaw)) return null;
    const outfit = parseOutfit(raw.outfit);
    if (!outfit) return null;
    return { t: "pose", zone, x: raw.x, z: raw.z, yaw: raw.yaw, outfit };
  }
  if (raw.t === "item" && typeof raw.id === "string" && isItemId(raw.id)) return { t: "item", id: raw.id };
  if (raw.t === "flag" && typeof raw.key === "string" && isFlagKey(raw.key)) return { t: "flag", key: raw.key };
  if (raw.t === "puzzle" && typeof raw.id === "string" && isPuzzleId(raw.id)) return { t: "puzzle", id: raw.id };
  if (raw.t === "time" && (raw.time === "day" || raw.time === "night")) return { t: "time", time: raw.time };
  if (raw.t === "ping") {
    const zone = String(raw.zone);
    if (isZoneId(zone) && finite(raw.x) && finite(raw.z)) return { t: "ping", zone, x: raw.x, z: raw.z };
  }
  return null;
}

function toggle<T>(current: T | null, id: T): T | null {
  return current === id ? null : id;
}

export function equipItem(outfit: Outfit, id: ItemId): Outfit {
  const next: Outfit = { ...outfit };
  const is = <T extends string>(list: readonly T[]): T | null =>
    (list as readonly string[]).includes(id) ? (id as T) : null;
  const torso = is(TORSOS),
    outer = is(OUTERS),
    pants = is(PANTS),
    footwear = is(FOOTWEAR),
    hat = is(HATS);
  if (torso) next.torso = toggle(next.torso, torso);
  else if (outer) next.outer = toggle(next.outer, outer);
  else if (pants) next.pants = toggle(next.pants, pants);
  else if (footwear) next.footwear = toggle(next.footwear, footwear);
  else if (hat) next.hat = toggle(next.hat, hat);
  else if (id === "lantern-charm") next.charm = !next.charm;
  else if (id === "aviators") next.glasses = !next.glasses;
  return next;
}
