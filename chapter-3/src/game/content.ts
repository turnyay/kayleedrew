import { CLUE_IDS, WEAR_IDS, type ItemId, type FlagKey, type ZoneId, type PuzzleId } from "../../shared/protocol";
import type { SaveState, Note } from "./state";

export const CLUES: ItemId[] = [...CLUE_IDS];
export const WARDROBE: ItemId[] = [...WEAR_IDS];
const clue = (name: string, blurb: string) => ({ name, blurb, kind: "clue" as const });
const wear = (name: string) => ({ name, kind: "wear" as const, blurb: "" });
export const ITEM_META: Record<ItemId, { name: string; blurb: string; kind: "wear" | "clue" }> = {
  "missing-poster": clue(
    "Missing • Remi",
    "On festival day, Remi and I always walk from Rose Lane down to the harbour. This morning the gate was open. My little Yorkie and her treat tin are gone. Mrs Finch is waiting inside Rose Cottage. She saw someone come back…",
  ),
  "field-kit": clue("Field kit", "A plaster kit and a pocket UV lamp. Switch on UV before examining invisible ink."),
  "treat-tin": clue(
    "Remi’s treat tin",
    "A dent where she used to bat it off the step. Still a biscuit or two inside. Someone left it on the Honeybun counter.",
  ),
  "red-thread": clue(
    "Snag of red silk",
    "A strand from the carrier caught on June’s flower cart. Gold thread along the edge, and a smear of honey.",
  ),
  "print-cast": clue(
    "Plaster cast",
    "A star with one point chipped. The heavy tracks turn east on Rose Lane, then south down Market Lane to the flower stalls. The lighter ones double back to our empty biscuit shelf.",
  ),
  "order-slip": clue(
    "Bakery order",
    "One bag of tiny dog biscuits, charged to the Lantern Fair. On the back: left luggage, Orchard Flyer, Old Station.",
  ),
  "ticket-stub": clue(
    "Orchard Flyer stub",
    "This ticket doubles as a locker key. Punch the actual departure time, not the printed one. Check the station board.",
  ),
  "claim-check": clue(
    "Parcel claim",
    "Parcel 17 • Empty carrier collected yesterday. The sender’s name has been torn off. The Post Office on Rose Lane keeps a dispatch book. Why order a carrier before Remi went missing?",
  ),
  "mail-route": clue(
    "Mountain mail • Parcel 17",
    "The Post Office recorded a return address: Cider Mill. Someone pencilled “rehearsal above the pass” in the margin. The Old Mail Trail starts just west of the Post Office.",
  ),
  stencil: clue(
    "Stencil • WBMF",
    "The mill packer sets each letter one ahead. Undo that shift on the press to read the surname.",
  ),
  "prop-label": clue(
    "Property of VALE",
    "Felix Vale, illusionist. The carrier belongs to his act, but any of the crew could have taken it. A fresh star print in the mill yard points up Split Pine Trail. Look for the wooden sign at the pass.",
  ),
  "trail-bow": clue(
    "Remi’s red bow",
    "My crooked gold stitch, right where I mended her bow! It’s caught on the Apple Run side of the sign. Remi went uphill toward Russet Orchard, not down to the station.",
  ),
  "bell-score": clue(
    "Five-note call",
    "The orchard rehearsal call: low, high, middle, high, low. Follow Nursery Ridge east to Fern Glasshouse. Iris photographed the shortcut back into town.",
  ),
  "photo-plate": clue(
    "Glass negative",
    "A Yorkie’s nose peeks out of a carrier. The hand on the handle wears a crescent ring. The figure is descending Bell Trail toward the Clock Tower on Main Street. Remi’s back in town!",
  ),
  "star-heel": clue(
    "Chipped heel plate",
    "Found in the tower’s lost-property box. The broken point fits the plaster cast exactly. A fairground maker’s stamp is on the back.",
  ),
  "foil-pass": clue(
    "Performers’ pass",
    "Only three performers have star boots: Bea the dancer, Kit the juggler and Felix the magician. Take this backstage at Velvet Theatre.",
  ),
  "cue-sheet": clue(
    "Costume sheet",
    "Bea wears a sun, Kit a comet, Felix a crescent ring. Tonight: Pip the stage dog is home with a sore paw. The vanishing act is CANCELLED.",
  ),
  "dock-key": clue(
    "Brass key • Reed Boathouse",
    "The inn’s spare key opens the cover over a carrier lock. The man who borrowed the original is across the room. The boathouse is one block south, on Reed Walk.",
  ),
  ribbon: clue(
    "Costume ribbons",
    "A strip from Felix’s coat: red at the collar, blue in the middle, gold at the hem. Set the carrier stops in that order at Reed Boathouse.",
  ),
  "remi-tag": clue(
    "Heart-shaped tag",
    "REMI • ROSE COTTAGE. There’s a little wet nose nudging the door open! Stand by the carrier and shake the tin for her.",
  ),
  "trail-skates": clue(
    "Trail skates",
    "Clip-on wheels. Glide faster downhill automatically, even when following a route from the map.",
  ),
  "apple-biscuit": clue("Apple biscuit", "A spare dog treat from the orchard. Remi always saves the crunchy edge for last."),
  "family-photo": clue(
    "First day together",
    "A photo of the day I brought Remi home. She was so little she fell asleep in the pocket of my coat.",
  ),
  "honey-knit": wear("Honey cable knit"),
  "berry-gingham": wear("Blackberry check"),
  "ink-stripe": wear("Ink stripe"),
  "fern-shirt": wear("Fern blouse"),
  "orchard-coat": wear("Orchard trench"),
  "plum-mac": wear("Plum raincoat"),
  "stage-cape": wear("Velvet stage coat"),
  "moss-cords": wear("Moss cargos"),
  "ginger-plaid": wear("Ginger plaid"),
  "midnight-jeans": wear("Midnight denim"),
  "mud-boots": wear("Orchard boots"),
  "canvas-shoes": wear("Canvas shoes"),
  "sun-hat": wear("Straw sunhat"),
  "berry-beret": wear("Berry beret"),
  "fair-cap": wear("Fairground cap"),
  "rose-specs": wear("Rose glasses"),
  "heart-locket": wear("Remi locket"),
};
export const REWARDS: Record<PuzzleId, ItemId> = {
  tracks: "print-cast",
  tickets: "claim-check",
  press: "prop-label",
  chimes: "star-heel",
  kennel: "remi-tag",
};

