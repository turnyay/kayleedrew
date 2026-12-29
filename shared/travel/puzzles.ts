import type { PuzzleHost } from "../../chapter-3/src/game/puzzles";
import "./puzzles.css";

export type { PuzzleHost };

type Panel = {
  host: PuzzleHost;
  junior: boolean;
  body: HTMLElement;
  status: HTMLElement;
  submit: HTMLButtonElement;
};

type Puzzle = {
  title: string;
  action: string;
  instructions: string;
  hint: string;
  inputs: string[];
  build: (panel: Panel) => () => string;
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style = "", text = "") {
  const node = document.createElement(tag);
  node.className = style;
  node.textContent = text;
  return node;
}

function button(id: string, label: string, click: () => void, style = "tv-key") {
  const node = el("button", style, label);
  node.type = "button";
  node.dataset.testid = id;
  node.onclick = click;
  return node;
}

// Only locally authored vector shapes are passed here, never game or player text.
function art(shapes: string, width = 64, height = 64) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = shapes;
  return svg;
}

function range(count: number) {
  return Array.from({ length: count }, (_, i) => i);
}

function turns(prefix: string, counts: number[]) {
  return counts.flatMap((n, i) => range(n).map(() => `${prefix}-${i}`));
}

export function puzzleInputs(id: string): string[] {
  return [...puzzles[id].inputs];
}

