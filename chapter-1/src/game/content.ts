import {
  CLUE_IDS,
  WEAR_IDS,
  type Difficulty,
  type FlagKey,
  type ItemId,
  type PuzzleId,
  type ZoneId,
} from "../../shared/protocol";
import { BEARINGS, padBearing } from "./geo";
import type { Note, SaveState } from "./state";

export const ITEM_META: Record<ItemId, { name: string; kind: "clue" | "wear"; blurb: string }> = {
  "cottage-key": {
    name: "Cottage Key",
    kind: "clue",
    blurb: "Brass, and warm from the hook by the door. The cottage already knows you.",
  },
  "uv-flashlight": {
    name: "UV Flashlight",
    kind: "clue",
    blurb: "A violet lamp from the trail pack. Faded ink wakes up under it.",
  },
  "brass-compass": {
    name: "Brass Surveyor's Compass",
    kind: "clue",
    blurb: "Nineteenth-century, still honest. The glass is scratched by cedar.",
  },
  "torn-chart": {
    name: "Torn Lion's Crest Chart",
    kind: "clue",
    blurb: "A waterproof scrap marked with a lion and a row of trail blazes. The last blaze is smudged.",
  },
  "harbour-log": {
    name: "Harbour Logbook Page",
    kind: "clue",
    blurb: "1887. The Merry Widow went down off the lion's brow. Keeper Mara Hargreave marked a cache with her crest.",
  },
  postcard: {
    name: "Vintage Postcard",
    kind: "clue",
    blurb: "From Mara to the bakery. The back is a shifted alphabet, and the crest has three whiskers.",
  },
  "blaze-guide": {
    name: "Bruce Trail Blaze Guide",
    kind: "clue",
    blurb: "White is the main trail. Blue is a side trail. Two stacked blazes mean turn, and the top one shifts the way you go. A return to the main trail is a single white.",
  },
  "prism-lens": {
    name: "Brass Lighthouse Prism Lens",
    kind: "clue",
    blurb: "A heavy prism that belonged in the lamp. It seats in the alcove vault.",
  },
  flannel: {
    name: "Plaid Cottage Flannel",
    kind: "wear",
    blurb: "Red and pine, and it smells like the hearth.",
  },
  "sunset-shirt": { name: "Sunset Shirt", kind: "wear", blurb: "Marigold cotton with a soft, worn collar." },
  "sailor-top": { name: "Sailor Top", kind: "wear", blurb: "Navy and cream stripes for a day at the harbour." },
  "cargo-pants": { name: "Trail Cargos", kind: "wear", blurb: "Sage canvas with deep pockets for trail finds." },
  "plum-cords": { name: "Plum Cords", kind: "wear", blurb: "Soft purple corduroy for cool evenings." },
  sneakers: { name: "Canvas Sneakers", kind: "wear", blurb: "Red canvas, white laces and rubber soles." },
  "rain-boots": { name: "Bay Rain Boots", kind: "wear", blurb: "Teal rubber boots with sunny yellow cuffs." },
  "ball-cap": { name: "Harbour Cap", kind: "wear", blurb: "A blue ball cap with a brass star." },
  sunhat: { name: "Straw Sunhat", kind: "wear", blurb: "A broad woven brim with a bright red ribbon." },
  slicker: {
    name: "Georgian Bay Rain Slicker",
    kind: "wear",
    blurb: "Yellow enough to be seen from the dock.",
  },
  sweater: {
    name: "Cozy Cable-Knit Sweater",
    kind: "wear",
    blurb: "Nora's prize knit. It fits like a bakery on a cold day.",
  },
  trench: {
    name: "Classic Detective Trench",
    kind: "wear",
    blurb: "Belted, pockets deep enough for a compass.",
  },
  beanie: {
    name: "Wool Beanie",
    kind: "wear",
    blurb: "Left on a trail post for the next cold forehead.",
  },
  "bucket-hat": {
    name: "Explorer Bucket Hat",
    kind: "wear",
    blurb: "Keeps the escarpment sun out of the notebook.",
  },
  glasses: {
    name: "Tortoiseshell Glasses",
    kind: "wear",
    blurb: "For charts, whiskers, and small print.",
  },
  "phone-charm": {
    name: "Lighthouse Phone Charm",
    kind: "wear",
    blurb: "A tiny brass lamp that taps the phone when you walk.",
  },
};

