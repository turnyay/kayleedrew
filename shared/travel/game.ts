import toronto from "../../chapter-1/src/art/cityplace.svg";
import costaRica from "../../chapter-1/src/art/sloth.svg";
import amsterdam from "../../chapter-1/src/art/amsterdam.svg";
import { Soundscape } from "../../chapter-2/src/game/audio";
import { cleanCode, cleanName, type Difficulty } from "../../chapter-3/shared/protocol";
import { AutoTest } from "../autotest";
import { bindControls } from "../controls";
import { caseInterface } from "../interface";
import { RoomClient } from "../roomClient";
import { equipItem } from "./clothes";
import { Landscape, makeAtlas } from "./landscape";
import type { Chapter, Case, Region, Step } from "./model";
import { carries, roomProtocol, type ClientMsg, type ServerMsg } from "./protocol";
import { mountPuzzle, puzzleInputs } from "./puzzles";
import { makeWorld } from "./scene";
import { CaseFile, type Save } from "./state";

const postcards = { 4: toronto, 5: costaRica, 6: amsterdam };
type Phase =
  "title" | "play" | "map" | "notebook" | "phone" | "inspect" | "talk" | "puzzle" | "conclusion" | "ending" | "fatal";
type Playback = AutoTest<Save, string>;

export class Game {
  private readonly land;
  private readonly world;
  private readonly atlas;
  private readonly ui;
  private readonly audio = new Soundscape();
  private readonly net: RoomClient<ClientMsg, ServerMsg>;
  private phase: Phase = "title";
  private state: Save;
  private last = performance.now();
  private tab: "clues" | "wear" = "clues";
  private bagOpen = false;
  private toolsOpen = false;
  private calls: { who: string; text: string }[] = [];
  private auto: Playback | null = null;
  private paused: Playback | null = null;
  private puzzle: string | null = null;
  private answer = 0;
  private room: string | null = null;
  private peer?: Extract<ServerMsg, { t: "peer" }>;
  private poseAge = 0;

  constructor(
    canvas: HTMLCanvasElement,
    overlay: HTMLElement,
    private readonly file: CaseFile,
  ) {
    const { chapter, region, story, edition, clothes } = file;
    this.land = new Landscape(region);
    this.atlas = makeAtlas(file, this.land);
    this.world = makeWorld(canvas, file, this.land);
    this.atlas.walk = (points) => this.world.follow(points);
    const Interface = caseInterface<string, Save>({
      ...edition,
      chapter,
      homeLabel: "Keep exploring",
      portrait: postcards[chapter],
      glasses: clothes.find((w) => w.slot === "glasses")!.id,
      charm: clothes.find((w) => w.slot === "charm")!.id,
      wardrobe: clothes.map((w) => w.id),
      clues: file.clues,
      meta: file.meta,
      tasks: file.tasks,
      atlas: this.atlas,
      gearLabel: "Auto · Outdoors",
    });
    this.ui = new Interface(overlay);
    this.state = file.fresh("Kaylee", "junior");
    this.net = new RoomClient<ClientMsg, ServerMsg>(
      `/chapter-${chapter}/room`,
      roomProtocol(chapter, story).parseClient,
      (msg) => this.receive(msg),
      (message) => {
        this.room = null;
        this.peer = undefined;
        this.world.setPartner(null);
        this.status(message);
        this.refresh();
      },
    );
    this.audio.bind(window);
    this.audio.loadMute();
    this.world.attract = true;
    this.world.enter("home", "default", this.state);
    this.world.setOutfit(this.state.outfit);
    const saved = file.load();
    this.ui.showTitle({
      hasSave: !!saved,
      status: "",
      onSolo: (name, mode) => this.begin(file.fresh(cleanName(name), mode)),
      onContinue: () => saved && this.begin(saved, true),
      onJoin: (name, mode, code) => void this.connect(name, mode, cleanCode(code)),
      onCreate: (name, mode) => void this.connect(name, mode),
    });
    bindControls(canvas, this.world, this.ui, {
      phase: () => this.phase,
      testing: () => !!this.auto,
      save: () => {
        if (this.phase !== "title") this.file.persist(this.state);
      },
      toggleTest: () => this.toggleTest(),
      stopTest: () => this.stopTest(),
      interact: (id) => this.interact(id),
      hudAct: (action) => this.hudAct(action),
      closePanel: () => this.closePanel(),
    });
    requestAnimationFrame((now) => this.frame(now));
  }

