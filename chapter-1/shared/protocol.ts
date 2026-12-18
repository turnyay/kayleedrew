export const ITEM_IDS = [
  "cottage-key",
  "uv-flashlight",
  "brass-compass",
  "torn-chart",
  "harbour-log",
  "postcard",
  "blaze-guide",
  "prism-lens",
  "flannel",
  "slicker",
  "sweater",
  "trench",
  "beanie",
  "bucket-hat",
  "glasses",
  "phone-charm",
] as const;

export type ItemId = (typeof ITEM_IDS)[number];

export const CLUE_IDS: ItemId[] = [
  "cottage-key",
  "uv-flashlight",
  "brass-compass",
  "torn-chart",
  "harbour-log",
  "postcard",
  "blaze-guide",
  "prism-lens",
];

export const WEAR_IDS: ItemId[] = [
  "flannel",
  "slicker",
  "sweater",
  "trench",
  "beanie",
  "bucket-hat",
  "glasses",
  "phone-charm",
];

export const PUZZLE_IDS = ["compass", "cipher", "tart", "blaze", "vault"] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

export const ZONES = ["cottage", "downtown", "marina", "trail", "lookout"] as const;
export type ZoneId = (typeof ZONES)[number];

export const FLAG_KEYS = [
  "hugh-taught",
  "nora-met",
  "owen-met",
  "priya-met",
  "ending-seen",
] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];

export type TimeOfDay = "day" | "night";
export type Difficulty = "junior" | "senior";

export type Outfit = {
  torso: "flannel" | "sweater" | null;
  outer: "slicker" | "trench" | null;
  hat: "beanie" | "bucket-hat" | null;
  glasses: boolean;
  charm: boolean;
};

export const EMPTY_OUTFIT: Outfit = {
  torso: null,
  outer: null,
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
  const trimmed = value.replace(/[^\p{L}\p{N} '’.-]/gu, "").trim().slice(0, 24);
  return trimmed || "Kaylee";
}

export function cleanCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

export function parseOutfit(value: unknown): Outfit | null {
  if (!isRecord(value)) return null;
  const torso = value.torso;
  const outer = value.outer;
  const hat = value.hat;
  if (torso !== null && torso !== "flannel" && torso !== "sweater") return null;
  if (outer !== null && outer !== "slicker" && outer !== "trench") return null;
  if (hat !== null && hat !== "beanie" && hat !== "bucket-hat") return null;
  if (typeof value.glasses !== "boolean" || typeof value.charm !== "boolean") return null;
  return { torso, outer, hat, glasses: value.glasses, charm: value.charm };
}

function finite(value: unknown): value is number {
  // The survey frame extends 3.5 km east and 3 km north of the harbour.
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

export function equipItem(outfit: Outfit, id: ItemId): Outfit {
  const next: Outfit = { ...outfit };
  if (id === "flannel" || id === "sweater") next.torso = next.torso === id ? null : id;
  else if (id === "slicker" || id === "trench") next.outer = next.outer === id ? null : id;
  else if (id === "beanie" || id === "bucket-hat") next.hat = next.hat === id ? null : id;
  else if (id === "glasses") next.glasses = !next.glasses;
  else if (id === "phone-charm") next.charm = !next.charm;
  return next;
}