export const CLUES = CLUE_IDS;
export const WARDROBE = WEAR_IDS;

export type Action = {
  flag?: FlagKey;
  item?: ItemId;
  puzzle?: PuzzleId;
  note?: Note;
};

export type DialogNode = {
  speaker: string;
  text: string;
  choices: { label: string; action?: Action; then?: DialogNode }[];
};

const harbour = padBearing(BEARINGS.harbour);
const trail = padBearing(BEARINGS.trail);
const stars = padBearing(BEARINGS.stars);

export function tasks(state: SaveState): { id: string; text: string; done: boolean }[] {
  return [
    { id: "gear", text: "Take the purple trail pack from the cottage table.", done: state.items.includes("uv-flashlight") },
    {
      id: "cave",
      text: "Follow the Bruce Trail to Williams Cave and recover the compass and chart.",
      done: state.items.includes("brass-compass") && state.items.includes("torn-chart"),
    },
    { id: "hugh", text: "Ask Captain Hugh how the lion's brow sits from the harbour.", done: state.flags.includes("hugh-taught") },
    { id: "dial", text: "Sight Bearing 1 on the brass compass.", done: state.puzzles.includes("compass") },
    { id: "nora", text: "Win Nora's butter tart and coffee rush for the postcard.", done: state.puzzles.includes("tart") },
    { id: "cipher", text: "Decode the vintage postcard.", done: state.puzzles.includes("cipher") },
    { id: "owen", text: "Let Owen Redpath read the blazes — by daylight.", done: state.items.includes("blaze-guide") },
    { id: "blaze", text: "Match the Bruce Trail blaze sequence.", done: state.puzzles.includes("blaze") },
    { id: "priya", text: "After dark, ask Dr. Priya Nair about the pole star.", done: state.flags.includes("priya-met") },
    { id: "lens", text: "Find the prism under the lighthouse lamp.", done: state.items.includes("prism-lens") },
    { id: "vault", text: "Open the lens vault in the lookout alcove.", done: state.puzzles.includes("vault") },
  ];
}

export function goalId(state: SaveState): string {
  return tasks(state).find((task) => !task.done)?.id ?? "done";
}

