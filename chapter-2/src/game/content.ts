import { CLUE_IDS, WEAR_IDS, type FlagKey, type ItemId, type PuzzleId, type ZoneId } from "../../shared/protocol";
import type { Note, SaveState } from "./state";

export const CLUES: ItemId[] = [...CLUE_IDS];
export const WARDROBE: ItemId[] = [...WEAR_IDS];
export const REGISTER_CODE = "1224";
export const BLADE_WORD = "PINE";
export const TUNE = "CEDGE";
export const SCORE = "Up a third · down a second · up a fourth · down a third";
export const VAULT_RULE =
  "Start north. Clockwise by the length of the blade word. Back by the number of notes played, first included. Clockwise by the sum of the two DAY digits of the first skate. Pin each stop; never start over between turns.";

export const ITEM_META: Record<ItemId, { name: string; kind: "clue" | "wear"; blurb: string }> = {
  "lodge-letter": {
    name: "Letter from Frostpine",
    kind: "clue",
    blurb:
      "Kaylee — The pass is snowed in. At dawn our board votes on renting the rink to a private club. One torn page could stop them. A guest spotted a cracked skating lantern by the lake and now the night clerk won’t come downstairs until dark. Please meet me in the timber hall. Your field kit is on the table and your skis are beside the front doors. — The innkeeper",
  },
  "field-kit": {
    name: "UV field kit",
    kind: "clue",
    blurb: "A violet lamp for reading security ink. Switch UV on before examining a washed-out document.",
  },
  "downhill-skis": {
    name: "Downhill skis",
    kind: "clue",
    blurb: "Your skis automatically slide into place on descents, even when following a map route. On level ground and uphill you’re back on foot.",
  },
  "hearth-key": {
    name: "Fire-blackened key",
    kind: "clue",
    blurb:
      "A key drops through the grate into the ash tray. Its tag reads: REGISTER • FIRST SKATE, SIX NIGHTS AFTER THE OPENING CONCERT. The hall bulletin board still has the programme.",
  },
  "carbon-copy": {
    name: "Desk carbon",
    kind: "clue",
    blurb:
      "9:10 — the night clerk signs for archive scissors and lamp 6. 9:15 — register page missing. A pencilled note in the margin reads ‘North Wing: telegram in 102, locker token in 104, switchboard log in 106.’ Find the broken lamp at the lake and question the clerk after dark.",
  },
  "cracked-lantern": {
    name: "Cracked skating lantern",
    kind: "clue",
    blurb:
      "No. 6. A triangle of glass is missing. The base fits the frozen-lake vault and its brass arrow points north. A strip of sheet music has been wrapped round the hot handle.",
  },
  "music-roll": {
    name: "Perforated music roll",
    kind: "clue",
    blurb: `The box opens on a roll punched ${TUNE.split("").join(" · ")}. It plays the same reel over and over. Even the little cough after the last note is on the recording. Beside it: an empty socket marked HALL LOUDSPEAKER.`,
  },
  "rental-slip": {
    name: "Invisible rental slip",
    kind: "clue",
    blurb:
      "Under UV the washed ink on the locker door fluoresces: PAIR 8 • CHIPPED LEFT PICK • ON LOAN TO THE RETIRED VIOLINIST, 8:50–9:30 LAST NIGHT. Little triangular glass chips are caught in the laces. There’s a word cut into the blades.",
  },
  "blade-rubbing": {
    name: "Blade rubbing",
    kind: "clue",
    blurb: `The runners spell ${BLADE_WORD}. A second engraving reads: “When the storm lamps come on, fit a lantern to the lake vault. Use the route on the ice sign.”`,
  },
  "register-page": {
    name: "Missing Christmas Eve page",
    kind: "clue",
    blurb:
      "Inside the lantern vault, dry in a violin string envelope: “24 December 1954. We grant the children of this valley the use of the rink, every winter, free of charge.” Both founders signed. A fresh pencil line below: “Safe here until I can put it in the council’s hands.” Take the evidence to the innkeeper.",
  },
  "lantern-charm": {
    name: "Frostlight charm",
    kind: "wear",
    blurb: "A miniature skating lantern with a snowflake punched through its shade.",
  },
  "cable-knit": { name: "Snowdrift cable knit", kind: "wear", blurb: "Thick cream wool, soft as fresh snow." },
  "holly-flannel": { name: "Holly berry flannel", kind: "wear", blurb: "Brushed cotton for Christmas by the fire." },
  peacoat: { name: "Polar wool peacoat", kind: "wear", blurb: "A double row of buttons to keep out the north wind." },
  windbreaker: { name: "Patrol ski jacket", kind: "wear", blurb: "A bright hood you can pick out in a blizzard." },
  "tartan-trousers": { name: "Winter tartan trousers", kind: "wear", blurb: "The lodge plaid in lined wool." },
  "trail-boots": { name: "Snow boots", kind: "wear", blurb: "Red laces and deep treads for the ridge." },
  "knit-toque": { name: "Pompom ski toque", kind: "wear", blurb: "A warm ribbed cuff to pull over your ears." },
  "alpine-thermal": { name: "Alpine stripe thermal", kind: "wear", blurb: "A striped base layer from the ski shop." },
  "snow-pants": { name: "Ivory snow pants", kind: "wear", blurb: "Quilted and lined for the cold." },
  "lodge-shoes": { name: "Shearling lodge shoes", kind: "wear", blurb: "Soft fleece for cold timber floors." },
  "ice-club-cap": { name: "Ice club cap", kind: "wear", blurb: "A wool cap from the first winter carnival." },
  postcard: {
    name: "Winter postcard",
    kind: "clue",
    blurb:
      "Room 101. The three lodges are drawn as stamps: cedar needles for the archives, a white birch for the post office, a lightning bolt for the summit transmitter.",
  },
  "brass-token": {
    name: "Relay token",
    kind: "clue",
    blurb:
      "The brass disc from Room 104 reads ‘Cedar Archives • Channel 3’. A line of punched dots runs around its edge. Show it to the archivist at Cedar Lodge.",
  },
  "trail-map": {
    name: "Surveyor’s field map",
    kind: "clue",
    blurb:
      "A ranger has circled the picnic table at Silver Falls and traced the High Traverse between Cedar and Summit. A pencilled fox marks a supply stop above the falls.",
  },
  "relay-tape": {
    name: "Falls recording",
    kind: "clue",
    blurb:
      "The weather station at Silver Falls recorded channel 3. At 9:15 there’s a click every eleven seconds, always just after a cough. The paper label reads ‘RETURN TO SUMMIT ENGINEER’.",
  },
  "wax-seal": {
    name: "Red wax seal",
    kind: "clue",
    blurb:
      "A wax impression from Birch Lodge. The broken star on the edge matches the valley council’s stamp. Ask the postmaster why someone cut it off a letter.",
  },
  "film-strip": {
    name: "Meadow negatives",
    kind: "clue",
    blurb:
      "On the last frame, a gloved hand feeds a perforated roll into a transmitter. Just visible on the wrist: a musician’s silver tuning fork.",
  },
  "signal-key": {
    name: "Signal key",
    kind: "clue",
    blurb:
      "A forked copper key from Summit Lodge. It slots under the storm lantern and disconnects the remote lock. Take it and the recording back to the Frozen Lake.",
  },
  "plum-cardigan": { name: "Plum cardigan", kind: "wear", blurb: "A soft ribbed knit with berry-purple sleeves." },
  aviators: { name: "Glacier glasses", kind: "wear", blurb: "Amber frames for the glare on the high trails." },
  "pine-parka": { name: "Pine parka", kind: "wear", blurb: "A deep evergreen shell from the hotel ski shop." },
  "berry-pants": { name: "Cranberry ski pants", kind: "wear", blurb: "Bright red salopettes for the snowy switchbacks." },
  "summit-beanie": { name: "Summit toque", kind: "wear", blurb: "A blue wool cap from the mountain radio crew." },
  "glacier-knit": { name: "Glacier pullover", kind: "wear", blurb: "A blue cable-knit sweater with cream trim." },
};