export function mountPuzzle(root: HTMLElement, id: string, host: PuzzleHost): void {
  const puzzle = puzzles[id];
  const chapter = Number(id[0]);
  const place = ["Toronto", "Costa Rica", "Amsterdam"][chapter - 4];
  const shade = el("div", "fp-shade bw-shade");
  const panel = el("section", `puzzle bw-puzzle tv-panel tv-chapter-${chapter}`);
  panel.dataset.testid = `puzzle-${id}`;
  panel.tabIndex = -1;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", puzzle.title);
  const junior = host.mode === "junior";
  const body = el("div", "bw-body tv-body");
  const status = el("p", "bw-status");
  status.dataset.testid = "puzzle-note";
  status.setAttribute("role", "status");
  const submit = button("puzzle-submit", puzzle.action, () => {
    const error = check();
    if (!error) return host.onSolve();
    host.lock();
    status.textContent = error;
  }, "brass");
  const check = puzzle.build({ host, junior, body, status, submit });
  const actions = el("div", "bw-actions");
  actions.append(submit, button("puzzle-reset", "Reset", () => mountPuzzle(root, id, host), "ghost"),
    button("puzzle-close", "Close", host.onClose, "ghost"));
  const lead = el("p", "bw-lead", puzzle.instructions);
  if (junior) lead.append(el("span", "tv-hint", puzzle.hint));
  panel.append(el("p", "bw-place", `${place}   •   ${id[2]} / 5`), el("h2", "", puzzle.title), lead, body, status, actions);
  shade.append(panel);
  root.replaceChildren(shade);
  panel.focus({ preventScroll: true });
  panel.onkeydown = event => {
    if (event.key !== "Tab") return;
    const enabled = panel.querySelectorAll<HTMLButtonElement>("button:enabled");
    const first = enabled[0], last = enabled[enabled.length - 1];
    if (event.shiftKey ? event.target === first || event.target === panel : event.target === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };
}

// A removable strip of entries for anything played or read in order.
function sequence(panel: Panel, labels: string[], answer: number[], error: string, update?: (last?: number) => void) {
  const strip = el("div", "tv-strip");
  const slots = answer.map(() => el("span"));
  const values: number[] = [];
  const undo = button("undo", "Undo", () => { values.pop(); paint(); }, "ghost");
  strip.setAttribute("aria-live", "polite");
  strip.append(...slots, undo);
  panel.body.append(strip);
  function paint() {
    slots.forEach((slot, i) => { slot.textContent = labels[values[i]] ?? "·"; });
    panel.status.textContent = "";
    panel.submit.disabled = values.length !== answer.length;
    undo.disabled = !values.length;
    update?.(values.at(-1));
  }
  paint();
  return {
    add(value: number) {
      if (values.length === answer.length) {
        panel.status.textContent = "All spaces filled. Undo the last entry to change it.";
        return;
      }
      values.push(value);
      paint();
    },
    check() {
      const i = answer.findIndex((n, i) => values[i] !== n);
      if (i < 0) return "";
      return panel.junior ? `Check position ${i + 1}. ${error}` : error;
    },
  };
}

// Toronto • track ends are numbered clockwise from north.
const railStart = [0, 0, -1, 2, 1, 3, -1, 3, 1];
const railEnd = [1, 2, -1, 3, 0, 1, -1, 0, 3];
const tram: Puzzle = {
  title: "The streetcar junctions",
  action: "Send car",
  instructions: "Tap track tiles to turn them clockwise. Connect the red car to the terminus on the right, using every rail.",
  hint: "The car enters the middle row from the left. Turn it north first.",
  inputs: turns("rail", railEnd.map((d, i) => (d - railStart[i] + 4) % (i === 4 ? 2 : 4))),
  build({ body, status, junior }) {
    const grid = el("div", "tv-rails");
    const angles = [...railStart];
    const rails = angles.map((angle, i) => {
      if (angle < 0) {
        grid.append(art(`<path fill="#a78d65" d="M4 56V26h13V11h18v24h9V20h16v36Z"/>
          <path stroke="#ffe9b5" stroke-width="5" stroke-dasharray="4 4" d="M23 17v32m6-32v32m23-22v23"/>`));
        return;
      }
      const path = i === 4 ? "M32 0V64" : "M32 0Q32 32 64 32";
      const tile = button(`rail-${i}`, "", () => {
        angles[i] = (angles[i] + 1) % (i === 4 ? 2 : 4);
        paint();
      }, "tv-rail");
      tile.append(art(`<g fill="none" stroke="#493f36">
        <path d="${path}" stroke-width="23" stroke-dasharray="3 5"/>
        <path d="${path}" stroke-width="14"/><path d="${path}" stroke="currentColor" stroke-width="9"/></g>`));
      grid.append(tile);
      return tile;
    });
    function paint() {
      const dirs = ["north", "east", "south", "west"];
      rails.forEach((tile, i) => {
        if (!tile) return;
        const d = angles[i], end = (d + (i === 4 ? 2 : 1)) % 4;
        tile.ariaLabel = `Track ${i + 1}: ${dirs[d]} to ${dirs[end]}. Turn clockwise`;
        tile.style.setProperty("--turn", `${d * 90}deg`);
        tile.classList.toggle("tv-linked", junior && d === railEnd[i]);
      });
      status.textContent = "";
    }
    const map = el("div", "tv-route");
    map.append(art(`<path d="M8 27h49v25H8Z" fill="#b93528"/><path d="M16 27l13-10h12l9 10M8 44h49" fill="none" stroke="#743c27" stroke-width="3"/>
      <path fill="#fff3cb" d="M12 31h9v9h-9zm13 0h9v9h-9zm13 0h14v9H38z"/><circle cx="17" cy="53" r="5"/><circle cx="47" cy="53" r="5"/>`),
    grid, el("b", "", "➜"));
    body.append(map);
    paint();
    return () => angles.every((d, i) => d === railEnd[i]) ? "" : "A rail ends short. Trace the line through both bends at the top.";
  },
};

const lit = "1010111001010111";
const windows: Puzzle = {
  title: "Lights in the condo",
  action: "Signal",
  instructions: "Tap windows to light them. The numbers give the lengths of the lit groups in each row and column, in order. Leave at least one dark window between groups.",
  hint: "The third column reads 2 then 1. Only one gap fits, just below the pair.",
  inputs: [...lit].flatMap((bit, i) => bit === "1" ? [`window-${i}`] : []),
  build({ body, status }) {
    const block = el("div", "tv-condo");
    const state = range(16).map(() => "0");
    function runs(pattern: string) { return pattern.match(/1+/g)?.map(group => group.length).join(" ") ?? ""; }
    const lines = range(8).map(i => {
      const indices = range(4).map(j => i < 4 ? j * 4 + i : (i - 4) * 4 + j);
      const clue = el("b", "", runs(indices.map(k => lit[k]).join("")));
      return { clue, indices };
    });
    block.append(el("span", "", "☾"), ...lines.slice(0, 4).map(line => line.clue));
    state.forEach((_, i) => {
      if (i % 4 === 0) block.append(lines[4 + i / 4].clue);
      const window = button(`window-${i}`, "", () => {
        state[i] = state[i] === "1" ? "0" : "1";
        window.setAttribute("aria-pressed", String(state[i] === "1"));
        for (const { clue, indices } of lines) {
          clue.classList.toggle("tv-match", runs(indices.map(k => state[k]).join("")) === clue.textContent);
        }
        status.textContent = "";
      }, "tv-window");
      window.ariaLabel = `Row ${1 + Math.floor(i / 4)}, column ${1 + i % 4}`;
      window.setAttribute("aria-pressed", "false");
      block.append(window);
    });
    body.append(block);
    return () => state.join("") === lit ? "" : "Check the unmarked clues. A single number means one unbroken group.";
  },
};

const cueOrder = [2, 4, 0, 1, 3];
const theatre: Puzzle = {
  title: "The stage manager’s calls",
  action: "Curtain up",
  instructions: "Tap the five cues in show order. Tap a numbered cue again to take it out.",
  hint: "Blackout still needs room for Clear, so Bell has to be first.",
  inputs: cueOrder.map(i => `cue-${i}`),
  build({ body, status, submit }) {
    const stage = el("div", "tv-stage");
    const order: number[] = [];
    const symbols = [
      "M8 8Q30 24 54 8L45 52H25ZM20 19L28 43M31 19L34 43M43 17L40 43M21 55H48",
      "M32 5L39 23L59 24L43 37L48 56L32 45L16 56L21 37L5 24L25 23Z",
      "M9 47Q17 39 17 24A15 15 0 0 1 47 24Q47 39 55 47ZM26 53Q32 60 38 53M32 5V9",
      "M32 8A24 24 0 1 0 32 56A24 24 0 1 0 32 8M15 49L49 15",
      "M6 24Q14 17 25 24T45 24T60 24M4 36Q14 29 25 36T45 36T60 36M8 48Q14 41 25 48T45 48T58 48",
    ];
    const cues = ["Harp", "Clear", "Bell", "Blackout", "Mist"].map((name, i) => {
      const key = button(`cue-${i}`, "", () => {
        const k = order.indexOf(i);
        if (k < 0) order.push(i);
        else order.splice(k, 1);
        paint();
      }, "tv-cue");
      const badge = el("b");
      key.append(art(`<path d="${symbols[i]}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"/>`),
        el("span", "", name), badge);
      stage.append(key);
      return () => {
        const n = order.indexOf(i) + 1;
        badge.textContent = n ? String(n) : "·";
        key.setAttribute("aria-pressed", String(n > 0));
      };
    });
    function paint() {
      cues.forEach(draw => draw());
      submit.disabled = order.length !== 5;
      status.textContent = "";
    }
    body.append(el("p", "bw-witness", "“Exactly two cues between Bell and Blackout, in that order. Mist rises just before Harp. Clear comes after Blackout.”"), stage);
    paint();
    return () => order.every((n, i) => n === cueOrder[i]) ? "" : "Check the spacing between Bell and Blackout, then the order of Mist and Harp.";
  },
};

const stops = [4, 6, 12];
const lift: Puzzle = {
  title: "The tower lift",
  action: "Go up",
  instructions: "Light three floor buttons. The lift stops in ascending order. Tap again to cancel a stop.",
  hint: "Try each pair of floors two apart. Double the higher, then check the sum.",
  inputs: stops.map(floor => `floor-${floor}`),
  build({ body, status, submit }) {
    const bank = el("div", "tv-lift");
    const keys = el("div", "tv-floors");
    const selected = new Set<number>();
    const tower = art(`<path d="M40 2V44M40 20V50" stroke="#ffdb8c" stroke-width="3"/>
      <path d="M32 40H48L54 158L68 198H12L26 158Z" fill="#dfba80"/>
      <path d="M12 66L6 50Q40 41 74 50L68 66Z" fill="#a64d39" stroke="#ffd99c" stroke-width="3"/>
      ${range(12).map(i => `<rect x="31" y="${182 - i * 10}" width="18" height="7" rx="1"/>`).join("")}`, 80, 204);
    const lamps = tower.querySelectorAll("rect");
    for (const n of range(12)) {
      const floor = 10 - 3 * Math.floor(n / 3) + n % 3;
      const key = button(`floor-${floor}`, String(floor), () => {
        if (selected.has(floor)) selected.delete(floor);
        else if (selected.size < 3) selected.add(floor);
        else { status.textContent = "Cancel one of the three lit stops first."; return; }
        const lit = selected.has(floor);
        key.setAttribute("aria-pressed", String(lit));
        lamps[floor - 1].classList.toggle("tv-on", lit);
        status.textContent = "";
        submit.disabled = selected.size !== 3;
      }, "tv-floor");
      key.setAttribute("aria-pressed", "false");
      keys.append(key);
    }
    submit.disabled = true;
    bank.append(tower, keys);
    body.append(el("p", "bw-witness", "“Two floors up from the first to the second. The last is double the second. First plus last makes sixteen.”"), bank);
    return () => stops.every(n => selected.has(n)) ? "" : "No clearance. Check the highest and lowest stops add to 16.";
  },
};

const bearings = [1, 6, 2, 3];
const skyline: Puzzle = {
  title: "Skyline bearings",
  action: "Sight line",
  instructions: "Start facing the northwest skyline (NW). Tap your new heading after each turn, always turning from the last heading.",
  hint: "One tick is 45°. Clockwise goes right from north. Your first turn lands on NE.",
  inputs: bearings.map(i => `bearing-${i}`),
  build(panel) {
    const rose = el("div", "tv-rose");
    const needle = art(`<path fill="#a82c21" d="M32 2L42 32H22Z"/><path fill="#e1be77" d="M32 62L42 32H22Z"/>
      <circle cx="32" cy="32" r="5" stroke="#fff2cc" fill="#463626"/>`);
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    rose.append(needle);
    panel.body.append(el("p", "bw-witness", "90° clockwise  •  135° counterclockwise  •  half a turn  •  45° clockwise"), rose);
    const log = sequence(panel, dirs, bearings, "Count ticks from your previous heading.", last => {
      needle.style.transform = `rotate(${(last ?? 7) * 45}deg)`;
    });
    dirs.forEach((dir, i) => {
      const key = button(`bearing-${i}`, dir, () => log.add(i), "tv-key");
      const angle = i * Math.PI / 4;
      key.style.left = `${50 + 39 * Math.sin(angle)}%`;
      key.style.top = `${50 - 39 * Math.cos(angle)}%`;
      rose.append(key);
    });
    return log.check;
  },
};

// Costa Rica • field prints with individually cut toes and claw marks.
const prints = [
  { toes: 4, claws: true, web: false }, { toes: 5, claws: true, web: false },
  { toes: 5, claws: false, web: false }, { toes: 5, claws: true, web: true },
  { toes: 4, claws: false, web: false }, { toes: 5, claws: true, web: false },
];
const tracks: Puzzle = {
  title: "Tracks in the rain",
  action: "Take casts",
  instructions: "Select both coati prints. A coati leaves one more toe than a four-toed cat, a claw mark above each toe and no webbing.",
  hint: "Look for five separate toe pads with five little points above them.",
  inputs: ["print-1", "print-5"],
  build({ body, status, submit }) {
    const mud = el("div", "tv-mud");
    const chosen = new Set<number>();
    submit.disabled = true;
    prints.forEach(({ toes, claws, web }, i) => {
      const stamp = button(`print-${i}`, "", () => {
        if (chosen.has(i)) chosen.delete(i);
        else chosen.add(i);
        stamp.setAttribute("aria-pressed", String(chosen.has(i)));
        submit.disabled = chosen.size !== 2;
        status.textContent = chosen.size > 2 ? "Keep only two prints. Tap a print again to remove it." : "";
      }, "tv-print");
      stamp.setAttribute("aria-pressed", "false");
      stamp.ariaLabel = `Print ${i + 1}: ${toes} toes, ${claws ? "" : "no "}claw marks, ${web ? "" : "no "}webbing`;
      const pads = range(toes).map(n => {
        const x = (n - (toes - 1) / 2) * 10;
        return `<g transform="translate(${32 + x} ${14 + x * x / 34}) rotate(${x * 1.45})">
          <ellipse rx="4" ry="6"/>${claws ? '<path d="M-2-8L0-13L2-8Z"/>' : ""}</g>`;
      });
      stamp.append(art(`<g fill="currentColor" transform="rotate(${[8, -25, 19, -9, -28, 32][i]} 32 32)">
        ${web ? '<path d="M12 25Q32 2 52 25L43 43H21Z"/>' : ""}
        <path d="M15 47Q17 32 32 29Q47 32 49 47Q49 55 41 53Q32 49 23 53Q15 55 15 47Z"/>
        ${pads.join("")}</g>`), el("b", "", String(i + 1)));
      mud.append(stamp);
    });
    body.append(mud);
    return () => [...chosen].every(i => prints[i].toes === 5 && prints[i].claws && !prints[i].web) ?
      "" : "Look closely at the gaps between the toes and the small points above them.";
  },
};

const canopy: Puzzle = {
  title: "The canopy ropes",
  action: "Tie off",
  instructions: "Start at A. Tap neighboring platforms to visit each once and end at I. No diagonals. The rope east of A has snapped.",
  hint: "Start down the left edge. Save the right edge for the climb down to I.",
  inputs: [..."DGHEBCFI"].map(letter => `rope-${letter}`),
  build({ body, status, submit }) {
    const map = el("div", "tv-canopy");
    const labels = "ABCDEFGHI";
    const route = [0];
    const lines = art(`<path d="M50 18H82M18 18V82H82V18M18 50H82M50 18V82" stroke="#b9d89e" stroke-width="1.5" stroke-dasharray="2 2" fill="none"/>
      <path d="M30 14L38 22M30 22L38 14" stroke="#ffad87" stroke-width="2"/>
      <polyline fill="none" stroke="#fece72" stroke-width="4" stroke-linejoin="round"/>`, 100, 100);
    map.append(lines);
    const undo = button("undo", "Undo link", () => { route.pop(); paint(); }, "ghost");
    const x = (i: number) => i % 3, y = (i: number) => Math.floor(i / 3);
    const platforms = [...labels].map((letter, i) => {
      const key = button(`rope-${letter}`, letter, () => {
        const from = route[route.length - 1];
        if (route.includes(i)) status.textContent = "You’ve visited this platform. Undo a link to backtrack.";
        else if (from === 0 && i === 1) status.textContent = "The rope between A and B has snapped.";
        else if (Math.abs(x(i) - x(from)) + Math.abs(y(i) - y(from)) !== 1) status.textContent = "That’s too far. Move one platform across or down or up.";
        else if (i === 8 && route.length < 8) status.textContent = "Save I for the final knot.";
        else { route.push(i); paint(); }
      }, "tv-knot");
      key.style.left = `${18 + x(i) * 32}%`;
      key.style.top = `${18 + y(i) * 32}%`;
      map.append(key);
      return key;
    });
    function paint() {
      lines.querySelector("polyline")!.setAttribute("points", route.map(i => `${18 + x(i) * 32},${18 + y(i) * 32}`).join(" "));
      platforms.forEach((key, i) => {
        key.setAttribute("aria-pressed", String(route.includes(i)));
        key.classList.toggle("tv-last", i === route.at(-1));
      });
      submit.disabled = route.length !== 9;
      undo.disabled = route.length === 1;
      status.textContent = "";
    }
    body.append(map, undo);
    paint();
    return () => route.length === 9 && route.at(-1) === 8 ? "" : "The last knot belongs at I.";
  },
};

// The paper traces and pin positions always carry the full clue, even on mute.
let audio: AudioContext | undefined;
function play(host: PuzzleHost, pitches: number[], voice: "call" | "box") {
  if (host.muted || typeof AudioContext === "undefined") return;
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    pitches.forEach((pitch, i) => {
      const time = ctx.currentTime + i * .26;
      const hz = [330, 392, 494, 659][pitch];
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.frequency.setValueAtTime(voice === "call" ? hz * .8 : hz, time);
      tone.frequency.exponentialRampToValueAtTime(hz, time + .1);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(.1, time + .015);
      gain.gain.exponentialRampToValueAtTime(.0001, time + (voice === "call" ? .25 : .7));
      tone.connect(gain).connect(ctx.destination);
      tone.start(time);
      tone.stop(time + .72);
    });
  } catch {
    // Some browsers deny Web Audio until a local user gesture.
  }
}