export function phoneHint(who: "chloe" | "sam", state: SaveState, tier: number): string {
  const goal = goalId(state);
  const junior = state.mode === "junior";
  const deep = tier >= 2;
  if (who === "sam") {
    const lore: Record<string, string> = {
      gear: "Sam says the cottage pack is the same kit the trail club lends to visitors who intend to come back.",
      cave: "Sam read that Williams Cave is a crease in the escarpment, not a cavern. Surveyors used it as a shelf.",
      hugh: "Sam: Hugh's family has kept the harbour book since the schooner years. He trusts people who look at the cliff before they talk.",
      dial: "Sam: Mara drew the lion the way it looks from the dock, brow on the escarpment, chin in Isthmus Bay.",
      nora: "Sam: The bakery frame is a Hargreave photograph. Nora won't sell the postcard. She will race you for it.",
      cipher: "Sam: Mara wrote to the bakery in a shifted hand so dock gossip couldn't read the lamp.",
      owen: "Sam: Owen paints the blazes himself some summers. He leaves before the stars so he doesn't become a story.",
      blaze: "Sam: A double blaze is a turn. Blue means you have left the main Bruce Trail on purpose.",
      priya: "Sam: Priya runs the harbour star talks. The beam is her pointer, not her telescope.",
      lens: "Sam: The keeper pulled the prism out of the lamp and hid it where only violet light and the postcard agree.",
      vault: "Sam: Three bearings and the prism. Harbour, trail, then the pole. Mara wanted the cache found, not forced.",
      done: "Sam, quieter: Leave the bluff kinder than you found it. That's the whole letter, really.",
    };
    return lore[goal] ?? lore.done;
  }
  const hints: Record<string, [string, string, string]> = {
    gear: [
      "Chloe: Look for the green door across Bruin Street from the rocky shore, detective.",
      "Chloe: Look at the table by the windows facing the water.",
      "Chloe: Pick up the purple trail pack. Your UV flashlight is in the side pocket.",
    ],
    cave: [
      "Chloe: White blazes, uphill, and don't step in the dark circles.",
      "Chloe: The cave mouth on the Bannister loop holds a brass glint.",
      "Chloe: Williams Cave. Take the compass and the torn chart.",
    ],
    hugh: [
      "Chloe: The harbourmaster stands by his shed, not in the café.",
      "Chloe: Hugh can teach the sight line from the dock to the cliff.",
      "Chloe: Talk to Captain Hugh at the marina.",
    ],
    dial: [
      "Chloe: Open the compass and sight the lion until it sits in the notch.",
      junior ? "Chloe: Just east of northeast. Read the dial." : "Chloe: The notch is the answer. Don't ask me for a number I already watched you earn.",
      junior ? `Chloe: Set it to ${harbour} degrees.` : "Chloe: If the brow sits in the notch, lock it. I'm not repeating the degree.",
    ],
    nora: [
      "Chloe: Nora is on Main Street, and she is faster than she looks.",
      "Chloe: Serve what the ticket asks. Tart, coffee, or — if she is feeling senior — both.",
      "Chloe: Win the rush. The postcard and a sweater are the purse.",
    ],
    cipher: [
      "Chloe: Count something on the lion that comes in a small number.",
      "Chloe: Whiskers. The alphabet steps by that count.",
      deep && junior ? "Chloe: Shift the letters back by 3." : "Chloe: The crest is the key. Turn the wheel until the English shows up.",
    ],
    owen: [
      state.time === "night" ? "Chloe: Owen hiked out at dusk. Wind the cottage clock back to afternoon." : "Chloe: Beach park, daylight, the naturalist with the blaze book.",
      "Chloe: He will hand you the guide and a warning you should actually keep.",
      "Chloe: Talk to Owen Redpath at Beach Park during Golden Afternoon.",
    ],
    blaze: [
      "Chloe: UV on the chart, then copy the living blazes. The last one is in Owen's sentence about returning.",
      "Chloe: White, left turn, blue, blue turn, and a single white to come home.",
      junior ? "Chloe: Slots: white, turn-left, blue, turn-blue, white." : "Chloe: You have the chart and the guide. Matching is the whole puzzle.",
    ],
    priya: [
      state.time === "day" ? "Chloe: Stars need the night. The alarm clock is on your mantel, or wind it from this phone." : "Chloe: She's at the harbour point with a telescope.",
      "Chloe: Declination out here is west. The pole is not magnetic zero.",
      junior ? `Chloe: Magnetic ${stars}. She'll say harbour, then trail, then the pole.` : "Chloe: Let her say the order. Write it down like a person with a notebook.",
    ],
    lens: [
      "Chloe: The postcard told you where. The lamp won't give it up in daylight, or without violet.",
      "Chloe: Night, UV on, under the lighthouse lamp.",
      "Chloe: Starlight Night, flashlight on, base of the lamp.",
    ],
    vault: [
      "Chloe: The alcove is on the lookout, off the cedar edge. Night, prism, three rings.",
      junior ? "Chloe: The rings are labelled. Use the bearings in your notebook." : "Chloe: Unlabelled rings. Your notes are in harbour, trail, star order because Priya said so.",
      junior
        ? `Chloe: ${harbour}, then ${trail}, then ${stars}. Seat the prism first.`
        : "Chloe: I'm not reading your notebook out loud. Seat the prism and trust the three numbers you earned.",
    ],
    done: [
      "Chloe: You already did the thing.",
      "Chloe: Go look at the bay.",
      "Chloe: I'm proud of you. Don't fall off.",
    ],
  };
  const row = hints[goal] ?? hints.done;
  return row[Math.max(0, Math.min(2, tier))] ?? row[0];
}

export function vaultBlockers(state: SaveState): string[] {
  const missing: string[] = [];
  if (!state.puzzles.includes("compass")) missing.push("the harbour bearing");
  if (!state.puzzles.includes("blaze")) missing.push("the trail bearing");
  if (!state.flags.includes("priya-met")) missing.push("Priya's star alignment");
  if (!state.items.includes("prism-lens")) missing.push("the brass prism");
  if (state.time !== "night") missing.push("starlight");
  return missing;
}

export type InspectPage = { title: string; body: string; note?: Note };

const WRECK_BODY =
  "November 1887. The schooner Merry Widow, loaded with grain and a winter's stores, struck the lion's brow in a northwest blow. The harbour light held. Keeper Mara Hargreave brought the crew ashore and, the margin says, one chest she refused to call cargo. She marked a cache on the bluff with the Lion's Crest and wrote the bakery, not the harbour office.";

