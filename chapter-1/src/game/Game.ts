import {
  cleanCode,
  cleanName,
  equipItem,
  isItemId,
  isWear,
  type Difficulty,
  type PuzzleId,
  type ServerMsg,
  type ZoneId,
} from "../../shared/protocol";
import { Soundscape } from "./audio";
import {
  ITEM_META,
  canVisit,
  goalId,
  inspectCopy,
  npcDialog,
  phoneHint,
  tasks,
  vaultBlockers,
  type DialogNode,
} from "./content";
import { BEARINGS, ZONE_LABEL, padBearing, type GeoCollection } from "./geo";
import { atlas } from "./atlas";
import type { Landscape } from "./landscape";
import { RoomClient } from "./net";
import { mountPuzzle, type PuzzleHost } from "./puzzles";
import { GameState, clearSave, freshState, loadSave, type SaveState } from "./state";
import { Interface } from "./ui";
import { World, type CursorKind } from "./world";

const CURSORS: CursorKind[] = ["inspect", "hand", "talk", "walk", "look", "n", "e", "s", "w"];

export class Game {
  private state: GameState;
  private phase = "title";
  private node: DialogNode | null = null;
  private tab: "clues" | "wear" = "clues";
  private bagOpen = false;
  private toolsOpen = false;
  private roomCode: string | null = null;
  private begun = false;
  private queued: { name: string; mode: Difficulty } | null = null;
  private peer: { name: string; zone: ZoneId; x: number; z: number; yaw: number; outfit: SaveState["outfit"] } | null = null;
  private phoneLines: { who: string; text: string }[] = [];
  private geo: GeoCollection | null = null;
  private last = performance.now();
  private poseAcc = 0;
  private lastPose = { x: 0, z: 0 };
  private puzzleHost: PuzzleHost | null = null;
  private readonly audio = new Soundscape();
  private readonly world: World;
  private readonly ui: Interface;
  private readonly net: RoomClient;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement, land: Landscape) {
    this.geo = land.geo;
    this.world = new World(canvas, land);
    this.ui = new Interface(overlay);
    atlas.walk = points => this.world.follow(points);
    this.state = new GameState(freshState("Kaylee", "junior"));
    this.net = new RoomClient((message) => this.onNet(message), (message) => this.onNetDown(message));
    this.audio.bind(window);
    this.audio.loadMute();
    this.world.enter("lookout", "default", this.state.data);
    this.world.attract = true;
    this.ui.showTitle({
      hasSave: loadSave() !== null,
      status: "",
      onSolo: (name, mode) => this.startFresh(name, mode),
      onCreate: (name, mode) => void this.createRoom(name, mode),
      onJoin: (name, mode, code) => void this.joinRoom(name, mode, code),
      onContinue: () => this.continueSave(),
    });
    this.bind(canvas);
    requestAnimationFrame((now) => this.frame(now));
  }

  private bind(canvas: HTMLCanvasElement): void {
    canvas.addEventListener("pointerdown", (event) => this.world.pointerDown(event));
    canvas.addEventListener("pointermove", (event) => {
      this.world.pointerMove(event);
      this.paintCursor();
      this.ui.setTip(this.phase === "play" ? this.world.hover?.label || "" : "");
    });
    canvas.addEventListener("pointerup", (event) => {
      const tap = this.world.pointerUp(event);
      if (this.phase !== "play") {
        this.world.halt();
        return;
      }
      if (tap?.immediate && tap.id) this.interact(tap.id);
    });
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      this.world.wheel(event);
    }, { passive: false });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("resize", () => this.world.resize());
    window.addEventListener("blur", () => this.world.halt());
    window.addEventListener("pagehide", () => { if (this.begun) this.state.persist(); });
    window.addEventListener("keydown", (event) => this.onKey(event, true));
    window.addEventListener("keyup", (event) => this.onKey(event, false));
  }

  private paintCursor(): void {
    const canvas = this.world.renderer.domElement;
    for (const kind of CURSORS) canvas.classList.remove(`cur-${kind}`);
    const kind = this.phase === "play" ? this.world.hover?.kind : "look";
    if (kind) canvas.classList.add(`cur-${kind}`);
  }

  private onKey(event: KeyboardEvent, down: boolean): void {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    if (!down) {
      this.world.key(false, event.code);
      return;
    }
    if (event.code === "Escape") {
      this.closePanel();
      return;
    }
    if (this.phase !== "play") return;
    if (event.code === "KeyV" && !event.repeat) {
      this.hudAct("view");
      return;
    }
    if (event.code === "KeyE") {
      const near = this.world.nearest();
      if (near) this.interact(near.id);
      return;
    }
    if (event.code === "KeyI") this.bagOpen = !this.bagOpen;
    else if (event.code === "KeyM") this.openMap();
    else if (event.code === "KeyN") this.openBook();
    else if (event.code === "KeyP") this.openPhone();
    else if (event.code === "KeyT") this.toggleTime();
    else if (event.code === "KeyF") this.toggleUv();
    else {
      this.world.key(true, event.code);
      return;
    }
    event.preventDefault();
    this.refresh();
  }

  private frame(now: number): void {
    const dt = Math.min(0.45, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.phase !== "play") this.world.halt();
    const result = this.world.update(dt, this.phase === "play");
    this.audio.update(dt);
    this.audio.setScene(this.world.zone, this.state.data.time);
    const pose = this.world.pose();
    if (this.phase === "play" && Math.hypot(pose.x - this.lastPose.x, pose.z - this.lastPose.z) > 0.04)
      this.audio.step(this.world.running);
    this.lastPose = pose;
    if (this.phase === "play") {
      if (result.hazard) {
        this.fatal(result.hazard.kind);
      } else {
        this.state.data.x = pose.x;
        this.state.data.z = pose.z;
        this.state.data.yaw = pose.yaw;
        const zone = this.world.district();
        if (zone !== this.world.zone) {
          this.world.zone = this.state.data.zone = zone;
          if (!this.state.data.visited.includes(zone)) this.state.data.visited.push(zone);
          this.state.data.spawn = "default";
          this.state.touch();
        }
        this.state.markSafe();
        if (result.arrived) this.interact(result.arrived);
      }
    }
    this.syncPartner();
    this.sendPose(dt);
    this.paintMarkers();
    const { x, z, heading, elevation } = this.world.location;
    atlas.update(x, z, heading, elevation, this.phase === "play", this.geo, () => this.openMap());
    if (this.phase === "play") {
      const location = this.world.inside ? ZONE_LABEL.cottage : atlas.street || ZONE_LABEL[this.world.zone];
      this.ui.setNavigation(this.world.following, location);
    }
    requestAnimationFrame((next) => this.frame(next));
  }

  private startFresh(name: string, mode: Difficulty): void {
    clearSave();
    const data = freshState(cleanName(name), mode);
    data.cardTo = data.name;
    this.begin(data);
  }

  private continueSave(): void {
    const saved = loadSave();
    if (!saved) return;
    this.begin(saved);
  }

  private begin(data: SaveState): void {
    this.begun = true;
    this.phase = "play";
    this.world.attract = false;
    this.state = new GameState(data);
    this.state.subscribe(() => this.refresh());
    this.world.setOutfit(data.outfit);
    this.world.enter(data.zone, data.spawn || "default", data);
    // Relocate old cutaway and waterside saves once, without resetting progress.
    const oldCottage = data.zone === "cottage" && !data.cottageSite;
    if (data.coordinates === "survey" && !oldCottage) this.world.place(data.x, data.z, data.yaw, true);
    Object.assign(data, this.world.pose(), { coordinates: "survey", cottageSite: "inland" });
    this.world.setUv(data.uvOn);
    this.audio.setScene(data.zone, data.time);
    this.state.markSafe();
    this.ui.clearModal();
    this.refresh();
    const greeting = data.zone === "cottage" && !this.world.inside
      ? "Bruin Street · Walk up to the green door or tap it to enter."
      : ZONE_LABEL[data.zone];
    this.ui.say(this.roomCode ? `Room ${this.roomCode}. ${greeting}` : greeting);
  }

  private async createRoom(name: string, mode: Difficulty): Promise<void> {
    this.queued = { name: cleanName(name), mode };
    this.ui.setTitleStatus("Opening a room…");
    try {
      await this.net.connect();
      this.net.send({ t: "create", name: this.queued.name, mode, outfit: this.state.data.outfit });
    } catch (error) {
      this.ui.setTitleStatus(error instanceof Error ? error.message : "Solo play still works.");
    }
  }

  private async joinRoom(name: string, mode: Difficulty, code: string): Promise<void> {
    const cleaned = cleanCode(code);
    if (cleaned.length !== 4) {
      this.ui.setTitleStatus("Room codes are four letters.");
      return;
    }
    this.queued = { name: cleanName(name), mode };
    this.ui.setTitleStatus(`Looking for ${cleaned}…`);
    try {
      await this.net.connect();
      this.net.send({ t: "join", name: this.queued.name, code: cleaned, outfit: this.state.data.outfit });
    } catch (error) {
      this.ui.setTitleStatus(error instanceof Error ? error.message : "Solo play still works.");
    }
  }

  private onNet(message: ServerMsg): void {
    if (message.t === "error") {
      if (this.phase === "title") this.ui.setTitleStatus(message.message);
      else this.ui.say(message.message);
      return;
    }
    if (message.t === "welcome") {
      this.roomCode = message.code;
      if (!this.begun && this.queued) {
        const data = freshState(this.queued.name, message.mode);
        data.cardTo = data.name;
        this.begin(data);
      } else {
        this.state.data.mode = message.mode;
        this.refresh();
      }
      this.ui.say(message.host ? `Room ${message.code}. Tell your partner the code.` : `Joined ${message.code}.`);
      return;
    }
    if (message.t === "progress") {
      if (!this.begun) return;
      let added = false;
      for (const item of message.items) {
        if (this.state.gain(item)) added = true;
      }
      for (const flag of message.flags) {
        if (!this.state.flagged(flag)) this.state.flag(flag);
      }
      for (const puzzle of message.puzzles) {
        if (this.state.solve(puzzle)) added = true;
      }
      if (message.time !== this.state.data.time) {
        this.state.data.time = message.time;
        this.restage();
        this.state.touch();
      }
      if (added) {
        this.audio.chime();
        this.restage();
        this.ui.say("Your partner shared a discovery.");
      }
      return;
    }
    if (message.t === "peer") {
      this.peer = { name: message.name, zone: message.zone, x: message.x, z: message.z, yaw: message.yaw, outfit: message.outfit };
      this.world.setPartnerOutfit(message.outfit);
      return;
    }
    if (message.t === "peer-left") {
      this.peer = null;
      this.world.setPartner(null);
      this.ui.say("Your partner stepped away.");
      return;
    }
    if (message.t === "ping") {
      this.world.pings.push({ x: message.x, z: message.z, until: performance.now() + 4000, name: message.from });
      this.ui.say(`${message.from}: look here${message.zone === this.world.zone ? "" : ` — ${ZONE_LABEL[message.zone]}`}`);
    }
  }

  private onNetDown(message: string): void {
    if (this.phase === "title") this.ui.setTitleStatus(message);
    else this.ui.say(message);
    this.roomCode = null;
  }

  private refresh(): void {
    if (this.phase === "title") return;
    const list = tasks(this.state.data);
    this.ui.setHud({
      visible: this.phase === "play" || this.phase === "talk" || this.phase === "inspect" || this.phase === "map" || this.phase === "notebook" || this.phase === "phone" || this.phase === "puzzle",
      name: this.state.data.name,
      mode: this.state.data.mode,
      zone: ZONE_LABEL[this.world.zone],
      timeLabel: this.state.data.time === "night" ? "Starlight Night" : "Golden Afternoon",
      outfit: this.state.data.outfit,
      items: this.state.data.items,
      tab: this.tab,
      bagOpen: this.bagOpen,
      streetView: this.world.streetView,
      toolsOpen: this.toolsOpen,
      muted: this.audio.muted,
      uvOn: this.state.data.uvOn,
      room: this.roomCode,
      junior: this.state.data.mode === "junior",
      tasksDone: list.filter((task) => task.done).length,
      tasksTotal: list.length,
    }, {
      act: (id) => this.hudAct(id || ""),
      item: (id) => this.useItem(id || ""),
    });
    const portrait = document.querySelector<HTMLCanvasElement>("#portrait");
    if (portrait) this.world.drawPortrait(portrait, this.state.data.outfit);
  }

  private hudAct(id: string): void {
    if (id === "walk") {
      if (this.phase === "play") this.world.walkForward();
      return;
    }
    if (id === "view") this.world.toggleView();
    if (id === "tools") this.toolsOpen = !this.toolsOpen;
    else if (id === "bag") this.bagOpen = !this.bagOpen;
    else if (id === "clues" || id === "wear") {
      this.bagOpen = this.tab !== id || !this.bagOpen;
      this.tab = id;
    }
    else if (id === "map") this.openMap();
    else if (id === "book") this.openBook();
    else if (id === "phone") this.openPhone();
    else if (id === "clock") this.toggleTime();
    else if (id === "uv") this.toggleUv();
    else if (id === "mute") this.audio.setMuted(!this.audio.muted);
    else if (id === "ping") this.ping();
    else if (id === "zin") this.world.zoom(-0.8);
    else if (id === "zout") this.world.zoom(0.8);
    this.refresh();
  }

  private openMap(): void {
    this.phase = "map";
    this.world.halt();
    this.ui.showMap(this.geo, this.state.data, this.world.zone, (zone, place) => {
      this.tryTravel(zone, place ?? "default");
    }, () => this.closePanel());
    this.refresh();
  }

  private openBook(): void {
    this.phase = "notebook";
    this.world.halt();
    this.ui.showNotes(this.state.data, () => this.closePanel(), (id) => {
      const task = tasks(this.state.data).find((entry) => entry.id === id);
      if (!task || task.done) {
        this.ui.say("That page is already shut.");
        return;
      }
      this.call("chloe");
    });
    this.refresh();
  }

  private openPhone(): void {
    this.phase = "phone";
    this.world.halt();
    this.ui.showPhone(this.phoneLines, (who) => this.call(who), () => this.toggleTime(), () => this.closePanel());
    this.refresh();
  }

  private call(who: "chloe" | "sam"): void {
    const key = `${who}:${goalId(this.state.data)}`;
    const tier = this.state.data.hints[key] ?? 0;
    const text = phoneHint(who, this.state.data, tier);
    this.state.data.hints[key] = Math.min(2, tier + 1);
    this.phoneLines.push({ who: who === "chloe" ? "Chloe" : "Sam", text });
    this.state.touch();
    this.openPhone();
  }

  private closePanel(): void {
    this.phase = "play";
    this.node = null;
    this.ui.clearModal();
    this.refresh();
  }

  private toggleTime(): void {
    this.state.data.time = this.state.data.time === "day" ? "night" : "day";
    this.restage();
    this.state.touch();
    this.send({ t: "time", time: this.state.data.time });
    this.ui.say(this.state.data.time === "night" ? "Starlight Night." : "Golden Afternoon.");
    if (this.phase === "phone") this.openPhone();
  }

  private toggleUv(): void {
    if (!this.state.has("uv-flashlight")) {
      this.ui.say("The violet lamp is in the purple pack on the cottage table.");
      return;
    }
    this.state.data.uvOn = !this.state.data.uvOn;
    this.world.setUv(this.state.data.uvOn);
    if (this.puzzleHost) this.puzzleHost.uvOn = this.state.data.uvOn;
    if (this.world.zone === "marina") this.restage();
    this.state.touch();
    this.ui.say(this.state.data.uvOn ? "UV lamp on." : "UV lamp off.");
  }

  private ping(): void {
    const pose = this.world.pose();
    this.world.pings.push({ x: pose.x, z: pose.z, until: performance.now() + 2500, name: "You" });
    this.send({ t: "ping", zone: this.world.zone, x: pose.x, z: pose.z });
  }

  private tryTravel(zone: ZoneId, spawn: string): void {
    if (!canVisit(zone, this.state.data)) {
      this.ui.say(zone === "lookout" ? "The torn chart is what makes the cliff path make sense." : "The trail pack is still on the cottage table.");
      return;
    }
    if (!this.state.data.visited.includes(zone)) this.state.data.visited.push(zone);
    this.state.data.zone = zone;
    this.state.data.spawn = spawn;
    this.phase = "play";
    this.node = null;
    this.ui.clearModal();
    this.world.enter(zone, spawn, this.state.data);
    const pose = this.world.pose();
    this.state.data.x = pose.x;
    this.state.data.z = pose.z;
    this.state.data.yaw = pose.yaw;
    this.world.setOutfit(this.state.data.outfit);
    this.audio.setScene(zone, this.state.data.time);
    this.state.markSafe();
    this.state.touch();
    this.ui.say(ZONE_LABEL[zone]);
  }

  private interact(id: string): void {
    if (id === "door:street" || id === "door:garden") {
      this.world.crossDoor(id === "door:street" ? "street" : "garden");
      Object.assign(this.state.data, this.world.pose());
      this.state.markSafe();
      this.state.touch();
      this.ui.setTip("");
      return;
    }
    if ((id === "pickup:brass-compass" || id === "pickup:torn-chart") && !canVisit("trail", this.state.data)) {
      this.ui.say("I need the trail pack from the cottage first.");
      return;
    }
    if (id === "clock") {
      this.toggleTime();
      return;
    }
    if (id.startsWith("pickup:")) {
      const item = id.slice(7);
      if (!isItemId(item)) return;
      const meta = ITEM_META[item];
      if (this.state.gain(item, { id: item, title: meta.name, body: meta.blurb })) {
        this.audio.chime();
        this.send({ t: "item", id: item });
        this.restage();
        this.ui.say(`Picked up ${meta.name}.`);
      }
      return;
    }
    if (id.startsWith("npc:")) {
      this.node = npcDialog(id.slice(4), this.state.data);
      this.phase = "talk";
      this.showTalk();
      return;
    }
    if (id.startsWith("inspect:")) {
      const copy = inspectCopy(id.slice(8), this.state.data);
      if (copy.note) {
        this.state.addNote(copy.note);
        this.state.touch();
      }
      this.phase = "inspect";
      this.ui.showInspect(copy.title, copy.body, () => this.closePanel());
      this.refresh();
      return;
    }
    if (id === "puzzle:blaze") {
      if (!this.state.has("torn-chart") || !this.state.has("blaze-guide")) {
        this.ui.showInspect("Blaze board", "The board is blank until you have the torn chart and Owen's guide.", () => this.closePanel());
        this.phase = "inspect";
        return;
      }
      this.openPuzzle("blaze");
      return;
    }
    if (id === "puzzle:vault") {
      if (this.state.solved("vault")) {
        this.openEnding();
        return;
      }
      const missing = vaultBlockers(this.state.data);
      if (missing.length) {
        this.phase = "inspect";
        this.ui.showInspect("Lens vault", `The vault is shut. It still wants ${missing.join(", ")}.`, () => this.closePanel());
        return;
      }
      this.openPuzzle("vault");
    }
  }

  private showTalk(): void {
    if (!this.node) {
      this.closePanel();
      return;
    }
    const node = this.node;
    this.phase = "talk";
    this.ui.showTalk(node.speaker, node.text, node.choices.map((choice) => choice.label), (index) => this.choose(index));
    this.refresh();
  }

  private choose(index: number): void {
    if (!this.node) return;
    if (index < 0) {
      this.closePanel();
      return;
    }
    const choice = this.node.choices[index];
    if (!choice) return;
    const action = choice.action;
    if (action?.flag) {
      this.state.flag(action.flag, action.note);
      this.send({ t: "flag", key: action.flag });
    } else if (action?.note && !(action.item && isItemId(action.item))) {
      this.state.addNote(action.note);
      this.state.touch();
    }
    if (action?.item && isItemId(action.item)) {
      const meta = ITEM_META[action.item];
      if (this.state.gain(action.item, action.flag ? undefined : action.note ?? { id: action.item, title: meta.name, body: meta.blurb })) {
        this.audio.chime();
        this.send({ t: "item", id: action.item });
        this.restage();
      }
    }
    if (action?.puzzle) {
      this.node = null;
      this.openPuzzle(action.puzzle);
      return;
    }
    this.node = choice.then ?? null;
    this.showTalk();
  }

  private useItem(id: string): void {
    if (!isItemId(id) || !this.state.has(id)) return;
    if (isWear(id)) {
      this.state.data.outfit = equipItem(this.state.data.outfit, id);
      this.world.setOutfit(this.state.data.outfit);
      this.audio.chime();
      this.state.touch();
      return;
    }
    if (id === "uv-flashlight") {
      this.toggleUv();
      return;
    }
    if (id === "brass-compass" && this.state.flagged("hugh-taught")) {
      this.openPuzzle("compass");
      return;
    }
    if (id === "postcard") {
      this.openPuzzle("cipher");
      return;
    }
    if (id === "torn-chart" && this.state.has("blaze-guide") && this.state.has("uv-flashlight")) {
      this.openPuzzle("blaze");
      return;
    }
    if (id === "torn-chart") {
      const copy = inspectCopy("chart-read", this.state.data);
      this.phase = "inspect";
      this.ui.showInspect(copy.title, copy.body, () => this.closePanel());
      return;
    }
    if (id === "harbour-log") {
      const copy = inspectCopy("log-read", this.state.data);
      this.phase = "inspect";
      this.ui.showInspect(copy.title, copy.body, () => this.closePanel());
      return;
    }
    const meta = ITEM_META[id];
    this.phase = "inspect";
    this.ui.showInspect(meta.name, meta.blurb, () => this.closePanel());
  }

  private openPuzzle(id: PuzzleId): void {
    this.phase = "puzzle";
    this.world.halt();
    const host: PuzzleHost = {
      mode: this.state.data.mode,
      uvOn: this.state.data.uvOn,
      onSolve: () => this.solvePuzzle(id),
      onClose: () => this.closePanel(),
      onTrap: () => this.fatal("vault"),
      onToggleUv: () => this.toggleUv(),
      chime: () => this.audio.chime(),
      lock: () => this.audio.lock(),
    };
    this.puzzleHost = host;
    mountPuzzle(this.ui.modal, id, host);
    this.refresh();
  }

  private solvePuzzle(id: PuzzleId): void {
    const harbour = padBearing(BEARINGS.harbour);
    const trail = padBearing(BEARINGS.trail);
    if (id === "compass") {
      this.state.solve(id, { id: "bearing-harbour", title: "Harbour bearing", body: `The lion's brow sits at ${harbour}° from the dock.` });
    } else if (id === "cipher") {
      this.state.solve(id, { id: "cipher-note", title: "Postcard", body: "PRISM UNDER THE LAMP. The lighthouse will give it up at night, under violet light." });
    } else if (id === "tart") {
      this.state.solve(id, { id: "tart-note", title: "Nora's rush", body: "The postcard and the cable-knit are yours." });
      this.state.gain("postcard", { id: "postcard", title: "Vintage postcard", body: ITEM_META.postcard.blurb });
      this.state.gain("sweater", { id: "sweater", title: "Cozy cable-knit sweater", body: ITEM_META.sweater.blurb });
      this.send({ t: "item", id: "postcard" });
      this.send({ t: "item", id: "sweater" });
    } else if (id === "blaze") {
      this.state.solve(id, { id: "bearing-trail", title: "Trail bearing", body: `From Williams Cave the alcove bears ${trail}°.` });
    } else if (id === "vault") {
      this.state.solve(id, { id: "letter", title: "Mara's letter", body: inspectCopy("letter", this.state.data).body });
      this.state.flag("ending-seen");
      this.send({ t: "flag", key: "ending-seen" });
    }
    this.send({ t: "puzzle", id });
    this.audio.chime();
    this.puzzleHost = null;
    this.restage();
    if (id === "vault") this.openEnding();
    else {
      this.phase = "play";
      this.ui.clearModal();
      this.ui.say("That lock gives.");
      this.refresh();
    }
  }

  private openEnding(): void {
    this.phase = "ending";
    this.world.celebrate(true);
    this.world.halt();
    this.ui.showEnding(this.state.data, (to, message) => {
      this.state.data.cardTo = to;
      this.state.data.cardMessage = message;
    }, () => {
      this.state.persist();
      this.ui.say(`Sealed, for ${this.state.data.cardTo}.`);
    }, () => {
      this.phase = "play";
      this.ui.clearModal();
      this.refresh();
    });
    this.refresh();
  }

  private fatal(kind: "sinkhole" | "cliff" | "vault"): void {
    this.phase = "fatal";
    this.puzzleHost = null;
    this.world.halt();
    const message = kind === "sinkhole"
      ? "The limestone gave way beneath your boots."
      : kind === "cliff"
        ? "The bluff takes one step more than the cedar roots allow."
        : "The lens flares white. The keeper's trap is kinder than the fall.";
    this.ui.showFatal(message, () => {
      this.phase = "play";
      this.state.restoreSafe();
      this.world.enter(this.state.data.zone, this.state.data.spawn || "default", this.state.data, true);
      this.world.place(this.state.data.x, this.state.data.z, this.state.data.yaw);
      this.world.setOutfit(this.state.data.outfit);
      this.ui.clearModal();
      this.ui.say("Second Chance. The bay puts you back a step.");
      this.refresh();
    });
    this.refresh();
  }

  private restage(): void {
    // A partner's discovery or time change must not interrupt a long walk.
    this.world.enter(this.world.zone, "default", this.state.data, true);
    this.world.setOutfit(this.state.data.outfit);
    this.world.setUv(this.state.data.uvOn);
  }

  private send(message: Parameters<RoomClient["send"]>[0]): void {
    if (this.net.open) this.net.send(message);
  }

  private sendPose(dt: number): void {
    if (!this.net.open || this.phase === "title") return;
    this.poseAcc += dt;
    if (this.poseAcc < 0.12) return;
    this.poseAcc = 0;
    const pose = this.world.pose();
    this.send({ t: "pose", zone: this.world.zone, x: pose.x, z: pose.z, yaw: pose.yaw, outfit: this.state.data.outfit });
  }

  private syncPartner(): void {
    if (!this.peer) {
      this.world.showPartner(false);
      return;
    }
    this.world.setPartner(this.peer);
    this.world.showPartner(true);
  }

  private paintMarkers(): void {
    const now = performance.now();
    this.world.pings = this.world.pings.filter((ping) => ping.until > now);
    const list: { key: string; x: number; y: number; text: string }[] = [];
    if (this.peer && this.world.partner.visible) {
      const spot = this.world.project(this.world.partner.position.x, 2.05, this.world.partner.position.z);
      if (spot.visible) list.push({ key: "peer", x: spot.x, y: spot.y, text: this.peer.name });
    }
    this.world.pings.forEach((ping, index) => {
      const spot = this.world.project(ping.x, 1.6, ping.z);
      if (spot.visible) list.push({ key: `ping-${index}`, x: spot.x, y: spot.y, text: `${ping.name}: look here` });
    });
    this.ui.setMarkers(list);
  }
}