export const REWARDS: Record<PuzzleId, ItemId> = {
  hearth: "hearth-key",
  register: "carbon-copy",
  violin: "music-roll",
  skates: "blade-rubbing",
  vault: "register-page",
};

// Shared flags carry the notebook entry too, including for a partner joining late.
export const EVIDENCE: Record<FlagKey, { title: string; body: string }> = {
  porter: {
    title: "North Wing • lost property",
    body: "The hotel porter remembers a guest moving between rooms. Look for dispatches in 102, a token in 104 and the switchboard log in 106.",
  },
  telegram: {
    title: "Room 102 • urgent wire",
    body: "‘BURN THE ORIGINAL BEFORE DAWN. SIGN THE LEASE.’ No signature. The stamp is missing. A delivery note says ‘returned to Birch Lodge’. A separate line tells the recipient to bring the brass token from 104 to Cedar Lodge.",
  },
  ledger: {
    title: "Room 106 • switchboard log",
    body: "9:14 — Guest Wing microphone disconnected. 9:15 — Timber Hall speakers switched to channel 3. Backup recording routed to the weather booth at Silver Falls. Only the Summit Lodge engineer can release the lake lock.",
  },
  archivist: {
    title: "Cedar Lodge • channel 3",
    body: "The token’s punches mean PLAYBACK. Channel 3 takes a music roll, not a live microphone. The eleven-second repeat on the Silver Falls tape should prove whose alibi was staged.",
  },
  postmaster: {
    title: "Birch Lodge • an intercepted order",
    body: "The council ordered the destruction of the register page. The postmaster saved the wax seal. The soloist read the order and ran out without her coat. Was she stealing the page or saving it?",
  },
  engineer: {
    title: "Summit Lodge • transmitter reset",
    body: "The engineer confirms someone looped the violin roll on channel 3. With the loop disconnected, the storm lantern will accept the signal key. Return to the Frozen Lake after dark.",
  },
  photographer: {
    title: "Elk Meadow • night exposure",
    body: "The photographer caught a visitor at the summit transmitter. Her negatives are on the field table by the tripod.",
  },
  courier: {
    title: "Fox Pass • last delivery",
    body: "The courier carried the sealed tape from the repeater to the weather booth at Silver Falls. Its eleven-second interval matters more than the tune.",
  },
  briefing: {
    title: "A promise cut out",
    body: "The founders wrote the children’s right to skate for free on the first skate page. Only the original can stop tomorrow’s lease. The innkeeper needs it back. The key to the register is hidden behind the hearth tiles. Check the hall bulletin board.",
  },
  notice: {
    title: "Winter programme • 1954",
    body: "OPENING CONCERT • 18 DECEMBER. Guest soloist aged nine. Beneath the date is a sketch of the hearth. One unbroken gold trail goes through every tile from the flame on the left to the star on the right.",
  },
  bedside: {
    title: "Bedside diary • 1954",
    body: `“I’m nine today. Papa carved my tune into a box. ${SCORE}. Count BOTH ends, he said. He wrote down that the rink belongs to all of us, even children who can’t pay.” The retired violinist still visits the guest wing by day.`,
  },
  violinist: {
    title: "A musical alibi",
    body: "The retired violinist says the whole hall heard a live performance from the guest wing at 9:15. The box tune starts on C; count letters including the starting note. The violinist’s father was one of the founders.",
  },
  skis: {
    title: "Pine Ridge • patrol board",
    body: "Old skate club code: read from heel to toe. For every notch above a letter, move that letter one place BACK through the alphabet. A wraps back to Z. Rental records kept in the boathouse.",
  },
  patroller: {
    title: "A gap in the ice",
    body: "From the ridge the ski patroller saw a lamp fall by the lake vault at 9:15. Every other toe mark leading back to the boathouse missed one tooth. A chipped pick! Check the boathouse locker with UV; the club uses invisible ink.",
  },
  clerk: {
    title: "The repeated cough",
    body: "The clerk admits lending lamp 6 and the scissors to someone who wanted to mend sheet music at nine ten. The innkeeper and clerk were counting the till together five minutes later. Over the hall speaker came five notes and a cough. Then the very same cough. Was the guest wing performance really live?",
  },
  ice: {
    title: "Storm route • lake sign",
    body: `THIN ICE. Keep to the marked approach. The vault lights only during a Night Blizzard. Eight compass marks, one click each. ${VAULT_RULE}`,
  },
  "ending-seen": {
    title: "Christmas on the ice",
    body: "The violinist admits hiding the page, afraid the board would burn it before the vote. “I should have trusted you,” she tells the clerk, and stays up to stitch it back in. At dawn the council records the promise and tears up the lease. That evening the children skate for free. Five notes drift over Frostpine. This time, when someone coughs, the music stops for a laugh.",
  },
};