function page(title: string, body: string, noteId?: string): InspectPage {
  return noteId ? { title, body, note: { id: noteId, title, body } } : { title, body };
}

export function inspectCopy(id: string, state: SaveState): InspectPage {
  const junior = state.mode === "junior";
  switch (id) {
    case "corkboard": {
      if (state.puzzles.includes("vault")) {
        return page(
          "Corkboard",
          "The string has gone slack. Dock, cave, bakery, blazes, and the pole star all meet on one pin: the Lion's Crest cache. Mara's letter is the last thing on the board, and it asks for nothing else.",
          "cork-end",
        );
      }
      if (state.puzzles.includes("cipher")) {
        return page(
          "Corkboard",
          "You have pinned the postcard beside the harbour string. In your handwriting: PRISM UNDER THE LAMP. The crest's three whiskers were the shift. Night, violet light, and the lighthouse still owe you the glass.",
          "cork-prism",
        );
      }
      if (state.items.includes("torn-chart")) {
        return page(
          "Corkboard",
          "The lion sketch now has a torn chart beside it. Williams Cave was a shelf, not a tomb. Next string runs to the harbour dock: sight the brow the way Mara drew it, then let Hugh open the wreck book.",
          "cork-chart",
        );
      }
      return page(
        "Corkboard",
        "String runs from a sketch of the bluff to a pin in the harbour. In the margin, your handwriting: start with the trail pack. The Lion's Crest can wait until you have something to hold.",
        "cork-start",
      );
    }
    case "window":
      return page(
        "Bay window",
        "Isthmus Bay in the afternoon is a tray of turquoise under a haze of warm air. The escarpment is a dark lion on the far side of the village, chin in the water, brow lifted toward the lookout. At night the same profile is only a cutout against the stars, and the harbour lamp draws a slow line across it.",
      );
    case "hearth":
      return page(
        "Stone hearth",
        "Limestone from the same escarpment, laid up as a cottage hearth. In the mortar, scratched small and careful: MH 1887. The village tells the keeper's story sideways. The stone tells it in her own hand.",
        "hearth",
      );
    case "blotter":
      return page(
        "Blotter",
        "Your own handwriting, from before the case had teeth: the bluff has a profile if you stand on the harbour dock. Start with the pack by the door. The town will argue about the Merry Widow and the crest. Let it.",
        "blotter",
      );
    case "cafe-frame":
      return page(
        "Hargreave photograph",
        "A woman in a keeper's coat, a lion pin at her collar, Isthmus Bay behind her in hard summer light. Nora's pencil on the mat: M. Hargreave, 1887. Do not sell. The same lion is stamped on the chart, the postcard, and the wreck book's margin.",
        "cafe-frame",
      );
    case "wreck":
      return page("Merry Widow piling", WRECK_BODY, "wreck");
    case "lamp-plaque":
      return {
        title: "Under the lamp",
        body: state.puzzles.includes("cipher")
          ? state.time === "night"
            ? state.uvOn
              ? "Violet light finds a seated prism in a chipped socket under the red lantern. The postcard was telling the truth. It's yours to take."
              : "Something sits in the socket. Daylight white and the beam's gold won't wake it. The violet lamp will."
            : "The gallery is all glare off the bay. Wind the cottage clock and come back when the lantern is the brightest thing on the harbour."
          : "A chipped socket under the lamp, the size of a heavy prism. It means nothing until Mara's postcard does.",
      };
    case "owen-sign":
      return page(
        "Owen's board",
        "Back at first light. The blazes don't wander. The sinkholes don't either. White is the way home. — O. Redpath",
      );
    case "priya-sign":
      return page(
        "Bayside Astronomy",
        "Star talk after dusk, when the beam can be a pointer. If the sun is in your way, the cottage clock isn't. Declination on this shore is a westing, not a wish.",
      );
    case "sink-sign":
      return page(
        "Pothole",
        "Limestone sink. It looks like a shortcut into the escarpment and it is a drop. Owen was not being poetic, and a Second Chance is not a path.",
      );
    case "cave-mouth":
      return page(
        "Williams Cave",
        "Not a cavern. A crease in the escarpment where surveyors, and later a keeper, left what they needed found. The compass and the torn Lion's Crest chart sit on the sill in front of the mouth. The dark behind the lip is rock, not a door.",
        "cave-mouth",
      );
    case "blaze-margin":
      return page(
        "Blaze margin",
        junior
          ? "Painted in the margin and repainted in Owen's hand: white stays on the main trail, blue steps off, a stack turns and the top blaze leans. Your chart's smudged last square is the single white that brings you home. Read in order: white, left turn, blue, blue turn, white."
          : "Painted in the margin and repainted in Owen's hand: white is home, blue is a choice, a stack turns and the top mark leans. The smudged last square was never a lost trail. It is the walk back.",
        junior ? "blaze-margin-junior" : "blaze-margin",
      );
    case "view-plaque":
      return page(
        "Lookout plaque",
        "Two hundred feet above Georgian Bay. North along the cliffs: Cape Dundas, then Cabot Head at the tip of the peninsula. The lion's brow is the rock under your boots. The gap in the rail is the bay, not a path.",
        "view-plaque",
      );
    case "star-plate":
      if (state.time !== "night") {
        return page(
          "Star plate",
          "A brass plate set into the lookout stone, cut to be read when the beam is the only lamp. Sun and dew blank it. Wind the cottage clock if you want the sky to speak.",
        );
      }
      if (junior || state.flags.includes("priya-met")) {
        return page(
          "Star plate",
          `The beam pauses on the lion's brow and moves on. Declination at Lion's Head pulls the needle about nine degrees west, so true north reads ${stars}° magnetic. Mara's order for the cache is the harbour, then the trail, then this star.`,
          "star-plate",
        );
      }
      return page(
        "Star plate",
        "The beam pauses on the lion's brow and moves on. The needle is not the pole — declination on this shore pulls west. Mara's order was the dock, then the trail, then the sky. Let the astronomer say when the plate is allowed to become a number.",
        "star-plate-senior",
      );
    case "alcove":
      if (state.puzzles.includes("vault")) {
        return page(
          "Alcove",
          "The shutter stands open on a freshwater pearl and Mara's December letter. The crest was a promise to the next person who would rather understand the bluff than own it. The rail gap is still two hundred feet of bay. Leave it that way.",
          "alcove-open",
        );
      }
      if (vaultBlockers(state).length === 0) {
        return page(
          "Alcove",
          junior
            ? `The rings are awake. Seat the prism, then harbour ${harbour}°, trail ${trail}°, and the pole at ${stars}°. Mara wanted the cache found, not forced.`
            : "The rings are awake. Seat the prism and give them the three bearings in the order Priya kept: harbour, trail, then the pole. Forcing the shutter is how the escarpment keeps a secret.",
          "alcove-ready",
        );
      }
      return page(
        "Alcove",
        "A shuttered seam in the escarpment, lion-scratched around three rings and a socket the size of a lamp prism. The rail gap beside it is Georgian Bay, two hundred feet down. That is not the door.",
        "alcove-shut",
      );
    case "chart-read":
      return {
        title: "Torn chart",
        body: state.uvOn
          ? "Under violet light the blazes appear: a white, a left-hand turn, a blue, a blue turn, and a smudge where the last mark should be. The Lion's Crest is stamped in the corner, the same lion as the bakery frame and the wreck book."
          : "The blaze row is sun-bleached. The Lion's Crest is still stamped in the corner, whiskers and all. Violet light is what Mara trusted with the rest.",
      };
    case "log-read":
      return page("Harbour log, 1887", `${WRECK_BODY} Harbour bearing locked at ${harbour}°. The trail and the stars still owe the cache a number.`);
    case "letter":
      return {
        title: "Mara's letter",
        body: "December 1887. If you are reading this, you looked at the lion the way I did — from the dock, from the trail, and from the winter stars. The bay took the Merry Widow and spared the light. The prism, the blazes that bring a person home, and the crest I sent the bakery were never three secrets. They were one. This heart is a freshwater pearl, and it belongs to the next person who would rather understand a place than own it. Leave the bluff kinder than you found it. — Mara Hargreave, keeper.",
      };
    default:
      return { title: "Noted", body: "You file it away." };
  }
}

