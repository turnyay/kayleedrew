import type { Difficulty, PuzzleId } from "../../shared/protocol";
import "./puzzles.css";

export type PuzzleHost = {
  mode: Difficulty;
  muted: boolean;
  onSolve: () => void;
  onClose: () => void;
  onTrap: () => void;
  lock: () => void;
};

const TRAIL = ["paw", "star", "pair", "return"] as const;
const DEPARTURE = "1740";
const STENCIL = "WBMF";
const NAME = "VALE";
const CUE = ["low", "high", "middle", "high", "low"] as const;
const RIBBONS = ["red", "blue", "gold"] as const;

/** The same button presses a player makes, starting with an untouched panel. */
export function puzzleInputs(id: PuzzleId): string[] {
  switch (id) {
    case "tracks": return TRAIL.map(mark => `track-${mark}`);
    case "tickets": return [...DEPARTURE].map(digit => `punch-${digit}`);
    case "press": return [...STENCIL].map((_, i) => `type-back-${i}`);
    case "chimes": return CUE.map(note => `note-${note}`);
    case "kennel": return RIBBONS.map((color, i) => `stop-${i}-${color}`);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text = "") {
  const node = document.createElement(tag);
  node.className = style;
  node.textContent = text;
  return node;
}

function button(label: string, id: string, click: () => void, style = "ghost") {
  const node = el("button", style, label);
  node.type = "button";
  node.dataset.testid = id;
  node.onclick = click;
  return node;
}

type Panel = {
  host: PuzzleHost;
  junior: boolean;
  lead: HTMLElement;
  body: HTMLElement;
  status: HTMLElement;
  actions: HTMLElement;
  submit: HTMLButtonElement;
};

const PANELS = {
  tracks: ["Rose Cottage", "Mud on the garden path", "Check trail", tracks],
  tickets: ["Old Station", "The left-luggage locker", "Turn key", tickets],
  press: ["Cider Mill", "The crate stencil", "Pull press", press],
  chimes: ["Clock Tower", "The five-note cue", "Try latch", chimes],
  kennel: ["Reed Boathouse", "Remi’s carrier", "Lift bolt", kennel],
} as const;

export function mountPuzzle(root: HTMLElement, id: PuzzleId, host: PuzzleHost): void {
  const [place, title, label, build] = PANELS[id];
  const shade = el("div", "fp-shade bw-shade");
  const panel = el("section", "puzzle bw-puzzle");
  panel.dataset.testid = `puzzle-${id}`;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", title);
  panel.tabIndex = -1;
  const lead = el("p", "bw-lead");
  const body = el("div", "bw-body");
  const status = el("p", "bw-status");
  status.dataset.testid = "puzzle-note";
  status.setAttribute("role", "status");
  const actions = el("div", "bw-actions");
  const submit = button(label, "puzzle-submit", () => {
    const error = check();
    if (!error) return host.onSolve();
    host.lock();
    status.textContent = error;
    if (id === "kennel") host.onTrap();
  }, "brass");
  const { check, reset } = build({ host, junior: host.mode === "junior", lead, body, status, actions, submit });
  actions.prepend(submit);
  actions.append(button("Reset", "puzzle-reset", reset), button("Close", "puzzle-close", host.onClose));
  panel.append(el("p", "bw-place", `Bramblewick  •  ${place}`), el("h2", "", title), lead, body, status, actions);
  shade.append(panel);
  root.replaceChildren(shade);
  panel.focus({ preventScroll: true });
  panel.onkeydown = event => {
    if (event.key !== "Tab") return;
    const buttons = panel.querySelectorAll<HTMLButtonElement>("button:enabled");
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey ? event.target === first || event.target === panel : event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };
}

type Mark = typeof TRAIL[number];

// Mud rubbings. The star is punched out of the heel, not drawn over the tread.
function rubbing(mark: Mark) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  function print(d: string, transform: string) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill-rule", "evenodd");
    path.setAttribute("transform", transform);
    svg.append(path);
  }
  const boot = "M-12 -5V-16Q-12 -29 0 -29T12 -16V-5L8 6H-8Z M-9 10H9V21Q9 28 0 28T-9 21Z";
  const tread = "M-7 -19H7V-16H-7Z M-7 -11H7V-8H-7Z M-6 16H6V19H-6Z";
  if (mark === "paw") {
    print("M-19 15Q-19 8 -7 -3Q0 -10 7 -3Q19 8 19 15C19 28 7 20 0 20S-19 28 -19 15", "translate(32 32)");
    for (const x of [-20, -7, 7, 20]) {
      print("M0 -9A6 9 0 1 0 0 9A6 9 0 1 0 0 -9", `translate(${32 + x} ${Math.abs(x) > 10 ? 26 : 13}) rotate(${x})`);
    }
  } else if (mark === "star") {
    print(boot + "M0 11L2 16H7L3 19L4 24L0 21L-4 24L-3 19L-7 16H-2Z", "translate(32 32) rotate(15)");
  } else if (mark === "pair") {
    print(boot + tread, "translate(17 38) rotate(-9) scale(.84)");
    print(boot + tread, "translate(46 26) rotate(9) scale(.84)");
  } else {
    print(boot + tread, "translate(32 32) rotate(171)");
  }
  return svg;
}

