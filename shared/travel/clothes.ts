import type { Chapter } from "./model";

export type Outfit = {
  torso: string | null;
  outer: string | null;
  hat: string | null;
  pants: string | null;
  footwear: string | null;
  glasses: boolean;
  charm: boolean;
};

export const EMPTY_OUTFIT: Outfit = {
  torso: null, outer: null, hat: null, pants: null, footwear: null, glasses: false, charm: false,
};

type Item = { id: string; name: string; blurb: string; color: string; slot: keyof Outfit };

function item(slot: keyof Outfit, id: string, name: string, color: string, blurb: string): Item {
  return { id, name, blurb, color, slot };
}

const racks: Record<Chapter, Item[]> = {
  4: [
    item("torso", "skyline-tee", "Skyline Tee", "#292e62", "Toronto lights up in a band of neon across the chest."),
    item("torso", "park-check", "Skatepark Checks", "#9947bc", "A violet checkerboard straight from the half-pipe."),
    item("outer", "streetcar-jacket", "Streetcar Jacket", "#e33b41", "Red with a cream stripe, just like the old streetcars."),
    item("outer", "lake-shell", "Lakefront Shell", "#0badae", "A bright hooded windbreaker for a breezy waterfront run."),
    item("hat", "courtside-cap", "Courtside Cap", "#df3756", "A red snapback from the courts under the expressway."),
    item("hat", "graffiti-toque", "Graffiti Toque", "#b782f6", "Lilac wool inspired by the murals of Graffiti Alley."),
    item("pants", "night-cargos", "Night Market Cargos", "#35415d", "Room for a transit pass and a late-night snack."),
    item("pants", "track-joggers", "Track Joggers", "#413063", "A flash of lime down each leg when you push off."),
    item("footwear", "brick-high-tops", "Brickworks High-Tops", "#d33e36", "Brick red sneakers with tall padded collars."),
    item("footwear", "mint-runners", "Mint Runners", "#34d3b2", "Mint mesh and white rubber for exploring on foot."),
    item("glasses", "neon-specs", "Neon Specs", "#ff49ae", "Hot pink frames for evenings on Queen Street."),
    item("charm", "maple-leaf", "Maple Leaf Charm", "#f63832", "A tiny enamel maple leaf for your satchel."),
  ],
  5: [
    item("torso", "toucan-print", "Toucan Print", "#12a491", "Black feathers and mango beaks peek out of a sea of green."),
    item("torso", "jaguar-spots", "Jaguar Shirt", "#f5b34d", "Inky rosettes like the tracks of a shadow in the forest."),
    item("outer", "macaw-shell", "Macaw Rain Shell", "#e83d3f", "Scarlet, gold and blue borrowed from a macaw’s wings."),
    item("outer", "canopy-jacket", "Canopy Jacket", "#427554", "Leaf green cotton for a morning in the treetops."),
    item("hat", "hibiscus-hat", "Hibiscus Sunhat", "#ecc477", "A scarlet flower tucked in the band of a straw hat."),
    item("hat", "ranger-bucket", "Ranger Bucket Hat", "#8eab59", "A soft green brim to keep the drizzle out."),
    item("pants", "trail-cargos", "Cloud Forest Cargos", "#a58455", "Deep pockets for a field guide and a pencil."),
    item("pants", "morpho-denim", "Morpho Denim", "#236cba", "Vivid blue like a butterfly opening its wings."),
    item("footwear", "frog-boots", "Tree Frog Boots", "#78ba39", "Green rubber boots with orange toes for muddy trails."),
    item("footwear", "reef-shoes", "Reef Shoes", "#147d91", "Quick-drying shoes the colour of a tide pool."),
    item("glasses", "amber-frames", "Amber Frames", "#f69c2a", "Honey-coloured rims for spotting wildlife in the shade."),
    item("charm", "morpho-charm", "Blue Morpho Charm", "#29bdf7", "A little pair of blue wings to follow you home."),
  ],
  6: [
    item("torso", "delft-knit", "Delft Knit", "#f8f7ed", "Cobalt flowers on porcelain white, inspired by Delft tiles."),
    item("torso", "canal-stripes", "Canal Stripes", "#245493", "A boatman’s shirt in crisp blue and cream."),
    item("outer", "tulip-mac", "Tulip Raincoat", "#f3b428", "A golden raincoat for riding through spring showers."),
    item("outer", "merchant-coat", "Merchant’s Coat", "#244151", "Long lapels and double buttons in deep canal blue."),
    item("hat", "lace-bonnet", "Dutch Lace Bonnet", "#fff5dc", "A traditional white cap with two curled wings."),
    item("hat", "oranje-toque", "Oranje Toque", "#ff771c", "A burst of orange for King’s Day."),
    item("pants", "polder-check", "Polder Checks", "#47716c", "Green plaid like fields divided by canals."),
    item("pants", "cycle-denim", "Cyclist’s Denim", "#303955", "Dark indigo with bright turn-ups above the pedals."),
    item("footwear", "wooden-shoes", "Wooden Shoes", "#f9c143", "Dutch klompen with upturned toes and hand-painted flowers."),
    item("footwear", "cocoa-brogues", "Cocoa Brogues", "#8c462a", "Polished leather shoes for a walk on the cobbles."),
    item("glasses", "cobalt-specs", "Cobalt Specs", "#2a59c8", "Round blue frames from a canal-side bookshop."),
    item("charm", "tulip-charm", "Tulip Charm", "#fb4877", "A pink tulip in bloom on a little gold ring."),
  ],
};

export function wardrobe(chapter: Chapter): Item[] {
  return racks[chapter];
}

const byId = new Map(Object.values(racks).flat().map((piece) => [piece.id, piece]));

export function equipItem(outfit: Outfit, id: string): Outfit {
  const slot = byId.get(id)?.slot;
  if (!slot) return outfit;
  const next = { ...outfit };
  if (slot === "glasses" || slot === "charm") next[slot] = !outfit[slot];
  else next[slot] = outfit[slot] === id ? null : id;
  return next;
}

export function parseOutfit(value: unknown, chapter: Chapter): Outfit | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.glasses !== "boolean" || typeof raw.charm !== "boolean") return null;
  const outfit = { ...EMPTY_OUTFIT, glasses: raw.glasses, charm: raw.charm };
  for (const slot of ["torso", "outer", "hat", "pants", "footwear"] as const) {
    const id = raw[slot];
    if (id === null) continue;
    if (typeof id !== "string" || !racks[chapter].some((piece) => piece.id === id && piece.slot === slot)) return null;
    outfit[slot] = id;
  }
  return outfit;
}