export function npcDialog(id: string, state: SaveState): DialogNode {
  const junior = state.mode === "junior";
  if (id === "hugh") return hugh(state, junior);
  if (id === "nora") return nora(state, junior);
  if (id === "owen") return owen(state, junior);
  return priya(state, junior);
}

const wreckNote: Note = { id: "wreck", title: "The Merry Widow", body: WRECK_BODY };

function hugh(state: SaveState, junior: boolean): DialogNode {
  const sightNote: Note = {
    id: "hugh",
    title: "Hugh's sight line",
    body: junior
      ? `From the harbour dock, the lion's brow bears ${harbour}°. That is Bearing 1. The wreck book comes after the notch agrees.`
      : "From the harbour dock, sight the lion's brow. It sits just east of northeast, where the escarpment takes the bay. The compass notch will agree when you are honest.",
  };
  const teach: DialogNode["choices"][number] = {
    label: "Teach me the sight.",
    action: { flag: "hugh-taught", note: sightNote },
    then: {
      speaker: "Captain Hugh MacLeod",
      text: "There. Line the brow up in the notch and lock the dial. The wreck book can wait until the bearing is yours. She numbered the harbour first for a reason.",
      choices: [
        { label: "Open the compass.", action: { puzzle: "compass" } },
        { label: "In a minute." },
      ],
    },
  };
  const wreckNext: DialogNode["choices"] = !state.items.includes("torn-chart")
    ? [{ label: "Cave first, then the dock." }]
    : state.flags.includes("hugh-taught")
      ? [{ label: "The brow is the bearing." }]
      : [teach, { label: "I'll look first." }];
  const wreck: DialogNode["choices"][number] = {
    label: "Tell me about the wreck.",
    action: { note: wreckNote },
    then: {
      speaker: "Captain Hugh MacLeod",
      text: "The Merry Widow broke on the brow in a November blow, 1887. Mara Hargreave kept the light, and she kept a chest the column for cargo never saw. Crest on the bluff. Letter to the bakery, not to this office. A story is not a degree. The sight line still has to be earned.",
      choices: wreckNext,
    },
  };
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "Hugh MacLeod, harbourmaster. The bay's honest today, which is not the same as kind. If you're chasing the old lion crest, the Bannister loop has swallowed more than one surveyor's kit. Williams Cave first. Then come stand on my dock and look at the cliff the way a keeper would.",
      choices: [
        wreck,
        { label: "I'll take the trail." },
      ],
    };
  }
  if (!state.flags.includes("hugh-taught")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: junior
        ? `That crest is Mara Hargreave's, keeper here in 1887. From this dock the lion's brow sits ${harbour} degrees — just east of northeast, where the escarpment takes Isthmus Bay. Sight it on your compass. The schooner in the margin can wait one honest look.`
        : "That crest is Mara Hargreave's. She drew the lion the way this dock sees it: brow on the escarpment, chin in the bay, just east of northeast. Your compass can finish the sentence. I won't say the number for someone who hasn't asked to be taught.",
      choices: [teach, wreck, { label: "I'll look first." }],
    };
  }
  if (!state.puzzles.includes("compass")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "The dial's on you. Put the lion's brow in the notch and lock it. A story about a schooner is not a bearing.",
      choices: [
        { label: "Sight it now.", action: { puzzle: "compass" } },
        wreck,
        { label: "Back to the dock." },
      ],
    };
  }
  if (!state.items.includes("harbour-log")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "You have the eye. This page is from the 1887 wreck book, the one my family was trusted with after the light was. The Merry Widow left a keeper's cache on the bluff, and Mara marked it with the crest. Harbour first. The trail and the stars still owe you a number. Don't invent a fourth.",
      choices: [
        {
          label: "Take the log page.",
          action: {
            item: "harbour-log",
            note: {
              id: "log",
              title: "Wreck log, 1887",
              body: `${WRECK_BODY} Harbour bearing locked at ${harbour}°.`,
            },
          },
        },
        wreck,
      ],
    };
  }
  return {
    speaker: "Captain Hugh MacLeod",
    text: "The harbour bearing stays put. Inland for the blazes, overhead for the pole. The piling by the boats will tell the wreck the same way twice, if you need it twice. She didn't leave a fourth number.",
    choices: [wreck, { label: "Aye, captain." }],
  };
}

