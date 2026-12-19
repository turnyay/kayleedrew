import type { Difficulty, PuzzleId } from "../../shared/protocol";
import { BLADE_WORD, REGISTER_CODE, SCORE, TUNE, VAULT_RULE } from "./content";
import "./puzzles.css";

export type PuzzleHost = {
  mode: Difficulty;
  muted: boolean;
  onSolve: () => void;
  onClose: () => void;
  onTrap: () => void;
  lock: () => void;
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text = "") {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}

function button(label: string, id: string, click: () => void, style = "ghost") {
  const el = element("button", style, label);
  el.type = "button";
  el.dataset.testid = id;
  el.onclick = click;
  return el;
}

const TITLES: Record<PuzzleId, string> = {
  hearth: "The hearth mosaic", register: "The lodge register", skates: "The skate-blade cipher",
  violin: "The violin box", vault: "The lantern vault",
};

type Panel = {
  host: PuzzleHost;
  junior: boolean;
  body: HTMLElement;
  lead: HTMLElement;
  status: HTMLElement;
  actions: HTMLElement;
};

export function mountPuzzle(root: HTMLElement, id: PuzzleId, host: PuzzleHost): void {
  const sheet = element("div", "fp-shade");
  const panel = element("section", "puzzle fp-puzzle");
  panel.dataset.testid = `puzzle-${id}`;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", TITLES[id]);
  const lead = element("p", "fp-lead");
  const body = element("div", "fp-body");
  const status = element("p", "fp-status");
  status.dataset.testid = "puzzle-note";
  status.setAttribute("role", "status");
  const actions = element("div", "fp-row");
  panel.append(element("p", "eyebrow", "Frostpine Lodge"), element("h2", "", TITLES[id]), lead, body, status, actions);
  const build = { hearth, register, skates, violin, vault };
  build[id]({ host, junior: host.mode === "junior", body, lead, status, actions });
  actions.append(button("Close", "puzzle-close", host.onClose));
  sheet.append(panel);
  root.replaceChildren(sheet);
}

function hearth({ host, junior, body, lead, status, actions }: Panel) {
  lead.textContent = "Turn each tile a quarter turn. Carry the gold trail through all nine, from the flame at top left to the star at bottom right.";
  // Straight tiles start vertical; bends start north–east. A half-turn on a straight is identical.
  const start = [0, 0, 0, 2, 0, 2, 2, 0, 0];
  const goal = [1, 1, 2, 1, 1, 3, 0, 1, 1];
  const turns = [...start];
  const grid = element("div", "fp-mosaic");
  const directions = ["north", "east", "south", "west"];
  const tiles = turns.map((_, index) => {
    const bend = [2, 3, 5, 6].includes(index);
    const tile = button("", `tile-${index}`, () => {
      turns[index] = (turns[index] + 1) % (bend ? 4 : 2);
      paint();
      status.textContent = "";
    }, "fp-tile");
    const trail = element("span", bend ? "fp-bend" : "fp-line");
    tile.append(trail);
    function paint() {
      const angle = turns[index];
      trail.style.transform = `rotate(${90 * angle}deg)`;
      tile.ariaLabel = `Tile ${index + 1}, ${directions[angle]} to ${directions[(angle + (bend ? 1 : 2)) % 4]}`;
    }
    paint();
    grid.append(tile);
    return paint;
  });
  body.append(grid);
  actions.append(
    button("Try the grate", "puzzle-submit", () => {
      const count = turns.filter((v, i) => v === goal[i]).length;
      if (count === 9) return host.onSolve();
      host.lock();
      status.textContent = junior ? `${count} of 9 tiles fit. Try a winding path across the rows.` : "The trail breaks. The grate holds.";
    }, "brass"),
    button("Reset", "puzzle-reset", () => {
      tiles.forEach((paint, i) => { turns[i] = start[i]; paint(); });
      status.textContent = "";
    }),
  );
}

function register({ host, junior, body, lead, status, actions }: Panel) {
  lead.textContent = "Turn the key on the date of the first skate. Month, then day." +
    (junior ? " The opening concert was 18 December. Count six nights forward." : " Check the key tag and the concert programme.");
  const row = element("div", "fp-wheels");
  const digits = ["0", "0", "0", "0"];
  digits.forEach((_, i) => {
    const wheel = element("div", "fp-wheel");
    const face = element("b", "", digits[i]);
    face.dataset.testid = `digit-${i}`;
    function turn(step: number) {
      digits[i] = String((Number(digits[i]) + step + 10) % 10);
      face.textContent = digits[i];
      status.textContent = "";
    }
    const up = button("▲", `digit-up-${i}`, () => turn(1));
    const down = button("▼", `digit-down-${i}`, () => turn(-1));
    const label = `${i < 2 ? "month" : "day"} digit ${i % 2 + 1}`;
    up.ariaLabel = `Increase ${label}`;
    down.ariaLabel = `Decrease ${label}`;
    wheel.append(element("small", "", i < 2 ? "M" : "D"), up, face, down);
    row.append(wheel);
  });
  body.append(row);
  actions.append(button("Turn key", "puzzle-submit", () => {
    const code = digits.join("");
    if (code === REGISTER_CODE) return host.onSolve();
    host.lock();
    status.textContent = junior && code.slice(0, 2) === REGISTER_CODE.slice(0, 2)
      ? "Right month. Check the day of the skate." : "The key won’t turn.";
  }, "brass"));
}