export function flagNote(id: FlagKey): Note {
  return { id: id === "ending-seen" ? "ending" : id, ...EVIDENCE[id] };
}

export type InspectPage = { title: string; body: string; flag?: FlagKey; item?: ItemId };

export function inspectCopy(id: string, state: SaveState): InspectPage {
  if (id === "notice" || id === "bedside" || id === "skis" || id === "ice" || id === "telegram" || id === "ledger") {
    return { ...EVIDENCE[id], flag: id };
  }
  if (id === "locker") {
    if (state.uvOn || state.items.includes("rental-slip")) {
      const item = "rental-slip";
      return { title: ITEM_META[item].name, body: ITEM_META[item].blurb, item };
    }
    return {
      title: "Rental locker",
      body:
        "Someone scrubbed the slip clean. A faded violet lamp symbol is stamped in one corner." +
        (state.mode === "junior" ? " Pick up the field kit in the hall, switch UV on and look again." : ""),
    };
  }
  if (id === "ending") return EVIDENCE["ending-seen"];
  return { title: "Frostpine Lodge", body: "Nothing else catches your eye." };
}

export function puzzleBlocker(id: PuzzleId, state: SaveState): string | null {
  const flag = (key: FlagKey) => state.flags.includes(key);
  if (id === "hearth") {
    if (!flag("briefing")) return "There’s a keyhole in the grate. Ask the innkeeper before touching the fire screen.";
    if (!flag("notice"))
      return "The tiles turn, but the design has worn away. There’s an old programme on the hall bulletin board.";
  }
  if (id === "register" && !state.puzzles.includes("hearth"))
    return "One page has been cut out. The brass cover over the remaining records needs a key. A little flame is stamped beside the lock.";
  if (id === "violin") {
    if (!flag("violinist"))
      return "A carved violin guards the catch. Its owner is in the guest wing by day. Ask about the tune.";
    if (!flag("bedside")) return "The maker left space for a score. Check the bedside diary.";
  }
  if (id === "skates") {
    if (!flag("patroller"))
      return "Thirty pairs, each with a different cipher. The ski patroller on Pine Ridge might know which pair matters. Try by day.";
    if (!flag("skis")) return "The blades are etched with the old club code. Read the ski sign up on the ridge.";
    if (!state.items.includes("rental-slip"))
      return "Find out who wore the damaged skates. A violet glow might bring the locker records back.";
  }
  if (id === "vault") {
    if (!state.items.includes("cracked-lantern")) return "A lamp-shaped socket. Check the lake for the broken lantern.";
    if (!flag("clerk"))
      return "Before trying the lamp, trace its number through the hall register and speak to the night clerk.";
    if (!state.puzzles.includes("violin"))
      return "A violin is carved above the second pin. Investigate the music box in the guest wing.";
    if (!state.puzzles.includes("skates"))
      return "One of the pins bears crossed skates. You need the blade word from the boathouse.";
    if (!flag("ice")) return "There’s a route to follow. Read the ice sign here at the lake.";
    if (!state.items.includes("signal-key"))
      return "A copper fork is missing. The engineer at Summit Lodge can disconnect the remote lock. Trace the telegram, token and log in the hotel’s North Wing first.";
    if (state.time !== "night") return "The storm lamps are off. Wind the clock to Night Blizzard.";
  }
  return null;
}