// Each entry supplies the notebook, hints and the next physical interaction
// for Auto-test. Pickups can be found early; witnesses and locks need proof.
type Step = {
  target: `pickup:${ItemId}` | `puzzle:${PuzzleId}` | `inspect:${string}` | `npc:${string}`;
  text: string;
  hint: string;
  answer?: string;
  flag?: FlagKey;
};
const steps: Step[] = [
  {
    target: "npc:neighbour",
    flag: "neighbour",
    text: "Ask Mrs Finch at Rose Cottage what she saw.",
    hint: "Walk through the front door. Talk to the neighbour at the back.",
  },
  {
    target: "pickup:field-kit",
    text: "Pick up the field kit inside the cottage.",
    hint: "Check the little display near the cottage entrance.",
  },
  {
    target: "inspect:gate",
    flag: "gate",
    text: "Examine the broken gate latch at the cottage.",
    hint: "The latch is on a workbench inside. Look closely at the mud.",
  },
  {
    target: "puzzle:tracks",
    text: "Put the garden prints in order at Rose Cottage.",
    hint: "An overlapping print came later. Which mark lies beneath all the others?",
    answer: "Paws, star heel, heavy pair, lone boot coming back.",
  },
  {
    target: "npc:florist",
    flag: "florist",
    text: "Show the cast to June in Market Square.",
    hint: "Head east along Rose Lane. Turn south on Market Lane, then east on Main Street to June’s flowers.",
  },
  {
    target: "npc:baker",
    flag: "baker",
    text: "Trace the honey to Honeybun Bakery.",
    hint: "Honeybun is the next block west on Main Street. Ask about the visitor with the carrier.",
  },
  {
    target: "pickup:treat-tin",
    text: "Recover Remi’s tin inside the bakery.",
    hint: "Check beside the baker. You’ll need something Remi recognises.",
  },
  {
    target: "npc:porter",
    flag: "porter",
    text: "Follow the order slip to the Old Station porter.",
    hint: "Stay on Main Street. The station is one more block west of the bakery.",
  },
  {
    target: "inspect:timetable",
    flag: "timetable",
    text: "Read the delays at Old Station.",
    hint: "Look up the train on your ticket stub.",
  },
  {
    target: "puzzle:tickets",
    text: "Open the left-luggage locker at Old Station.",
    hint: "Add the delay to the Orchard Flyer’s printed departure.",
    answer: "17:15 plus 25 minutes. Punch 1740.",
  },
  {
    target: "inspect:dispatch",
    text: "Trace parcel 17 in the Post Office dispatch book.",
    hint: "Go one block north from Old Station via Post Road. The ledger is open on the desk inside the Post Office.",
  },
  {
    target: "npc:miller",
    flag: "miller",
    text: "Take the Old Mail Trail to Cider Mill.",
    hint: "Leave Rose Lane at the west end. Follow the trail north through the woods or choose Show region on the map and Walk to Cider Mill.",
  },
  {
    target: "puzzle:press",
    text: "Read the delivery stencil on the mill press.",
    hint: "Reverse the packer’s shift. W was originally V.",
    answer: "Step every wheel back once to print VALE.",
  },
  {
    target: "inspect:bow",
    text: "Search the trail sign at Split Pine Pass.",
    hint: "Climb Split Pine Trail from the mill. Examine the red scrap on the sign below the forked pine.",
  },
  {
    target: "npc:grower",
    flag: "grower",
    text: "Show Remi’s bow to the grower at Russet Orchard.",
    hint: "Take Apple Run east from the pass, then climb to the high orchard.",
  },
  {
    target: "npc:botanist",
    flag: "botanist",
    text: "Find the photographer at Fern Glasshouse.",
    hint: "Follow Nursery Ridge east to the glasshouse. Ask about the glass plate.",
  },
  {
    target: "inspect:plate",
    text: "Use UV on the glasshouse negative.",
    hint: "Turn on the UV lamp in the toolbar, then inspect the plate.",
    answer: "The ring is a crescent. The route leads back to the town clock.",
  },
  {
    target: "npc:keeper",
    flag: "keeper",
    text: "Descend Bell Trail and show the photo at the Clock Tower.",
    hint: "Bell Trail leads down to Stage Lane. Turn west at Main Street. The Clock Tower is just east of Market Square.",
  },
  {
    target: "puzzle:chimes",
    text: "Play the orchard call at the Clock Tower.",
    hint: "Read the five-note call in your clues. It sounds the same backwards.",
    answer: "Low, high, middle, high, low.",
  },
  {
    target: "npc:vendor",
    flag: "vendor",
    text: "Trace the heel plate to the Lantern Fair.",
    hint: "Walk west past Market Square and south on Market Lane. The fair is one block down, on Lantern Street.",
  },
  {
    target: "npc:dresser",
    flag: "dresser",
    text: "Check costumes at Velvet Theatre after dark.",
    hint: "Go to the east end of Main Street. Switch to Night for the show and talk to the dresser inside.",
  },
  {
    target: "npc:innkeeper",
    flag: "innkeeper",
    text: "Ask at Lantern Inn about the missing performer.",
    hint: "Follow Stage Lane south one block, then turn west on Lantern Street. Ask Mae about her guest book.",
  },
  {
    target: "npc:suspect",
    flag: "accused",
    text: "Identify the thief at Lantern Inn and present proof.",
    hint: "Compare the photograph with the costume sheet. Who wears that ring?",
    answer: "Felix Vale. The crescent ring ties him to the carrier.",
  },
  {
    target: "npc:suspect",
    flag: "confession",
    text: "Find out why the thief returned to the cottage.",
    hint: "Press the performer at the inn about the treat tin.",
  },
  {
    target: "puzzle:kennel",
    text: "Open the carrier at Reed Boathouse at night.",
    hint: "Go south down Bell Street and turn west at the water. Reed Boathouse faces the middle pier. Use the coat colours from top to bottom.",
    answer: "Red, blue, gold.",
  },
  {
    target: "npc:remi",
    flag: "ending-seen",
    text: "Call Remi over with her treat tin.",
    hint: "Approach the little Yorkie at the open carrier. Shake the tin!",
  },
];