function nora(state: SaveState, junior: boolean): DialogNode {
  const photo: DialogNode["choices"][number] = {
    label: "Who is in the photograph?",
    action: {
      note: {
        id: "nora-photo",
        title: "Nora's photograph",
        body: "The frame behind the bakery counter is Mara Hargreave, 1887, lion pin at her collar. Nora will not sell it. The postcard was written to this counter so dock gossip would not read the lamp.",
      },
    },
    then: {
      speaker: "Nora Bellamy",
      text: "Mara Hargreave. Keeper, not a customer, though she paid in letters. That lion pin is the same stamp as the one you're carrying, if you're carrying it. I don't sell the frame. I might race you for the postcard she hid behind it.",
      choices: state.items.includes("torn-chart") && !state.puzzles.includes("tart")
        ? [{ label: "Then start the rush.", action: { flag: "nora-met", puzzle: "tart" } }, { label: "After this tart." }]
        : [{ label: "Save me a tart." }],
    },
  };
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Nora Bellamy",
      text: "Butter tarts are hot, and mysteries keep until the coffee settles. If you come back with a lion on a scrap of chart, I'll know which photograph to take down. Until then you get a tart and no family history.",
      choices: [photo, { label: "Save me a tart." }],
    };
  }
  if (!state.puzzles.includes("tart")) {
    return {
      speaker: "Nora Bellamy",
      text: "That lion. There's a framed Hargreave photograph behind the counter — keeper's coat, bay behind her — and a postcard she sent this bakery before scrambled ink was fashionable. Beat the afternoon rush and they're yours. The card, and a cable-knit I should have stopped in October.",
      choices: [
        { label: "Start the rush.", action: { flag: "nora-met", puzzle: "tart" } },
        photo,
        { label: "Let me roll up my sleeves." },
      ],
    };
  }
  if (!state.puzzles.includes("cipher")) {
    return {
      speaker: "Nora Bellamy",
      text: junior
        ? "Postcard's yours. Count the whiskers on that lion — there are three — and step the alphabet back by the same number. I never trusted a scrambled tart or a scrambled letter, but Mara did, and she was right about the lamp."
        : "Postcard's yours. I never liked the scrambled alphabet. The lion on the stamp has opinions, if you count them. She wrote this counter so the dock wouldn't read the lamp before you did.",
      choices: [
        { label: "Look at the postcard.", action: { puzzle: "cipher" } },
        { label: "After this tart." },
      ],
    };
  }
  return {
    speaker: "Nora Bellamy",
    text: "Prism under the lamp. I read it over your shoulder and pretended I hadn't. The lighthouse keeps its own hours, and Hugh will pretend the bakery was never in the wreck book. Take the sweater if the wool still itches. You earned it.",
    choices: [{ label: "Thanks, Nora." }],
  };
}