export type DialogNode = {
  speaker: string;
  text: string;
  choices: { label: string; flag?: FlagKey; item?: ItemId; then?: DialogNode }[];
};

function conclusion(): DialogNode {
  const speaker = "Innkeeper";
  const challenge = (text: string): DialogNode => ({ speaker, text, choices: [{ label: "Let me check my notes." }] });
  const proof: DialogNode = {
    speaker,
    text: "The violinist? We heard her playing at the very minute the lantern broke. How could she be in two places at once?",
    choices: [
      {
        label: "Her father signed the promise.",
        then: challenge("He did. That tells me why she cares. It doesn’t explain the music."),
      },
      { label: "The cough was recorded. Pair 8 puts her on the ice.", flag: "ending-seen" },
      {
        label: "The clock was slow.",
        then: challenge("Our clocks are set by the patrol radio. Think about what we heard twice."),
      },
    ],
  };
  return {
    speaker,
    text: "The signatures! We can keep the rink open. But somebody cut this page out and put it in the vault. Who was carrying lamp six?",
    choices: [
      {
        label: "The clerk signed it out.",
        then: challenge("And I was beside him counting pennies when the lamp broke. Who borrowed it?"),
      },
      { label: "The retired violinist.", then: proof },
      {
        label: "The ski patroller knew the route.",
        then: challenge("The patroller called me from the ridge radio. Who had skates with a broken tooth?"),
      },
    ],
  };
}

