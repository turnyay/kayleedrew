import * as THREE from "three";
import { RACK_ITEMS, type ItemId, type Outfit, type RackItem, type ZoneId } from "../../shared/protocol";
import { animateWalk, applyOutfit, createAvatar, createLocal, rackItem, type AvatarRig } from "./avatar";
import { ITEM_META } from "./content";
import {
  CABIN,
  COTTAGE_PROPS,
  DECK,
  DOORS,
  DRIVE,
  LOT_RADIUS,
  RACK,
  WING,
  atGrill,
  cabinLocal,
  cabinWorld,
  inCottageShell,
  inRoom,
  indoorWalk,
  insideWalls,
  onCottageFloor,
  type Door,
} from "./cottageLayout";
import { TEX, matte } from "./textures";
import { site, type Site } from "./geo";
import { PADS, LAKE, LIMITS, type Landscape } from "./landscape";
import type { Point } from "./paths";
import { buildHarbour } from "./harbour";
import { StreetLife } from "./streetLife";
import { cottageExterior, cottageItem, cottagePorches, dressCottage, dressTown } from "./interiors";
import { Wilds } from "./wilds";
import { SKY_FRAG, SKY_VERT, WATER_FRAG, WATER_VERT, noiseTile } from "./atmosphere";
import type { SaveState } from "./state";

export type Hotspot = {
  id: string;
  kind: "inspect" | "pickup" | "npc" | "puzzle" | "clock";
  label: string;
  x: number;
  z: number;
  dir?: "n" | "e" | "s" | "w";
  mesh: THREE.Object3D;
};

export type Hazard = {
  kind: "sinkhole" | "cliff";
  x: number;
  z: number;
  r: number;
};

