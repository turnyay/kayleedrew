import { isZoneId, type Difficulty, type ItemId, type Outfit, type ZoneId } from "../../shared/protocol";
import { CLUES, ITEM_META, WARDROBE, canVisit, tasks } from "./content";
import { PLACES, ZONE_LABEL, type GeoCollection } from "./geo";
import type { Note, SaveState } from "./state";

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export type HudModel = {
  visible: boolean;
  name: string;
  mode: Difficulty;
  zone: string;
  timeLabel: string;
  outfit: Outfit;
  items: ItemId[];
  tab: "clues" | "wear";
  bagOpen: boolean;
  toolsOpen: boolean;
  muted: boolean;
  uvOn: boolean;
  room: string | null;
  junior: boolean;
  tasksDone: number;
  tasksTotal: number;
};

export class Interface {
  private hud = document.createElement("div");
  private tip = document.createElement("div");
  private toast = document.createElement("div");
  private markers = document.createElement("div");
  readonly modal = document.createElement("div");
  private toastTimer = 0;

  constructor(root: HTMLElement) {
    this.hud.id = "hud";
    this.tip.id = "tip";
    this.toast.id = "toast";
    this.markers.id = "markers";
    this.modal.id = "modal";
    root.replaceChildren(this.hud, this.tip, this.toast, this.markers, this.modal);
  }

  setHud(model: HudModel, on: Record<string, (id?: string) => void>): void {
    if (!model.visible) {
      this.hud.innerHTML = "";
      return;
    }
    const worn = new Set<string>([model.outfit.torso, model.outfit.outer, model.outfit.hat, model.outfit.glasses ? "glasses" : null, model.outfit.charm ? "phone-charm" : null].filter((id): id is string => Boolean(id)));
    const list = model.tab === "clues" ? CLUES : WARDROBE;
    const buttons = list.map((id) => {
      const meta = ITEM_META[id];
      const owned = model.items.includes(id);
      const show = owned || model.junior;
      if (!show) return "";
      return `<button class="item ${owned ? "owned" : ""} ${worn.has(id) ? "equipped" : ""}" data-item="${id}" ${owned ? "" : "disabled"}><b>${esc(meta.name)}</b><small>${esc(meta.kind === "clue" ? "Clue" : worn.has(id) ? "Wearing" : "Wardrobe")}</small></button>`;
    }).join("");
    this.hud.innerHTML = `
      <button id="tools-toggle" class="icon mobile-toggle" type="button" data-act="tools" aria-expanded="${model.toolsOpen}">Kit</button>
      <div id="topbar">
        <div id="identity">
          <canvas id="portrait" width="72" height="72"></canvas>
          <div><h1>${esc(model.name)}</h1><p>${esc(model.zone)} · ${esc(model.timeLabel)}${model.room ? ` · Room ${esc(model.room)}` : ""}</p></div>
        </div>
        <div id="top-actions" class="${model.toolsOpen ? "open" : ""}">
          <button class="icon" type="button" data-act="map" data-testid="map-toggle">Map</button>
          <button class="icon" type="button" data-act="book" data-testid="book-toggle">Book</button>
          <button class="icon" type="button" data-act="phone" data-testid="phone-toggle">Phone</button>
          <button class="icon" type="button" data-act="clock" data-testid="clock-toggle">${model.timeLabel === "Starlight Night" ? "Night" : "Day"}</button>
          <button class="icon" type="button" data-act="uv" data-testid="uv-toggle" aria-pressed="${model.uvOn}">UV</button>
          <button class="icon" type="button" data-act="mute" data-testid="mute-toggle" aria-pressed="${model.muted}">${model.muted ? "Muted" : "Sound"}</button>
          ${model.room ? `<button class="icon" type="button" data-act="ping" data-testid="ping-toggle">Look</button>` : ""}
        </div>
      </div>
      <div id="zoom">
        <button class="icon" type="button" data-act="zin" data-testid="zoom-in">+</button>
        <button class="icon" type="button" data-act="zout" data-testid="zoom-out">−</button>
      </div>
      <button id="bag-toggle" class="icon mobile-toggle" type="button" data-act="bag">Bag ${model.tasksDone}/${model.tasksTotal}</button>
      <section id="bag" class="${model.bagOpen ? "open" : ""}" data-testid="inventory">
        <div class="tabs">
          <button class="tab" type="button" data-act="clues" data-testid="tab-clues" aria-selected="${model.tab === "clues"}">Clues & Tools</button>
          <button class="tab" type="button" data-act="wear" data-testid="tab-wear" aria-selected="${model.tab === "wear"}">Wardrobe</button>
        </div>
        <div class="items">${buttons}</div>
      </section>`;
    this.hud.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((button) => {
      button.addEventListener("click", () => on.act?.(button.dataset.act));
    });
    this.hud.querySelectorAll<HTMLButtonElement>("[data-item]").forEach((button) => {
      button.addEventListener("click", () => on.item?.(button.dataset.item));
    });
    const portrait = this.hud.querySelector<HTMLCanvasElement>("#portrait");
    if (portrait) drawPortrait(portrait, model.outfit);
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
        <p class="eyebrow">A Christmas mystery</p>
        <h1>Kaylee Drew</h1>
        <h2>The Secret of the Lion's Bluff</h2>
        <p>Lion's Head, Ontario · Isthmus Bay</p>
        <div class="row">
          <button class="brass" type="button" data-mode="junior" data-testid="mode-junior" aria-pressed="true">Junior Detective</button>
          <button class="ghost" type="button" data-mode="senior" data-testid="mode-senior" aria-pressed="false">Senior Detective</button>
        </div>
        <label class="field">Detective name <input id="detective-name" data-testid="name-input" maxlength="24" value="Kaylee" /></label>
        <div class="row">
          <button class="brass" type="button" data-testid="start-solo">Solo play</button>
          <button class="brass" type="button" data-testid="create-room">Create room</button>
        </div>
        <label class="field">Room code <input id="room-code" data-testid="code-input" maxlength="4" placeholder="ABCD" /></label>
        <div class="row"><button class="brass" type="button" data-testid="join-room">Join room</button></div>
        ${opts.hasSave ? `<div class="row"><button class="ghost" type="button" data-testid="continue-game">Continue</button></div>` : ""}
        <p class="status" data-testid="title-status">${esc(opts.status)}</p>
        <p>Desktop: drag to look, click to walk. E interacts. I bag, M map, N notes, P phone, T clock.</p>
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
      ? tasks(state).map((task) => `<button class="task ${task.done ? "done" : ""}" type="button" data-task="${task.id}">${esc(task.text)}</button>`).join("")
      : "";
    const notes = state.notes.map((note: Note) => `<article><h3>${esc(note.title)}</h3><p>${esc(note.body)}</p></article>`).join("");
    const wrap = document.createElement("div");
    wrap.className = "sheet";
    wrap.innerHTML = `<section class="panel" data-testid="notebook"><h2>Detective notebook</h2>${junior ? `<div class="note-list">${taskHtml}</div>` : ""}<div class="note-list">${notes}</div><div class="row"><button class="brass" type="button" data-testid="puzzle-close">Close</button></div></section>`;
    wrap.querySelectorAll<HTMLButtonElement>("[data-task]").forEach((button) => {
      button.addEventListener("click", () => onTask(button.dataset.task || ""));
    });
    wrap.querySelector("[data-testid=puzzle-close]")?.addEventListener("click", onClose);
    this.modal.replaceChildren(wrap);
  }