function owen(state: SaveState, junior: boolean): DialogNode {
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Owen Redpath",
      text: "Owen Redpath. If you hike the Bannister loop, stay on the white blazes. Blue means you left the main Bruce Trail on purpose. The dark circles in the limestone are sinkholes. They pretend to be doors. They are not collecting hikers so much as keeping them.",
      choices: [{ label: "I'll watch my feet." }],
    };
  }
  if (!state.items.includes("blaze-guide")) {
    const takeGuide: DialogNode["choices"][number] = {
      label: "Take the guide.",
      action: {
        flag: "owen-met",
        item: "blaze-guide",
        note: {
          id: "owen",
          title: "Owen's blaze speech",
          body: junior
            ? "White stays, blue leaves, a stack turns and the top mark leans. Chart order once the UV lamp is on: white, turn left, blue, turn blue, and a single white to come home. Sinkholes are not shortcuts."
            : "White: main trail. Blue: side trail. Stacked blazes: turn, top mark leans the way. The smudged last mark is a single white — return to the main trail. Sinkholes are not shortcuts.",
        },
      },
    };
    return {
      speaker: "Owen Redpath",
      text: junior
        ? "Those faded squares are Bruce Trail speech. White stays. Blue steps off. A stacked pair turns, and the top blaze leans the way. Your chart, once the violet lamp wakes it, reads white, a left turn, blue, a blue turn — and the smudge is a single white, the walk home. Take the guide. Stay out of the sinks."
        : "Those faded squares are Bruce Trail speech. White stays on the main trail. Blue steps off it. A stacked pair means turn, and the top blaze leans the way you turn. Your last mark is smudged. A return to the main trail is always a single white. The ink won't read until something violet hits it. Take the guide, and stay out of the sinkholes.",
      choices: [
        takeGuide,
        {
          label: "Show me the bad ground.",
          then: {
            speaker: "Owen Redpath",
            text: "Two dark circles. One above the cottage side of the loop, one nearer the climb to the lookout. Step in and you get a Second Chance, not a shortcut. The guide is the part that gets you to the alcove.",
            choices: [{ ...takeGuide, label: "Then I'll take the guide." }],
          },
        },
      ],
    };
  }
  if (!state.puzzles.includes("blaze")) {
    return {
      speaker: "Owen Redpath",
      text: "Match the chart to the living blazes. Don't invent a prettier trail just because the margin is poetic. If a pothole looks like a door, it is a door into a Second Chance, and I have painted around enough of those.",
      choices: [
        { label: "Work the blazes.", action: { puzzle: "blaze" } },
        { label: "Noted." },
      ],
    };
  }
  return {
    speaker: "Owen Redpath",
    text: junior
      ? `The margin bearing from Williams Cave to the alcove is ${trail} degrees. You earned it by walking, not by guessing. The cliff path is marked. The gap in the lookout rail is two hundred feet of Georgian Bay.`
      : "The cave-to-alcove bearing is in the margin now because you matched the blazes, not because I recited it. The cliff path is marked. The gap in the lookout rail is not a blaze and not a dare.",
    choices: [{ label: "I'll keep the white ones." }],
  };
}

