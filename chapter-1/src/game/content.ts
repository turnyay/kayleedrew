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
    { id: "gear", text: "Take the trail pack from the cottage hooks.", done: state.items.includes("uv-flashlight") },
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
      "Chloe: You are still in your socks, detective. The door has hooks.",
      "Chloe: Trail pack, cottage wall, lake side of the room.",
      "Chloe: Pick up the UV flashlight on the hooks.",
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
      junior ? "Chloe: A shade south of east. Read the dial." : "Chloe: The notch is the answer. Don't ask me for a number I already watched you earn.",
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

export function inspectCopy(id: string, state: SaveState): { title: string; body: string } {
  switch (id) {
    case "corkboard":
      return {
        title: "Corkboard",
        body: "String runs from a sketch of the bluff to a pin in the harbour. In the margin, your handwriting: start with the trail pack. The crest can wait until you have something to hold.",
      };
    case "window":
      return {
        title: "Bay window",
        body: "Isthmus Bay in the afternoon is a tray of turquoise. The escarpment is a dark lion on the far side of the village, chin down, brow up.",
      };
    case "lamp-plaque":
      return {
        title: "Under the lamp",
        body: state.puzzles.includes("cipher")
          ? state.time === "night"
            ? state.uvOn
              ? "Violet light finds a seated prism in a chipped socket. It's yours to take."
              : "Something glints. Daylight white won't wake it. The violet lamp will."
            : "The gallery is all glare. Wind the cottage clock and come back under the stars."
          : "A chipped socket under the lamp. It means nothing until the postcard does.",
      };
    case "owen-sign":
      return {
        title: "Owen's board",
        body: "Back at first light. The blazes don't wander. The sinkholes don't either. — O. Redpath",
      };
    case "priya-sign":
      return {
        title: "Bayside Astronomy",
        body: "Star talk after dusk. If the sun is in your way, the cottage clock isn't.",
      };
    case "sink-sign":
      return {
        title: "Pothole",
        body: "Limestone sink. It looks like a shortcut and it is not. Owen was not being poetic.",
      };
    case "view-plaque":
      return {
        title: "Lookout plaque",
        body: "Two hundred feet above Georgian Bay. North along the cliffs: Cape Dundas, then Cabot Head at the tip of the peninsula. The lion's brow is the rock under your boots. The gap in the rail is not a path.",
      };
    case "chart-read":
      return {
        title: "Torn chart",
        body: state.uvOn
          ? "Under violet light the blazes appear: a white, a left-hand turn, a blue, a blue turn, and a smudge where the last mark should be."
          : "The blaze row is sun-bleached. The lion crest is still stamped in the corner.",
      };
    case "log-read":
      return { title: "Harbour log", body: ITEM_META["harbour-log"].blurb };
    case "letter":
      return {
        title: "Mara's letter",
        body: "December 1887. If you are reading this, you looked at the lion the way I did — from the dock, from the trail, and from the winter stars. The bay took the Merry Widow and spared the light. This heart is a freshwater pearl, and it belongs to the next person who would rather understand a place than own it. Leave the bluff kinder than you found it. — Mara Hargreave, keeper.",
      };
    default:
      return { title: "Noted", body: "You file it away." };
  }
}

export function npcDialog(id: string, state: SaveState): DialogNode {
  const junior = state.mode === "junior";
  if (id === "hugh") return hugh(state, junior);
  if (id === "nora") return nora(state);
  if (id === "owen") return owen(state);
  return priya(state, junior);
}

function hugh(state: SaveState, junior: boolean): DialogNode {
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "Hugh MacLeod, harbourmaster. The bay's honest today. If you're chasing the old lion crest, the Bannister loop has swallowed more than one surveyor's kit. Cave first. Then come sight the cliff from my dock.",
      choices: [{ label: "I'll take the trail." }],
    };
  }
  if (!state.flags.includes("hugh-taught")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: junior
        ? `That crest is Mara Hargreave's, keeper here in 1887. From this dock the lion's brow sits ${harbour} degrees — a shade south of east, where the escarpment takes the bay. Sight it on your compass.`
        : "That crest is Mara Hargreave's. She drew the lion the way this dock sees it: brow on the escarpment, chin in the bay, a shade south of east. Your compass can finish the sentence. I won't say the number twice if you haven't asked me to teach it.",
      choices: [
        {
          label: "Teach me the sight.",
          action: {
            flag: "hugh-taught",
            note: {
              id: "hugh",
              title: "Hugh's sight line",
              body: junior
                ? `From the harbour dock, the lion's brow bears ${harbour}°.`
                : "From the harbour dock, sight the lion's brow. It sits a shade south of east. The compass notch will agree when you are honest.",
            },
          },
          then: {
            speaker: "Captain Hugh MacLeod",
            text: "There. Line the brow up in the notch and lock the dial. The wreck book can wait until the bearing is yours.",
            choices: [
              { label: "Open the compass.", action: { puzzle: "compass" } },
              { label: "In a minute." },
            ],
          },
        },
        { label: "I'll look first." },
      ],
    };
  }
  if (!state.puzzles.includes("compass")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "The dial's on you. Put the lion's brow in the notch.",
      choices: [
        { label: "Sight it now.", action: { puzzle: "compass" } },
        { label: "Back to the dock." },
      ],
    };
  }
  if (!state.items.includes("harbour-log")) {
    return {
      speaker: "Captain Hugh MacLeod",
      text: "You have the eye. This page is from the 1887 wreck book. A schooner called the Merry Widow left a keeper's cache on the bluff, and Mara marked it with the crest. Harbour first. The trail and the stars still owe you a number.",
      choices: [
        {
          label: "Take the log page.",
          action: {
            item: "harbour-log",
            note: {
              id: "log",
              title: "Wreck log, 1887",
              body: `The Merry Widow. Mara's cache sits on the bluff. Harbour bearing locked at ${harbour}°.`,
            },
          },
        },
      ],
    };
  }
  return {
    speaker: "Captain Hugh MacLeod",
    text: "The harbour bearing stays put. Inland for the blazes, overhead for the pole. Don't invent a fourth number. She didn't.",
    choices: [{ label: "Aye, captain." }],
  };
}