  showPhone(lines: { who: string; text: string }[], onCall: (who: "chloe" | "sam") => void, onClock: () => void, onClose: () => void): void {
    const wrap = document.createElement("div");
    wrap.className = "sheet";
    const log = lines.map((line) => `<p><b>${esc(line.who)}.</b> ${esc(line.text)}</p>`).join("") || "<p>The line is open. Chloe likes puzzles. Sam likes the history.</p>";
    wrap.innerHTML = `<section class="panel" data-testid="phone"><h2>Detective phone</h2><div class="phone-log">${log}</div><div class="row"><button class="brass" type="button" data-who="chloe" data-testid="call-chloe">Call Chloe</button><button class="brass" type="button" data-who="sam" data-testid="call-sam">Call Sam</button><button class="ghost" type="button" data-testid="wind-clock">Wind the cottage clock</button><button class="ghost" type="button" data-testid="puzzle-close">Close</button></div></section>`;
    wrap.querySelectorAll<HTMLButtonElement>("[data-who]").forEach((button) => {
      button.addEventListener("click", () => onCall(button.dataset.who === "sam" ? "sam" : "chloe"));
    });
    wrap.querySelector("[data-testid=wind-clock]")?.addEventListener("click", onClock);
    wrap.querySelector("[data-testid=puzzle-close]")?.addEventListener("click", onClose);
    this.modal.replaceChildren(wrap);
  }

