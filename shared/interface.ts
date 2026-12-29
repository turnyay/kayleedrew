import type { Point } from "./routes";

type Difficulty = "junior" | "senior";
type Note = { title: string; body: string; id: string };
type GeoCollection<Zone extends string> = { route(start: Point, end: Zone | Point): Point[] };
type Journal = { mode: Difficulty; notes: Note[]; cardTo: string; cardMessage: string };
type Outfit = {
  torso: string | null;
  outer: string | null;
  pants: string | null;
  footwear: string | null;
  hat: string | null;
  glasses: boolean;
  charm: boolean;
};

export function esc(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
}

export type HudModel = {
  visible: boolean;
  name: string;
  mode: Difficulty;
  zone: string;
  timeLabel: string;
  outfit: Outfit;
  items: string[];
  tab: "clues" | "wear";
  bagOpen: boolean;
  streetView: boolean;
  toolsOpen: boolean;
  muted: boolean;
  uvOn: boolean;
  room: string | null;
  junior: boolean;
  tasksDone: number;
  tasksTotal: number;
  testing: boolean;
  pausedPanel: boolean;
};

export function caseInterface<ZoneId extends string, SaveState extends Journal>(config: {
  chapter: number;
  title: string;
  teaser: string;
  area: string;
  night: string;
  endingTitle: string;
  homeLabel: string;
  portrait: string;
  glasses: string;
  charm: string;
  gear?: string;
  gearLabel?: string;
  clues: string[];
  wardrobe: string[];
  meta: Record<string, { name: string; kind: "wear" | "clue" }>;
  tasks(state: SaveState): { id: string; text: string; done: boolean }[];
  atlas: {
    showMap(
      modal: HTMLElement,
      geo: GeoCollection<ZoneId> | null,
      state: SaveState,
      here: ZoneId,
      travel: (zone: ZoneId) => void,
      close: () => void,
    ): void;
  };
}) {
  const { clues: CLUES, wardrobe: WARDROBE, meta: ITEM_META, tasks, atlas } = config;
  return class Interface {
    private hud = document.createElement("div");
    private tip = document.createElement("div");
    private toast = document.createElement("div");
    private markers = document.createElement("div");
    private interact = document.createElement("button");
    private objective = document.createElement("div");
    readonly modal = document.createElement("div");
    private toastTimer = 0;

    constructor(root: HTMLElement) {
      this.hud.id = "hud";
      this.tip.id = "tip";
      this.toast.id = "toast";
      this.markers.id = "markers";
      this.modal.id = "modal";
      this.interact.id = "nearby";
      this.interact.className = "brass";
      this.interact.hidden = true;
      this.objective.id = "auto-objective";
      this.objective.setAttribute("role", "status");
      root.replaceChildren(this.hud, this.tip, this.toast, this.markers, this.interact, this.objective, this.modal);
    }

    autoStatus(text: string) {
      this.objective.textContent = text;
    }

    setNearby(label: string, act: () => void): void {
      this.interact.onclick = act;
      if (this.interact.textContent === label) return;
      this.interact.hidden = !label;
      this.interact.textContent = label;
    }

    setHud(model: HudModel, on: Record<string, (id?: string) => void>): void {
      this.hud.classList.toggle("testing", model.testing);
      this.hud.classList.toggle("test-paused", model.pausedPanel);
      if (!model.testing && !model.pausedPanel) this.autoStatus("");
      if (!model.visible) {
        this.hud.innerHTML = "";
        return;
      }
      const { torso, outer, pants, footwear, hat, glasses, charm } = model.outfit;
      const worn = new Set<string | null>([
        torso,
        outer,
        pants,
        footwear,
        hat,
        glasses ? config.glasses : null,
        charm ? config.charm : null,
      ]);
      const scroll = this.hud.querySelector<HTMLElement>(`.items[data-tab="${model.tab}"]`)?.scrollLeft ?? 0;
      const list =
        model.tab === "clues"
          ? CLUES
          : [...WARDROBE].sort((a, b) => Number(model.items.includes(b)) - Number(model.items.includes(a)));
      const buttons = list
        .map((id) => {
          const meta = ITEM_META[id];
          const owned = model.items.includes(id);
          const show = owned || model.junior;
          if (!show) return "";
          const category =
            id === config.gear
              ? (config.gearLabel ?? "Auto · Downhill")
              : meta.kind === "clue"
                ? "Clue"
                : worn.has(id)
                  ? "Wearing"
                  : "Wardrobe";
          const name = !owned && meta.kind === "clue" ? "Undiscovered" : meta.name;
          return `<button class="item ${owned ? "owned" : ""} ${worn.has(id) ? "equipped" : ""}" data-item="${id}" ${owned ? "" : "disabled"}><b>${esc(name)}</b><small>${esc(category)}</small></button>`;
        })
        .join("");
      this.hud.innerHTML = `
      <button id="tools-toggle" class="icon mobile-toggle" type="button" data-act="tools" aria-expanded="${model.toolsOpen}">Kit</button>
      <div id="topbar">
        <div id="identity">
          <canvas id="portrait" width="72" height="72"></canvas>
          <div><h1>${esc(model.name)}</h1><p><span id="street">${esc(model.zone)}</span> · ${esc(model.timeLabel)}${model.room ? ` · Room ${esc(model.room)}` : ""}</p></div>
        </div>
        <div id="top-actions" class="${model.toolsOpen ? "open" : ""}">
          <button class="icon" type="button" data-act="map" data-testid="map-toggle">Map</button>
          <button class="icon" type="button" data-act="auto" data-testid="auto-test" aria-pressed="${model.testing}" title="${model.testing ? "Pause and take over (Esc)" : "Watch Kaylee complete this case. Advances your current save."}">${model.testing ? "Pause test" : model.pausedPanel ? "Resume test" : "Auto-test"}</button>
          <button class="icon" type="button" data-act="book" data-testid="book-toggle">Book</button>
          <button class="icon" type="button" data-act="phone" data-testid="phone-toggle">Phone</button>
          <button class="icon" type="button" data-act="clock" data-testid="clock-toggle">${model.timeLabel === config.night ? "Night" : "Day"}</button>
          <button class="icon" type="button" data-act="uv" data-testid="uv-toggle" aria-pressed="${model.uvOn}">UV</button>
          <button class="icon" type="button" data-act="mute" data-testid="mute-toggle" aria-pressed="${model.muted}">${model.muted ? "Muted" : "Sound"}</button>
          ${model.room ? `<button class="icon" type="button" data-act="ping" data-testid="ping-toggle">Look</button>` : ""}
        </div>
      </div>
      <div id="zoom">
        <button class="icon" type="button" data-act="view" data-testid="view-toggle" aria-pressed="${model.streetView}" title="Change view (V)" aria-label="Change view (V)">${model.streetView ? "1st" : "3rd"}</button>
        <button class="icon" type="button" data-act="zin" data-testid="zoom-in">+</button>
        <button class="icon" type="button" data-act="zout" data-testid="zoom-out">−</button>
      </div>
      <button id="advance" type="button" data-act="walk" data-testid="walk-forward" aria-label="Walk forward ten metres" title="Walk forward · W">
        <svg viewBox="0 0 44 30" width="36" height="24" aria-hidden="true"><path d="M4 23 22 7 40 23 22 16Z" fill="currentColor" /></svg>
      </button>
      <button id="bag-toggle" class="icon mobile-toggle" type="button" data-act="bag">Bag ${model.tasksDone}/${model.tasksTotal}</button>
      <section id="bag" class="${model.bagOpen ? "open" : ""}" data-testid="inventory">
        <div class="tabs">
          <button class="tab" type="button" data-act="clues" data-testid="tab-clues" aria-selected="${model.tab === "clues"}">Clues & Tools</button>
          <button class="tab" type="button" data-act="wear" data-testid="tab-wear" aria-selected="${model.tab === "wear"}">Wardrobe</button>
        </div>
        <div class="items" data-tab="${model.tab}">${buttons}</div>
      </section>`;
      this.hud.querySelector<HTMLElement>(".items")!.scrollLeft = scroll;
      this.hud.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((button) => {
        button.addEventListener("click", () => on.act?.(button.dataset.act));
      });
      this.hud.querySelectorAll<HTMLButtonElement>("[data-item]").forEach((button) => {
        button.addEventListener("click", () => on.item?.(button.dataset.item));
      });
    }

    setNavigation(following: boolean, street: string): void {
      const label = document.getElementById("street");
      if (label && label.textContent !== street) label.textContent = street;
      const advance = document.getElementById("advance");
      if (advance && advance.classList.contains("following") !== following) {
        advance.classList.toggle("following", following);
        advance.title = following ? "Stop walking" : "Walk forward ten metres";
        advance.setAttribute("aria-label", advance.title);
      }
    }

    setTip(text: string): void {
      this.tip.textContent = text;
      this.tip.style.display = text ? "block" : "none";
    }

    say(text: string): void {
      this.toast.textContent = text;
      this.toast.style.display = text ? "block" : "none";
      window.clearTimeout(this.toastTimer);
      this.toastTimer = window.setTimeout(() => {
        this.toast.style.display = "none";
      }, 3200);
    }

    setMarkers(list: { key: string; x: number; y: number; text: string }[]): void {
      this.markers.replaceChildren();
      for (const marker of list) {
        const el = document.createElement("div");
        el.className = "marker";
        el.style.left = `${marker.x}px`;
        el.style.top = `${marker.y}px`;
        el.textContent = marker.text;
        this.markers.append(el);
      }
    }

    clearModal(): void {
      this.modal.replaceChildren();
    }

    showTitle(opts: {
      hasSave: boolean;
      status: string;
      onSolo: (name: string, mode: Difficulty) => void;
      onCreate: (name: string, mode: Difficulty) => void;
      onJoin: (name: string, mode: Difficulty, code: string) => void;
      onContinue: () => void;
    }): void {
      const wrap = document.createElement("div");
      wrap.className = "cover";
      wrap.innerHTML = `
      <article data-testid="title-screen">
        <p class="eyebrow">Chapter ${String(config.chapter).padStart(2, "0")}</p>
        <h1>Kaylee Drew</h1>
        <h2>${esc(config.title)}</h2>
        <p>${esc(config.teaser)}</p>
        <div class="row">
          <button class="brass" type="button" data-mode="junior" data-testid="mode-junior" aria-pressed="true">Junior Detective</button>
          <button class="ghost" type="button" data-mode="senior" data-testid="mode-senior" aria-pressed="false">Senior Detective</button>
        </div>
        <label class="field">Detective name <input type="text" id="detective-name" data-testid="name-input" maxlength="24" value="Kaylee" /></label>
        <div class="row">
          <button class="brass" type="button" data-testid="start-solo">Solo play</button>
          <button class="brass" type="button" data-testid="create-room">Create room</button>
        </div>
        <div class="row join-row"><input type="text" aria-label="Room code" id="room-code" data-testid="code-input" maxlength="4" placeholder="Room code" /><button class="ghost" type="button" data-testid="join-room">Join room</button></div>
        ${opts.hasSave ? `<div class="row"><button class="ghost" type="button" data-testid="continue-game">Continue</button></div>` : ""}
        <p class="status" data-testid="title-status">${esc(opts.status)}</p>
        <small>Drag to look · Tap or use WASD to walk · V changes view</small>
        <p class="chapters"><a href="/">← Choose a chapter</a></p>
      </article>`;
      this.modal.replaceChildren(wrap);
      let mode: Difficulty = "junior";
      const paintMode = () => {
        wrap.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
          const on = button.dataset.mode === mode;
          button.className = on ? "brass" : "ghost";
          button.setAttribute("aria-pressed", on ? "true" : "false");
        });
      };
      wrap.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((button) => {
        button.addEventListener("click", () => {
          mode = button.dataset.mode === "senior" ? "senior" : "junior";
          paintMode();
        });
      });
      const nameOf = () => wrap.querySelector<HTMLInputElement>("#detective-name")?.value || "Kaylee";
      wrap.querySelector("[data-testid=start-solo]")?.addEventListener("click", () => opts.onSolo(nameOf(), mode));
      wrap.querySelector("[data-testid=create-room]")?.addEventListener("click", () => opts.onCreate(nameOf(), mode));
      wrap.querySelector("[data-testid=join-room]")?.addEventListener("click", () => {
        opts.onJoin(nameOf(), mode, wrap.querySelector<HTMLInputElement>("#room-code")?.value || "");
      });
      wrap.querySelector("[data-testid=continue-game]")?.addEventListener("click", opts.onContinue);
    }

    setTitleStatus(text: string): void {
      const status = this.modal.querySelector<HTMLElement>("[data-testid=title-status]");
      if (status) status.textContent = text;
    }

    showTalk(speaker: string, text: string, choices: string[], onChoice: (index: number) => void): void {
      const wrap = document.createElement("div");
      wrap.className = "sheet";
      const article = document.createElement("article");
      article.dataset.testid = "dialogue";
      article.innerHTML = `<p class="eyebrow">${esc(speaker)}</p><p>${esc(text)}</p>`;
      const row = document.createElement("div");
      row.className = "row";
      choices.forEach((label, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "brass";
        button.dataset.testid = `choice-${index}`;
        button.textContent = label;
        button.addEventListener("click", () => onChoice(index));
        row.append(button);
      });
      if (choices.length === 0) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "brass";
        button.textContent = "Close";
        button.addEventListener("click", () => onChoice(-1));
        row.append(button);
      }
      article.append(row);
      wrap.append(article);
      this.modal.replaceChildren(wrap);
    }

    showInspect(title: string, body: string, onClose: () => void): void {
      const wrap = document.createElement("div");
      wrap.className = "sheet";
      wrap.innerHTML = `<article data-testid="inspect"><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="row"><button class="brass" type="button" data-testid="puzzle-close">Close</button></div></article>`;
      wrap.querySelector("button")?.addEventListener("click", onClose);
      this.modal.replaceChildren(wrap);
    }

    showNotes(state: SaveState, onClose: () => void, onTask: (id: string) => void): void {
      const junior = state.mode === "junior";
      const taskHtml = junior
        ? tasks(state)
            .map(
              (task) =>
                `<button class="task ${task.done ? "done" : ""}" type="button" data-task="${task.id}">${esc(task.text)}</button>`,
            )
            .join("")
        : "";
      const notes = state.notes
        .map((note: Note) => `<article><h3>${esc(note.title)}</h3><p>${esc(note.body)}</p></article>`)
        .join("");
      const wrap = document.createElement("div");
      wrap.className = "sheet";
      wrap.innerHTML = `<section class="panel" data-testid="notebook"><h2>Detective notebook</h2>${junior ? `<div class="note-list">${taskHtml}</div>` : ""}<div class="note-list">${notes}</div><div class="row"><button class="brass" type="button" data-testid="puzzle-close">Close</button></div></section>`;
      wrap.querySelectorAll<HTMLButtonElement>("[data-task]").forEach((button) => {
        button.addEventListener("click", () => onTask(button.dataset.task || ""));
      });
      wrap.querySelector("[data-testid=puzzle-close]")?.addEventListener("click", onClose);
      this.modal.replaceChildren(wrap);
    }

    showPhone(
      lines: { who: string; text: string }[],
      onCall: (who: "chloe" | "sam") => void,
      onClock: () => void,
      onClose: () => void,
    ): void {
      const wrap = document.createElement("div");
      wrap.className = "sheet";
      const log =
        lines.map((line) => `<p><b>${esc(line.who)}.</b> ${esc(line.text)}</p>`).join("") ||
        "<p>The line is open. Chloe likes puzzles. Sam likes the history.</p>";
      wrap.innerHTML = `<section class="panel" data-testid="phone"><h2>Detective phone</h2><div class="phone-log">${log}</div><div class="row"><button class="brass" type="button" data-who="chloe" data-testid="call-chloe">Call Chloe</button><button class="brass" type="button" data-who="sam" data-testid="call-sam">Call Sam</button><button class="ghost" type="button" data-testid="wind-clock">Wind the clock</button><button class="ghost" type="button" data-testid="puzzle-close">Close</button></div></section>`;
      wrap.querySelectorAll<HTMLButtonElement>("[data-who]").forEach((button) => {
        button.addEventListener("click", () => onCall(button.dataset.who === "sam" ? "sam" : "chloe"));
      });
      wrap.querySelector("[data-testid=wind-clock]")?.addEventListener("click", onClock);
      wrap.querySelector("[data-testid=puzzle-close]")?.addEventListener("click", onClose);
      this.modal.replaceChildren(wrap);
    }

    showMap(
      geo: GeoCollection<ZoneId> | null,
      state: SaveState,
      here: ZoneId,
      onTravel: (zone: ZoneId, place?: string) => void,
      onClose: () => void,
    ): void {
      atlas.showMap(this.modal, geo, state, here, onTravel, onClose);
    }

    showFatal(message: string, onSecond: () => void): void {
      const wrap = document.createElement("div");
      wrap.className = "fatal";
      wrap.innerHTML = `<div data-testid="fatal-screen"><p class="eyebrow">${esc(config.area)}</p><h2>Close call</h2><p>${esc(message)}</p><button class="brass" type="button" data-testid="second-chance">Second Chance</button></div>`;
      wrap.querySelector("button")?.addEventListener("click", onSecond);
      this.modal.replaceChildren(wrap);
    }

    showEnding(
      state: SaveState,
      onChange: (to: string, message: string) => void,
      onSeal: () => void,
      onReturn: () => void,
    ): void {
      const wrap = document.createElement("div");
      wrap.className = "card-scene";
      wrap.innerHTML = `
      <article class="card" data-testid="ending-card">
        <p class="eyebrow">${esc(config.title)}</p>
        <h2>${esc(config.endingTitle)}</h2>
        <img class="reunion" src="${config.portrait}" alt="${esc(config.area)}" />
        <label class="field">To <input id="card-to" data-testid="card-to" maxlength="40" /></label>
        <label class="field">A line for the card <textarea id="card-message" data-testid="card-message" rows="3" maxlength="180"></textarea></label>
        <p>${esc(state.notes.find((note) => note.id === "ending")?.body || "")}</p>
        <div class="row"><button class="brass" type="button" data-testid="seal-card">Seal the card</button><button class="ghost" type="button" data-testid="return-home">${esc(config.homeLabel)}</button></div>
      </article>`;
      const to = wrap.querySelector<HTMLInputElement>("#card-to");
      const message = wrap.querySelector<HTMLTextAreaElement>("#card-message");
      if (to) to.value = state.cardTo;
      if (message) message.value = state.cardMessage;
      const emit = () => onChange(to?.value || state.cardTo, message?.value || state.cardMessage);
      to?.addEventListener("input", emit);
      message?.addEventListener("input", emit);
      wrap.querySelector("[data-testid=seal-card]")?.addEventListener("click", onSeal);
      wrap.querySelector("[data-testid=return-home]")?.addEventListener("click", onReturn);
      this.modal.replaceChildren(wrap);
    }
  };
}