const signals = ["F", "L", "O", "P", "S", "V"];
const morse = ["··−·", "·−··", "−−−", "·−−·", "···", "···−"];
const message = [1, 2, 2, 3];
const radio: Puzzle = {
  title: "Storm radio",
  action: "Transmit",
  instructions: "The recorder ran backwards. Read the whole tape from right to left, even inside each group. Tap the four letters in transmission order.",
  hint: "The far-right group reads dot, dash, dot, dot. That’s L.",
  inputs: message.map(i => `signal-${signals[i]}`),
  build(panel) {
    const receiver = el("div", "tv-radio");
    const tape = el("div", "tv-tape", "·−−· / −−− / −−− / ··−·");
    tape.ariaLabel = "Dot dash dash dot / dash dash dash / dash dash dash / dot dot dash dot";
    const pads = el("div", "tv-grid");
    receiver.append(tape, pads);
    panel.body.append(receiver);
    const log = sequence(panel, signals, message, "Reverse the marks as well as the groups.");
    signals.forEach((letter, i) => {
      const key = button(`signal-${letter}`, letter, () => log.add(i));
      key.append(el("span", "", morse[i]));
      pads.append(key);
    });
    return log.check;
  },
};

const sluices: Puzzle = {
  title: "The river sluices",
  action: "Release",
  instructions: "Tap each gate to cycle its whole stream through West, Mill and East. Fill all three pools to their marked totals, without spilling.",
  hint: "The Mill needs just 2. Send gate 2 there, then make 7 from two other gates.",
  inputs: turns("gate", [0, 1, 2, 2, 0]),
  build({ body, status }) {
    const names = ["West", "Mill", "East"];
    const targets = [6, 2, 7];
    const lanes = [0, 0, 0, 0, 0];
    const works = el("div", "tv-works");
    const gates = el("div", "tv-gates"), pools = el("div", "tv-grid");
    const basins = names.map(name => {
      const basin = el("div", "tv-pool");
      const level = el("b");
      basin.append(el("span", "", name), level);
      pools.append(basin);
      return { basin, level };
    });
    const keys = lanes.map((_, i) => {
      const key = button(`gate-${i}`, "", () => {
        lanes[i] = (lanes[i] + 1) % 3;
        paint();
      }, "tv-key");
      gates.append(key);
      return key;
    });
    function total(lane: number) {
      return lanes.reduce((sum, n, i) => sum + (n === lane ? i + 1 : 0), 0);
    }
    function paint() {
      keys.forEach((key, i) => {
        const n = lanes[i];
        key.replaceChildren(el("b", "", `${i + 1}`), el("span", "", ["↙", "↓", "↘"][n]), names[n]);
        key.ariaLabel = `${i + 1} units to ${names[n]}. Switch to ${names[(n + 1) % 3]}`;
      });
      basins.forEach(({ basin, level }, i) => {
        const amount = total(i);
        level.textContent = `${amount} / ${targets[i]}`;
        basin.style.setProperty("--water", `${Math.min(100, amount / targets[i] * 80)}%`);
        basin.classList.toggle("tv-spill", amount > targets[i]);
      });
      status.textContent = "";
    }
    pools.setAttribute("aria-live", "polite");
    works.append(gates, pools);
    body.append(works);
    paint();
    return () => targets.every((target, i) => total(i) === target) ? "" : "The first number in each pool must equal the second.";
  },
};