  showMap(geo: GeoCollection | null, state: SaveState, here: ZoneId, onTravel: (zone: ZoneId) => void, onClose: () => void): void {
    const wrap = document.createElement("div");
    wrap.className = "sheet";
    const zones: ZoneId[] = ["cottage", "downtown", "marina", "trail", "lookout"];
    wrap.innerHTML = `<section class="panel" data-testid="map"><h2>Lion's Head</h2><div class="map-layout"><canvas id="map-canvas" width="640" height="480"></canvas><div class="places"></div></div><div class="row"><button class="brass" type="button" data-testid="puzzle-close">Close</button></div></section>`;
    const places = wrap.querySelector<HTMLElement>(".places");
    for (const zone of zones) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = zone === here ? "brass" : "ghost";
      button.dataset.testid = `travel-${zone}`;
      button.textContent = ZONE_LABEL[zone];
      button.disabled = !canVisit(zone, state);
      button.addEventListener("click", () => onTravel(zone));
      places?.append(button);
    }
    const canvas = wrap.querySelector<HTMLCanvasElement>("#map-canvas");
    if (canvas) paintMap(canvas, geo, here, (zone) => onTravel(zone));
    wrap.querySelector("[data-testid=puzzle-close]")?.addEventListener("click", onClose);
    this.modal.replaceChildren(wrap);
  }

  showFatal(message: string, onSecond: () => void): void {
    const wrap = document.createElement("div");
    wrap.className = "fatal";
    wrap.innerHTML = `<div data-testid="fatal-screen"><p class="eyebrow">The bay keeps its own rules</p><h2>FATAL ERROR</h2><p>${esc(message)}</p><button class="brass" type="button" data-testid="second-chance">Second Chance</button></div>`;
    wrap.querySelector("button")?.addEventListener("click", onSecond);
    this.modal.replaceChildren(wrap);
  }

  showEnding(state: SaveState, onChange: (to: string, message: string) => void, onSeal: () => void, onReturn: () => void): void {
    const wrap = document.createElement("div");
    wrap.className = "card-scene";
    wrap.innerHTML = `
      <article class="card" data-testid="ending-card">
        <p class="eyebrow">The Secret of the Lion's Bluff</p>
        <h2>For someone who read the bay</h2>
        <div class="bay"></div>
        <label class="field">To <input id="card-to" data-testid="card-to" maxlength="40" /></label>
        <label class="field">A line for the card <textarea id="card-message" data-testid="card-message" rows="3" maxlength="180"></textarea></label>
        <p>${esc(state.notes.find((note) => note.id === "letter")?.body || "")}</p>
        <div class="row"><button class="brass" type="button" data-testid="seal-card">Seal the card</button><button class="ghost" type="button" data-testid="return-bluff">Stand on the bluff again</button></div>
      </article>`;
    const to = wrap.querySelector<HTMLInputElement>("#card-to");
    const message = wrap.querySelector<HTMLTextAreaElement>("#card-message");
    if (to) to.value = state.cardTo;
    if (message) message.value = state.cardMessage;
    const emit = () => onChange(to?.value || state.cardTo, message?.value || state.cardMessage);
    to?.addEventListener("input", emit);
    message?.addEventListener("input", emit);
    wrap.querySelector("[data-testid=seal-card]")?.addEventListener("click", onSeal);
    wrap.querySelector("[data-testid=return-bluff]")?.addEventListener("click", onReturn);
    this.modal.replaceChildren(wrap);
  }
}