function skates({ host, junior, body, lead, status, actions }: Panel) {
  lead.textContent = "Pair 8. Read from heel to toe. Count back one letter per notch, then enter the word in reading order.";
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const notches = [2, 3, 1, 4];
  const blade = element("div", "fp-blade");
  const marks = [...BLADE_WORD].map((letter, index) => {
    const n = notches[index];
    const cipher = alphabet[(alphabet.indexOf(letter) + n) % 26];
    const mark = element("div", "fp-mark", "╱".repeat(n));
    mark.append(element("b", "", cipher));
    mark.ariaLabel = `${n} notches over ${cipher}`;
    return mark;
  });
  blade.append(element("small", "", junior ? "HEEL" : "TOE"), ...(junior ? marks : marks.reverse()), element("small", "", junior ? "TOE" : "HEEL"));
  const row = element("div", "fp-row");
  const letters = [...BLADE_WORD].map((_, index) => {
    const select = element("select", "");
    select.dataset.testid = `blade-${index}`;
    select.ariaLabel = `Decoded letter ${index + 1}`;
    for (const letter of `?${alphabet}`) select.append(element("option", "", letter));
    row.append(select);
    return select;
  });
  body.append(blade, element("p", "fp-alphabet", alphabet), row);
  actions.append(button("Read blades", "puzzle-submit", () => {
    const right = letters.filter((el, i) => el.value === BLADE_WORD[i]).length;
    if (right === letters.length) return host.onSolve();
    host.lock();
    status.textContent = junior ? `${right} of 4 letters fit. One notch on O would give N.` : "Check the notches and the direction of the blade.";
  }, "brass"));
}

let audio: AudioContext | undefined;
function pluck(index: number) {
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  const osc = audio.createOscillator();
  const volume = audio.createGain();
  const now = audio.currentTime;
  osc.frequency.value = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88][index];
  osc.type = "triangle";
  volume.gain.setValueAtTime(0.08, now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(now + 0.7);
}

function violin({ host, junior, body, lead, status, actions }: Panel) {
  lead.textContent = "Play C first. Count both endpoints of each interval." + (junior ? " A third is two steps, a fourth is three." : "");
  const keys = element("div", "fp-keys");
  const strip = element("div", "fp-strip");
  strip.dataset.testid = "played-notes";
  let played = "";
  function paint() {
    strip.textContent = [...played.padEnd(TUNE.length, "·")].join("  ");
    status.textContent = "";
  }
  for (const [i, letter] of [..."CDEFGAB"].entries()) {
    keys.append(button(letter, `note-${letter}`, () => {
      if (played.length === TUNE.length) {
        status.textContent = "Five notes on the roll. Try the latch or undo a note.";
        return;
      }
      if (!host.muted) pluck(i);
      played += letter;
      paint();
    }, "fp-string"));
  }
  body.append(element("p", "fp-score", SCORE), strip, keys);
  paint();
  actions.append(
    button("Try latch", "puzzle-submit", () => {
      if (played === TUNE) return host.onSolve();
      host.lock();
      const mismatch = [...TUNE].findIndex((note, i) => note !== played[i]);
      status.textContent = junior ? `Check note ${mismatch + 1}. Include the starting note in your count.` : "The cylinder catches.";
    }, "brass"),
    button("Undo", "violin-undo", () => { played = played.slice(0, -1); paint(); }),
    button("Clear", "puzzle-reset", () => { played = ""; paint(); }),
  );
}

function vault({ host, junior, body, lead, status, actions }: Panel) {
  let remaining = junior ? 3 : 2;
  lead.textContent = `${VAULT_RULE} ${remaining} wrong attempts spring the trap.`;
  const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const dial = element("div", "fp-dial");
  const marks = compass.map((name, i) => {
    const mark = element("b", "", name);
    const angle = i * Math.PI / 4;
    mark.style.left = `${50 + 39 * Math.sin(angle)}%`;
    mark.style.top = `${50 - 39 * Math.cos(angle)}%`;
    dial.append(mark);
    return mark;
  });
  const needle = element("i", "fp-needle");
  dial.append(needle);
  const readout = element("div", "fp-strip");
  readout.dataset.testid = "vault-stops";
  const pins: number[] = [];
  let bearing = 0;
  const turn = (by: number) => { bearing = (bearing + by + 8) % 8; paint(); };
  const back = button("↶ Back", "vault-back", () => turn(-1));
  const forward = button("Ahead ↷", "vault-forward", () => turn(1));
  const pin = button("Pin", "vault-pin", () => { pins.push(bearing); paint(); }, "brass");
  const controls = element("div", "fp-row");
  controls.append(back, pin, forward);
  body.append(dial, readout, controls);
  if (junior) body.append(element("small", "", `Blades: ${BLADE_WORD} • Roll: ${TUNE} • Day: ${REGISTER_CODE.slice(2)}`));
  const reset = () => { pins.length = bearing = 0; paint(); };
  const submit = button("Open vault", "puzzle-submit", () => {
    const first = BLADE_WORD.length;
    const second = (8 + first - TUNE.length) % 8;
    const daySum = Number(REGISTER_CODE[2]) + Number(REGISTER_CODE[3]);
    if (pins[0] === first && pins[1] === second && pins[2] === (second + daySum) % 8) return host.onSolve();
    host.lock();
    if (--remaining === 0) return host.onTrap();
    reset();
    status.textContent = `Lock reset to north. ${remaining} ${remaining === 1 ? "try" : "tries"} left.`;
  }, "brass");
  function paint() {
    marks.forEach((mark, i) => mark.classList.toggle("fp-active", i === bearing));
    needle.style.transform = `rotate(${bearing * 45}deg)`;
    readout.textContent = `Facing ${compass[bearing]}  |  ${[0, 1, 2].map(i => compass[pins[i]] ?? "—").join(" · ")}`;
    pin.disabled = back.disabled = forward.disabled = pins.length === 3;
    submit.disabled = pins.length !== 3;
  }
  actions.append(submit, button("Reset", "puzzle-reset", reset));
  paint();
}