// Pair badges keep the links legible without crossing lines or requiring drag.
function pairInputs(order: number[]) {
  return order.flatMap((_, i) => [`left-${i}`, `right-${order.indexOf(i)}`]);
}

function pairs(panel: Panel, headings: string[], order: number[], error: string,
  decorate: (key: HTMLButtonElement, index: number, right: boolean) => void) {
  const rack = el("div", "tv-pairs");
  const links = order.map(() => -1);
  let selected = -1;
  rack.append(...headings.map(title => el("strong", "", title)));
  const keys = range(2 * order.length).map(i => {
    const row = Math.floor(i / 2), right = !!(i % 2);
    const key = button(`${right ? "right" : "left"}-${row}`, "", () => {
      if (selected === i) selected = -1;
      else if (selected === -1 || selected % 2 === i % 2) selected = i;
      else {
        const other = Math.floor(selected / 2);
        const leftRow = right ? other : row;
        const rightRow = right ? row : other;
        const old = links.indexOf(rightRow);
        if (old !== -1) links[old] = -1;
        links[leftRow] = rightRow;
        selected = -1;
      }
      paint();
    }, "tv-key tv-pair");
    decorate(key, right ? order[row] : row, right);
    const badge = el("b");
    key.append(badge);
    rack.append(key);
    return { key, badge, name: key.ariaLabel, row, right };
  });
  function paint() {
    keys.forEach(({ key, badge, name, row, right }, i) => {
      const n = right ? links.indexOf(row) : (links[row] >= 0 ? row : -1);
      badge.textContent = selected === i ? "?" : n >= 0 ? String(n + 1) : "·";
      key.ariaLabel = `${name}, ${n < 0 ? "unpaired" : `pair ${n + 1}`}`;
      key.setAttribute("aria-pressed", String(selected === i));
    });
    panel.submit.disabled = selected !== -1 || links.includes(-1);
    panel.status.textContent = selected < 0 ? "" : `Now tap a ${headings[1 - selected % 2].toLowerCase()} match.`;
  }
  panel.body.append(rack);
  paint();
  return () => {
    const i = links.findIndex((row, i) => order[row] !== i);
    return i === -1 ? "" : panel.junior ? `Check pair ${i + 1}. ${error}` : error;
  };
}