  private begin(state: Save, continuing = false) {
    this.state = state;
    this.world.attract = false;
    this.world.enter(state.zone, "default", state);
    if (continuing && this.land.free(state.x, state.z) && !this.file.region.water(state.x, state.z)) {
      this.world.place(state.x, state.z, state.yaw, true);
    }
    Object.assign(state, this.world.pose());
    this.sync();
    this.closePanel();
    if (!continuing) {
      const hint = state.mode === "junior" ? " Open Book for directions." : "";
      this.inspect(
        "Case file",
        `${this.file.story.intro}\n\n${this.file.story.steps[0].task} Tap it or press E nearby.${hint}`,
      );
    } else this.status(this.land.map.ZONE_LABEL[state.zone]);
  }

  private frame(now: number) {
    const dt = Math.min(0.45, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { world, atlas, ui, state } = this;
    const play = this.phase === "play";
    if (!play) world.halt();
    const result = world.update(dt, play);
    this.audio.update(dt);
    this.audio.setScene(world.soundZone, state.time);
    const pose = world.pose();
    if (play && result.hazard) this.secondChance();
    else if (play) {
      if (!world.gliding && Math.hypot(state.x - pose.x, state.z - pose.z) > 0.04) this.audio.step(world.running);
      Object.assign(state, pose);
      const zone = world.district();
      if (zone !== state.zone) {
        state.zone = world.zone = zone;
        if (!state.visited.includes(zone)) state.visited.push(zone);
        this.file.persist(state);
      }
      if (result.arrived) this.interact(result.arrived);
    }
    this.updateRoom(dt);
    const { x, z, heading, elevation } = world.location;
    const active = this.phase === "play";
    atlas.update(x, z, heading, elevation, active, this.land.geo, () => this.hudAct("map"), world.guidedRoute);
    const near = active && !world.following && !this.auto ? world.nearest() : null;
    ui.setNearby(near?.label ?? "", () => {
      if (near && this.phase === "play") this.interact(near.id);
    });
    if (active) {
      const street = atlas.street || this.land.map.ZONE_LABEL[state.zone];
      const location =
        world.liftHeight !== undefined
          ? `CN Tower lift · ${Math.round(elevation)} m`
          : world.gliding
            ? `${street} · ${this.file.edition.ride}`
            : street;
      ui.setNavigation(world.following, location);
    }
    if (world.liftHeight === undefined) this.auto?.tick(dt, state, this.phase, this.puzzle);
    requestAnimationFrame((next) => this.frame(next));
  }

  private sync() {
    this.file.updateNotes(this.state);
    this.world.enter(this.state.zone, "default", this.state, true);
    this.world.setOutfit(this.state.outfit);
    this.file.persist(this.state);
    this.refresh();
  }
  private refresh() {
    if (this.phase === "title") return;
    const { state: d, ui, world, file } = this;
    const tasks = file.tasks(d);
    ui.setHud(
      {
        ...d,
        visible: this.phase !== "ending" && this.phase !== "fatal",
        zone: this.land.map.ZONE_LABEL[d.zone],
        timeLabel: file.edition[d.time],
        tab: this.tab,
        bagOpen: this.bagOpen,
        streetView: world.streetView,
        toolsOpen: this.toolsOpen,
        muted: this.audio.muted,
        room: this.room,
        junior: d.mode === "junior",
        tasksDone: tasks.filter((t) => t.done).length,
        tasksTotal: tasks.length,
        testing: !!this.auto,
        pausedPanel: !!this.paused,
      },
      {
        act: (id) => this.hudAct(id ?? ""),
        item: (id) => {
          this.stopTest();
          this.use(id ?? "");
        },
      },
    );
    const portrait = document.querySelector<HTMLCanvasElement>("#portrait");
    if (portrait) world.drawPortrait(portrait, d.outfit);
  }
  private hudAct(id: string) {
    if (id === "auto") return this.toggleTest();
    if (!["mute", "view", "zin", "zout"].includes(id)) this.stopTest();
    if (id === "mute") this.audio.setMuted(!this.audio.muted);
    else if (id === "view") this.world.toggleView();
    else if (id === "zin" || id === "zout") this.world.zoom(id === "zin" ? -0.8 : 0.8);
    else if (this.phase !== "play") return;
    else if (id === "walk") this.world.walkForward();
    else if (id === "tools") this.toolsOpen = !this.toolsOpen;
    else if (id === "bag") this.bagOpen = !this.bagOpen;
    else if (id === "clues" || id === "wear") {
      this.bagOpen = !this.bagOpen || this.tab !== id;
      this.tab = id;
    } else if (id === "map") {
      this.phase = "map";
      this.world.halt();
      this.ui.showMap(
        this.land.geo,
        this.state,
        this.state.zone,
        (zone) => this.travel(zone),
        () => this.closePanel(),
      );
    } else if (id === "book") this.notebook();
    else if (id === "phone") this.phone();
    else if (id === "clock") this.clock();
    else if (id === "uv") this.uv();
    else if (id === "ping") {
      const { x, z, zone } = this.state;
      this.net.send({ t: "ping", zone, x, z });
      this.world.pings.push({ x, z, name: "You", until: performance.now() + 4000 });
    }
    this.refresh();
  }

  private closePanel() {
    if (this.phase === "conclusion") return this.ending();
    this.paused = null;
    this.puzzle = null;
    this.answer = 0;
    this.phase = "play";
    this.ui.clearModal();
    this.world.celebrate(false);
    this.refresh();
  }
  private inspect(title: string, text: string) {
    this.phase = "inspect";
    this.ui.showInspect(title, text, () => this.closePanel());
  }
  private clock() {
    this.state.time = this.state.time === "day" ? "night" : "day";
    this.net.send({ t: "time", time: this.state.time });
    this.sync();
    this.ui.say(this.file.edition[this.state.time]);
  }
  private uv() {
    if (!this.state.items.includes("field-kit")) return this.ui.say(this.file.story.steps[0].task);
    this.state.uvOn = !this.state.uvOn;
    this.world.setUv(this.state.uvOn);
    this.file.persist(this.state);
    this.ui.say(this.state.uvOn ? "UV lamp on." : "UV lamp off.");
    this.refresh();
  }
  private travel(zone: string) {
    if (!this.state.visited.includes(zone)) return;
    this.atlas.routeTo();
    this.state.zone = zone;
    this.world.enter(zone, "default", this.state);
    Object.assign(this.state, this.world.pose());
    this.file.persist(this.state);
    this.closePanel();
    this.ui.say(this.land.map.ZONE_LABEL[zone]);
  }
  private notebook() {
    this.phase = "notebook";
    this.ui.showNotes(
      this.state,
      () => this.closePanel(),
      (id) => {
        const task = this.file.finds.find((s) => s.id === id);
        if (task) this.phone(task);
      },
    );
    const step = this.file.next(this.state);
    if (!step || this.state.mode !== "junior") return;
    const walk = document.createElement("button");
    walk.className = "brass lead";
    walk.dataset.testid = "walk-lead";
    walk.textContent = `Walk to next lead · ${step.label}`;
    walk.onclick = () => {
      const approach = this.world.approach(step.id);
      if (!approach) return this.ui.say("Move closer to the street or path and try again.");
      this.closePanel();
      const end = approach.path.at(-1);
      if (!end) return this.ui.say("You're here. Press E or tap the nearby action.");
      this.atlas.routeTo(end);
      this.world.follow(approach.path);
    };
    this.ui.modal.querySelector("h2")?.after(walk);
  }
  private phone(task = this.file.next(this.state)) {
    this.phase = "phone";
    this.ui.showPhone(
      this.calls,
      (who) => {
        const text = task
          ? who === "chloe"
            ? task.hint
            : `${task.task} Look near ${this.land.map.ZONE_LABEL[task.zone]}.`
          : "Case closed! Send me a postcard.";
        this.calls.push({ who: who === "chloe" ? "Chloe" : "Sam", text });
        this.phone(task);
      },
      () => this.clock(),
      () => this.closePanel(),
    );
    this.ui.modal.querySelector(".phone-log")?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }

  private use(id: string) {
    const meta = this.file.meta[id];
    if (!meta || !this.state.items.includes(id)) return;
    if (meta.kind === "wear") {
      this.state.outfit = equipItem(this.state.outfit, id);
      this.audio.chime();
      this.sync();
      return;
    }
    if (id === "field-kit") return this.uv();
    const next = this.file.next(this.state);
    if (next?.uses === id && this.world.approach(next.id)?.path.length === 0) {
      return this.interact(next.id, id);
    }
    this.inspect(meta.name, meta.blurb);
  }
  private interact(id: string, selected?: string) {
    const { file, state, ui } = this;
    const meta = file.meta[id];
    if (meta?.kind === "wear") {
      this.collect(id);
      this.sync();
      ui.say(`${meta.name} added to your wardrobe. ${meta.blurb}`);
      return;
    }
    const step = file.finds.find((s) => s.id === id);
    if (!step) return;
    const next = file.next(state);
    if (state.flags.includes(id)) return this.inspect(step.label, step.text);
    if (step !== next && file.story.steps.includes(step))
      return this.inspect(step.label, `I’m missing part of the story. ${next?.task ?? ""}`);
    if (step.night && state.time !== "night")
      return this.inspect(step.label, "I’ll need to come back after dark. Use the clock (T).");
    if (step.uv && !state.uvOn)
      return this.inspect(step.label, "There’s a faint mark here. Try the UV lamp (F) in the field kit.");
    const required = step.uses;
    if (required && selected !== required) {
      const choices = state.items.filter((item) => file.meta[item].kind === "clue" && item !== file.edition.gear);
      this.answer = choices.indexOf(required);
      this.phase = "talk";
      ui.showTalk(
        step.label,
        `Which item should I use? ${step.task}`,
        choices.map((item) => file.meta[item].name),
        (index) => {
          if (choices[index] === required) this.interact(id, required);
          else this.inspect("Not quite", `That doesn’t fit. ${step.hint}`);
        },
      );
      return;
    }
    this.answer = 0;
    if (step.puzzle) {
      this.phase = "puzzle";
      const puzzle = (this.puzzle = `${file.chapter}-${step.puzzle}`);
      mountPuzzle(ui.modal, puzzle, {
        mode: state.mode,
        muted: this.audio.muted,
        lock: () => this.audio.lock(),
        onClose: () => this.closePanel(),
        onTrap: () => this.secondChance(),
        onSolve: () => {
          if (this.puzzle !== puzzle) return;
          state.puzzles.push(puzzle);
          this.net.send({ t: "puzzle", id: puzzle });
          this.puzzle = null;
          this.complete(step);
        },
      });
    } else if (step.kind === "npc") {
      this.phase = "talk";
      ui.showTalk(
        step.label,
        step.text,
        [step.item ? `Take ${step.item}` : "Note it down", "Ask for directions"],
        (index) => {
          if (index === 0) this.complete(step);
          else {
            const after = file.story.steps.includes(step) ? file.story.steps[file.story.steps.indexOf(step) + 1] : next;
            ui.showTalk(step.label, after?.hint ?? step.hint, ["Thanks"], () => this.complete(step));
          }
        },
      );
    } else this.complete(step);
  }

  private collect(id: string) {
    if (this.state.items.includes(id)) return;
    this.state.items.push(id);
    this.net.send({ t: "item", id });
  }
  private flag(key: string) {
    if (this.state.flags.includes(key)) return;
    this.state.flags.push(key);
    this.net.send({ t: "flag", key });
  }
  private complete(step: Step) {
    if (carries(step)) this.collect(step.id);
    this.flag(step.id);
    this.audio.chime();
    const final = step === this.file.story.steps.at(-1);
    if (final) this.flag("ending-seen");
    this.sync();
    if (final) {
      this.phase = "conclusion";
      this.ui.showInspect(step.label, step.text, () => this.closePanel());
    } else if (step.kind === "npc") {
      this.closePanel();
      if (step.item) this.ui.say(`Received ${step.item}.`);
    } else this.inspect(step.item ?? step.label, step.text);
  }
  private ending() {
    this.stopTest();
    this.phase = "ending";
    this.world.halt();
    this.world.celebrate(true);
    this.refresh();
    this.ui.showEnding(
      this.state,
      (to, message) => {
        this.state.cardTo = to;
        this.state.cardMessage = message;
      },
      () => {
        this.file.persist(this.state);
        this.ui.say(`Sealed, for ${this.state.cardTo}.`);
      },
      () => this.closePanel(),
    );
  }
  private secondChance() {
    this.stopTest();
    this.puzzle = null;
    this.phase = "fatal";
    this.world.halt();
    this.refresh();
    this.ui.showFatal("Deep water! Head back to the path. Your evidence is safe.", () => {
      this.world.place(this.state.x, this.state.z, this.state.yaw, true);
      this.atlas.routeTo();
      this.closePanel();
    });
  }

  private stopTest(reason?: string, pause = false) {
    if (!this.auto && !this.paused) return;
    this.paused = pause && this.phase !== "play" ? this.auto : null;
    this.auto?.cancel();
    this.auto = null;
    this.refresh();
    if (reason) this.ui.say(`Auto-test stopped. ${reason}`);
  }
  private toggleTest() {
    if (this.auto) return this.stopTest(undefined, true);
    if (this.paused) {
      this.auto = this.paused;
      this.paused = null;
      this.refresh();
      return;
    }
    if (this.state.flags.includes("ending-seen")) return this.ending();
    if (this.phase !== "play") this.closePanel();
    this.toolsOpen = this.bagOpen = false;
    this.world.halt();
    this.atlas.routeTo();
    this.auto = new AutoTest<Save, string>({
      world: this.world,
      atlas: this.atlas,
      ui: this.ui,
      puzzleInputs,
      interact: (id) => this.interact(id),
      clock: () => this.clock(),
      uv: () => this.uv(),
      stop: (reason) => this.stopTest(reason),
      choice: () => this.answer,
      goal: (state) => {
        const step = this.file.next(state);
        if (!step) return;
        const list = this.file.story.steps;
        return { ...step, night: !!step.night, status: `${list.indexOf(step) + 1}/${list.length} · ${step.task}` };
      },
    });
    this.refresh();
  }

  private status(text: string) {
    if (this.phase === "title") this.ui.setTitleStatus(text);
    else this.ui.say(text);
  }
  private async connect(name: string, mode: Difficulty, code?: string) {
    if (code !== undefined && code.length !== 4) return this.status("Room codes are four letters.");
    this.state = this.file.fresh(cleanName(name), mode);
    const { outfit } = this.state;
    this.status(code ? `Looking for ${code}…` : "Opening a room…");
    try {
      await this.net.connect();
      this.net.send(code ? { t: "join", name, code, outfit } : { t: "create", name, mode, outfit });
    } catch {
      this.status("The room server didn’t answer. Solo play still works.");
    }
  }
  private receive(msg: ServerMsg) {
    if (msg.t === "error") return this.status(msg.message);
    if (msg.t === "welcome") {
      this.room = msg.code;
      this.state.mode = msg.mode;
      this.begin(this.state);
      this.ui.say(msg.host ? `Room ${msg.code}. Share the code with your partner.` : `Joined ${msg.code}.`);
    } else if (msg.t === "peer") {
      this.peer = msg;
      this.world.setPartnerOutfit(msg.outfit);
    } else if (msg.t === "peer-left") {
      this.peer = undefined;
      this.world.setPartner(null);
      this.status("Your partner stepped away.");
    } else if (msg.t === "ping") {
      this.world.pings.push({ ...msg, name: msg.from, until: performance.now() + 4000 });
      this.status(`${msg.from}: look here — ${this.land.map.ZONE_LABEL[msg.zone] ?? msg.zone}`);
    } else if (msg.t === "progress") {
      const state = this.state;
      let changed = state.time !== msg.time;
      state.time = msg.time;
      const finished = state.flags.includes("ending-seen");
      for (const key of ["items", "flags", "puzzles"] as const) {
        for (const id of msg[key])
          if (!state[key].includes(id)) {
            state[key].push(id);
            changed = true;
          }
      }
      if (!changed) return;
      this.sync();
      if (!finished && state.flags.includes("ending-seen")) this.ending();
      else if (this.puzzle && state.puzzles.includes(this.puzzle)) this.closePanel();
      else this.status("Your partner shared a discovery.");
    }
  }
  private updateRoom(dt: number) {
    if (!this.room) return;
    const world = this.world;
    this.poseAge += dt;
    if (this.poseAge >= 0.12) {
      this.poseAge = 0;
      this.net.send({ t: "pose", ...world.pose(), zone: world.zone, outfit: this.state.outfit });
    }
    if (this.peer) {
      world.setPartner(this.peer);
      world.showPartner(true);
    }
    world.pings = world.pings.filter((p) => p.until > performance.now());
    const markers = world.pings.map((p, i) => ({
      key: `ping-${i}`,
      text: `${p.name}: look here`,
      ...world.project(p.x, 1.6, p.z),
    }));
    if (this.peer && world.partner.visible)
      markers.push({
        key: "peer",
        text: this.peer.name,
        ...world.project(world.partner.position.x, 2.05, world.partner.position.z),
      });
    this.ui.setMarkers(markers.filter((m) => m.visible));
  }
}

export function start(chapter: Chapter, region: Region, story: Case) {
  document.documentElement.dataset.chapter = String(chapter);
  const overlay = document.querySelector<HTMLElement>("#overlay")!;
  try {
    return new Game(document.querySelector<HTMLCanvasElement>("#view")!, overlay, new CaseFile(chapter, region, story));
  } catch (error) {
    overlay.textContent = error instanceof Error ? error.message : "The 3D stage could not start.";
    throw error;
  }
}