export type CursorKind = "walk" | "look" | "inspect" | "hand" | "talk" | "n" | "e" | "s" | "w";

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
const GLSL1 = THREE.GLSL1;
const RUN_DISTANCE = 6; // metres from Kaylee when the destination is selected
const defaults: Record<ZoneId, Site> = {
  cottage: "cottage",
  downtown: "main",
  marina: "marina",
  trail: "cave",
  lookout: "lookout",
};

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 7600);
  readonly player: THREE.Group;
  readonly partner: THREE.Group;
  zone: ZoneId = "cottage";
  attract = false;
  streetView = false;
  private eyeFov = 81;
  private roomFov = 62;
  private roomBlend = 0;
  private stride = 0;
  hover: { kind: CursorKind; label: string } | null = null;
  partnerVisible = false;
  pings: { x: number; z: number; until: number; name: string }[] = [];

  private readonly rig: AvatarRig;
  private readonly partnerRig: AvatarRig;
  private zoneGroup = new THREE.Group();
  private room!: THREE.Group;
  private exterior!: THREE.Group;
  private indoor = false;
  private readonly roomTargets = new Set<Hotspot>();
  private doorCrossed = false;
  get inside() {
    return this.indoor;
  }
  private geos: THREE.BufferGeometry[] = [];
  private owned: THREE.Material[] = [];
  private hotspots: Hotspot[] = [];
  private obstacles: { x: number; z: number; r: number }[] = [];
  private hazards: Hazard[] = [];
  private readonly sites = new THREE.Group();
  private wild!: Wilds;
  private staged = "";
  private currentPad: (typeof PADS)[keyof typeof PADS] = PADS.cottage;
  private groundTargets: THREE.Object3D[] = [];
  private px = 0;
  private pz = 1;
  private face = 0;
  private lookYaw = 0.15;
  private lookPitch = 0.42;
  private dist = 7.2;
  private dest: (Point & { id?: string; run?: boolean }) | null = null;
  private route: Point[] = [];
  following = false;
  private keys = new Set<string>();
  private clock = 0;
  private readonly streetLife: StreetLife;
  private moving = false;
  private strideClock = 0;
  /** Continuous gait phase — advanced at a blended walk/run rate so transitions don't pop. */
  private stridePhase = 0;
  /** 0 idle → 1 full walk/run cycle; eased so starts and stops aren't snaps. */
  private gait = 0;
  /** 0 walk → 1 sprint; eased up from a walk and down before a stop. */
  private runBlend = 0;
  running = false;
  private time: "day" | "night" = "day";
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: number | null = null;
  private dragging = false;
  private down = { x: 0, y: 0 };
  private ray = new THREE.Raycaster();
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly ambient: THREE.AmbientLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly uvLight: THREE.PointLight;
  private readonly skyUniforms = {
    uTime: { value: 0 },
    uSun: { value: new THREE.Vector3(-1, 0.34, -0.52) },
    uNoise: { value: noiseTile() },
    uDay: { value: 1 },
  };
  private readonly tiles = new Map<string, THREE.Texture>();
  private readonly paints = new Map<string, THREE.MeshStandardMaterial>();
  private stars: THREE.Points;
  private starBright: THREE.Points;
  private snow: THREE.Points;
  private snowCelebrate = false;
  private beam: { light: THREE.SpotLight; target: THREE.Object3D; pivot: THREE.Object3D; power: number } | null = null;
  private readonly scratch = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private art: {
    cedarBark: THREE.MeshStandardMaterial;
    blazeWhite: THREE.MeshStandardMaterial;
    blazeBlue: THREE.MeshStandardMaterial;
    iron: THREE.MeshStandardMaterial;
    whitewash: THREE.MeshStandardMaterial;
    red: THREE.MeshStandardMaterial;
  } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    readonly land: Landscape,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor("#e7c49a");
    this.streetLife = new StreetLife(land);
    this.scene.add(land.group, this.sites, this.streetLife.group);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(24000, 24000, 48, 48),
      new THREE.ShaderMaterial({
        uniforms: { ...this.skyUniforms, uShore: { value: land.shore } },
        side: THREE.DoubleSide,
        vertexShader: WATER_VERT,
        fragmentShader: WATER_FRAG,
      }),
    );
    water.rotation.x = -Math.PI / 2;
    this.scene.add(water);

    this.ambient = new THREE.AmbientLight("#ffe2c2", 0.32);
    this.hemi = new THREE.HemisphereLight("#8ec4ea", "#6a8a48", 0.55);
    this.sun = new THREE.DirectionalLight("#ffb15a", 1.85);
    this.sun.position.set(20, 18, 10);
    this.sun.castShadow = true;
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00018;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.radius = 2.2;
    const shadowCam = this.sun.shadow.camera;
    shadowCam.near = 2;
    shadowCam.far = 70;
    shadowCam.left = -22;
    shadowCam.right = 22;
    shadowCam.top = 22;
    shadowCam.bottom = -22;
    shadowCam.updateProjectionMatrix();
    this.scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight("#fff1dc", 0.28);
    this.fill.position.set(-12, 8, 14);
    this.scene.add(this.ambient, this.hemi, this.sun, this.fill);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 28, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        glslVersion: GLSL1,
        uniforms: this.skyUniforms,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
      }),
    );
    sky.frustumCulled = false;
    sky.castShadow = false;
    sky.receiveShadow = false;
    this.scene.add(sky);

    this.stars = this.makeStars(380, 1.15, 0.85);
    this.starBright = this.makeStars(48, 2.4, 1);
    this.scene.add(this.stars, this.starBright);

    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(80 * 3);
    for (let i = 0; i < 80; i += 1) {
      snowPos[i * 3] = (Math.random() - 0.5) * 36;
      snowPos[i * 3 + 1] = Math.random() * 14;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    this.snow = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: "#ffffff", size: 0.05, transparent: true, opacity: 0.45, fog: false }),
    );
    this.snow.visible = false;
    this.scene.add(this.snow);

    this.rig = createAvatar();
    this.partnerRig = createAvatar();
    this.player = this.rig.group;
    this.partner = this.partnerRig.group;
    this.partner.visible = false;
    this.uvLight = new THREE.PointLight("#6d5cff", 0, 5.5, 2);
    this.uvLight.position.set(0, 1.3, 0.2);
    this.uvLight.castShadow = false;
    this.scene.add(this.uvLight);
    this.scene.add(this.player, this.partner);
    this.resize();
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  setOutfit(outfit: Outfit): void {
    applyOutfit(this.rig, outfit);
    this.sun.shadow.needsUpdate = true;
  }

  private portrait?: { key: string; image: ImageData };
  drawPortrait(canvas: HTMLCanvasElement, outfit: Outfit) {
    const key = JSON.stringify(outfit);
    const size = 112;
    if (this.portrait?.key !== key) {
      // Share the equipped character geometry, but keep the portrait's pose,
      // framing and lighting independent of the follow camera.
      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#d9c395");
      const actor = this.player.clone();
      actor.position.set(0, 0, 0);
      actor.rotation.set(0, -0.23, 0);
      const keyLight = new THREE.DirectionalLight("#ffe3bd", 3);
      keyLight.position.set(-2, 3, 4);
      scene.add(actor, keyLight, new THREE.HemisphereLight("#fff9ed", "#dbcbb4", 1.73));
      const camera = new THREE.OrthographicCamera(-0.38, 0.38, 0.38, -0.38, 0.1, 5);
      camera.position.set(0, 1.52, 2);
      const target = new THREE.WebGLRenderTarget(size, size, { samples: 2 });
      target.texture.colorSpace = THREE.SRGBColorSpace;
      const pixels = new Uint8Array(size * size * 4);
      this.renderer.setRenderTarget(target);
      this.renderer.render(scene, camera);
      this.renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      this.renderer.setRenderTarget(null);
      target.dispose();
      const image = new ImageData(size, size);
      for (let row = 0; row < size; row++)
        image.data.set(pixels.subarray(row * size * 4, (row + 1) * size * 4), (size - row - 1) * size * 4);
      this.portrait = { key, image };
    }
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.putImageData(this.portrait.image, 0, 0);
  }

  setPartnerOutfit(outfit: Outfit): void {
    applyOutfit(this.partnerRig, outfit);
  }

  setPartner(pose: { x: number; z: number; yaw: number } | null): void {
    this.partnerVisible = pose !== null;
    if (!pose) {
      this.partner.visible = false;
      return;
    }
    this.aim.set(pose.x, this.foot(pose.x, pose.z), pose.z);
    if (this.partner.position.distanceTo(this.aim) > 8) this.partner.position.copy(this.aim);
    else this.partner.position.lerp(this.aim, 0.4);
    this.partner.rotation.y = pose.yaw;
  }

  showPartner(zoneMatch: boolean): void {
    this.partner.visible =
      zoneMatch &&
      this.partnerVisible &&
      inRoom(this.partner.position.x, this.partner.position.z) === this.inside &&
      this.partner.position.distanceToSquared(this.player.position) < 250000;
  }

  setUv(on: boolean): void {
    this.uvLight.intensity = on ? 2.4 : 0;
  }

  celebrate(on: boolean): void {
    this.snowCelebrate = on;
  }

  pose(): { x: number; z: number; yaw: number } {
    return { x: this.px, z: this.pz, yaw: this.face };
  }

  place(x: number, z: number, yaw: number, restoreView = false): void {
    if (restoreView) this.lookYaw = yaw - Math.PI;
    // A save from the old floor plan can now be inside a partition or dresser.
    const local = cabinLocal(x, z);
    if (onCottageFloor(local.x, local.z) && !indoorWalk(local.x, local.z)) {
      const entry = cabinWorld(0, 2.3);
      this.relocate(entry.x, entry.z, yaw, false);
      return;
    }
    this.relocate(x, z, yaw, false);
  }

  private relocate(x: number, z: number, yaw: number, throughDoor: boolean) {
    this.px = x;
    this.pz = z;
    this.face = yaw;
    this.setRoom(inRoom(x, z));
    // Restore saves and fast-travel immediately; only doors animate the zoom.
    if (!throughDoor) this.roomBlend = Number(this.indoor);
    this.doorCrossed = throughDoor;
    this.halt();
    this.player.position.set(x, this.foot(x, z), z);
    this.player.rotation.y = yaw;
    this.updateCamera();
    this.camera.updateMatrixWorld();
  }

  zoom(delta: number): void {
    if (this.streetView) {
      this.eyeFov = THREE.MathUtils.clamp(this.eyeFov + delta * 7, 42, 97);
      return;
    }
    if (this.indoor) {
      // The ceiling and walls already constrain the boom length.
      this.roomFov = THREE.MathUtils.clamp(this.roomFov + delta * 7, 54, 96);
      return;
    }
    this.dist = Math.max(4.2, Math.min(14, this.dist + delta));
  }

  toggleView() {
    this.streetView = !this.streetView;
    this.sun.shadow.needsUpdate = true;
    this.lookPitch = this.streetView ? 0.055 : 0.21;
    this.updateCamera();
  }

  walkForward() {
    if (this.following) {
      this.halt();
      return;
    }
    this.moveTo({ x: this.px - Math.sin(this.lookYaw) * 10, z: this.pz - Math.cos(this.lookYaw) * 10 });
  }

  private moveTo({ x, z }: Point, id?: string) {
    // Latch the pace for this click, not for each successive movement step.
    const run = !this.indoor && Math.hypot(x - this.px, z - this.pz) >= RUN_DISTANCE;
    this.dest = { x, z, id, run };
  }

  follow(points: Point[]) {
    this.halt();
    // Same outdoor run latch as a click: ease walk→run across the whole route.
    const end = points[points.length - 1];
    const run = !this.indoor && !!end && Math.hypot(end.x - this.px, end.z - this.pz) >= RUN_DISTANCE;
    this.route = points.map((p) => ({ x: p.x, z: p.z, run }));
    this.dest = this.route.shift() ?? null;
    this.following = !!this.dest;
    this.lookPitch = this.streetView ? 0.055 : 0.22;
  }

  key(down: boolean, code: string): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  halt(): void {
    this.dest = null;
    this.running = this.moving = false;
    this.gait = this.runBlend = 0;
    this.following = false;
    this.route = [];
    this.keys.clear();
  }

  /** Attach hand-modelled landmarks to the survey's common frame.
   * Hotspots, colliders and visible meshes get the same rigid transform. */
  private stage(pad: (typeof PADS)[keyof typeof PADS], build: () => void) {
    this.currentPad = pad;
    const group = (this.zoneGroup = new THREE.Group());
    group.position.set(pad.x, pad.y, pad.z);
    group.rotation.y = pad.yaw;
    this.sites.add(group);
    this.wild = new Wilds(this.land.stone);
    const start = [this.hotspots.length, this.obstacles.length, this.hazards.length];
    build();
    this.wild.finish(group, this.skyUniforms.uTime);
    // A day/night switch can be followed by a tap before the next render.
    group.updateWorldMatrix(true, true);
    this.groundTargets.push(...group.children.filter((child) => child.userData.ground));
    for (const obj of [...this.hotspots.slice(start[0]), ...this.obstacles.slice(start[1]), ...this.hazards.slice(start[2])]) {
      const p = group.localToWorld(new THREE.Vector3(obj.x, 0, obj.z));
      obj.x = p.x;
      obj.z = p.z;
    }
  }

  enter(zone: ZoneId, spawn: string, state: SaveState, keep = false): void {
    this.zone = zone;
    this.time = state.time;
    if (state.time !== this.staged) {
      this.clearZone();
      this.roomTargets.clear();
      this.stage(PADS.cottage, () => {
        this.room = this.zoneGroup;
        this.buildCottage(state);
        dressCottage(this.zoneGroup, this.time === "night");
        this.hotspots.forEach((h) => this.roomTargets.add(h));
      });
      this.stage(PADS.cottage, () => {
        this.exterior = this.zoneGroup;
        cottageExterior(this.exterior, this.time === "night");
        this.flowers(24, { minX: -6, maxX: 6, minZ: -5.85, maxZ: -5.24 }, (x) => Math.abs(x - DECK.x) < DECK.halfW + 0.2);
        this.flowers(60, { minX: -6.3, maxX: 6.3, minZ: 8.4, maxZ: 9.2 }, (x) => Math.abs(x) < 1.9);
      });
      this.stage(PADS.cottage, () => {
        cottagePorches(this.zoneGroup, this.time === "night");
        // Keep the view through the front windows even when the shell is hidden.
        // Trees stay on the cottage/lawn side of Bruin only — the bay verge is open limestone.
        for (const [x, z, scale] of [
          [-32, 4, 1.2], [-12.8, 6.6, 1.13], [6.1, 9.8, 1], [-13.8, WING.rear - 5, 1],
        ]) this.maple(x, z, scale);
        this.buildGarage();
        for (let i = -100; i < 100; i++) {
          const x = i * 0.53;
          if (Math.abs(x) < 3 || Math.abs(x + 19) < 2.5) continue;
          // Keep the right-hand driveway clear of the shore hedge.
          if (x > 10.5 && x < 16) continue;
          const z = 20.65 - Math.max(0, x - 24.5) * 0.108;
          this.wild.hedge(x, this.localY(x, z), z);
        }
        for (const [key, door] of Object.entries(DOORS)) {
          const panel = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.34, 2.27, 0.38)), this.own(matte("#236854")));
          panel.position.set(door.x, 1.19, door.z);
          this.hot(panel, {
            id: `door:${key}`,
            kind: "inspect",
            label: key === "street" ? "Cottage door" : "Garden door",
            x: door.x,
            z: door.z,
          });
        }
      });
      this.setRoom(this.indoor);
      this.stage(PADS.cafe, () => {
        this.buildDowntown(state);
        dressTown(this.zoneGroup, this.time === "night");
      });
      this.stage(PADS.marina, () => this.buildMarina(state));
      this.stage(PADS.lighthouse, () => this.buildLight(state));
      this.stage(PADS.beach, () => this.buildBeach(state));
      this.stage(PADS.cave, () => this.buildTrail(state));
      this.stage(PADS.lookout, () => this.buildLookout(state));
      const harbour = new THREE.Group();
      buildHarbour(harbour, this.land.geo, this.time === "night", (x, z) => this.land.ground(x, z));
      this.sites.add(harbour);
      this.staged = state.time;
    }
    for (const hot of this.hotspots) {
      if (hot.kind !== "pickup") continue;
      hot.mesh.visible =
        !state.items.some((item) => hot.id === `pickup:${item}`) &&
        (hot.id !== "pickup:prism-lens" || (state.time === "night" && state.uvOn && state.puzzles.includes("cipher")));
    }
    this.applySky(state.time);
    if (!keep) {
      const key =
        spawn === "trailhead" || spawn === "bannister" || spawn === "beach" || spawn === "lighthouse" || spawn === "cafe"
          ? spawn
          : defaults[zone];
      this.arrive(key);
    }
    this.setUv(state.uvOn);
  }

  private arrive(key: Site) {
    // Local offsets, look azimuth, pitch and follow distance at each landing.
    const views: Partial<Record<Site, number[]>> = {
      cottage: [0, 17.5, 0, 0.11, 4.5],
      cafe: [1, 5.2, 0.22, 0.1, 5.4],
      main: [0, 0, 3.55, 0.03, 5.9],
      marina: [-2.2, 8, 0.87, 0.12, 5.9],
      lighthouse: [-7, 10, -0.5, -0.06, 7.1],
      beach: [0, 4, 0.13, 0.22, 5.2],
      cave: [0.65, -5.1, 3.09, 0.2, 4.8],
      lookout: [0.4, 1.46, 0.46, 0.28, 4.4],
      bannister: [0, 0, 0.2, 0.22, 5.2],
      trailhead: [0, 3, 3.26, 0.1, 5.4],
    };
    const [dx, dz, azimuth, pitch, distance] = views[key]!;
    const { x, z } = key === "cottage" ? CABIN : site(key);
    const yaw = Object.values(PADS).find((p) => p.key === key)?.yaw ?? 0;
    this.lookYaw = azimuth + yaw;
    this.lookPitch = this.streetView && !this.attract && key === "lookout" ? 0.23 : pitch;
    this.dist = distance;
    this.place(x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z + dz * Math.cos(yaw) - dx * Math.sin(yaw), this.lookYaw + Math.PI);
  }

  get location() {
    return { x: this.px, z: this.pz, heading: -this.lookYaw, elevation: LAKE + this.foot(this.px, this.pz) };
  }

  district(): ZoneId {
    const x = this.px,
      z = this.pz;
    if (Math.hypot(x - PADS.lookout.x, z - PADS.lookout.z) < 65) return "lookout";
    if (x > 520 && z < 350) return "trail";
    if (x < 0 && z < -335) return "trail";
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 42) return "cottage";
    if (z < 220 && x > -305) return "marina";
    return "downtown";
  }

  update(dt: number, allowMove: boolean): { hazard: Hazard | null; arrived?: string } {
    const total = Math.min(Math.max(dt, 0), 0.18);
    let left = total;
    let hazard: Hazard | null = null;
    let arrived: string | undefined;
    while (left > 0.0001) {
      const step = Math.min(0.032, left);
      left -= step;
      const slice = this.integrate(step, allowMove);
      if (slice.arrived) arrived = slice.arrived;
      if (slice.hazard) {
        hazard = slice.hazard;
        break;
      }
    }
    if (this.doorCrossed) {
      this.doorCrossed = false;
      this.renderer.domElement.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 265, easing: "ease-out" });
    }
    this.land.update(this.px, this.pz, this.skyUniforms.uTime, this.time === "day");
    if (this.streetLife.update(this.clock, { x: this.px, z: this.pz }, this.time === "night"))
      this.sun.shadow.needsUpdate = true;
    this.skyUniforms.uTime.value = this.clock;
    for (const group of this.sites.children) {
      if (group === this.exterior && this.indoor) continue;
      group.visible =
        !group.position.lengthSq() || (group.position.x - this.px) ** 2 + (group.position.z - this.pz) ** 2 < 220 ** 2;
    }
    const gy = this.foot(this.px, this.pz);
    // The rig already moves the hips and lifts the returning foot.
    this.player.position.set(this.px, gy, this.pz);
    this.player.rotation.y = this.face;
    this.uvLight.position.set(this.px, gy + 1.3, this.pz);
    animateWalk(this.rig, this.gait, this.stridePhase, this.runBlend, this.clock);
    if (this.partner.visible) animateWalk(this.partnerRig, 1, this.clock * 8 + 1, 0, this.clock);
    this.updateCamera();
    this.updateShadows();
    this.updateBeam();
    this.updateSnow(total);
    if (this.time === "night") {
      this.stars.rotation.y = this.clock * 0.004;
      this.starBright.rotation.y = this.clock * 0.004;
    }
    this.player.visible =
      (!this.streetView || this.attract) && Math.hypot(this.camera.position.x - this.px, this.camera.position.z - this.pz) > 0.55;
    this.renderer.render(this.scene, this.camera);
    this.player.visible = true;
    return { hazard, arrived };
  }

  private integrate(dt: number, allowMove: boolean): { hazard: Hazard | null; arrived?: string } {
    this.clock += dt;
    const roomTarget = Number(this.indoor);
    if (this.roomBlend !== roomTarget) {
      this.roomBlend = THREE.MathUtils.damp(this.roomBlend, roomTarget, 8, dt);
      if (Math.abs(this.roomBlend - roomTarget) < 0.001) this.roomBlend = roomTarget;
    }
    if (this.attract) this.lookYaw = 2.07 + 0.13 * Math.sin(this.clock * 0.095);
    let arrived: string | undefined;
    const startX = this.px, startZ = this.pz;
    let wantRun = 0;
    let wantMove = false;
    if (allowMove) {
      const sprint = !this.indoor && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"));
      const walk = this.indoor ? 2.6 : this.streetView ? 3.65 : 5.4;
      let mx = 0;
      let mz = 0;
      const forwardX = -Math.sin(this.lookYaw);
      const forwardZ = -Math.cos(this.lookYaw);
      const rightX = Math.cos(this.lookYaw);
      const rightZ = -Math.sin(this.lookYaw);
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) {
        mx += forwardX;
        mz += forwardZ;
      }
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) {
        mx -= forwardX;
        mz -= forwardZ;
      }
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) {
        mx -= rightX;
        mz -= rightZ;
      }
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) {
        mx += rightX;
        mz += rightZ;
      }
      if (mx !== 0 || mz !== 0) {
        this.dest = null;
        this.following = false;
        this.route.length = 0;
        wantRun = sprint ? 1 : 0;
        wantMove = true;
        const speed = THREE.MathUtils.lerp(walk, 10, this.runBlend) * dt;
        this.face = Math.atan2(mx, mz);
        this.takeSteps(mx, mz, speed);
      } else if (this.dest) {
        const dx = this.dest.x - this.px;
        const dz = this.dest.z - this.pz;
        const len = Math.hypot(dx, dz);
        // Keep side-by-side clues visible in a narrow portrait view.
        const reach = this.streetView && this.camera.aspect < 0.75 && this.dest.id?.startsWith("pickup:") ? 3.2 : 1.9;
        const stop = this.dest.id?.startsWith("door:")
          ? 0.9
          : this.dest.id
            ? reach
            : this.following && this.route.length === 0 ? 2.25 : 0.35;
        // Only ease down on the final leg — keep the run through intermediate waypoints.
        const finalLeg = this.route.length === 0;
        const settle = this.dest.run && !this.indoor && finalLeg ? 0.55 : 0;
        // settle === 0 means arrive immediately (walks + mid-route run legs).
        if (len < stop && (!settle || this.runBlend <= settle)) {
          arrived = this.dest.id;
          this.dest = this.route.shift() ?? null;
          if (!this.dest) this.following = false;
        } else if (len < stop && this.dest.run && !this.indoor && finalLeg) {
          // Coast the last metres as a walk while runBlend falls away.
          wantMove = true;
          wantRun = 0;
          this.face = Math.atan2(dx, dz);
          const top = this.following ? 8.6 : 10;
          const speed = THREE.MathUtils.lerp(walk, top, this.runBlend) * dt;
          if (len > 0.02) this.takeSteps(dx, dz, Math.min(speed, len));
        } else {
          this.face = Math.atan2(dx, dz);
          if (this.following) {
            const angle = this.face + Math.PI - this.lookYaw;
            this.lookYaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 5);
          }
          // Ramp intent with distance on the last leg; hold a full run between waypoints.
          // Ease off before the lookout ledge — run steps clip the cliff volume at 32ms.
          const nearBluff = Math.hypot(this.px - PADS.lookout.x, this.pz - PADS.lookout.z) < 32;
          wantRun =
            nearBluff
              ? 0
              : sprint || (this.dest.run && !this.indoor && !finalLeg)
                ? 1
                : !this.dest.run || this.indoor
                  ? 0
                  : THREE.MathUtils.smoothstep(len - stop, 1.2, 5.5);
          wantMove = true;
          // Follow routes cut corners less wildly than a free click-sprint.
          const top = this.following ? 8.6 : 10;
          const speed = THREE.MathUtils.lerp(walk, top, this.runBlend) * dt;
          this.takeSteps(dx, dz, Math.min(speed, len));
          if (Math.hypot(this.px - startX, this.pz - startZ) < Math.min(speed, walk * dt) * 0.015) this.halt();
        }
      }
    }
    this.moving = roomTarget === Number(this.indoor) && (this.px !== startX || this.pz !== startZ);
    wantMove = wantMove && roomTarget === Number(this.indoor);
    // Ease gait/run independently so walk→run→walk→idle reads as one continuous change.
    this.gait = THREE.MathUtils.damp(this.gait, wantMove || this.moving ? 1 : 0, wantMove ? 5.5 : 3.8, dt);
    this.runBlend = THREE.MathUtils.damp(
      this.runBlend,
      wantMove ? wantRun : 0,
      // Continuous phase absorbs cadence change; keep the style ramp smooth but responsive.
      wantRun > this.runBlend ? 2.6 : 3.4,
      dt,
    );
    if (this.gait < 0.01) this.gait = 0;
    if (this.runBlend < 0.01) this.runBlend = 0;
    this.running = this.runBlend > 0.55;
    this.strideClock += dt;
    // Advance phase at the current blended cadence — never retarget `phase = t * rate`,
    // or a walk→run crossfade jumps half a cycle and the legs hitch.
    if (this.gait > 0.001) {
      this.stridePhase += dt * THREE.MathUtils.lerp(8, 11.2, this.runBlend);
    }
    const hazard = allowMove ? this.hazardAt(this.px, this.pz) : null;
    return { hazard, arrived };
  }

  nearest(): Hotspot | null {
    let best: Hotspot | null = null;
    let bestD = 2.3;
    for (const hot of this.hotspots) {
      if (!this.available(hot)) continue;
      const d = Math.hypot(hot.x - this.px, hot.z - this.pz);
      if (d < bestD) {
        best = hot;
        bestD = d;
      }
    }
    return best;
  }

  pointerDown(event: PointerEvent): void {
    if (this.following) this.halt();
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.down = { x: event.clientX, y: event.clientY };
    this.dragging = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
    }
  }

  pointerMove(event: PointerEvent): void {
    const prev = this.pointers.get(event.pointerId);
    if (prev) this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size >= 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()];
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoom((this.pinch - dist) * 0.02);
      this.pinch = dist;
      this.dragging = true;
      return;
    }
    if (prev && (event.buttons & 1) === 1) {
      const dx = event.clientX - this.down.x;
      const dy = event.clientY - this.down.y;
      if (Math.hypot(dx, dy) > 8) this.dragging = true;
      if (this.dragging) {
        const turn = this.streetView ? 0.0048 : -0.005;
        this.lookYaw += (event.clientX - prev.x) * turn;
        this.lookPitch = Math.max(
          this.streetView ? -1.33 : -0.17,
          Math.min(1.38, this.lookPitch - (event.clientY - prev.y) * turn),
        );
        if (this.streetView) this.face = this.lookYaw + Math.PI;
      }
    }
    this.hover = this.dragging ? { kind: "look", label: "" } : this.cursorAt(event.clientX, event.clientY);
  }

  pointerUp(event: PointerEvent): { id?: string; immediate?: boolean } | null {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const moved = Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y);
    const wasDrag = this.dragging || moved > 8;
    this.dragging = false;
    if (wasDrag || this.pinch) return null;
    const hit = this.pick(event.clientX, event.clientY);
    if (!hit) return null;
    if (hit.hot) {
      const d = Math.hypot(hit.hot.x - this.px, hit.hot.z - this.pz);
      if (d < (hit.hot.id.startsWith("door:") ? 1.1 : 2.3)) {
        this.halt();
        return { id: hit.hot.id, immediate: true };
      }
      this.moveTo(hit.hot, hit.hot.id);
      return { id: hit.hot.id };
    }
    if (hit.point) this.moveTo(hit.point);
    return {};
  }

  wheel(event: WheelEvent): void {
    this.zoom(event.deltaY * 0.008);
  }

  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this.scratch.set(x, y + this.foot(x, z), z).project(this.camera);
    const canvas = this.renderer.domElement;
    return {
      x: (this.scratch.x * 0.5 + 0.5) * canvas.clientWidth,
      y: (-this.scratch.y * 0.5 + 0.5) * canvas.clientHeight,
      visible: this.scratch.z < 1,
    };
  }

  private makeStars(count: number, size: number, opacity: number): THREE.Points {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random());
      const r = 120;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r * 0.85 + 8;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: "#fff6e4",
        size,
        sizeAttenuation: true,
        transparent: true,
        opacity,
        fog: false,
        depthWrite: false,
      }),
    );
    points.visible = false;
    return points;
  }

  /** Split long run steps so collision and slopes match walk-sized probes. */
  private takeSteps(dx: number, dz: number, distance: number): void {
    const span = Math.hypot(dx, dz) || 1;
    const parts = Math.max(1, Math.ceil(distance / 0.11));
    const ux = (dx / span) * (distance / parts);
    const uz = (dz / span) * (distance / parts);
    for (let i = 0; i < parts; i++) this.step(ux, uz);
  }

  private step(dx: number, dz: number): void {
    const nx = this.px + dx;
    const nz = this.pz + dz;
    if (Math.abs(nx - CABIN.x) < 10 && Math.abs(nz - CABIN.z) < 10) {
      const p = cabinLocal(nx, nz);
      for (const key of ["street", "garden"] as const) {
        const door = DOORS[key];
        const d = (p.z - door.z) * door.side;
        if (Math.abs(p.x - door.x) < 0.66 && (this.indoor ? d > -0.42 : d < 0.42) && Math.abs(d) < 0.55) {
          this.crossDoor(key);
          return;
        }
      }
    }
    if (this.free(nx, nz)) {
      this.px = nx;
      this.pz = nz;
      return;
    }
    if (this.free(nx, this.pz)) this.px = nx;
    else if (this.free(this.px, nz)) this.pz = nz;
  }

  private free(x: number, z: number): boolean {
    if (x < LIMITS.minX || x > LIMITS.maxX || z < LIMITS.minZ || z > LIMITS.maxZ) return false;
    if (this.indoor || Math.hypot(x - CABIN.x, z - CABIN.z) < LOT_RADIUS) {
      const p = cabinLocal(x, z);
      if (this.indoor) {
        if (!indoorWalk(p.x, p.z)) return false;
      } else if (inCottageShell(p.x, p.z) || atGrill(p.x, p.z)) {
        return false;
      }
    }
    const floor = this.foot(x, z);
    const rise = floor - this.foot(this.px, this.pz);
    if (floor < 0.08 || rise > Math.max(0.12, Math.hypot(x - this.px, z - this.pz) * 1.45) || rise < -0.85) return false;
    return !this.land.insideBuilding(x, z) && !this.obstacles.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.38) ** 2);
  }

  private available(h: Hotspot) {
    if (!h.mesh.visible) return false;
    if (h.mesh.userData.onRack) {
      // Don't offer a pickup through the bedroom divider or from the hall.
      const p = cabinLocal(this.px, this.pz);
      return this.indoor && p.x > 7.95 && p.z > WING.center;
    }
    if (h.id.startsWith("door:")) {
      if (this.indoor) return true;
      const local = cabinLocal(this.px, this.pz);
      return h.id === "door:street" ? local.z > 4.7 : local.z < -4.7;
    }
    return this.roomTargets.has(h) === this.indoor;
  }

  private setRoom(inside: boolean) {
    this.indoor = inside;
    // Furniture and window frames are visible from the yard as well. Only
    // indoor movement, picking and interactions depend on crossing the door.
    this.room.visible = true;
    this.exterior.visible = !inside;
    this.sun.shadow.needsUpdate = true;
  }

  crossDoor(key: Door) {
    const door = DOORS[key],
      entering = !this.indoor;
    const direction = entering ? -door.side : door.side;
    const clearance = this.streetView ? 1.35 : key === "street" ? (entering ? 2.65 : 3.25) : 2.15;
    const p = cabinWorld(door.x, door.z + direction * clearance);
    // Keep the remainder of a guided walk if it passes through the street door.
    const onward = this.following ? this.route : [];
    this.lookYaw = CABIN.yaw + (direction > 0 ? Math.PI : 0) + (entering ? (key === "street" ? -0.32 : 0.54) : 0);
    this.lookPitch = this.streetView ? 0.12 : entering ? 0.33 : 0.21;
    this.relocate(p.x, p.z, this.lookYaw + Math.PI, true);
    if (onward.length) this.follow(onward);
  }

  private hazardAt(x: number, z: number): Hazard | null {
    const ledge = PADS.lookout;
    const across = (x - ledge.x) * Math.cos(ledge.yaw) - (z - ledge.z) * Math.sin(ledge.yaw);
    const depth = (x - ledge.x) * Math.sin(ledge.yaw) + (z - ledge.z) * Math.cos(ledge.yaw);
    if (across > -1.8 && across < 4.4 && depth < 0.8 && depth > -2) return { kind: "cliff", x, z, r: 1 };
    return this.hazards.find((h) => (h.x - x) ** 2 + (h.z - z) ** 2 < h.r * h.r) ?? null;
  }

  private updateCamera(): void {
    const cos = Math.cos(this.lookPitch);
    const gy = this.foot(this.px, this.pz);
    const cam = this.camera.position;
    const eye = this.streetView && !this.attract;
    const portrait = this.camera.aspect < 0.75;
    let fov: number;
    if (eye) {
      fov = this.eyeFov * (1 - 0.17 * this.roomBlend);
      this.stride += ((this.moving ? Math.sin(this.strideClock * 9) * 0.019 : 0) - this.stride) * 0.32;
      cam.set(this.px, gy + 1.62 + this.stride, this.pz);
      this.camera.rotation.set(-this.lookPitch, this.lookYaw, 0, "YXZ");
    } else {
      // Slightly off-centre follow framing leaves doors and clues ahead visible.
      const shoulder = portrait ? 0.32 : 0.58;
      const aimY = gy + THREE.MathUtils.lerp(1.29, 1.12, this.roomBlend);
      const distance = THREE.MathUtils.lerp(this.dist, 2.55, this.roomBlend);
      this.aim.set(this.px, aimY, this.pz);
      cam.set(
        this.px + Math.sin(this.lookYaw) * distance * cos + Math.cos(this.lookYaw) * shoulder,
        aimY + Math.sin(this.lookPitch) * distance,
        this.pz + Math.cos(this.lookYaw) * distance * cos - Math.sin(this.lookYaw) * shoulder,
      );
      cam.y = Math.max(cam.y, this.foot(cam.x, cam.z) + 0.85);
      // A follow camera must stop at the first wall, from either side.
      if (this.indoor || Math.hypot(this.px - CABIN.x, this.pz - CABIN.z) < LOT_RADIUS + distance + shoulder) {
        for (let i = 1; i <= 64; i++) {
          const t = i / 64;
          const p = cabinLocal(this.px + (cam.x - this.px) * t, this.pz + (cam.z - this.pz) * t);
          const blocked = this.indoor
            ? !insideWalls(p.x, p.z, 0.16) || (cam.y - aimY) * t > 1.35
            : inCottageShell(p.x, p.z);
          if (blocked) {
            cam.lerp(this.aim, 1 - (i - 1) / 64);
            break;
          }
        }
      }
      const depth = (cam.x - this.px) * Math.sin(this.lookYaw) + (cam.z - this.pz) * Math.cos(this.lookYaw);
      this.camera.rotation.set(-Math.atan2(cam.y - aimY, Math.max(0.01, depth)), this.lookYaw, 0, "YXZ");
      // The porch wall limits how far the camera can pull back on exit.
      // Widen the lens until there is room to return to the outdoor distance.
      const clearance = Math.hypot(cam.x - this.px, cam.y - aimY, cam.z - this.pz);
      const wide = (portrait ? 73 : 64) + 20 * (1 - THREE.MathUtils.smoothstep(clearance, 1.8, 4.2));
      fov = THREE.MathUtils.lerp(wide, this.roomFov + (portrait ? 6 : 0), this.roomBlend);
    }
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.stars.position.copy(cam);
    this.starBright.position.copy(cam);
    this.snow.position.set(this.px, gy, this.pz);
  }

  private updateShadows(): void {
    const { x, y, z } = this.player.position;
    // A first-person turn doesn't move the sun or any shadow casters.
    if (
      !this.sun.shadow.needsUpdate &&
      !this.partner.visible &&
      this.sun.target.position.distanceToSquared(this.player.position) < (this.streetView ? 0.25 : 0.0001)
    )
      return;
    this.sun.shadow.needsUpdate = true;
    this.sun.position.set(x, y, z).addScaledVector(this.skyUniforms.uSun.value, 26);
    this.sun.target.position.set(x, y, z);
    this.sun.target.updateMatrixWorld();
  }

  private updateBeam(): void {
    if (!this.beam) return;
    const angle = this.clock * 0.46;
    const night = this.time === "night";
    this.beam.pivot.rotation.y = angle;
    this.beam.pivot.visible = night;
    this.beam.target.position.set(
      this.beam.pivot.position.x + Math.sin(angle) * 16,
      2.2,
      this.beam.pivot.position.z + Math.cos(angle) * 16,
    );
    this.beam.light.intensity = night ? this.beam.power : 0;
  }

  private updateSnow(dt: number): void {
    const show = !this.indoor && (this.time === "night" || this.snowCelebrate);
    this.snow.visible = show;
    if (!show) return;
    const mat = this.snow.material as THREE.PointsMaterial;
    mat.opacity = this.snowCelebrate ? 0.85 : 0.28;
    mat.size = this.snowCelebrate ? 0.08 : 0.04;
    const attr = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i += 1) {
      let y = attr.getY(i) - dt * (this.snowCelebrate ? 1.4 : 0.35);
      if (y < 0) y = 12;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  }

  private applySky(time: "day" | "night"): void {
    this.sun.shadow.needsUpdate = true;
    this.time = time;
    const day = time === "day";
    this.skyUniforms.uDay.value = day ? 1 : 0;
    this.scene.fog = new THREE.FogExp2(day ? "#c4d6d8" : "#24344e", day ? 0.00049 : 0.00103);
    this.renderer.setClearColor(day ? "#6eadd8" : "#10182c");
    this.renderer.toneMappingExposure = day ? 1.12 : 1.04;
    this.ambient.color.set(day ? "#ffe6c8" : "#b7c6ea");
    this.ambient.intensity = day ? 0.5 : 0.48;
    this.hemi.color.set(day ? "#b7d4ef" : "#8aa0cc");
    this.hemi.groundColor.set(day ? "#6f9348" : "#3c4a3e");
    this.hemi.intensity = day ? 1.23 : 0.52;
    this.sun.color.set(day ? "#ffe1ad" : "#a9cafe");
    this.sun.intensity = day ? 3.25 : 0.87;
    this.fill.color.set(day ? "#fff3dc" : "#a8bce0");
    this.fill.intensity = day ? 0.75 : 0.48;
    this.fill.position.set(12, 8, 8);
    this.stars.visible = !day;
    this.starBright.visible = !day;
  }

  private clearZone(): void {
    const materials = new Set(this.owned);
    const geometries = new Set(this.geos);
    this.sites.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments)) return;
      geometries.add(obj.geometry);
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m);
    });
    geometries.forEach((g) => g.dispose());
    for (const cached of this.paints.values()) materials.delete(cached);
    materials.forEach((m) => m.dispose());
    this.sites.clear();
    this.geos = [];
    this.owned = [];
    this.hotspots = [];
    this.groundTargets = [];
    this.obstacles = [];
    this.hazards = [];
    this.beam = null;
  }

  private foot(x: number, z: number) {
    return this.land.foot(x, z);
  }
  private localY(x: number, z: number) {
    const p = this.currentPad,
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return this.land.ground(p.x + x * c + z * s, p.z + z * c - x * s) - p.y;
  }

  private g<T extends THREE.BufferGeometry>(geo: T): T {
    this.geos.push(geo);
    return geo;
  }

  private own(material: THREE.Material): THREE.Material {
    this.owned.push(material);
    return material;
  }

  private add(mesh: THREE.Object3D): void {
    this.zoneGroup.add(mesh);
  }

  private bootArt(): NonNullable<World["art"]> {
    if (this.art) return this.art;
    this.art = {
      cedarBark: matte("#ffffff", TEX.cedarBark(), { roughness: 0.92 }),
      blazeWhite: matte("#f7f4ee", undefined, { roughness: 0.45, emissive: "#fff8e8", emissiveIntensity: 0.18 }),
      blazeBlue: matte("#1d4e89", undefined, { roughness: 0.45, emissive: "#163e6e", emissiveIntensity: 0.12 }),
      iron: matte("#3e4650", undefined, { roughness: 0.45, metalness: 0.35 }),
      whitewash: matte("#f4f1ea", undefined, { roughness: 0.72 }),
      red: matte("#9c2f2b", undefined, { roughness: 0.55 }),
    };
    return this.art;
  }

  private paint(
    key: string,
    texture: THREE.Texture | undefined,
    rx: number,
    ry: number,
    color = "#ffffff",
    extra?: Partial<THREE.MeshStandardMaterialParameters>,
  ): THREE.MeshStandardMaterial {
    const id = `${key}|${color}|${rx}|${ry}|${extra?.roughness ?? ""}|${extra?.emissiveIntensity ?? ""}`;
    const cached = this.paints.get(id);
    if (cached) return cached;
    let map: THREE.Texture | undefined;
    if (texture) {
      const tileId = `${key}:${rx}:${ry}`;
      map = this.tiles.get(tileId);
      if (!map) {
        map = texture.clone();
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(rx, ry);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        map.needsUpdate = true;
        this.tiles.set(tileId, map);
      }
    }
    const material = matte(color, map, extra);
    this.paints.set(id, material);
    return material;
  }

  private solid(
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    block = false,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, h, d)), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = h > 0.35;
    mesh.receiveShadow = true;
    this.add(mesh);
    if (block) this.blockBox(x, z, w, d);
    return mesh;
  }

  private blockBox(x: number, z: number, w: number, d: number): void {
    const long = Math.max(w, d);
    const thick = Math.min(w, d) * 0.5 + 0.2;
    const count = Math.max(1, Math.ceil(long / 1.5));
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const ox = w >= d ? x - w / 2 + t * w : x;
      const oz = d > w ? z - d / 2 + t * d : z;
      this.obstacles.push({ x: ox, z: oz, r: thick });
    }
  }

  private hot(mesh: THREE.Object3D, hot: Omit<Hotspot, "mesh">, attach = true): void {
    const full: Hotspot = { ...hot, mesh };
    mesh.userData.hot = full;
    this.hotspots.push(full);
    if (attach) this.add(mesh);
  }

  private post(label: string, id: string, kind: Hotspot["kind"], x: number, z: number, dir: Hotspot["dir"]): void {
    const art = this.bootArt();
    const gy = this.localY(x, z);
    const board = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.95, 0.42, 0.08)),
      this.paint("plank", TEX.plank(), 1, 1, "#f4ead4"),
    );
    board.position.set(x, gy + 1.5, z);
    board.castShadow = true;
    const face = new THREE.Mesh(
      this.g(new THREE.PlaneGeometry(0.86, 0.32)),
      this.own(new THREE.MeshBasicMaterial({ map: TEX.sign(label) })),
    );
    const reverse = this.currentPad === PADS.cave;
    face.rotation.y = reverse ? Math.PI : 0;
    face.position.set(x, gy + 1.5, z + (reverse ? -0.05 : 0.05));
    const pole = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 6)), art.cedarBark);
    pole.position.set(x, gy + 0.75, z);
    pole.castShadow = true;
    this.add(pole);
    this.add(face);
    this.hot(board, { id, kind, label, x, z, dir });
  }

  private maple(x: number, z: number, scale: number) {
    const pad = this.currentPad, c = Math.cos(pad.yaw), s = Math.sin(pad.yaw);
    const east = pad.x + x * c + z * s, south = pad.z + z * c - x * s;
    if (this.land.onRoad(east, south) || this.land.insideBuilding(east, south) || inRoom(east, south)) return;
    this.wild.maple(x, this.localY(x, z), z, scale);
  }

  private tree(x: number, z: number, cedar = false, blaze?: "white" | "blue", scale = 1) {
    const pad = this.currentPad,
      c = Math.cos(pad.yaw),
      s = Math.sin(pad.yaw);
    if (this.land.onRoad(pad.x + x * c + z * s, pad.z + z * c - x * s)) return;
    const y = this.localY(x, z);
    this.wild.tree(x, y, z, scale, cedar);
    if (blaze) {
      this.blazeMark(x, y + 1.48, z + 0.22 * scale, blaze);
      this.blazeMark(x, y + 1.48, z - 0.22 * scale, blaze);
    }
  }

  private blazeMark(x: number, y: number, z: number, blaze: "white" | "blue"): void {
    const art = this.bootArt();
    const mark = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.2, 0.34, 0.04)),
      blaze === "white" ? art.blazeWhite : art.blazeBlue,
    );
    mark.position.set(x, y, z);
    mark.castShadow = false;
    this.add(mark);
  }

  private tufts(count: number, area: Bounds, avoid: (x: number, z: number) => boolean = () => false) {
    this.wild.meadow(count, [area.minX, area.maxX, area.minZ, area.maxZ], (x, z) => this.localY(x, z), avoid);
  }

  private flowers(count: number, area: Bounds, avoid: (x: number, z: number) => boolean = () => false): void {
    const geo = this.g(new THREE.PlaneGeometry(0.28, 0.42));
    const mat = this.own(
      new THREE.MeshStandardMaterial({
        map: TEX.flower(),
        color: "#ffffff",
        side: THREE.DoubleSide,
        alphaTest: 0.3,
        roughness: 0.7,
      }),
    );
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    let n = 0;
    let seed = 17;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const x = area.minX + rnd() * (area.maxX - area.minX);
      const z = area.minZ + rnd() * (area.maxZ - area.minZ);
      if (avoid(x, z)) continue;
      const s = 0.7 + rnd() * 0.6;
      dummy.position.set(x, this.localY(x, z) + 0.2 * s, z);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      dummy.scale.set(s, s, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      color.set(rnd() > 0.45 ? "#fff6d0" : "#f2f4ee");
      mesh.setColorAt(n, color);
      n += 1;
    }
    if (n === 0) return;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.add(mesh);
  }

  private pebbles(count: number, area: Bounds, avoid: (x: number, z: number) => boolean = () => false): void {
    const geo = this.g(new THREE.DodecahedronGeometry(0.16, 0));
    const mat = this.paint("pebble", TEX.stone(), 1, 1, "#d9d3c4");
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    let n = 0;
    let seed = 41;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const x = area.minX + rnd() * (area.maxX - area.minX);
      const z = area.minZ + rnd() * (area.maxZ - area.minZ);
      if (avoid(x, z)) continue;
      dummy.position.set(x, this.localY(x, z) + 0.05, z);
      dummy.scale.set(0.7 + rnd() * 1.1, 0.4 + rnd() * 0.45, 0.7 + rnd() * 1.1);
      dummy.rotation.y = rnd() * 3;
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      n += 1;
    }
    if (n === 0) return;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    this.add(mesh);
  }

  private deck(x: number, z: number, length: number, width: number, axis: "x" | "z"): void {
    const plank = 0.32;
    const count = Math.max(1, Math.round(length / plank));
    const tones = ["#e6d3b4", "#c4a27a", "#a8845c"];
    for (let i = 0; i < count; i += 1) {
      const along = (i - (count - 1) / 2) * plank;
      const w = axis === "x" ? plank * 0.9 : width;
      const d = axis === "z" ? plank * 0.9 : width;
      const mesh = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(w, 0.08, d)),
        this.paint(`deck${i % 3}`, TEX.plank(), 1, 1, tones[i % 3] ?? "#c4a27a"),
      );
      mesh.position.set(axis === "x" ? x + along : x, 0.06, axis === "z" ? z + along : z);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.add(mesh);
    }
  }

  private strata(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    block = false,
    tones: [string, string] = ["#e4ddd0", "#c9c2b2"],
  ): void {
    const layers = Math.max(3, Math.round(h / 0.85));
    const lh = h / layers;
    for (let i = 0; i < layers; i += 1) {
      const jut = i % 2 === 0 ? 0.18 : -0.04;
      const mesh = new THREE.Mesh(
        this.g(new THREE.BoxGeometry(w - (i % 3) * 0.35, lh * 0.94, d + jut)),
        this.paint(`strata${tones[0]}-${i % 4}`, TEX.stone(), Math.max(1, w / 3), 1, i % 2 ? tones[0] : tones[1]),
      );
      mesh.position.set(x, y - h / 2 + lh * (i + 0.5), z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.add(mesh);
    }
    if (block) this.blockBox(x, z, w, d);
  }

  private lampPost(x: number, z: number): void {
    const art = this.bootArt();
    const pole = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.045, 0.06, 2.2, 6)), art.iron);
    pole.position.set(x, 1.1, z);
    pole.castShadow = true;
    const night = this.time === "night";
    const head = new THREE.Mesh(
      this.g(new THREE.SphereGeometry(0.14, 10, 8)),
      this.own(matte("#ffe7c2", undefined, { emissive: "#ffb15a", emissiveIntensity: night ? 1.5 : 0.18, roughness: 0.35 })),
    );
    head.position.set(x, 2.25, z);
    this.add(pole);
    this.add(head);
    if (night) {
      const light = new THREE.PointLight("#ffc58a", 1.15, 8, 2);
      light.position.set(x, 2.15, z);
      light.castShadow = false;
      this.add(light);
    }
  }

  private beamAt(x: number, z: number, power: number, baseY = 0): void {
    const light = new THREE.SpotLight("#fff4d0", 0, 38, Math.PI / 9, 0.55, 1);
    light.position.set(x, baseY + 6.0, z);
    light.castShadow = false;
    const target = new THREE.Object3D();
    target.position.set(x + 8, 1, z);
    light.target = target;
    const pivot = new THREE.Group();
    pivot.position.set(x, baseY + 6.0, z);
    pivot.visible = false;
    const cone = new THREE.Mesh(
      this.g(new THREE.ConeGeometry(4.2, 28, 16, 1, true)),
      this.own(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          glslVersion: GLSL1,
          uniforms: { uColor: { value: new THREE.Color("#ffe6b0") } },
          vertexShader:
            "varying vec3 vN; varying vec3 vW; varying float vAlong; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vAlong = position.y; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
          fragmentShader:
            "varying vec3 vN; varying vec3 vW; varying float vAlong; uniform vec3 uColor; void main(){ vec3 viewDir = normalize(cameraPosition - vW); float rim = pow(1.0 - abs(dot(normalize(vN), viewDir)), 1.35); float along = clamp((vAlong + 14.0) / 28.0, 0.0, 1.0); float alpha = mix(0.22, 0.62, rim) * (1.0 - along * 0.85); if (alpha < 0.04) discard; gl_FragColor = vec4(uColor, alpha); }",
        }),
      ),
    );
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = 13;
    pivot.add(cone);
    this.add(light);
    this.add(target);
    this.add(pivot);
    this.beam = { light, target, pivot, power };
  }

  private pickup(id: string, label: string, x: number, y: number, z: number, color: string): void {
    const mesh = new THREE.Mesh(
      this.g(new THREE.OctahedronGeometry(0.22)),
      this.own(matte(color, undefined, { emissive: color, emissiveIntensity: 0.45 })),
    );
    mesh.position.set(x, y + this.localY(x, z), z);
    mesh.castShadow = true;
    this.hot(mesh, { id, kind: "pickup", label, x, z });
  }

  private person(id: string, label: string, x: number, z: number, shirt: string, hair = "#3a2416"): void {
    const group = createLocal(id, shirt, hair);
    group.position.set(x, this.localY(x, z), z);
    // Give fingers one continuous target across the gaps in the silhouette.
    const target = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(0.34, 1.18, 3, 8)), this.own(new THREE.MeshBasicMaterial()));
    target.visible = false; // Raycaster still tests this mesh.
    target.position.y = 0.94;
    group.add(target);
    this.hot(group, { id, kind: "npc", label, x, z });
  }

  private signBoard(label: string, x: number, y: number, z: number): void {
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.5, 0.48, 0.08)), this.paint("signwood", TEX.wood(), 1, 1));
    board.position.set(x, y, z);
    board.castShadow = true;
    const face = new THREE.Mesh(
      this.g(new THREE.PlaneGeometry(2.35, 0.38)),
      this.own(new THREE.MeshBasicMaterial({ map: TEX.sign(label) })),
    );
    face.position.set(x, y, z + 0.05);
    this.add(board);
    this.add(face);
  }

  private buildGarage(): void {
    const { x, garageZ: z, garageHalfW: w, garageHalfD: d } = DRIVE;
    const front = z + d;
    const base = this.localY(x, front);
    const siding = this.paint("garage", TEX.plaster(), 2, 2, "#d8d6ce");
    const roof = matte("#4e5358");
    const trim = this.paint("gtrim", TEX.wood(), 1, 1, "#5c4030");
    this.solid(2 * w, 3.1, 2 * d, siding, x, base + 0.95, z);
    this.solid(2 * w + 0.5, 0.16, 2 * d + 0.5, roof, x, base + 2.56, z);
    this.solid(3.1, 2.35, 0.12, trim, x, base + 0.975, front);
    for (const side of [-1, 1]) this.solid(0.18, 2.35, 0.14, trim, x + side * 1.55, base + 0.975, front);
    this.solid(3.2, 0.14, 0.14, trim, x, base + 2.15, front);
  }

  private buildCottage(state: SaveState): void {
    const plaster = this.paint("plaster", TEX.plaster(), 2, 2);
    const wood = this.paint("trim", TEX.wood(), 2, 1);
    const tile = this.paint("tile", TEX.stone(), 2, 2, "#d9d2c4");
    const floorMat = this.paint("floor", TEX.wood(), 5, 4);
    const addFloor = (w: number, d: number, x: number, z: number, mat = floorMat) => {
      const floor = new THREE.Mesh(this.g(new THREE.PlaneGeometry(w, d)), mat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(x, 0.02, z);
      floor.receiveShadow = true;
      floor.userData.ground = true;
      this.add(floor);
    };
    // The wings meet the original floor edge-to-edge. Only the bath is tiled.
    addFloor(12.5, 9.6, 0, 0);
    addFloor(5.15, WING.depth, 8.825, WING.center);
    addFloor(1.7, WING.depth, -7.1, WING.center);
    addFloor(3.45, WING.front - WING.bathFront, -9.675, (WING.front + WING.bathFront) / 2);
    addFloor(3.45, WING.bathFront - WING.bathBack, -9.675, (WING.bathFront + WING.bathBack) / 2, tile);
    addFloor(3.45, WING.bathBack - WING.rear, -9.675, (WING.bathBack + WING.rear) / 2);
    this.solid(5.3, 2.8, 0.28, plaster, -3.6, 1.35, -4.7);
    this.solid(5.0, 2.7, 0.28, plaster, 3.6, 1.35, -4.7);
    this.solid(2.2, 0.85, 0.28, plaster, 0.1, 0.42, -4.7);
    this.solid(2.2, 0.5, 0.28, plaster, 0.1, 2.45, -4.7);
    this.solid(12.4, 0.18, 0.12, wood, 0, 0.1, -4.52);
    this.solid(2.4, 2.2, 0.16, wood, -4.6, 1.1, -4.52);
    const rug = COTTAGE_PROPS.find((prop) => prop.kind === "rug");
    if (rug) this.solid(3.2, 0.04, 2.2, matte("#8f3d3a"), rug.x, 0.04, rug.z);
    this.solid(1.4, 0.72, 0.7, wood, -3.6, 0.4, -3, true);
    this.solid(0.7, 0.04, 0.45, matte("#efe6d4"), -3.5, 0.78, -2.7);
    this.strata(0.2, 0.7, -4.15, 2.3, 1.35, 0.55, true);
    this.solid(0.7, 0.45, 0.18, matte("#2a211c"), 0.2, 0.4, -3.95);
    const fire = new THREE.Mesh(
      this.g(new THREE.SphereGeometry(0.16, 8, 6)),
      this.own(matte("#ff9a4a", undefined, { emissive: "#ff7a2a", emissiveIntensity: this.time === "night" ? 1.4 : 0.7 })),
    );
    fire.position.set(0.2, 0.38, -3.9);
    this.add(fire);
    const hearth = new THREE.PointLight("#ff9a4a", this.time === "night" ? 1.5 : 0.45, 7, 2);
    hearth.position.set(0.2, 1.1, -3.4);
    hearth.castShadow = false;
    this.add(hearth);
    this.solid(0.46, 0.5, 0.46, wood, -1.5, 0.28, 0.4);
    const glass = this.own(
      new THREE.MeshStandardMaterial({ color: "#b7e4ee", transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.05 }),
    );
    this.solid(1.7, 1.15, 0.05, glass, 0.1, 1.65, -4.52);
    this.solid(1.9, 0.08, 0.08, wood, 0.1, 2.26, -4.5);
    this.solid(1.9, 0.08, 0.08, wood, 0.1, 1.05, -4.5);
    this.solid(0.08, 1.2, 0.08, wood, -0.75, 1.65, -4.5);
    this.solid(0.08, 1.2, 0.08, wood, 0.95, 1.65, -4.5);
    const clock = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.28, 0.32, 0.12)), matte("#e8d7b0"));
    clock.position.set(0.85, 1.55, -3.85);
    clock.castShadow = true;
    this.hot(clock, { id: "clock", kind: "clock", label: "Vintage alarm clock", x: 0.85, z: -2.5 });
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.15, 0.85, 0.06)), matte("#a36b3c"));
    board.position.set(-4.55, 1.7, -4.5);
    this.hot(board, { id: "inspect:corkboard", kind: "inspect", label: "Corkboard", x: -4.2, z: -3.15 });
    const windowHot = new THREE.Mesh(
      this.g(new THREE.PlaneGeometry(1.2, 0.8)),
      this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })),
    );
    windowHot.position.set(2.8, 1.6, 4.55);
    windowHot.rotation.y = Math.PI;
    this.hot(windowHot, { id: "inspect:window", kind: "inspect", label: "Bay window", x: 2.8, z: 3.1 });
    const hearthHot = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.7, 0.5, 0.08)),
      this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })),
    );
    hearthHot.position.set(-0.7, 0.7, -3.7);
    this.hot(hearthHot, { id: "inspect:hearth", kind: "inspect", label: "Stone hearth", x: -0.7, z: -2.7 });
    const blotter = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.42, 0.02, 0.3)), matte("#efe6d4"));
    blotter.position.set(-3.2, 0.82, -2.75);
    this.hot(blotter, { id: "inspect:blotter", kind: "inspect", label: "Blotter", x: -2.6, z: -2.15 });
    const collectible = (id: ItemId, label: string, x: number, y: number, z: number) => {
      if (state.items.includes(id)) return;
      const model = cottageItem(id);
      model.position.set(x, y, z);
      const pick = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.42, 0.39, 0.34)), this.own(new THREE.MeshBasicMaterial()));
      pick.visible = false;
      model.add(pick);
      this.hot(model, { id: `pickup:${id}`, kind: "pickup", label, x, z });
    };
    collectible("glasses", "Tortoiseshell glasses", -3.12, 0.86, -2.97);
    collectible("flannel", "Plaid flannel", -1.42, 0.64, 0.58);
    collectible("cottage-key", "Cottage key", 1.5, 1.065, 0.22);
    collectible("bucket-hat", "Explorer bucket hat", 1.88, 0.87, 1.15);
    collectible("uv-flashlight", "Trail pack", 1.25, 1.046, 1.4);
    const display: Record<RackItem, [offset: number, height: number]> = {
      "sunset-shirt": [-0.65, RACK.rail], "sailor-top": [-0.2, RACK.rail],
      "cargo-pants": [0.25, RACK.rail], "plum-cords": [0.67, RACK.rail],
      sneakers: [-0.44, RACK.bottom], "rain-boots": [0.44, RACK.bottom],
      "ball-cap": [-0.44, RACK.top], sunhat: [0.43, RACK.top],
    };
    for (const id of RACK_ITEMS) {
      if (state.items.includes(id)) continue;
      const [offset, y] = display[id];
      const model = rackItem(id);
      const x = RACK.x + offset, z = RACK.z;
      model.position.set(x, y, z);
      model.userData.onRack = true;
      const hanging = y === RACK.rail;
      const pick = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.4, hanging ? 0.7 : 0.26, 0.19)), this.own(new THREE.MeshBasicMaterial()));
      pick.position.y = hanging ? -0.51 : 0.13;
      pick.visible = false;
      model.add(pick);
      this.hot(model, { id: `pickup:${id}`, kind: "pickup", label: ITEM_META[id].name, x, z });
    }
  }

  private buildDowntown(state: SaveState): void {
    // A single fictional shopfront, fitted to an actual Main Street wall.
    this.solid(4.6, 2.8, 0.14, this.paint("shop", TEX.plaster(), 2, 2, "#f3d7c2"), 0, 1.4, -0.06);
    this.signBoard("Café & Bakery", 0, 2.35, 0.05);
    const frame = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.55, 0.7, 0.05)), this.own(matte("#5c3a22")));
    frame.position.set(-1.15, 1.55, 0.08);
    this.hot(frame, { id: "inspect:cafe-frame", kind: "inspect", label: "Hargreave photograph", x: -1.15, z: 1.2 });
    this.person("npc:nora", "Nora Bellamy", 0, 1.35, "#b5524a", "#6a3418");
    if (!state.items.includes("trench")) this.pickup("pickup:trench", "Detective trench", -2.2, 0.9, 1.1, "#c4a574");
  }

  private buildMarina(state: SaveState): void {
    this.deck(0, 1.15, 14, 2.8, "x");
    this.person("npc:hugh", "Captain Hugh MacLeod", -4.5, 3.1, "#1f4d6a", "#d8d2c8");
    const wreck = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 7)),
      this.paint("wreck", TEX.wood(), 1, 1, "#4a3828"),
    );
    wreck.position.set(-2.4, 0.4, 2.55);
    wreck.rotation.z = 0.4;
    wreck.castShadow = true;
    this.hot(wreck, { id: "inspect:wreck", kind: "inspect", label: "Merry Widow piling", x: -2.4, z: 2.55 });
    if (!state.items.includes("slicker")) this.pickup("pickup:slicker", "Rain slicker", -8.5, 1, 4.2, "#e1b000");
    if (state.time === "night") this.person("npc:priya", "Dr. Priya Nair", -9, 3, "#24345c", "#1a120e");
    else this.post("Bayside Astronomy", "inspect:priya-sign", "inspect", -9, 3, "e");
    this.lampPost(-9, 2.4);
  }

  private buildBeach(state: SaveState) {
    if (state.time === "day") this.person("npc:owen", "Owen Redpath", 0, 0, "#3d6b45", "#4a3424");
    else this.post("Owen's board", "inspect:owen-sign", "inspect", 0, 0, "n");
    this.solid(2, 0.14, 0.54, this.paint("seat", TEX.wood(), 1, 1), -2, 0.49, 0);
    for (const x of [-2.8, -1.2]) this.solid(0.14, 0.45, 0.38, this.bootArt().iron, x, 0.24, 0);
    for (let i = 0; i < 6; i++) this.maple(-3.9 - i * 2.6, 1 - i * 6.2, 1.04 + (i % 3) * 0.13);
    this.maple(4, 2, 0.95);
    this.pebbles(85, { minX: -5, maxX: 6, minZ: -5, maxZ: 3 });
  }

  private buildLight(state: SaveState) {
    this.beamAt(0, 0, 45);
    this.obstacles.push({ x: 0, z: 0, r: 1.6 });
    if (!state.items.includes("phone-charm")) this.pickup("pickup:phone-charm", "Lighthouse charm", -3, 0.84, 1, "#e4c56a");
    const lamp = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.32, 0.24, 8)), this.bootArt().whitewash);
    lamp.position.set(0, 0.3, 2.3);
    this.hot(lamp, { id: "inspect:lamp-plaque", kind: "inspect", label: "Under the lamp", x: 0, z: 2.3 });
    if (!state.items.includes("prism-lens") && state.time === "night") {
      this.pickup("pickup:prism-lens", "Prism lens", 0.25, 0.73, 2.45, "#d9f6ff");
    }
  }

  private buildTrail(state: SaveState) {
    // The side trail runs along the foot of the dolostone face, across
    // Isthmus Bay from the much longer hike to the east-side lookout.
    for (const side of [-1, 1]) {
      this.maple(side * 6.8, -5.8, 1.12);
      for (let i = 0; i < 4; i++) this.wild.rock(side * (2.7 + i * 1.4), -0.7, 2.1 + i * 0.36, 2, 4.6 - i * 0.44, 2.6, true);
      this.tree(side * 3.2, -2.5, false, side === 1 ? "white" : "blue", 1.5);
      this.tree(side * 4.9, -4.2, true, undefined, 1.1);
    }
    this.wild.rock(0, 2.35, 2.4, 3.7, 2.7, 3.1, true);
    const dark = new THREE.Mesh(this.g(new THREE.SphereGeometry(1, 12, 8)), this.own(matte("#100f0e")));
    dark.position.set(0, 0.6, 2.3);
    dark.scale.set(2.15, 2.25, 1.45);
    this.hot(dark, { id: "inspect:cave-mouth", kind: "inspect", label: "Williams Cave", x: 0, z: 0.8 });
    this.wild.rock(-0.2, -0.4, 0, 1.35, 0.8, 0.8, false);
    this.obstacles.push({ x: 0, z: 2.3, r: 1.25 });
    this.sink(-4, -0.9);
    this.sink(4, 0);
    this.post("Sinkhole", "inspect:sink-sign", "inspect", -3.7, -0.2, "n");
    this.post("Blaze board", "puzzle:blaze", "puzzle", 2.3, -0.65, "s");
    this.post("Chart margin", "inspect:blaze-margin", "inspect", -2.4, -0.95, "w");
    if (!state.items.includes("brass-compass"))
      this.pickup("pickup:brass-compass", "Brass compass", -0.65, 0.7, -0.22, "#d4b15a");
    if (!state.items.includes("torn-chart")) this.pickup("pickup:torn-chart", "Torn chart", 0.42, 0.7, -0.22, "#efe6d4");
    if (!state.items.includes("beanie")) this.pickup("pickup:beanie", "Wool beanie", 2.2, 0.6, -2.6, "#6e2f3a");
    this.tufts(530, { minX: -6, maxX: 6, minZ: -6, maxZ: 1 }, (x, z) => Math.abs(x) < 1.5 || z > -0.6);
    this.pebbles(64, { minX: -5, maxX: 5, minZ: -6, maxZ: 1 });
  }

  private sink(x: number, z: number): void {
    const gy = this.localY(x, z) + 0.04;
    const pit = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.9, 18)), this.own(matte("#1a1612")));
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(x, gy, z);
    this.add(pit);
    const lip = new THREE.Mesh(
      this.g(new THREE.RingGeometry(0.85, 1.15, 18)),
      this.paint("liplimestone", TEX.stone(), 1, 1, "#b7b1a4"),
    );
    lip.rotation.x = -Math.PI / 2;
    lip.position.set(x, gy + 0.01, z);
    this.add(lip);
    this.hazards.push({ kind: "sinkhole", x, z, r: 0.75 });
  }

  private buildLookout(state: SaveState): void {
    const night = state.time === "night";
    for (const [x, z, s] of [
      [-8, 5.5, 1.55],
      [11.2, 4.8, 1.35],
      [-6, 8, 1.3],
    ])
      this.tree(x, z, true, undefined, s);
    this.tufts(520, { minX: -10, maxX: 10, minZ: 1, maxZ: 9 }, (x, z) => Math.abs(x) < 3.4 && z < 7);
    this.pebbles(86, { minX: -7, maxX: 8, minZ: 1, maxZ: 9 });
    for (let i = -5; i <= 5; i++) {
      const x = i * 1.95;
      this.wild.rock(x, -4.6, 0.32, 1.7, 4.5 + Math.sin(i * 5) * 0.12, 1.6, Math.abs(i) > 3);
    }
    // Backing dolostone outcrop behind the alcove (kept behind z=2.0 so it frames rather than hides the vault).
    this.wild.rock(7.6, -0.6, 0.65, 2.4, 3.5, 1.25, true);
    this.wild.rock(9.6, -0.6, 1.5, 1.3, 2.3, 1.1, true);

    // Carved stone alcove surround facing slightly toward the lookout center.
    const alcove = new THREE.Group();
    alcove.position.set(7.2, 0, 2.25);
    alcove.rotation.y = -0.35;
    const stoneMat = this.paint("alcovestone", TEX.stone(), 1, 1, "#cfc8b8");
    const brassMat = this.own(
      matte("#d8b86a", undefined, {
        metalness: 0.55,
        roughness: 0.32,
        emissive: "#d8b86a",
        emissiveIntensity: night ? 0.35 : 0.08,
      }),
    );
    const step = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.1, 0.14, 0.9)), stoneMat);
    step.position.set(0, 0.07, 0.32);
    step.receiveShadow = true;
    alcove.add(step);
    const recess = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.18, 1.55, 0.32)), this.own(matte("#241f1a")));
    recess.position.set(0, 0.92, 0.05);
    alcove.add(recess);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.38, 1.85, 0.58)), stoneMat);
      pillar.position.set(side * 0.78, 0.98, 0.18);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      alcove.add(pillar);
    }
    const lintel = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.15, 0.36, 0.68)), stoneMat);
    lintel.position.set(0, 2.02, 0.22);
    lintel.castShadow = true;
    alcove.add(lintel);
    // Warm brass lantern above the lintel so the alcove reads clearly from across the lookout.
    const lanternCap = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 8)), brassMat);
    lanternCap.position.set(0, 2.38, 0.52);
    alcove.add(lanternCap);
    const lanternGlow = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 8)),
      this.own(
        matte("#ffe6a8", undefined, {
          emissive: "#ffcf70",
          emissiveIntensity: night ? 1.35 : 0.45,
          roughness: 0.2,
        }),
      ),
    );
    lanternGlow.position.set(0, 2.22, 0.52);
    alcove.add(lanternGlow);
    if (night) {
      const lamp = new THREE.PointLight("#ffcf78", 2.2, 7.5, 1.6);
      lamp.position.set(0, 2.15, 0.78);
      alcove.add(lamp);
    }

    // Brass-framed Lens Vault door with three concentric ring dials.
    const door = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(0.96, 1.36, 0.12)),
      this.paint("vaultdoor", TEX.wood(), 1, 1, "#8a6a3a"),
    );
    door.position.set(0, 0.84, 0.26);
    door.castShadow = true;
    for (const [r, tube] of [
      [0.34, 0.025],
      [0.24, 0.022],
      [0.14, 0.02],
    ]) {
      const ring = new THREE.Mesh(this.g(new THREE.TorusGeometry(r, tube, 8, 24)), brassMat);
      ring.position.set(0, 0.08, 0.07);
      door.add(ring);
    }
    const socket = new THREE.Mesh(
      this.g(new THREE.OctahedronGeometry(0.08, 0)),
      this.own(
        matte("#bfeaff", undefined, {
          emissive: "#8ad8ff",
          emissiveIntensity: night ? 0.9 : 0.2,
          roughness: 0.15,
        }),
      ),
    );
    socket.position.set(0, 0.08, 0.09);
    door.add(socket);
    alcove.add(door);

    // Alcove seam plaque mounted clearly on the left stone pillar.
    const seam = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.32, 0.44, 0.06)), this.own(matte("#efe6d4")));
    seam.position.set(-0.78, 1.15, 0.49);
    alcove.add(seam);
    this.add(alcove);
    this.hot(door, { id: "puzzle:vault", kind: "puzzle", label: "Lens vault", x: 7.1, z: 2.65 }, false);
    this.hot(seam, { id: "inspect:alcove", kind: "inspect", label: "Alcove seam", x: 6.35, z: 2.6 }, false);

    // Stepping stones leading from the star plate toward the alcove.
    for (const [sx, sz, sr] of [
      [2.8, 3.15, 0.34],
      [3.7, 3.12, 0.32],
      [4.6, 3.05, 0.35],
      [5.5, 2.95, 0.33],
      [6.35, 2.85, 0.36],
    ]) {
      const slab = new THREE.Mesh(this.g(new THREE.CylinderGeometry(sr, sr * 1.08, 0.07, 7)), stoneMat);
      slab.position.set(sx, 0.035, sz);
      slab.receiveShadow = true;
      this.add(slab);
    }
    const plaquePost = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 6)), this.bootArt().cedarBark);
    plaquePost.position.set(-3.4, 0.55, 5.4);
    plaquePost.castShadow = true;
    const plaque = new THREE.Mesh(
      this.g(new THREE.BoxGeometry(1.15, 0.5, 0.06)),
      this.paint("plaque", TEX.wood(), 1, 1, "#f4ead4"),
    );
    plaque.position.set(-3.4, 1.2, 5.4);
    plaque.castShadow = true;
    this.add(plaquePost);
    this.hot(plaque, { id: "inspect:view-plaque", kind: "inspect", label: "Lookout plaque", x: -3.4, z: 5.4 });
    const starBase = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.28, 0.34, 0.7, 6)),
      this.paint("starbase", TEX.stone(), 1, 1, "#d9d3c4"),
    );
    starBase.position.set(1.6, 0.35, 3.1);
    const star = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16)),
      this.own(
        matte("#d9c27a", undefined, {
          metalness: 0.45,
          roughness: 0.35,
          emissive: "#d9c27a",
          emissiveIntensity: state.time === "night" ? 0.45 : 0.05,
        }),
      ),
    );
    star.rotation.x = Math.PI / 2;
    star.position.set(1.6, 0.78, 3.1);
    this.add(starBase);
    this.hot(star, { id: "inspect:star-plate", kind: "inspect", label: "Star plate", x: 1.6, z: 3.1 });
    const drop = new THREE.Mesh(
      this.g(new THREE.PlaneGeometry(14, 8)),
      this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })),
    );
    drop.rotation.x = -Math.PI / 2;
    drop.position.set(1.2, 0.02, -3.2);
    drop.userData.ground = true;
    this.add(drop);
  }

  private cursorAt(clientX: number, clientY: number): { kind: CursorKind; label: string } {
    const hit = this.pick(clientX, clientY);
    if (hit?.hot) {
      if (hit.hot.id.startsWith("door:"))
        return {
          kind: "walk",
          label: this.indoor ? (hit.hot.id === "door:garden" ? "Step into the garden" : "Exit to Bruin Street") : "Enter cottage",
        };
      if (hit.hot.kind === "npc") return { kind: "talk", label: hit.hot.label };
      if (hit.hot.kind === "pickup") return { kind: "hand", label: hit.hot.label };
      return { kind: "inspect", label: hit.hot.label };
    }
    if (hit?.point) return { kind: "walk", label: "Walk" };
    return { kind: "look", label: "" };
  }

  private pick(clientX: number, clientY: number): { hot?: Hotspot; point?: THREE.Vector3 } | null {
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    this.ray.far = 55;
    const meshes = this.hotspots
      .filter((h) => this.available(h) && (h.x - this.px) ** 2 + (h.z - this.pz) ** 2 < 40 ** 2)
      .map((h) => h.mesh);
    const hits = this.ray.intersectObjects(meshes, true);
    if (hits[0]) {
      let node: THREE.Object3D | null = hits[0].object;
      while (node && !node.userData.hot) node = node.parent;
      if (node?.userData.hot) return { hot: node.userData.hot as Hotspot };
    }
    const ghit = this.ray.intersectObjects(
      this.groundTargets.filter((t) => t.parent?.visible && (this.indoor || t.parent !== this.room)),
      false,
    )[0];
    const point = ghit?.point ?? (this.indoor ? null : this.land.pick(this.ray.ray));
    if (point) return { point };
    return null;
  }
}