const mothers = [2, 0, 3, 1];
const calls: Puzzle = {
  title: "The sloths’ reply",
  action: "Call back",
  instructions: "Pair each pup with its mother. She repeats all three notes one line higher. Tap one trace on each side to pair or change a match.",
  hint: "Follow the dots left to right. The first pup climbs two lines, then drops one.",
  inputs: pairInputs(mothers),
  build(panel) {
    const notes = [[0, 2, 1], [1, 0, 2], [2, 0, 1], [0, 1, 2]];
    return pairs(panel, ["Pup", "Mother"], mothers, "Match the size and direction of each jump.", (key, i, right) => {
      const melody = notes[i].map(n => n + Number(right));
      const points = melody.map((n, j) => [52 + j * 26, 37 - n * 10]);
      key.ariaLabel = `${right ? "Mother" : "Pup"}, notes ${melody.map(n => n + 1).join(", ")}`;
      key.addEventListener("click", () => play(panel.host, melody, "call"));
      key.append(art(`<circle cx="20" cy="22" r="${right ? 19 : 16}" fill="#88553b"/>
        <ellipse cx="20" cy="23" rx="15" ry="13" fill="#ffdec1"/>
        <path stroke="#664126" stroke-width="7" stroke-linecap="round" d="M8 25L14 19M32 25L26 19"/>
        <circle cx="14" cy="20" r="2"/><circle cx="26" cy="20" r="2"/><ellipse cx="20" cy="25" rx="4" ry="2.6"/>
        <path stroke="#9b876b" d="M44 7H112M44 17H112M44 27H112M44 37H112"/>
        <polyline fill="none" stroke="currentColor" stroke-width="3" points="${points.join(" ")}"/>
        ${points.map(([x, y]) => `<circle fill="currentColor" cx="${x}" cy="${y}" r="4.6"/>`).join("")}`, 116, 44));
    });
  },
};