const findings: Record<string, ItemId> = { dispatch: "mail-route", bow: "trail-bow", plate: "photo-plate" };
function complete(step: Step, state: SaveState) {
  if (step.flag) return state.flags.includes(step.flag);
  const [kind, id] = step.target.split(":");
  if (kind === "inspect") return state.items.includes(findings[id]);
  return kind === "puzzle" ? state.puzzles.includes(id as PuzzleId) : state.items.includes(id as ItemId);
}
export function tasks(state: SaveState) {
  return steps.map((s) => ({ ...s, id: s.flag ?? s.target, done: complete(s, state) }));
}
export function goalId(state: SaveState) {
  return tasks(state).find((t) => !t.done)?.id ?? "done";
}
export function phoneHint(who: "sam" | "chloe", state: SaveState, tier: number, goal = goalId(state)) {
  const step = tasks(state).find((t) => t.id === goal);
  if (!step) return "Give Remi a scratch behind the ears for me.";
  if (who === "sam") return `I’d follow this lead: ${step.text} The map can plot a walk there, even on your first visit.`;
  if (state.mode === "senior") return step.hint;
  return tier === 0 ? step.text : tier === 1 ? step.hint : (step.answer ?? step.hint);
}
export function canVisit(zone: ZoneId, state: SaveState) {
  return state.visited.includes(zone);
}