export function npcDialog(id: string, state: SaveState): DialogNode {
  const flag = (key: FlagKey) => state.flags.includes(key);
  const talk = (speaker: string, text: string, label = "Thank you.", key?: FlagKey): DialogNode => ({
    speaker,
    text,
    choices: [{ label, flag: key }],
  });
  const has = (item: ItemId) => state.items.includes(item);
  if (id === "porter")
    return talk(
      "Ben · Hotel porter",
      "Three rooms, one guest. She collected a telegram in 102, went into 104 for a brass disc and left a book open in 106. The other rooms are yours to search, too. The trail map’s in 108.",
      "I’ll check the rooms.",
      "porter",
    );
  if (id === "photographer")
    return talk(
      "Iris · Trail photographer",
      "I set the shutter to catch the foxes. Instead I caught someone at the transmitter. Take the negatives from my table. Maybe you recognise the bracelet?",
      "I’ll look closely.",
      "photographer",
    );
  if (id === "courier")
    return talk(
      "Jules · Ski courier",
      "I took the repeater’s backup to Silver Falls this morning. Funny thing about that cough. Try counting the seconds between coughs. Exactly eleven, every time.",
      "I’ll find the tape.",
      "courier",
    );
  if (id === "archivist") {
    if (!has("brass-token"))
      return talk(
        "Ada · Cedar archives",
        "Our relay tokens are punched like sheet music. One’s gone missing. The hotel porter last saw it in Room 104 in the North Wing.",
      );
    return talk(
      "Ada · Cedar archives",
      "See these holes? On channel three they tell a machine to play a roll on repeat. The hardware leaves a click at the join. Check the backup tape at Silver Falls, then bring it to the engineer at Summit Lodge.",
      "So nobody had to be playing?",
      "archivist",
    );
  }
  if (id === "postmaster") {
    if (!flag("telegram"))
      return talk(
        "Ren · Birch post office",
        "I can’t discuss someone else’s mail unless you’ve seen the original. I sent the wire to Room 102 at Frostpine. The red seal stayed here.",
      );
    if (!has("wax-seal"))
      return talk(
        "Ren · Birch post office",
        "You saw that wire? I kept a piece the sender wanted destroyed. Pick up the red wax seal from my counter, then show it to me.",
      );
    return talk(
      "Ren · Birch post office",
      "See the broken star? The council’s own stamp. They ordered the page burned so they could rent out the rink. When the soloist read it, she ran into the snow without even stopping for a coat. Tell the summit engineer why she was in such a hurry.",
      "She was trying to save the promise.",
      "postmaster",
    );
  }
  if (id === "engineer") {
    const speaker = "Sol · Summit engineer";
    if (flag("engineer"))
      return talk(
        speaker,
        "The fork fits the lock under the lamp. Head back to the Frozen Lake when the storm lights come on.",
      );
    if (!flag("ledger"))
      return talk(
        speaker,
        "I need the switchboard log. Check Room 106 in Frostpine’s North Wing. The porter keeps it there since the roof started leaking.",
      );
    if (!flag("archivist"))
      return talk(
        speaker,
        "Ask the archivist at Cedar Lodge to read the punched token from Room 104. What was channel three set to do?",
      );
    if (!flag("postmaster"))
      return talk(
        speaker,
        "Before I release a council lock, I need proof of who sent that telegram. Check Room 102, then take the seal at Birch Lodge to the postmaster.",
      );
    if (!has("relay-tape"))
      return talk(
        speaker,
        "I can patch us through, but we need the backup recording from the weather booth at Silver Falls.",
      );
    return {
      speaker,
      text: "I can hear the join. Eleven seconds, a cough, then the same click. What was actually connected to the hall speakers at 9:15?",
      choices: [
        {
          label: "A live microphone in the guest wing.",
          then: talk(speaker, "Check the time in the switchboard log. The microphone had already been disconnected."),
        },
        {
          label: "A music roll playing on a loop.",
          flag: "engineer",
          item: "signal-key",
          then: talk(
            speaker,
            "Exactly. I’ve stopped the loop. Here’s the signal key. Fit it under the storm lantern on the lake after dark. Bring that page back before they burn it.",
          ),
        },
        {
          label: "The patrol radio.",
          then: talk(speaker, "The patrol uses channel two. The archivist decoded the setting for three."),
        },
      ],
    };
  }
  if (id === "innkeeper") {
    if (flag("ending-seen"))
      return talk(
        "Innkeeper",
        "They’ve asked us to hang your card above the fire. Would you like to see it again?",
        "Read the card.",
        "ending-seen",
      );
    if (state.puzzles.includes("vault")) return conclusion();
    if (!flag("briefing"))
      return {
        speaker: "Innkeeper",
        text: "Do you know why I work here? My mother couldn’t afford skates, much less an ice fee. The founders wrote a promise in the register the first night anyone skated here. Every child, every winter, free. Last night someone cut out that very page.",
        choices: [
          {
            label: "I’ll find the original.",
            flag: "briefing",
            then: talk(
              "Innkeeper",
              "The board wants proof by dawn. The key to the register is behind the hearth tiles. Look at the programme on the bulletin board first. And ask our retired violinist about opening night — she was there.",
            ),
          },
          {
            label: "Why the lease?",
            then: talk(
              "Innkeeper",
              "The roof leaks. The club offered to fix it in exchange for the rink. But the children couldn’t pay for even an hour there. Please help.",
              "I’ll check the programme and the hearth.",
              "briefing",
            ),
          },
        ],
      };
    return talk(
      "Innkeeper",
      state.puzzles.includes("register")
        ? "I was with the clerk at quarter past nine. We heard music through the speaker and then the patrol radio crackled. The clerk’s only on duty after dark. Ask him yourself."
        : "The programme on the board shows the old hearth. Follow the gold trail. The key belongs to the register.",
    );
  }
  if (id === "violinist") {
    if (flag("ending-seen"))
      return talk("Retired violinist", "Listen. I’ve written an extra bar for the scrape of a hundred skates.");
    if (state.puzzles.includes("violin"))
      return talk(
        "Retired violinist",
        "Yes, it’s my old practice roll. I used to listen for mistakes. Funny how the things you’d most like to forget are the ones that get recorded.",
      );
    return talk(
      "Retired violinist",
      "Papa founded this place so every child could glide. I played his tune live from this very room last night at quarter past nine. Everyone heard me. You can try it on my box. Start on C. Count both ends of each interval: a third up from C goes C, D, E. The rest is in my bedside diary.",
      "May I try the tune?",
      "violinist",
    );
  }
  if (id === "patroller") {
    if (flag("ending-seen")) return talk("Ski patroller", "First free lesson starts in ten. The clerk’s already laced up.");
    return talk(
      "Ski patroller",
      "I was on the ridge radio at 9:15. A lamp smashed by the lake vault. I followed the marks to the boathouse: one tooth missing from every left toe pick. The club codes each pair. Check the sign up here, then shine violet light on the rental locker.",
      "I’ll trace the skates.",
      "patroller",
    );
  }
  if (flag("ending-seen")) return talk("Night clerk", "No more lending things on my signature. Except skates, of course.");
  if (!state.puzzles.includes("register"))
    return talk(
      "Night clerk",
      "I wrote everything down. You can check the carbon under the brass cover of the hall register.",
    );
  if (!state.items.includes("cracked-lantern"))
    return talk(
      "Night clerk",
      "The number’s stamped on the lamp. Bring me the one that cracked by the lake and we’ll see whether it matches.",
    );
  return talk(
    "Night clerk",
    "Six. All right. Someone asked me for scissors to trim sheet music and a light to see by. I signed for both. Then I counted the till with the innkeeper. Five notes over the speaker, a cough. Five notes, exactly the same cough. I thought the soloist had a cold.",
    "Did you hear a recording?",
    "clerk",
  );
}