// Amsterdam • the carving is mirrored along with its shoe.
const shoes = [3, 2, 0, 1];
const clogs: Puzzle = {
  title: "The clog maker’s pairs",
  action: "Box pairs",
  instructions: "Tap a left and a right clog to pair them. The carvings must match from toe to heel. Tap a new pair to change a match.",
  hint: "Read from the pointed end of each shoe. The first left clog begins with a star, then a diamond.",
  inputs: pairInputs(shoes),
  build(panel) {
    const carvings = ["★◆●", "●◆★", "★●◆", "◆●★"];
    return pairs(panel, ["Left", "Right"], shoes, "Check the symbols from the toes inward.", (key, i, right) => {
      key.ariaLabel = `${right ? "Right" : "Left"} clog, toe to heel ${carvings[i].replace("★", "star ").replace("◆", "diamond ").replace("●", "dot ")}`;
      key.append(art(`<g transform="${right ? "translate(136 0) scale(-1 1)" : ""}">
        <path fill="#efaf40" stroke="#834725" stroke-width="2.5" d="M4 27Q32 25 45 6L67 8Q78 22 122 13L130 37L120 48H43Q11 47 4 27Z"/>
        <path fill="#7b3a22" d="M65 9Q82 14 120 12Q84 23 65 9Z"/>
        <path fill="none" stroke="#ad3423" stroke-width="4" d="M28 24Q60 14 115 22M33 43H120"/>
        <text x="47" y="39" font-size="19" letter-spacing="6" fill="#193862">${carvings[i]}</text>
      </g>`, 136, 52));
    });
  },
};

