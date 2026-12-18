import type { Difficulty } from "../../shared/protocol";
import { BEARINGS, angleDelta, padBearing } from "./geo";
import { BLAZE_SOLUTION, CIPHER_PLAIN, CIPHER_TEXT, type BlazeMark, caesar, tolerance } from "./content";

export type PuzzleHost = {
  mode: Difficulty;
  uvOn: boolean;
  onSolve: () => void;
  onClose: () => void;
  onTrap: () => void;
  onToggleUv: () => void;
  chime: () => void;
  lock: () => void;
};

function button(label: string, testId: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "brass";
  el.dataset.testid = testId;
  el.textContent = label;
  el.addEventListener("click", onClick);
  return el;
}

export function mountPuzzle(root: HTMLElement, id: "compass" | "cipher" | "tart" | "blaze" | "vault", host: PuzzleHost): void {
  root.replaceChildren();
  const panel = document.createElement("section");
  panel.className = "puzzle";
  panel.dataset.testid = `puzzle-${id}`;
  root.append(panel);
  if (id === "compass") compass(panel, host);
  else if (id === "cipher") cipher(panel, host);
  else if (id === "tart") tart(panel, host);
  else if (id === "blaze") blaze(panel, host);
  else vault(panel, host);
}

function compass(panel: HTMLElement, host: PuzzleHost): void {
  let value = 90;
  panel.innerHTML = `
    <header><h2>Compass bearing</h2><p>${host.mode === "junior" ? `Hugh's dock faces the lion at ${padBearing(BEARINGS.harbour)}°.` : "Put the lion's brow in the notch."}</p></header>
    <div class="dial-wrap">
      <div class="notch"></div>
      <div class="lion-sight" data-testid="lion-sight"></div>
      <div class="dial" data-testid="compass-dial"></div>
    </div>
    <label class="degree">Degrees <input data-testid="bearing-input" type="number" min="0" max="359" value="90" /></label>
    <p class="puzzle-note" data-testid="puzzle-note"></p>
    <div class="puzzle-actions"></div>`;
  const dial = panel.querySelector<HTMLElement>(".dial");
  const sight = panel.querySelector<HTMLElement>(".lion-sight");
  const input = panel.querySelector<HTMLInputElement>("input");
  const note = panel.querySelector<HTMLElement>(".puzzle-note");
  const paint = () => {
    if (dial) dial.style.transform = `rotate(${value}deg)`;
    const delta = angleDelta(value, BEARINGS.harbour);
    if (sight) sight.style.opacity = String(Math.max(0.15, 1 - delta / 40));
    if (sight) sight.style.transform = `translateX(${Math.max(-40, Math.min(40, (value - BEARINGS.harbour) * 1.2))}px)`;
    if (input) input.value = String(value);
  };
  paint();
  input?.addEventListener("input", () => {
    value = ((Number(input.value) % 360) + 360) % 360;
    paint();
  });
  let drag = false;
  dial?.addEventListener("pointerdown", (event) => {
    drag = true;
    dial.setPointerCapture(event.pointerId);
  });
  dial?.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const rect = dial.getBoundingClientRect();
    const angle = Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2));
    value = Math.round(((angle * 180) / Math.PI + 90 + 360) % 360);
    paint();
  });
  dial?.addEventListener("pointerup", () => {
    drag = false;
  });
  const actions = panel.querySelector(".puzzle-actions");
  actions?.append(
    button("Lock the bearing", "puzzle-submit", () => {
      if (angleDelta(value, BEARINGS.harbour) <= tolerance(host.mode)) {
        host.chime();
        host.onSolve();
      } else if (note) {
        host.lock();
        note.textContent = "The brow slips out of the notch.";
      }
    }),
    button("Close", "puzzle-close", host.onClose),
  );
}

function cipher(panel: HTMLElement, host: PuzzleHost): void {
  let shift = 0;
  panel.innerHTML = `
    <header><h2>Vintage postcard</h2><p>The lion crest has three whiskers. The bakery kept the scrambled line.</p></header>
    <div class="crest" aria-hidden="true"><span></span><span></span><span></span></div>
    <p class="cipher" data-testid="cipher-text">${CIPHER_TEXT}</p>
    <p class="plain" data-testid="cipher-plain"></p>
    <label class="degree">Shift <input data-testid="bearing-input" type="range" min="0" max="25" value="0" /></label>
    <div class="puzzle-actions"></div>`;
  const plain = panel.querySelector<HTMLElement>(".plain");
  const input = panel.querySelector<HTMLInputElement>("input");
  const paint = () => {
    if (plain) plain.textContent = caesar(CIPHER_TEXT, shift);
  };
  paint();
  input?.addEventListener("input", () => {
    shift = Number(input.value);
    paint();
  });
  panel.querySelector(".puzzle-actions")?.append(
    button("This is the message", "puzzle-submit", () => {
      if (caesar(CIPHER_TEXT, shift) === CIPHER_PLAIN) {
        host.chime();
        host.onSolve();
      } else {
        host.lock();
        if (plain) plain.dataset.bad = "1";
      }
    }),
    button("Close", "puzzle-close", host.onClose),
  );
}

function tart(panel: HTMLElement, host: PuzzleHost): void {
  const junior = host.mode === "junior";
  const goal = junior ? 4 : 6;
  let score = 0;
  let lives = 3;
  let order: "tart" | "coffee" | "both" = "tart";
  let left = junior ? 9 : 5.2;
  let last = performance.now();
  let alive = true;
  let frame = 0;
  const next = () => {
    const roll = Math.random();
    order = !junior && roll > 0.62 ? "both" : roll > 0.31 ? "coffee" : "tart";
    left = junior ? 9 : 5.2;
  };
  next();
  panel.innerHTML = `
    <header><h2>Butter tart & coffee rush</h2><p>${junior ? "Four tickets. One item at a time." : "Six tickets. Combos count."}</p></header>
    <p class="ticket" data-testid="tart-order"></p>
    <div class="meter"><span data-testid="tart-meter"></span></div>
    <p class="puzzle-note" data-testid="puzzle-note"></p>
    <div class="puzzle-actions serve"></div>`;
  const ticket = panel.querySelector<HTMLElement>(".ticket");
  const meter = panel.querySelector<HTMLElement>("[data-testid=tart-meter]");
  const note = panel.querySelector<HTMLElement>(".puzzle-note");
  const paint = () => {
    if (ticket) {
      ticket.dataset.order = order;
      ticket.textContent = order === "both" ? "Butter tart AND coffee" : order === "tart" ? "Butter tart" : "Coffee";
    }
    if (meter) meter.style.width = `${Math.max(0, (left / (junior ? 9 : 5.2)) * 100)}%`;
    if (note) note.textContent = `${score} / ${goal} served · ${lives} trays left`;
  };
  const miss = () => {
    lives -= 1;
    host.lock();
    if (lives <= 0) {
      alive = false;
      cancelAnimationFrame(frame);
      if (note) note.textContent = "Nora slides you a glass of water. The rush can be faced again.";
      return;
    }
    next();
  };
  const serve = (kind: "tart" | "coffee" | "both") => {
    if (!alive) return;
    if (kind !== order) {
      miss();
      paint();
      return;
    }
    score += 1;
    host.chime();
    if (score >= goal) {
      alive = false;
      cancelAnimationFrame(frame);
      host.onSolve();
      return;
    }
    next();
    paint();
  };
  const actions = panel.querySelector(".puzzle-actions");
  actions?.append(
    button("Butter tart", "serve-tart", () => serve("tart")),
    button("Coffee", "serve-coffee", () => serve("coffee")),
  );
  if (!junior) actions?.append(button("Both", "serve-both", () => serve("both")));
  actions?.append(button("Close", "puzzle-close", () => {
    alive = false;
    cancelAnimationFrame(frame);
    host.onClose();
  }));
  const loop = (now: number) => {
    if (!alive || !panel.isConnected) {
      alive = false;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    left -= dt;
    if (left <= 0) miss();
    paint();
    frame = requestAnimationFrame(loop);
  };
  paint();
  frame = requestAnimationFrame(loop);
}

function blaze(panel: HTMLElement, host: PuzzleHost): void {
  const marks: BlazeMark[] = ["blank", "blank", "blank", "blank", "blank"];
  const cycle: BlazeMark[] = ["blank", "white", "turn-left", "blue", "turn-blue"];
  panel.innerHTML = `
    <header><h2>Bruce Trail blazes</h2><p>Copy the chart. The last mark is the return Owen described.</p></header>
    <div class="blaze-ref" data-testid="blaze-ref"></div>
    <div class="blaze-row"></div>
    <p class="puzzle-note">White stays. Blue leaves. A stack turns. The top blaze leans.</p>
    <div class="puzzle-actions"></div>`;
  const ref = panel.querySelector<HTMLElement>(".blaze-ref");
  const row = panel.querySelector<HTMLElement>(".blaze-row");
  const paintRef = () => {
    if (!ref) return;
    ref.replaceChildren();
    if (!host.uvOn) {
      const faded = document.createElement("p");
      faded.textContent = "The chart is sun-bleached.";
      const uv = button("Switch on the UV lamp", "uv-toggle", () => {
        host.onToggleUv();
        paintRef();
      });
      ref.append(faded, uv);
      return;
    }
    ["white", "turn-left", "blue", "turn-blue", "smudge"].forEach((mark) => {
      const el = document.createElement("i");
      el.className = `blaze ${mark}`;
      ref.append(el);
    });
  };
  const paintRow = () => {
    if (!row) return;
    row.replaceChildren();
    marks.forEach((mark, index) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `blaze-slot ${mark}`;
      el.dataset.testid = `blaze-${index}`;
      el.dataset.mark = mark;
      el.addEventListener("click", () => {
        const at = cycle.indexOf(mark);
        marks[index] = cycle[(at + 1) % cycle.length] ?? "blank";
        paintRow();
      });
      row.append(el);
    });
  };
  paintRef();
  paintRow();
  panel.querySelector(".puzzle-actions")?.append(
    button("Set the blazes", "puzzle-submit", () => {
      if (!host.uvOn) return;
      const ok = marks.every((mark, index) => mark === BLAZE_SOLUTION[index]);
      if (ok) {
        host.chime();
        host.onSolve();
      } else host.lock();
    }),
    button("Close", "puzzle-close", host.onClose),
  );
}

function vault(panel: HTMLElement, host: PuzzleHost): void {
  const targets = [BEARINGS.harbour, BEARINGS.trail, BEARINGS.stars];
  const labels = host.mode === "junior" ? ["Harbour", "Trail", "Stars"] : ["Ring I", "Ring II", "Ring III"];
  const values = [0, 0, 0];
  let lens = false;
  let misses = 0;
  panel.innerHTML = `
    <header><h2>Lighthouse lens vault</h2><p>Seat the prism, then the three bearings.</p></header>
    <div class="rings"></div>
    <p class="puzzle-note" data-testid="puzzle-note"></p>
    <div class="puzzle-actions"></div>`;
  const rings = panel.querySelector<HTMLElement>(".rings");
  const note = panel.querySelector<HTMLElement>(".puzzle-note");
  const inputs: HTMLInputElement[] = [];
  labels.forEach((label, index) => {
    const wrap = document.createElement("label");
    wrap.className = "degree";
    wrap.textContent = label;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "359";
    input.value = "0";
    input.dataset.testid = `ring-${index}`;
    input.addEventListener("input", () => {
      values[index] = ((Number(input.value) % 360) + 360) % 360;
    });
    wrap.append(input);
    rings?.append(wrap);
    inputs.push(input);
  });
  const say = (text: string) => {
    if (note) note.textContent = text;
  };
  panel.querySelector(".puzzle-actions")?.append(
    button("Set the prism", "set-prism", () => {
      lens = true;
      host.lock();
      say("The prism seats with a heavy click.");
    }),
    button("Open the vault", "puzzle-submit", () => {
      if (!lens) {
        say("The socket is empty.");
        host.lock();
        return;
      }
      const ok = values.every((value, index) => angleDelta(value, targets[index] ?? 0) <= tolerance(host.mode));
      if (ok) {
        host.chime();
        host.onSolve();
        return;
      }
      misses += 1;
      host.lock();
      if (misses >= 3) {
        host.onTrap();
        return;
      }
      say(`The rings slip. ${3 - misses} ${3 - misses === 1 ? "try" : "tries"} before the trap.`);
    }),
    button("Close", "puzzle-close", host.onClose),
  );
}
