import {
  cleanCode,
  cleanName,
  equipItem,
  isItemId,
  isPuzzleId,
  isWear,
  type Difficulty,
  type FlagKey,
  type ItemId,
  type PuzzleId,
  type ServerMsg,
  type ZoneId,
} from "../../shared/protocol";
import { Soundscape } from "../../../chapter-2/src/game/audio";
import { AutoTest } from "./autotest";
import {
  ITEM_META,
  REWARDS,
  canVisit,
  goalId,
  inspectCopy,
  npcDialog,
  phoneHint,
  puzzleBlocker,
  tasks,
  type DialogNode,
} from "./content";
import { ZONE_LABEL, type GeoCollection } from "./geo";
import { atlas } from "./atlas";
import type { Landscape } from "./landscape";
import { RoomClient } from "./net";
import { mountPuzzle } from "./puzzles";
import { GameState, clearSave, freshState, loadSave, suitcase, type SaveState } from "./state";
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
  private activePuzzle: PuzzleId | null = null;
  private auto: AutoTest | null = null;
  private pausedPanel: AutoTest | null = null;
  private readonly audio = new Soundscape();
  private readonly world: World;
  private readonly ui: Interface;
  private readonly net: RoomClient;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement, land: Landscape) {
    this.geo = land.geo;
    this.world = new World(canvas, land);
    this.ui = new Interface(overlay);
    atlas.walk = (points) => this.world.follow(points);
    this.state = new GameState(freshState("Kaylee", "junior"));
    this.net = new RoomClient(
      (message) => this.onNet(message),
      (message) => this.onNetDown(message),
    );
    this.audio.bind(window);
    this.audio.loadMute();
    this.world.attract = true;
    this.world.enter("home", "default", this.state.data);
    this.world.setOutfit(this.state.data.outfit);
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
    canvas.addEventListener("pointerdown", (event) => {
      this.stopTest();
      this.world.pointerDown(event);
    });
    this.ui.modal.addEventListener("pointerdown", () => this.stopTest());
    this.ui.modal.addEventListener("input", () => this.stopTest());
    this.ui.modal.addEventListener(
      "click",
      (event) => {
        if (event.isTrusted) this.stopTest();
      },
      true,
    );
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
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        this.world.wheel(event);
      },
      { passive: false },
    );
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("resize", () => this.world.resize());
    window.addEventListener("blur", () => {
      if (!this.auto) this.world.halt();
    });
    window.addEventListener("pagehide", () => {
      if (this.begun) this.state.persist();
    });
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
    if (this.auto && event.code === "Escape") {
      this.toggleTest();
      return;
    }
    if (
      this.auto &&
      (event.code.startsWith("Key") || event.code.startsWith("Arrow") || event.code === "Enter" || event.code === "Space")
    ) {
      if (target?.closest?.("[data-act=auto]") && (event.code === "Enter" || event.code === "Space")) return;
      this.stopTest();
    }
    if (event.code === "Escape") {
      if (this.phase !== "title" && this.phase !== "fatal") this.closePanel();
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
    this.audio.setScene(this.world.soundZone, this.state.data.time);
    const pose = this.world.pose();
    if (this.phase === "play" && !this.world.gliding && Math.hypot(pose.x - this.lastPose.x, pose.z - this.lastPose.z) > 0.04)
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
    atlas.update(x, z, heading, elevation, this.phase === "play", this.geo, () => this.hudAct("map"));
    const target = this.phase === "play" && !this.world.following && !this.auto ? this.world.nearest() : null;
    this.ui.setNearby(target?.label ?? "", () => {
      if (this.phase === "play" && target) this.interact(target.id);
    });
    if (this.phase === "play") {
      const location = atlas.street || ZONE_LABEL[this.world.zone];
      this.ui.setNavigation(this.world.following, this.world.gliding ? `${location} · Skating` : location);
    }
    this.auto?.tick(dt, this.state.data, this.phase, this.activePuzzle);
    requestAnimationFrame((next) => this.frame(next));
  }

  private startFresh(name: string, mode: Difficulty): void {
    clearSave();
    this.begin(freshState(cleanName(name), mode));
  }

  private continueSave(): void {
    const saved = loadSave();
    if (!saved) return;
    this.begin(saved, true);
  }

  private begin(data: SaveState, continuing = false): void {
    this.stopTest();
    this.begun = true;
    this.phase = "play";
    this.world.attract = false;
    this.state = new GameState(data);
    this.state.subscribe(() => this.refresh());
    this.world.setOutfit(data.outfit);
    this.world.enter(data.zone, data.spawn || "default", data);
    if (continuing) this.world.place(data.x, data.z, data.yaw, true);
    Object.assign(data, this.world.pose());
    this.world.setUv(data.uvOn);
    this.audio.setScene(data.zone, data.time);
    this.state.markSafe();
    this.ui.clearModal();
    this.state.touch();
    if (continuing) this.ui.say(ZONE_LABEL[data.zone]);
    else this.useItem("missing-poster");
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
        this.begin(freshState(this.queued.name, message.mode));
      } else {
        this.state.data.mode = message.mode;
        this.refresh();
      }
      this.ui.say(message.host ? `Room ${message.code}. Tell your partner the code.` : `Joined ${message.code}.`);
      return;
    }
    if (message.t === "progress") {
      if (!this.begun) return;
      const finished = this.state.flagged("ending-seen");
      let added = false;
      for (const item of message.items) {
        if (this.state.gain(item)) added = true;
      }
      for (const flag of message.flags) {
        if (!this.state.flagged(flag)) {
          this.state.flag(flag);
          added = true;
        }
      }
      for (const puzzle of message.puzzles) {
        if (this.state.solve(puzzle)) added = true;
      }
      if (message.time !== this.state.data.time) {
        this.state.data.time = message.time;
        this.restage();
        this.state.touch();
        if (this.activePuzzle === "kennel" && message.time !== "night") this.closePanel();
      }
      if (added) {
        this.audio.chime();
        this.restage();
        this.ui.say("Your partner shared a discovery.");
        if (this.activePuzzle && this.state.solved(this.activePuzzle)) this.closePanel();
        if (!finished && this.state.flagged("ending-seen") && this.phase !== "fatal") this.openEnding();
      }
      return;
    }
    if (message.t === "peer") {
      this.peer = {
        name: message.name,
        zone: message.zone,
        x: message.x,
        z: message.z,
        yaw: message.yaw,
        outfit: message.outfit,
      };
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
    this.ui.setHud(
      {
        visible:
          this.phase === "play" ||
          this.phase === "talk" ||
          this.phase === "inspect" ||
          this.phase === "map" ||
          this.phase === "notebook" ||
          this.phase === "phone" ||
          this.phase === "puzzle",
        name: this.state.data.name,
        mode: this.state.data.mode,
        zone: ZONE_LABEL[this.world.zone],
        timeLabel: this.state.data.time === "night" ? "Lantern Night" : "Harvest Day",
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
        testing: !!this.auto,
        pausedPanel: !!this.pausedPanel,
      },
      {
        act: (id) => this.hudAct(id || ""),
        item: (id) => {
          this.stopTest();
          this.useItem(id || "");
        },
      },
    );
    const portrait = document.querySelector<HTMLCanvasElement>("#portrait");
    if (portrait) this.world.drawPortrait(portrait, this.state.data.outfit);
  }

  private stopTest(reason?: string, pause = false) {
    if (!this.auto && !this.pausedPanel) return;
    this.pausedPanel = pause && this.phase !== "play" ? this.auto : null;
    this.auto?.cancel();
    this.auto = null;
    this.refresh();
    if (reason) this.ui.say(`Auto-test stopped. ${reason}`);
  }

  private toggleTest() {
    if (this.auto) return this.stopTest(undefined, true);
    if (this.pausedPanel) {
      this.auto = this.pausedPanel;
      this.pausedPanel = null;
      this.refresh();
      return;
    }
    if (this.state.flagged("ending-seen")) return this.openEnding();
    if (this.phase !== "play") this.closePanel();
    this.world.halt();
    atlas.routeTo();
    this.bagOpen = this.toolsOpen = false;
    this.auto = new AutoTest({
      world: this.world,
      ui: this.ui,
      interact: (id) => this.interact(id),
      clock: () => this.toggleTime(),
      uv: () => this.toggleUv(),
      stop: (reason) => this.stopTest(reason),
    });
    this.refresh();
  }

  private hudAct(id: string): void {
    if (id === "auto") return this.toggleTest();
    if (!["mute", "view", "zin", "zout"].includes(id)) this.stopTest();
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
    } else if (id === "map") this.openMap();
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
    this.ui.showMap(
      this.geo,
      this.state.data,
      this.world.zone,
      (zone, place) => {
        this.tryTravel(zone, place ?? "default");
      },
      () => this.closePanel(),
    );
    this.refresh();
  }

  private openBook(): void {
    this.phase = "notebook";
    this.world.halt();
    this.ui.showNotes(
      this.state.data,
      () => this.closePanel(),
      (id) => {
        const task = tasks(this.state.data).find((entry) => entry.id === id);
        if (!task || task.done) {
          this.ui.say("That page is already shut.");
          return;
        }
        this.call("chloe", task.id);
      },
    );
    this.refresh();
  }

  private openPhone(goal: ReturnType<typeof goalId> = goalId(this.state.data)): void {
    this.phase = "phone";
    this.world.halt();
    this.ui.showPhone(
      this.phoneLines,
      (who) => this.call(who, goal),
      () => this.toggleTime(),
      () => this.closePanel(),
    );
    const phone = this.ui.modal.querySelector<HTMLElement>("[data-testid=phone]");
    if (phone) phone.scrollTop = phone.scrollHeight;
    this.refresh();
  }

  private call(who: "chloe" | "sam", goal: ReturnType<typeof goalId>): void {
    const key = `${who}:${goal}`;
    const tier = this.state.data.hints[key] ?? 0;
    const text = phoneHint(who, this.state.data, tier, goal);
    this.state.data.hints[key] = Math.min(2, tier + 1);
    this.phoneLines.push({ who: who === "chloe" ? "Chloe" : "Sam", text });
    this.state.touch();
    this.openPhone(goal);
  }

  private closePanel(): void {
    this.pausedPanel = null;
    if (this.phase === "ending") this.world.celebrate(false);
    this.phase = "play";
    this.node = null;
    this.activePuzzle = null;
    this.ui.clearModal();
    this.refresh();
  }

  private toggleTime(): void {
    this.state.data.time = this.state.data.time === "day" ? "night" : "day";
    this.restage();
    this.state.touch();
    this.send({ t: "time", time: this.state.data.time });
    this.ui.say(this.state.data.time === "night" ? "Lantern Night." : "Harvest Day.");
    if (this.phase === "phone") this.openPhone();
  }

  private toggleUv(): void {
    if (!this.state.has("field-kit")) {
      this.ui.say("The UV lamp is in your field kit at Rose Cottage.");
      return;
    }
    this.state.data.uvOn = !this.state.data.uvOn;
    this.world.setUv(this.state.data.uvOn);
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
      this.ui.say(`Walk to ${ZONE_LABEL[zone]} once to unlock fast travel.`);
      return;
    }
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
    if (id === "clock") {
      this.toggleTime();
      return;
    }
    if (id.startsWith("pickup:")) {
      const item = id.slice(7);
      if (!isItemId(item)) return;
      if (this.collect(item)) {
        if (ITEM_META[item].kind === "clue" && item !== "field-kit") this.useItem(item);
        else this.ui.say(`Picked up ${ITEM_META[item].name}.`);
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
      if (copy.flag) this.record(copy.flag);
      if (copy.item) this.collect(copy.item);
      this.message(copy.title, copy.body);
      return;
    }
    if (id.startsWith("puzzle:")) {
      const puzzle = id.slice(7);
      if (!isPuzzleId(puzzle)) return;
      if (this.state.solved(puzzle)) return this.useItem(REWARDS[puzzle]);
      const reason = puzzleBlocker(puzzle, this.state.data);
      if (reason) return this.message("A closer look", reason);
      this.openPuzzle(puzzle);
    }
  }

  private collect(item: ItemId): boolean {
    if (!this.state.gain(item)) return false;
    this.audio.chime();
    this.send({ t: "item", id: item });
    this.restage();
    return true;
  }

  private record(key: FlagKey): void {
    if (this.state.flagged(key)) return;
    this.state.flag(key);
    this.send({ t: "flag", key });
  }

  private message(title: string, body: string): void {
    this.phase = "inspect";
    this.ui.showInspect(title, body, () => this.closePanel());
    this.refresh();
  }

  private showTalk(): void {
    if (!this.node) {
      this.closePanel();
      return;
    }
    const node = this.node;
    this.phase = "talk";
    this.ui.showTalk(
      node.speaker,
      node.text,
      node.choices.map((choice) => choice.label),
      (index) => this.choose(index),
    );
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
    if (choice.item) this.collect(choice.item);
    if (choice.flag) this.record(choice.flag);
    if (choice.flag === "ending-seen") return this.openEnding();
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
    if (id === "field-kit") {
      this.toggleUv();
      return;
    }
    const meta = ITEM_META[id];
    if (id === "missing-poster") {
      const clothes = suitcase().filter((item) => !this.state.has(item));
      if (clothes.length) {
        this.phase = "talk";
        this.ui.showTalk(
          meta.name,
          `${meta.blurb}  •  Unpack autumn versions of your Frostpine clothes?`,
          ["Unpack suitcase", "Leave packed"],
          (index) => {
            if (index === 0) {
              for (const item of clothes) this.state.gain(item);
              this.restage();
              this.ui.say("Autumn clothes added to your wardrobe.");
            }
            this.closePanel();
          },
        );
        this.refresh();
        return;
      }
    }
    this.message(meta.name, meta.blurb);
  }

  private openPuzzle(id: PuzzleId): void {
    this.phase = "puzzle";
    this.world.halt();
    this.activePuzzle = id;
    mountPuzzle(this.ui.modal, id, {
      mode: this.state.data.mode,
      muted: this.audio.muted,
      onSolve: () => this.solvePuzzle(id),
      onClose: () => this.closePanel(),
      onTrap: () => this.fatal("kennel"),
      lock: () => this.audio.lock(),
    });
    this.refresh();
  }

  private solvePuzzle(id: PuzzleId): void {
    if (this.activePuzzle !== id || !this.state.solve(id)) return;
    this.activePuzzle = null;
    this.send({ t: "puzzle", id });
    this.send({ t: "item", id: REWARDS[id] });
    this.audio.chime();
    this.restage();
    this.useItem(REWARDS[id]);
  }

  private openEnding(): void {
    this.stopTest();
    this.phase = "ending";
    this.restage();
    this.world.celebrate(true);
    this.world.halt();
    this.ui.showEnding(
      this.state.data,
      (to, message) => {
        this.state.data.cardTo = to;
        this.state.data.cardMessage = message;
      },
      () => {
        this.state.persist();
        this.ui.say(`Sealed, for ${this.state.data.cardTo}.`);
      },
      () => {
        this.closePanel();
        this.tryTravel("home", "default");
      },
    );
    this.refresh();
  }

  private fatal(kind: "water" | "kennel"): void {
    this.stopTest("Second Chance is available.");
    this.phase = "fatal";
    this.activePuzzle = null;
    this.world.halt();
    const message =
      kind === "water"
        ? "The reeds give way to deep water! A ferryman helps you back to shore. Keep to the dry bank."
        : "The tumblers jam. Remi is safe. Reset the catch and check the order on the ribbon before you try again.";
    this.ui.showFatal(message, () => {
      this.phase = "play";
      this.state.restoreSafe();
      this.world.enter(this.state.data.zone, this.state.data.spawn || "default", this.state.data, true);
      this.world.place(this.state.data.x, this.state.data.z, this.state.data.yaw);
      this.world.setOutfit(this.state.data.outfit);
      this.ui.clearModal();
      this.ui.say("Second Chance. Your evidence is safe.");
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