const locks: Puzzle = {
  title: "Through the canal locks",
  action: "Moor",
  instructions: "Sail from the wharf to the port. Tap a lock to raise or lower its water by one mark. Sail right only when the water levels match.",
  hint: "Lower lock A to 1 before boarding it. Raise it under the boat, then lower B to meet it.",
  inputs: ["lock-1", "sail", "lock-1", "lock-2", "sail", "lock-2", "sail"],
  build({ body, status, submit }) {
    const canal = el("div", "tv-canal");
    const levels = [1, 2, 3, 3];
    const names = ["Wharf", "Lock A", "Lock B", "Port"];
    const boat = art(`<path fill="#fcf1c1" stroke="#48301e" stroke-width="2" d="M9 22H41V11H22V22M32 11V5"/>
      <path fill="#b43e2c" stroke="#472d28" stroke-width="2" d="M4 20H60L49 31H10Z"/><path d="M26 16h11" stroke="#1d4153" stroke-width="4"/>`, 64, 32);
    let position = 0;
    const cells = names.map((name, i) => {
      const lock = i === 1 || i === 2;
      const cell = lock ? button(`lock-${i}`, "", () => {
        levels[i] = levels[i] === i ? i + 1 : i;
        paint();
      }, "tv-chamber") : el("div", "tv-chamber");
      const level = el("b");
      cell.append(el("span", "", name), level);
      canal.append(cell);
      return { cell, level, lock };
    });
    const sail = button("sail", "Sail →", () => {
      if (levels[position] !== levels[position + 1]) {
        status.textContent = `Match ${names[position]} and ${names[position + 1]} before sailing.`;
        return;
      }
      position++;
      paint();
    }, "ghost");
    function paint() {
      cells.forEach(({ cell, level, lock }, i) => {
        cell.style.setProperty("--water", `${levels[i] * 22}%`);
        level.textContent = `${levels[i]} ${lock ? (levels[i] === i ? "↑" : "↓") : ""}`;
      });
      cells[position].cell.append(boat);
      submit.disabled = position !== 3;
      sail.disabled = position === 3;
      status.textContent = `Boat at ${names[position]}, level ${levels[position]}.`;
    }
    body.append(canal, sail);
    paint();
    return () => position === 3 ? "" : "Bring the boat to Port first.";
  },
};

const tulips: Puzzle = {
  title: "The tulip beds",
  action: "Plant",
  instructions: "Tap a movable row to shift it one place left. Every column must have four different blooms. The third row must start with gold.",
  hint: "Gold has two dots. Line it up first, then look for repeated colors below the fixed top row.",
  inputs: turns("bed", [0, 1, 2, 3]),
  build({ body, status }) {
    const rows = ["0123", "1230", "3210", "2103"];
    const flowers = ["red", "gold", "blue", "pink"];
    const colors = ["#b32135", "#f6bd2b", "#324d99", "#e67da1"];
    const garden = el("div", "tv-garden");
    function bloom(n: number) {
      const dots = range(n + 1).map(i => `<circle cx="${26 + (i - n / 2) * 7}" cy="23" r="2.4"/>`);
      return art(`<path fill="#347253" d="M24 30H28V45Q36 33 47 34Q40 47 25 51Q8 49 5 36Q17 37 24 45Z"/>
        <path fill="${colors[n]}" stroke="#773e33" stroke-width="1.3" d="M8 5L18 12L26 2L34 12L44 5Q47 34 26 35Q5 34 8 5Z"/>
        <g fill="${n === 1 || n === 3 ? "#381821" : "white"}">${dots.join("")}</g>`, 52, 52);
    }
    rows.forEach((_, i) => {
      const bed = i === 0 ? el("div", "tv-bed") : button(`bed-${i}`, "", () => {
        rows[i] = rows[i].slice(1) + rows[i][0];
        paint();
      }, "tv-bed");
      function paint() {
        const row = [...rows[i]].map(Number);
        bed.replaceChildren(...row.map(bloom), el("b", "", i === 0 ? "–" : "←"));
        bed.ariaLabel = `Row ${i + 1}: ${row.map(n => flowers[n]).join(", ")}. ${i === 0 ? "Fixed" : "Shift left"}`;
        status.textContent = "";
      }
      garden.append(bed);
      paint();
    });
    body.append(garden);
    return () => {
      if (rows[2][0] !== "1") return "Gold belongs at the start of row three.";
      const repeated = range(4).find(i => new Set(rows.map(row => row[i])).size < 4);
      return repeated === undefined ? "" : `Column ${repeated + 1} has a repeated bloom. Count the dots.`;
    };
  },
};