function nora(state: SaveState): DialogNode {
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Nora Bellamy",
      text: "Butter tarts are hot, and mysteries keep. If you come back with a lion on a scrap of chart, I'll know which photograph to take down.",
      choices: [{ label: "Save me a tart." }],
    };
  }
  if (!state.puzzles.includes("tart")) {
    return {
      speaker: "Nora Bellamy",
      text: "That lion. There's a framed Hargreave photograph behind the counter, and a postcard she sent this bakery before the ink was fashionable. Beat the afternoon rush and they're yours — the card, and a sweater I should have stopped knitting in October.",
      choices: [
        {
          label: "Start the rush.",
          action: { flag: "nora-met", puzzle: "tart" },
        },
        { label: "Let me roll up my sleeves." },
      ],
    };
  }
  if (!state.puzzles.includes("cipher")) {
    return {
      speaker: "Nora Bellamy",
      text: "Postcard's yours. I never liked the scrambled alphabet. The lion on the stamp has opinions, if you count them.",
      choices: [
        { label: "Look at the postcard.", action: { puzzle: "cipher" } },
        { label: "After this tart." },
      ],
    };
  }
  return {
    speaker: "Nora Bellamy",
    text: "Prism under the lamp, was it? The lighthouse keeps its own hours. Take the sweater if you haven't. You earned the itch.",
    choices: [{ label: "Thanks, Nora." }],
  };
}

function owen(state: SaveState): DialogNode {
  if (!state.items.includes("torn-chart")) {
    return {
      speaker: "Owen Redpath",
      text: "Owen Redpath. If you hike the Bannister loop, stay on the white blazes. The blue ones are a choice. The dark circles in the limestone are not a path, whatever they pretend.",
      choices: [{ label: "I'll watch my feet." }],
    };
  }
  if (!state.items.includes("blaze-guide")) {
    return {
      speaker: "Owen Redpath",
      text: "Those faded squares are Bruce Trail speech. White stays on the main trail. Blue steps off it. A stacked pair means turn, and the top blaze leans the way you turn. Your last mark is smudged — a return to the main trail is always a single white. The ink won't read until something violet hits it. Take the guide anyway, and stay out of the sinkholes.",
      choices: [
        {
          label: "Take the guide.",
          action: {
            flag: "owen-met",
            item: "blaze-guide",
            note: {
              id: "owen",
              title: "Owen's blaze speech",
              body: "White: main trail. Blue: side trail. Stacked blazes: turn, top mark leans the way. The smudged last mark is a single white — return to the main trail. Sinkholes are not shortcuts.",
            },
          },
        },
      ],
    };
  }
  if (!state.puzzles.includes("blaze")) {
    return {
      speaker: "Owen Redpath",
      text: "Match the chart. Don't invent a prettier trail. And if a pothole looks like a door, it is a door into a Second Chance.",
      choices: [
        { label: "Work the blazes.", action: { puzzle: "blaze" } },
        { label: "Noted." },
      ],
    };
  }
  return {
    speaker: "Owen Redpath",
    text: `The margin bearing from the cave to the alcove is ${trail} degrees. You earned it. The cliff path is marked. The gap in the lookout rail is not.`,
    choices: [{ label: "I'll keep the white ones." }],
  };
}

function priya(state: SaveState, junior: boolean): DialogNode {
  if (state.flags.includes("priya-met")) {
    return {
      speaker: "Dr. Priya Nair",
      text: `The pole still sits at magnetic ${stars}. Harbour ring, trail ring, then the stars. The beam will swing whether you are ready or not. The vault will not.`,
      choices: [{ label: "I have it in the book." }],
    };
  }
  return {
    speaker: "Dr. Priya Nair",
    text: junior
      ? `Priya Nair, Bayside Astronomy. Mara's chart puts the pole star over the lion. Out here the needle sits nine degrees west of true north, so the pole reads ${stars} on your compass — not zero. The keeper's order is harbour, then the trail, then this.`
      : "Priya Nair. The beam is a poor telescope and a fine pointer. Magnetic north is not the pole here — declination pulls the needle west by about nine degrees. Read the pole on the compass, not on a wish. Mara's order was the dock, then the trail, then the sky.",
    choices: [
      {
        label: "Log the star bearing.",
        action: {
          flag: "priya-met",
          note: {
            id: "priya",
            title: "Priya's alignment",
            body: `Magnetic bearing to true north: ${stars}° (declination about 9° west). Vault order: harbour ${harbour}°, trail ${trail}°, stars ${stars}°.`,
          },
        },
      },
      { label: "Let me watch the beam." },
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