const evidence: Record<FlagKey, [string, string]> = {
  neighbour: [
    "Mrs Finch",
    "A stranger lifted Remi into a red carrier. He came back alone, then left with her tin. I saved the latch and the prints at the gate. Take your field kit.",
  ],
  gate: [
    "Garden latch",
    "No accident. Someone slid a wire through the catch. Remi’s paw marks are underneath a boot print. The mud samples are on the other table.",
  ],
  florist: [
    "June • florist",
    "I saw that star in a crushed marigold! His carrier snagged on my flower cart. Smell the honey on this thread? Honeybun Bakery is just down Main Street, past the bookshop.",
  ],
  baker: [
    "Nell • baker",
    "He shook that tin and a tiny dog barked. He bought biscuits and hurried west toward Old Station. I thought he was catching a train. Take his order slip, and don’t forget the tin.",
  ],
  porter: [
    "Otis • porter",
    "He never boarded! He stuffed a receipt in the locker and took the road uphill. The ticket opens it if you punch the actual departure time. Check the board.",
  ],
  timetable: ["Departures", "Orchard Flyer • 17:15 • 25 minutes late. The other two trains ran on time."],
  miller: [
    "Ash • miller",
    "Parcel 17? I sent that carrier down to town yesterday. Today someone brought it back up, with a little dog inside. The crew went up to rehearse. Decode the stencil on my press to see who ordered it.",
  ],
  grower: [
    "Cleo • apple grower",
    "I saw a Yorkie with half a red bow! At the first five notes she barked so loudly they stopped rehearsing. They took the ridge path past Fern Glasshouse. Iris was up there with a camera.",
  ],
  botanist: [
    "Iris • photographer",
    "I was photographing the festival from the ridge. Someone hurried down the trail with a carrier just as I opened the shutter. I marked a detail in invisible ink. Try your lamp on the glass plate.",
  ],
  keeper: [
    "Ed • tower keeper",
    "That man cut across Main Street as the clock struck. Something came off his boot on the steps. I locked it in lost property. The latch plays the same five notes they practise up at the orchard.",
  ],
  vendor: [
    "Kit • boot maker & juggler",
    "My handiwork. I made three pairs for the show. I was juggling when the dog went missing, but you don’t have to trust me. Show my pass to the theatre dresser tonight.",
  ],
  dresser: [
    "Jean • dresser",
    "I stitched all three costumes. This sheet lists every ring. We called off the magic act when Pip hurt his paw. Someone went to Lantern Inn to argue about it.",
  ],
  innkeeper: [
    "Mae • innkeeper",
    "A performer borrowed the boathouse key for a ‘surprise’. I heard a little bark from the reeds. Take the spare. The performers’ representative is right over there.",
  ],
  accused: [
    "The crescent",
    "Felix Vale wore the crescent ring in Iris’s photograph. The carrier bears his name, and his chipped heel matches the cast.",
  ],
  confession: [
    "Felix Vale",
    "I took Remi to replace Pip. I went back for her tin to coax her out at rehearsal. She was frightened, so I brought her down Bell Trail. I left her at Reed Boathouse while I came for the key. Take my ribbons. I’ll tell the festival board.",
  ],
  "ending-seen": [
    "Remi is home",
    "Felix Vale took Remi to replace his injured stage dog. The festival cancelled his act and he confessed. Remi is safe in my arms. One shake of the tin, two happy barks, and we’re going home together.",
  ],
};
export function flagNote(flag: FlagKey): Note {
  const [title, body] = evidence[flag];
  return { id: flag === "ending-seen" ? "ending" : flag, title, body };
}
type Page = { title: string; body: string; flag?: FlagKey; item?: ItemId };
function missing(target: string, state: SaveState) {
  const first = steps.find((s) => !complete(s, state));
  if (!first || first.target === target || steps.some((s) => s.target === target && complete(s, state))) return null;
  return `I need another lead first. ${first.text}`;
}
export function inspectCopy(id: string, state: SaveState): Page {
  const reason = missing(`inspect:${id}`, state);
  if (reason) return { title: "Something’s missing", body: reason };
  const item = findings[id];
  if (item) {
    if (id === "plate" && !state.uvOn)
      return { title: "A dark glass plate", body: "A violet lamp might bring out the photographer’s markings." };
    return { title: ITEM_META[item].name, body: ITEM_META[item].blurb, item };
  }
  const flag = id === "gate" ? "gate" : "timetable";
  return { ...flagNote(flag), flag };
}
export function puzzleBlocker(id: PuzzleId, state: SaveState): string | null {
  return (
    missing(`puzzle:${id}`, state) ??
    (id === "kennel" && state.time !== "night" ? "The carrier is brought here after dark. Switch to Night." : null)
  );
}
export type DialogNode = {
  speaker: string;
  text: string;
  choices: { label: string; flag?: FlagKey; item?: ItemId; then?: DialogNode }[];
};
const handoffs: Partial<Record<FlagKey, ItemId>> = {
  florist: "red-thread",
  baker: "order-slip",
  porter: "ticket-stub",
  miller: "stencil",
  grower: "bell-score",
  vendor: "foil-pass",
  dresser: "cue-sheet",
  innkeeper: "dock-key",
  confession: "ribbon",
};
const neighbours: Record<string, [string, string, string]> = {
  guide: [
    "Rowan • town guide",
    "You’re on Main Street. That’s June behind me with the flowers. West takes you to Honeybun and the station. Follow the clock east for the theatre.",
    "If you’re looking for the boot maker, Kit has a stall at the Lantern Fair. Follow Market Lane down toward the lake.",
  ],
  postmistress: [
    "Dot • postmistress",
    "If you’re tracing a parcel, bring me the claim check from the station. We keep a copy of every dispatch here.",
    "Look up 17 in that book. After the post office, turn right as you leave. The first trail arch on your right is the Old Mail Trail.",
  ],
  dancer: [
    "Bea • dancer",
    "They cancelled the dog act. Pip means the world to us. Nobody from the troupe would risk his sore paw for a show.",
    "Kit and I both wear star boots. The way to tell us apart on a dark stage? Our rings. Ask Jean at the theatre tonight.",
  ],
  ferryman: [
    "Gus • ferryman",
    "These are the Reed Walk docks. You can see the inn up Bell Street. They keep the spare keys to the boats.",
    "I heard a little bark in the boathouse! Mae at Lantern Inn keeps the spare key. It’s one block north.",
  ],
};
export function personName(id: string) {
  if (neighbours[id]) return neighbours[id][0];
  if (id === "suspect") return "Festival representative";
  if (id === "remi") return "Remi";
  return evidence[id as FlagKey][0];
}
function accuse(): DialogNode {
  const speaker = "Festival representative";
  const retry = (text: string): DialogNode => ({ speaker, text, choices: [{ label: "Let me check my notebook." }] });
  return {
    speaker,
    text: "Three performers wear those boots. Who are you accusing of taking Remi?",
    choices: [
      { label: "Bea, the dancer.", then: retry("Bea’s ring is a sun. Compare it to the photograph.") },
      {
        label: "Felix Vale, the magician.",
        then: {
          speaker: "Felix Vale",
          text: "Half the crew can borrow my props. What puts me on that road?",
          choices: [
            {
              label: "The carrier has your name on it.",
              then: retry("That proves who bought the carrier, not who was holding it."),
            },
            { label: "The hand in the photo wears your crescent ring.", flag: "accused", then: confess() },
            {
              label: "There was honey on the silk.",
              then: retry("Everybody eats Nell’s biscuits during the fair. What am I wearing?"),
            },
          ],
        },
      },
      { label: "Kit, the boot maker.", then: retry("Kit wears a comet ring. Look again at the glass negative.") },
    ],
  };
}
function confess(): DialogNode {
  return {
    speaker: "Felix Vale",
    text: evidence.confession[1],
    choices: [{ label: "Give me the ribbons. I’m going to get Remi.", flag: "confession", item: "ribbon" }],
  };
}
export function npcDialog(id: string, state: SaveState): DialogNode {
  const speaker = personName(id);
  if (neighbours[id]) {
    const later = id === "postmistress" ? state.items.includes("claim-check") : state.items.includes("photo-plate");
    const text = state.flags.includes("ending-seen")
      ? "There’s our little festival star! Good to see you back home, Remi."
      : neighbours[id][later ? 2 : 1];
    return { speaker, text, choices: [{ label: "Thanks!" }] };
  }
  const reason = missing(`npc:${id}`, state);
  if (reason) return { speaker: "Kaylee", text: reason, choices: [{ label: "Back to the case." }] };
  if (id === "suspect") return state.flags.includes("accused") ? confess() : accuse();
  if (id === "remi")
    return {
      speaker: "Remi",
      text:
        "Two little ears prick up. I shake the tin and Remi leaps into my arms, licking my chin. She’s safe!" +
        (state.items.includes("apple-biscuit") ? " She makes short work of that apple biscuit." : ""),
      choices: [{ label: "Let’s go home, little one.", flag: "ending-seen" }],
    };
  if (id === "dresser" && state.time !== "night")
    return {
      speaker,
      text: "I’m setting up the stage. Come back at night with your performers’ pass.",
      choices: [{ label: "I’ll come back after dark." }],
    };
  const flag = id as FlagKey,
    item = handoffs[flag];
  return {
    speaker,
    text: evidence[flag][1],
    choices: [{ label: item ? `Take ${ITEM_META[item].name}` : "Add to my notebook.", item, flag }],
  };
}