const houses = [2, 0, 4, 1, 3];
const gables: Puzzle = {
  title: "Gables in the water",
  action: "Find door",
  instructions: "Five rooflines are reflected in the canal. Tap the matching houses in the order the boat passes them, from right to left.",
  hint: "Flip the reflections top to bottom. The first gable has curved shoulders and a flat cap.",
  inputs: houses.map(i => `house-${i}`),
  build(panel) {
    const roofs = [
      "M4 30V24H12V16H20V8H28V2H36V8H44V16H52V24H60V30",
      "M4 30L32 2L60 30",
      "M4 30Q20 28 20 8H44Q44 28 60 30",
      "M4 30Q16 30 16 18A16 16 0 0 1 48 18Q48 30 60 30",
      "M4 30V22H21V2H43V22H60V30",
    ];
    const addresses = ["17", "19", "21", "23", "25"];
    const colors = ["#923c2d", "#404c6e", "#27635d", "#ae6234", "#704237"];
    const shapes = ["stepped", "pointed", "curved shoulders, flat top", "rounded", "square shoulders, flat top"];
    const canal = el("div", "tv-mirror");
    const street = el("div", "tv-street");
    const reflections = [...houses].reverse();
    canal.append(...reflections.map(i => art(`<path d="${roofs[i]}V48H4Z" fill="#133447"/>`)));
    canal.setAttribute("role", "img");
    canal.ariaLabel = `Reflections, left to right: ${reflections.map(i => shapes[i]).join("; ")}`;
    panel.body.append(canal, el("b", "tv-boatway", "← Boat"), street);
    const log = sequence(panel, addresses, houses, "Follow the boat, beginning at the right edge.");
    addresses.forEach((address, i) => {
      const house = button(`house-${i}`, "", () => log.add(i), "tv-key");
      house.ariaLabel = `${address}, ${shapes[i]} roof`;
      house.append(art(`<path d="${roofs[i]}V76H4Z" fill="${colors[i]}"/>
        <path d="${roofs[i]}" fill="none" stroke="#483624" stroke-width="3"/>
        <path d="M15 35v31M32 35v31M49 35v31" stroke="#fae7b4" stroke-width="9" stroke-dasharray="12 6"/>`, 64, 76), address);
      street.append(house);
    });
    return log.check;
  },
};

const tune = [1, 3, 2, 2, 3, 1];
const music: Puzzle = {
  title: "Pins in the music box",
  action: "Wind up",
  instructions: "Set one pin per beat, left to right. Start at 2, climb two steps, drop one. Play those three notes backwards for the last three beats.",
  hint: "The tune folds in half. Beats 3 and 4 match, as do beats 2 and 5.",
  inputs: tune.map((n, i) => `pin-${i}-${n}`),
  build({ body, host, status, submit }) {
    const cylinder = el("div", "tv-cylinder");
    const pins = tune.map(() => -1);
    const preview = button("preview", "▶ Play tune", () => play(host, pins, "box"), "ghost");
    submit.disabled = preview.disabled = true;
    for (let n = 3; n >= 0; n--) {
      cylinder.append(el("b", "", String(n + 1)));
      pins.forEach((_, i) => {
        const pin = button(`pin-${i}-${n}`, "", () => {
          pins[i] = n;
          cylinder.querySelectorAll(`[data-beat="${i}"]`).forEach(key => key.setAttribute("aria-pressed", String(key === pin)));
          play(host, [n], "box");
          submit.disabled = preview.disabled = pins.includes(-1);
          status.textContent = "";
        }, "tv-pin");
        pin.dataset.beat = String(i);
        pin.ariaLabel = `Beat ${i + 1}, note ${n + 1}`;
        pin.setAttribute("aria-pressed", "false");
        cylinder.append(pin);
      });
    }
    body.append(cylinder);
    if (!host.muted) body.append(preview);
    return () => pins.every((n, i) => tune[i] === n) ? "" : "Check the first three pitches, then mirror them across the center seam.";
  },
};

const puzzles: Record<string, Puzzle> = {
  "4-1": tram, "4-2": windows, "4-3": theatre, "4-4": lift, "4-5": skyline,
  "5-1": tracks, "5-2": canopy, "5-3": radio, "5-4": sluices, "5-5": calls,
  "6-1": clogs, "6-2": locks, "6-3": tulips, "6-4": gables, "6-5": music,
};