// Each row gives a nudge, a concrete Junior hint and a Junior solution.
const HINTS = {
  briefing: ["Who wrote your letter?", "Start in the timber hall.", "Talk to the innkeeper and offer to find the original."],
  kit: [
    "You packed a violet light.",
    "Your field kit is in the hall.",
    "Pick up the field kit in the hall. F or UV switches the lamp on.",
  ],
  notice: ["Find a picture of the tiles.", "Check the old concert programme.", "Read the hall bulletin board."],
  hearth: [
    "A trail can’t end in the mortar.",
    "Run straight across the first row, back along the middle and across the bottom.",
    "From reset, tap each row left to right: 1,1,2 / 3,1,1 / 2,1,1 times.",
  ],
  register: [
    "The key marks an anniversary, not the concert itself.",
    "Add six nights to 18 December.",
    "December 24. Set the hall register to 1224.",
  ],
  telegram: ["A message has no signature.", "Look behind the hall, in the North Wing.", "Read the telegram in Room 102."],
  token: [
    "Someone left a channel selector behind.",
    "Search the even-numbered rooms.",
    "Pick up the relay token in Room 104.",
  ],
  ledger: ["Was a microphone connected?", "Check the hotel switchboard log.", "Read the ledger in Room 106."],
  archivist: [
    "Who keeps the old records?",
    "Follow Elk Trail and Cedar Run to the northwest.",
    "Enter Cedar Lodge and show Ada the token.",
  ],
  seal: [
    "Find the missing stamp.",
    "Take West Traverse to Birch Lodge.",
    "Pick up the red wax seal on the counter inside Birch Lodge.",
  ],
  postmaster: [
    "Who handles the council’s mail?",
    "Ask at Birch Lodge.",
    "Talk to Ren inside Birch Lodge with the telegram and seal.",
  ],
  tape: [
    "The valley keeps a backup.",
    "Follow South Rim east to Silver Falls.",
    "Take the tape from the field table at Silver Falls.",
  ],
  engineer: [
    "Listen for the join.",
    "Climb to Summit Lodge with the recording. Which setting repeats?",
    "Tell Sol a music roll played on a loop to earn the signal key.",
  ],
  bedside: ["Where did the soloist keep a diary?", "Check the guest wing.", "Read the diary by the bed in the guest wing."],
  violinist: [
    "Who played the opening concert?",
    "Look for the retired violinist by day.",
    "Set Snowfall and talk to the violinist in the guest wing.",
  ],
  violin: [
    "Count the first letter as one.",
    "C up a third gives E. E down a second gives D.",
    "Play C E D G E on the violin box.",
  ],
  skis: ["The ski club handed down a code.", "Look on Pine Ridge.", "Read the ski sign on the ridge."],
  patroller: [
    "A high vantage point makes a good witness.",
    "The ski patroller works by day.",
    "Set Snowfall and question the patroller on Pine Ridge.",
  ],
  locker: [
    "There’s more than one way to see ink.",
    "Switch on your UV lamp before reading the locker.",
    "Use F or UV, then inspect the boathouse locker.",
  ],
  skates: [
    "The notches are steps, not letters.",
    "Start at the heel. R back two letters becomes P.",
    "Enter P I N E in the skate cipher.",
  ],
  lantern: ["What fell when the glass broke?", "Look by the frozen lake.", "Pick up the cracked lantern at the lake."],
  ice: ["The ice carries a warning.", "Check the sign by the lake.", "Read the lake ice sign for the vault route."],
  clerk: [
    "A signature isn’t an alibi.",
    "Bring the lamp to the hall after dark.",
    "Wind the clock to Night Blizzard. Ask the night clerk about the lamp.",
  ],
  vault: [
    "Keep your last bearing. Count on eight points.",
    "During Night Blizzard turn forward four, back five, forward six. Pin each stop.",
    "At the lake vault pin S, NW, SW, then open.",
  ],
  ending: [
    "Can an alibi be played twice?",
    "Tell the innkeeper who hired pair 8.",
    "Choose the retired violinist, then the recorded cough and pair 8.",
  ],
  done: ["Listen for that extra bar.", "Revisit the innkeeper for your card.", "Happy Christmas, detective."],
};
export type Goal = keyof typeof HINTS;