function priya(state: SaveState, junior: boolean): DialogNode {
  const logStar: DialogNode["choices"][number] = {
    label: "Log the star bearing.",
    action: {
      flag: "priya-met",
      note: {
        id: "priya",
        title: "Priya's alignment",
        body: junior
          ? `Magnetic bearing to true north: ${stars}° (declination about 9° west). Vault order: harbour ${harbour}°, trail ${trail}°, stars ${stars}°.`
          : `Declination about 9° west. Logged from the beam, not from a wish: true north reads ${stars}° magnetic. Vault order, because she was exact: harbour ${harbour}°, trail ${trail}°, then the pole.`,
      },
    },
  };
  if (state.flags.includes("priya-met")) {
    return {
      speaker: "Dr. Priya Nair",
      text: junior
        ? `The pole still sits at magnetic ${stars}. Harbour ring, trail ring, then the stars. There is a brass plate on the lookout that agrees, if you read it while the beam is moving. The vault will not open just because the sky is pretty.`
        : "The pole has not wandered since you wrote it down. Harbour, then trail, then the sky. The lookout plate is a check, not a new secret. The beam will swing whether you are ready. The vault will not.",
      choices: [{ label: "I have it in the book." }],
    };
  }
  return {
    speaker: "Dr. Priya Nair",
    text: junior
      ? `Priya Nair, Bayside Astronomy. Mara's chart puts the pole star over the lion. Out here the needle sits nine degrees west of true north, so the pole reads ${stars} on your compass — not zero. Watch the beam pause on the brow. The keeper's order is harbour, then the trail, then this.`
      : "Priya Nair. The beam is a poor telescope and a fine pointer. It sweeps Isthmus Bay and hesitates, just once, on the lion's brow. Magnetic north is not the pole here — declination pulls the needle west by about nine degrees. Read that on the compass, not on a wish. Mara's order was the dock, then the trail, then the sky.",
    choices: [
      logStar,
      {
        label: "What is the beam doing?",
        then: {
          speaker: "Dr. Priya Nair",
          text: "Turning, the way a harbour lamp has turned since before either of us was hired by a shoreline. Mara used it as a finger. One pass, the brow. She hid the third number in that pause, and in the declination every sailor on this bay already argues about. I won't write it for you until you ask to log it.",
          choices: [logStar, { label: "Let me watch another pass." }],
        },
      },
    ],
  };
}

export function caesar(text: string, shift: number): string {
  return text.replace(/[A-Z]/g, (ch) => String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 - (shift % 26) + 260) % 26)));
}

export const CIPHER_TEXT = "SULVP XQGHU WKH ODPS";
export const CIPHER_PLAIN = "PRISM UNDER THE LAMP";

export const BLAZE_SOLUTION = ["white", "turn-left", "blue", "turn-blue", "white"] as const;
export type BlazeMark = (typeof BLAZE_SOLUTION)[number] | "blank";

export function tolerance(mode: Difficulty): number {
  return mode === "junior" ? 5 : 2;
}

export function canVisit(zone: ZoneId, state: SaveState): boolean {
  if (zone === "trail") return state.items.includes("uv-flashlight") || state.visited.includes("trail");
  if (zone === "lookout") return state.items.includes("torn-chart") || state.visited.includes("lookout");
  return true;
}