function tracks({ junior, lead, body, status, submit }: Panel) {
  lead.textContent = "Number the rubbings from oldest to newest. Tap again to remove a number." +
    (junior ? " A print on top came later." : "");
  const grid = el("div", "bw-rubbings");
  const order: Mark[] = [];
  const evidence: [Mark, string, string][] = [
    ["pair", "Heavy boots out", "Two deep tracks head out. One cuts through the star."],
    ["paw", "Remi’s paws", "Small pads in the mud under the maple."],
    ["return", "Lone boot back", "The same tread, pointing home, crosses over both outgoing tracks."],
    ["star", "Star heel", "A single boot stamp covers half a paw."],
  ];
  const cards = evidence.map(([mark, name, clue]) => {
    const card = button("", `track-${mark}`, () => {
      const index = order.indexOf(mark);
      if (index < 0) order.push(mark);
      else order.splice(index, 1);
      paint();
    }, "bw-rubbing");
    const number = el("b", "bw-order");
    card.append(rubbing(mark), el("strong", "", name), el("span", "", clue), number);
    grid.append(card);
    return () => {
      const position = order.indexOf(mark) + 1;
      number.textContent = position ? `${position}` : "·";
      card.setAttribute("aria-pressed", String(position > 0));
    };
  });
  function paint() {
    cards.forEach(update => update());
    submit.disabled = order.length < TRAIL.length;
    status.textContent = "";
  }
  body.append(grid);
  paint();
  return {
    check() {
      const i = TRAIL.findIndex((mark, i) => mark !== order[i]);
      if (i < 0) return "";
      return junior ? `Check print ${i + 1}. Which print was underneath?` : "A print can’t cover one left later. Check the overlaps.";
    },
    reset() { order.length = 0; paint(); },
  };
}

function tickets({ junior, lead, body, status, actions, submit }: Panel) {
  lead.textContent = "Punch the Orchard Flyer’s actual departure into the locker ticket. Use four digits, 24-hour time." +
    (junior ? " Add the delay to the minutes." : "");
  const board = el("div", "bw-timetable");
  for (const [train, time, notice] of [
    ["Departures", "Due", "Notice"],
    ["Market Local", "16:35", "On time"],
    ["Orchard Flyer", "17:15", "+25 min"],
    ["Lantern Mail", "18:10", "On time"],
  ]) {
    const row = el("div", junior && train === "Orchard Flyer" ? "bw-highlight" : "");
    row.append(el("span", "", train), el("b", "", time), el("span", "", notice));
    board.append(row);
  }
  const ticket = el("div", "bw-ticket");
  const stamp = el("b", "");
  stamp.setAttribute("aria-live", "polite");
  ticket.append(el("span", "", "Locker"), stamp, el("span", "", "HH : MM"));
  const keys = el("div", "bw-punches");
  let code = "";
  const undo = button("Undo", "tickets-undo", () => { code = code.slice(0, -1); paint(); });
  for (const digit of "1234567890") {
    keys.append(button(digit, `punch-${digit}`, () => {
      if (code.length === 4) {
        status.textContent = "Ticket full. Undo a punch or turn the key.";
        return;
      }
      code += digit;
      paint();
    }, "bw-punch"));
  }
  function paint() {
    const digits = code.padEnd(4, "·");
    stamp.textContent = `${digits.slice(0, 2)}:${digits.slice(2)}`;
    undo.disabled = !code.length;
    submit.disabled = code.length < 4;
    status.textContent = "";
  }
  body.append(board, ticket, keys);
  actions.append(undo);
  paint();
  return {
    check() {
      if (code === DEPARTURE) return "";
      if (junior) return code.startsWith("17") ? "Right hour. Add 25 minutes to 15." : "The delay is less than an hour. Keep the 17.";
      return "The key sticks. Was that the revised departure?";
    },
    reset() { code = ""; paint(); },
  };
}