export function tasks(state: SaveState): { id: Goal; text: string; done: boolean }[] {
  const flag = (key: FlagKey) => state.flags.includes(key);
  const has = (item: ItemId) => state.items.includes(item);
  const solved = (puzzle: PuzzleId) => state.puzzles.includes(puzzle);
  return [
    { id: "briefing", text: "Ask the innkeeper about the missing page.", done: flag("briefing") },
    { id: "kit", text: "Collect the field kit in the hall.", done: has("field-kit") },
    { id: "notice", text: "Read the hall bulletin board.", done: flag("notice") },
    { id: "hearth", text: "Restore the hearth mosaic.", done: solved("hearth") },
    { id: "register", text: "Open the lodge register.", done: solved("register") },
    { id: "telegram", text: "Read the wire in North Wing Room 102.", done: flag("telegram") },
    { id: "token", text: "Find the relay token in Room 104.", done: has("brass-token") },
    { id: "ledger", text: "Check the switchboard log in Room 106.", done: flag("ledger") },
    { id: "bedside", text: "Read the bedside diary in the guest wing.", done: flag("bedside") },
    { id: "violinist", text: "Interview the violinist in the guest wing by day.", done: flag("violinist") },
    { id: "violin", text: "Play the tune on the violin box.", done: solved("violin") },
    { id: "skis", text: "Read the ski sign on Pine Ridge.", done: flag("skis") },
    { id: "patroller", text: "Find the ski patroller on the ridge by day.", done: flag("patroller") },
    { id: "locker", text: "Recover the boathouse rental record.", done: has("rental-slip") },
    { id: "skates", text: "Decipher the boathouse blades.", done: solved("skates") },
    { id: "lantern", text: "Retrieve the cracked lantern at the lake.", done: has("cracked-lantern") },
    { id: "ice", text: "Read the ice warning by the lake.", done: flag("ice") },
    { id: "archivist", text: "Take the token up Cedar Run to the Cedar Lodge archivist.", done: flag("archivist") },
    { id: "seal", text: "Follow West Traverse to find the seal in Birch Lodge.", done: has("wax-seal") },
    { id: "postmaster", text: "Show the seal to the Birch Lodge postmaster.", done: flag("postmaster") },
    { id: "tape", text: "Follow South Rim to the backup tape at Silver Falls.", done: has("relay-tape") },
    { id: "engineer", text: "Identify the broadcast for the engineer inside Summit Lodge.", done: has("signal-key") },
    { id: "clerk", text: "Question the night clerk in the hall.", done: flag("clerk") },
    { id: "vault", text: "Open the lake vault in a Night Blizzard.", done: solved("vault") },
    { id: "ending", text: "Bring the proof to the innkeeper.", done: flag("ending-seen") },
  ];
}