function drawPortrait(canvas: HTMLCanvasElement, outfit: Outfit): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, 72, 72);
  ctx.fillStyle = "#eadcc4";
  ctx.beginPath();
  ctx.arc(36, 36, 34, 0, Math.PI * 2);
  ctx.fill();
  const coat = outfit.outer === "slicker" ? "#e1b000" : outfit.outer === "trench" ? "#c4a574" : outfit.torso === "flannel" ? "#8f2e2a" : outfit.torso === "sweater" ? "#ead9c2" : "#2f4f5f";
  ctx.fillStyle = coat;
  ctx.fillRect(16, 46, 40, 22);
  ctx.fillStyle = "#e2b898";
  ctx.beginPath();
  ctx.arc(36, 32, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a2418";
  ctx.fillRect(22, 18, 28, 10);
  if (outfit.hat === "bucket-hat") {
    ctx.fillStyle = "#c2a36b";
    ctx.fillRect(18, 16, 36, 6);
  } else if (outfit.hat === "beanie") {
    ctx.fillStyle = "#6e2f3a";
    ctx.beginPath();
    ctx.arc(36, 20, 14, Math.PI, 0);
    ctx.fill();
  }
  if (outfit.glasses) {
    ctx.strokeStyle = "#6a3e22";
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 30, 8, 6);
    ctx.strokeRect(38, 30, 8, 6);
  }
  if (outfit.charm) {
    ctx.fillStyle = "#e4c56a";
    ctx.beginPath();
    ctx.arc(52, 52, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintMap(canvas: HTMLCanvasElement, geo: GeoCollection | null, here: ZoneId, onTravel: (zone: ZoneId) => void): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  ctx.fillStyle = "#d7e6c8";
  ctx.fillRect(0, 0, width, height);
  const points = Object.entries(PLACES).filter(([key]) => ["cape", "cabot"].includes(key) === false).map(([, place]) => place);
  let minLon = Math.min(...points.map((p) => p.lon), -81.27);
  let maxLon = Math.max(...points.map((p) => p.lon), -81.24);
  let minLat = Math.min(...points.map((p) => p.lat), 44.982);
  let maxLat = Math.max(...points.map((p) => p.lat), 44.992);
  if (geo) {
    for (const feature of geo.features) {
      const coords = feature.geometry.type === "Point" ? [feature.geometry.coordinates] : feature.geometry.type === "LineString" ? feature.geometry.coordinates : feature.geometry.coordinates[0] ?? [];
      for (const pair of coords) {
        const lon = pair[0];
        const lat = pair[1];
        if (lon === undefined || lat === undefined || lon < -81.3 || lat > 45.01) continue;
        minLon = Math.min(minLon, lon);
        maxLon = Math.max(maxLon, lon);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }
  const pad = 18;
  const project = (lon: number, lat: number) => ({
    x: pad + ((lon - minLon) / (maxLon - minLon || 1)) * (width - pad * 2),
    y: pad + (1 - (lat - minLat) / (maxLat - minLat || 1)) * (height - pad * 2),
  });
  const drawLine = (coords: number[][], color: string, widthPx: number) => {
    ctx.beginPath();
    coords.forEach((pair, index) => {
      const lon = pair[0];
      const lat = pair[1];
      if (lon === undefined || lat === undefined) return;
      const p = project(lon, lat);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.stroke();
  };
  if (geo) {
    for (const feature of geo.features) {
      if (feature.geometry.type === "Polygon") {
        const ring = feature.geometry.coordinates[0] ?? [];
        ctx.beginPath();
        ring.forEach((pair, index) => {
          const lon = pair[0];
          const lat = pair[1];
          if (lon === undefined || lat === undefined) return;
          const p = project(lon, lat);
          if (index === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = feature.properties.name === "Georgian Bay" ? "#3e9aa8" : "#7ec8c3";
        ctx.fill();
      }
    }
    for (const feature of geo.features) {
      if (feature.geometry.type !== "LineString") continue;
      const kind = feature.properties.kind;
      drawLine(feature.geometry.coordinates, kind === "trail" ? "#2f6b4f" : kind === "cliff" ? "#8d8478" : "#8d6a45", kind === "trail" ? 3 : 2);
    }
  }
  const markers: { zone: ZoneId; x: number; y: number }[] = [];
  const named: { zone: ZoneId; name: string; lon: number; lat: number }[] = [
    { zone: "cottage", ...PLACES.cottage },
    { zone: "downtown", name: "Main Street", lon: PLACES.main.lon, lat: PLACES.main.lat },
    { zone: "marina", ...PLACES.marina },
    { zone: "marina", ...PLACES.lighthouse },
    { zone: "trail", ...PLACES.cave },
    { zone: "lookout", ...PLACES.lookout },
  ];
  ctx.font = "13px Palatino, Georgia, serif";
  ctx.textAlign = "left";
  for (const place of named) {
    const p = project(place.lon, place.lat);
    ctx.fillStyle = place.zone === here ? "#8f2d2d" : "#1c3a34";
    ctx.beginPath();
    ctx.arc(p.x, p.y, place.zone === here ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a2118";
    ctx.fillText(place.name, p.x + 8, p.y - 6);
    markers.push({ zone: place.zone, x: p.x, y: p.y });
  }
  canvas.onclick = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const y = ((event.clientY - rect.top) / rect.height) * height;
    const hit = markers.find((marker) => Math.hypot(marker.x - x, marker.y - y) < 16);
    if (hit && isZoneId(hit.zone)) onTravel(hit.zone);
  };
}