function press({ junior, lead, body, status }: Panel) {
  lead.textContent = "The packer set every letter one place ahead in the alphabet. Turn the four type wheels to print the original name." +
    (junior ? " Go back one letter on each wheel, like D to C." : "");
  const crate = el("div", "bw-crate");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const positions = [...STENCIL].map(letter => alphabet.indexOf(letter));
  const wheels = [...STENCIL].map((letter, i) => {
    const wheel = el("div", "bw-wheel");
    const face = el("b", "bw-type");
    face.setAttribute("aria-live", "polite");
    const back = button("", `type-back-${i}`, () => turn(-1), "bw-turn");
    const ahead = button("", `type-ahead-${i}`, () => turn(1), "bw-turn");
    function turn(step: number) {
      const n = positions[i] = (positions[i] + step + 26) % 26;
      face.textContent = alphabet[n];
      const before = alphabet[(n + 25) % 26], after = alphabet[(n + 1) % 26];
      back.textContent = `↑ ${before}`;
      ahead.textContent = `↓ ${after}`;
      back.ariaLabel = `Wheel ${i + 1}: back to ${before}`;
      ahead.ariaLabel = `Wheel ${i + 1}: ahead to ${after}`;
      status.textContent = "";
    }
    wheel.append(el("span", "bw-stencil", letter), back, face, ahead);
    crate.append(wheel);
    turn(0);
    return () => { positions[i] = alphabet.indexOf(letter); turn(0); };
  });
  body.append(crate, el("small", "bw-key", "↑ Earlier letter   ·   ↓ Later letter"));
  return {
    check() {
      const correct = positions.filter((n, i) => alphabet[n] === NAME[i]).length;
      if (correct === NAME.length) return "";
      return junior ? `${correct} of 4 match. The W should print V.` : "The name doesn’t match. Work backward from the stencil.";
    },
    reset() { wheels.forEach(reset => reset()); },
  };
}

let audio: AudioContext | undefined;
function ring(hz: number) {
  if (typeof AudioContext === "undefined") return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const now = audio.currentTime;
    for (const [ratio, level] of [[1, .11], [2.01, .04], [3.8, .018]]) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = hz * ratio;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, now + 1.3 / ratio);
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  } catch {
    // Audio can be unavailable even when the browser exposes AudioContext.
  }
}

function chimes({ host, junior, lead, body, status, actions, submit }: Panel) {
  lead.textContent = "Ring the witness’s five notes. The biggest bell sounds lowest.";
  const clue = junior ? "“Low, high, middle, high, low. I could hum it in my sleep.”"
    : "“The deepest note began and ended it. The middle bell rang just once, between two strikes of the smallest.”";
  const rack = el("div", "bw-bells");
  const strip = el("div", "bw-notes");
  strip.setAttribute("aria-live", "polite");
  const slots = CUE.map(() => el("span", ""));
  strip.append(...slots);
  const played: (typeof CUE[number])[] = [];
  const undo = button("Undo", "chimes-undo", () => { played.pop(); paint(); });
  for (const [note, hz] of [["low", 261.63], ["middle", 329.63], ["high", 392]] as const) {
    const bell = el("span", `bw-bell bw-${note}`);
    const key = button("", `note-${note}`, () => {
      if (played.length === CUE.length) {
        status.textContent = "Five notes recorded. Undo a note or try the latch.";
        return;
      }
      played.push(note);
      paint();
      if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        bell.animate?.([{ transform: "rotate(-14deg)" }, { transform: "rotate(9deg)" }, { transform: "none" }], 380);
      }
      if (!host.muted) ring(hz);
    }, "bw-rope");
    key.append(bell, el("b", "", note));
    rack.append(key);
  }
  function paint() {
    slots.forEach((slot, i) => { slot.textContent = played[i] ?? "·"; });
    undo.disabled = !played.length;
    submit.disabled = played.length !== CUE.length;
    status.textContent = "";
  }
  body.append(el("p", "bw-witness", clue), rack, strip);
  actions.append(undo);
  paint();
  return {
    check() {
      const i = CUE.findIndex((note, i) => played[i] !== note);
      if (i < 0) return "";
      return junior ? `Note ${i + 1} should be ${CUE[i]}.` : "The latch rattles. Listen for the pattern from both ends.";
    },
    reset() { played.length = 0; paint(); },
  };
}

function kennel({ junior, lead, body, status, submit }: Panel) {
  lead.textContent = "Set the three stops to match the magician’s costume ribbons, from top to bottom.";
  const clue = junior ? "“Red at the collar, blue in the middle, gold at the hem.”"
    : "“Blue was just above gold. Red was higher than blue.”";
  const lock = el("div", "bw-lock");
  const stops = RIBBONS.map(() => "");
  const rows = stops.map((_, i) => {
    const row = el("div", "bw-stop");
    row.append(el("b", "", ["I", "II", "III"][i]));
    const tabs = (["blue", "gold", "red"] as const).map(color => {
      const tab = button(color, `stop-${i}-${color}`, () => {
        stops[i] = color;
        paint();
      }, `bw-ribbon bw-${color}`);
      tab.ariaLabel = `Stop ${i + 1}: ${color}`;
      row.append(tab);
      return () => tab.setAttribute("aria-pressed", String(color === stops[i]));
    });
    lock.append(row);
    return () => tabs.forEach(update => update());
  });
  function paint() {
    rows.forEach(update => update());
    submit.disabled = !stops.every(Boolean);
    status.textContent = "Check all three before lifting the bolt. A wrong setting triggers Second Chance.";
  }
  body.append(el("p", "bw-witness", clue), lock);
  paint();
  return {
    check() { return stops.every((color, i) => color === RIBBONS[i]) ? "" : "The bolt jams!"; },
    reset() { stops.fill(""); paint(); },
  };
}