export function goalId(state: SaveState): Goal {
  return tasks(state).find((task) => !task.done)?.id ?? "done";
}

export function phoneHint(who: "chloe" | "sam", state: SaveState, tier: number, goal = goalId(state)): string {
  if (who === "chloe") return HINTS[goal][state.mode === "senior" ? 0 : Math.min(tier, 2)];
  switch (goal) {
    case "briefing":
    case "kit":
    case "notice":
    case "hearth":
      return "Founders used to hide keys in plain sight. The hall programme doubles as a guide to the fireplace.";
    case "register":
      return "The first concert was indoors. It took almost a week for the ice to be ready for the first skate.";
    case "telegram":
    case "token":
    case "ledger":
      return "Walk through the back of the hall and ask the hotel porter which rooms the guest visited.";
    case "archivist":
    case "seal":
    case "postmaster":
      return "Cedar keeps the equipment records. Birch handles the mail. The West Traverse links the two lodges.";
    case "tape":
    case "engineer":
      return "The weather station records the relay. Follow Fox Pass north from the falls, then take East Spur to the Summit Switchbacks.";
    case "bedside":
    case "violinist":
    case "violin":
      return "The soloist was a founder’s daughter. Her father made a little mechanical accompanist so she could practise alone.";
    case "skis":
    case "patroller":
    case "locker":
    case "skates":
      return "The club used to mark skates so lost pairs could be returned. The patrol still knows how to read them.";
    case "lantern":
    case "ice":
    case "clerk":
      return "The clerk files carbon copies. That tells you who signed for a lamp, not who actually carried it.";
    case "vault":
      return "The storm vault was built for the payroll. Each pin holds a stop along one continuous route.";
    case "ending":
      return "A good alibi should stand up to a second listen. Who could make music without being in the room?";
    case "done":
      return "From Lion’s Head to Frostpine, that’s two Christmas stories I’m telling at dinner.";
  }
}

export function canVisit(zone: ZoneId, state: SaveState): boolean {
  return state.visited.includes(zone);
}
