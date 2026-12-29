import * as THREE from "three";
import { animateWalk, type AvatarRig } from "../chapter-2/src/game/avatar";
import { SKY_FRAG, SKY_VERT, noiseTile } from "../chapter-2/src/game/atmosphere";
import { TEX } from "../chapter-2/src/game/textures";
import type { Point } from "./routes";
import { Population } from "./ambient/population";
import { populate } from "./ambient/routes";
export type Hotspot = {
  id: string;
  kind: "inspect" | "pickup" | "npc" | "puzzle" | "clock";
  label: string;
  x: number;
  z: number;
  dir?: "n" | "e" | "s" | "w";
  mesh: THREE.Object3D;
};

type Hazard<K> = {
  kind: K;
  x: number;
  z: number;
  r: number;
};

export type CursorKind = "walk" | "look" | "inspect" | "hand" | "talk" | "n" | "e" | "s" | "w";

const GLSL1 = THREE.GLSL1;
const RUN_DISTANCE = 6; // metres from Kaylee when the destination is selected
type Stage<State> = {
  group: THREE.Group;
  hotspots: Hotspot[];
  reflection?: AvatarRig;
  sync(state: State): void;
  setUv?(on: boolean): void;
  animate(time: number, x: number, z: number): void;
};
interface Surface {
  group: THREE.Group;
  floor: THREE.Object3D;
  free(x: number, z: number): boolean;
  foot(x: number, z: number): number;
  blocked(x: number, z: number, camera: boolean): boolean;
  geo: { route(start: Point, end: Point): Point[] };
}
export function worldClass<
  ZoneId extends string,
  Outfit,
  SaveState extends { time: "day" | "night"; uvOn: boolean },
  Landscape extends Surface,
  Kind extends string,
>(options: {
  chapter: 2 | 3 | 4 | 5 | 6;
  geo: {
    TRAILS: [Point, Point][];
    TRAIL_NAMES: string[];
    LANDINGS: Record<ZoneId, Point & { yaw: number }>;
    inTown?(x: number, z: number): boolean;
    inRoom(x: number, z: number): boolean;
    roomZone(x: number, z: number): ZoneId | undefined;
  };
  start: ZoneId;
  districts: readonly ZoneId[];
  season: "winter" | "autumn" | "summer";
  hazard: Kind;
  danger(x: number, z: number): boolean;
  build(land: Landscape): Stage<SaveState>;
  createAvatar(): AvatarRig;
  applyOutfit(rig: AvatarRig, outfit: Outfit): void;
  hasGear(state: SaveState): boolean;
  ride?: {
    speed: number;
    animate(rig: AvatarRig, riding: boolean, clock: number): void;
  };
  liftView?(camera: THREE.PerspectiveCamera, x: number, y: number, z: number): void;
  sound(x: number, z: number): string;
  approach?(id: string): number;
  accessible?(room: ZoneId | undefined, h: Hotspot, x: number, z: number): boolean;
  title(camera: THREE.PerspectiveCamera, clock: number, narrow: boolean): number;
}) {
  const {
    geo: { LANDINGS, inRoom, roomZone },
    createAvatar,
    applyOutfit,
    danger,
  } = options;
  const autumn = options.season !== "winter";
  const summer = options.season === "summer";
  return class World {
    readonly renderer: THREE.WebGLRenderer;
    readonly scene = new THREE.Scene();
    private readonly population: Population;
    readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 7600);
    readonly player: THREE.Group;
    readonly partner: THREE.Group;
    zone: ZoneId = options.start;
    attract = false;
    streetView = false;
    private eyeFov = 81;
    private roomFov = 68;
    private roomBlend = 0;
    private stride = 0;
    hover: { kind: CursorKind; label: string } | null = null;
    partnerVisible = false;
    pings: { x: number; z: number; until: number; name: string }[] = [];

    private readonly rig: AvatarRig;
    private readonly partnerRig: AvatarRig;
    private readonly camp: Stage<SaveState>;
    private indoor = false;
    get inside() {
      return this.indoor;
    }
    get soundZone() {
      return this.indoor ? "hall" : options.sound(this.px, this.pz);
    }
    private get hotspots() {
      return this.camp.hotspots;
    }
    private px = 0;
    private pz = 1;
    private face = 0;
    private lookYaw = 0.15;
    private lookPitch = 0.42;
    private dist = 7.2;
    private dest: (Point & { id?: string; run?: boolean; yaw?: number }) | null = null;
    private route: Point[] = [];
    following = false;
    private keys = new Set<string>();
    private clock = 0;
    private moving = false;
    private strideClock = 0;
    /** Continuous gait phase — advanced at a blended walk/run rate so transitions don't pop. */
    private stridePhase = 0;
    /** 0 idle → 1 full walk/run cycle; eased so starts and stops aren't snaps. */
    private gait = 0;
    /** 0 walk → 1 sprint; eased up from a walk and down before a stop. */
    private runBlend = 0;
    private hasGear = false;
    private glidePitch = 0;
    private partnerPitch = 0;
    private lift?: { from: number; to: number; elapsed: number };
    get liftHeight() {
      if (!this.lift) return undefined;
      const { from, to, elapsed } = this.lift;
      return THREE.MathUtils.lerp(from, to, THREE.MathUtils.smootherstep(elapsed, 0, 4));
    }
    get gliding() {
      return this.glidePitch > 0;
    }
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
      uSun: { value: new THREE.Vector3(-0.55, 0.65, 0.52).normalize() },
      uNoise: { value: noiseTile() },
      uDay: { value: 1 },
    };
    private stars: THREE.Points;
    private starBright: THREE.Points;
    private motes: THREE.Points;
    private motesCelebrate = false;
    private readonly scratch = new THREE.Vector3();
    private readonly aim = new THREE.Vector3();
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
      this.camp = options.build(land);
      this.population = new Population(
        options.chapter,
        land,
        (x, z) => inRoom(x, z) || danger(x, z),
        this.camp.hotspots,
      );
      populate(this.population, options.chapter, options.geo);
      this.scene.add(land.group, this.camp.group, this.population.cast.group);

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

      const motesGeo = new THREE.BufferGeometry();
      const count = autumn ? 330 : 2400;
      const motesPos = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        motesPos[i * 3] = (Math.random() - 0.5) * 36;
        motesPos[i * 3 + 1] = Math.random() * 14;
        motesPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
      }
      motesGeo.setAttribute("position", new THREE.BufferAttribute(motesPos, 3));
      this.motes = new THREE.Points(
        motesGeo,
        new THREE.PointsMaterial({
          color: autumn ? "#ffbc42" : "#ffffff",
          map: TEX.glow(),
          size: autumn ? 0.24 : 0.14,
          depthWrite: false,
          transparent: true,
          opacity: autumn ? 0.8 : 0.45,
          fog: false,
        }),
      );
      this.motes.visible = false;
      this.scene.add(this.motes);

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
      if (this.camp.reflection) applyOutfit(this.camp.reflection, outfit);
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
      const distance = Math.hypot(pose.x - this.partner.position.x, pose.z - this.partner.position.z);
      this.partnerPitch =
        this.hasGear && distance > 0.04 && distance < 8 && !inRoom(pose.x, pose.z)
          ? options.ride
            ? 1
            : this.downhill(this.partner.position.x, this.partner.position.z, pose.x, pose.z)
          : 0;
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
      this.camp.setUv?.(on);
    }

    celebrate(on: boolean): void {
      this.motesCelebrate = on;
    }

    pose(): { x: number; z: number; yaw: number } {
      return { x: this.px, z: this.pz, yaw: this.face };
    }

    place(x: number, z: number, yaw: number, restoreView = false): void {
      this.lift = undefined;
      if (restoreView) this.lookYaw = yaw - Math.PI;
      this.px = x;
      this.pz = z;
      this.face = yaw;
      this.indoor = inRoom(x, z);
      this.roomBlend = Number(this.indoor);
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
      // Latch long hikes even if they begin indoors; the room still caps speed.
      const end = points[points.length - 1];
      const run = !!end && Math.hypot(end.x - this.px, end.z - this.pz) >= RUN_DISTANCE;
      this.route = points.map((p) => ({ ...p, run }));
      this.dest = this.route.shift() ?? null;
      this.following = !!this.dest;
      this.lookPitch = this.streetView ? 0.055 : 0.22;
    }

    get guidedRoute() {
      return this.following && this.dest ? [this.dest, ...this.route] : undefined;
    }

    key(down: boolean, code: string): void {
      if (down) this.keys.add(code);
      else this.keys.delete(code);
    }

    halt(): void {
      this.dest = null;
      this.running = this.moving = false;
      this.gait = this.runBlend = 0;
      this.glidePitch = 0;
      this.following = false;
      this.route = [];
      this.keys.clear();
    }

    enter(zone: ZoneId, _spawn: string, state: SaveState, keep = false): void {
      this.zone = zone;
      this.hasGear = options.hasGear(state);
      this.applySky(state.time);
      this.camp.sync(state);
      this.setUv(state.uvOn);
      if (!keep) {
        const { x, z, yaw } = LANDINGS[zone];
        this.lookYaw = yaw;
        this.lookPitch = 0.18;
        this.dist = 5;
        this.place(x, z, yaw + Math.PI);
      }
    }

    get location() {
      return {
        x: this.px,
        z: this.pz,
        heading: -this.lookYaw,
        elevation: this.liftHeight ?? this.foot(this.px, this.pz),
      };
    }

    district(): ZoneId {
      const { x, z } = this.location;
      const interior = roomZone(x, z);
      if (interior) return interior;
      for (const key of options.districts) {
        const p = LANDINGS[key];
        if (Math.hypot(x - p.x, z - p.z) < (autumn ? 18 : 8)) return key;
      }
      return this.zone;
    }

    update(dt: number, allowMove: boolean): { hazard: Hazard<Kind> | null; arrived?: string } {
      const total = Math.min(Math.max(dt, 0), 0.18);
      let left = total;
      let hazard: Hazard<Kind> | null = null;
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
      this.indoor = inRoom(this.px, this.pz);
      this.skyUniforms.uTime.value = this.clock;
      this.camp.animate(this.clock, this.px, this.pz);
      const gy = this.foot(this.px, this.pz);
      // The rig already moves the hips and lifts the returning foot.
      this.player.position.set(this.px, gy, this.pz);
      this.player.rotation.y = this.face;
      this.uvLight.position.set(this.px, gy + 1.3, this.pz);
      animateWalk(this.rig, this.gait, this.stridePhase, this.runBlend, this.clock, options.ride ? 0 : this.glidePitch);
      options.ride?.animate(this.rig, this.gliding, this.clock);
      if (this.partner.visible) {
        animateWalk(this.partnerRig, 1, this.clock * 8 + 1, 0, this.clock, options.ride ? 0 : this.partnerPitch);
        options.ride?.animate(this.partnerRig, this.partnerPitch > 0, this.clock);
      }
      this.updateCamera();
      const focus = this.attract ? this.camera.position : this.player.position;
      this.population.update(this.clock, focus.x, focus.z, this.time === "night", this.camera.position);
      if (this.population.cast.refreshShadows(this.clock)) this.sun.shadow.needsUpdate = true;
      this.updateShadows();
      this.updateMotes(total);
      if (this.time === "night") {
        this.stars.rotation.y = this.clock * 0.004;
        this.starBright.rotation.y = this.clock * 0.004;
      }
      this.player.visible =
        !this.lift &&
        (!this.streetView || this.attract) &&
        Math.hypot(this.camera.position.x - this.px, this.camera.position.z - this.pz) > 0.55;
      this.renderer.render(this.scene, this.camera);
      this.player.visible = true;
      return { hazard, arrived };
    }

    private integrate(dt: number, allowMove: boolean): { hazard: Hazard<Kind> | null; arrived?: string } {
      this.clock += dt;
      if (this.lift) {
        if (allowMove) this.lift.elapsed += dt;
        if (this.lift.elapsed >= 4) this.lift = undefined;
        return { hazard: null };
      }
      const roomTarget = Number(this.indoor);
      if (this.roomBlend !== roomTarget) {
        this.roomBlend = THREE.MathUtils.damp(this.roomBlend, roomTarget, 8, dt);
        if (Math.abs(this.roomBlend - roomTarget) < 0.001) this.roomBlend = roomTarget;
      }

      let arrived: string | undefined;
      const startX = this.px,
        startZ = this.pz;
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
          this.face = Math.atan2(mx, mz);
          this.travel(mx, mz, THREE.MathUtils.lerp(walk, 10, this.runBlend), dt);
        } else if (this.dest) {
          const dx = this.dest.x - this.px;
          const dz = this.dest.z - this.pz;
          const len = Math.hypot(dx, dz);
          // Keep side-by-side clues visible in a narrow portrait view.
          const reach = this.streetView && this.camera.aspect < 0.75 && this.dest.id?.startsWith("pickup:") ? 3.2 : 1.9;
          const stop = this.dest.id ? reach : 0.26;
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
            if (len > 0.02) this.travel(dx, dz, THREE.MathUtils.lerp(walk, top, this.runBlend), dt, len);
          } else {
            this.face = Math.atan2(dx, dz);
            if (this.following) {
              // Approach a landmark looking at the door or field station, even
              // when the last stretch of trail runs sideways past it.
              const bearing = finalLeg && this.dest.yaw !== undefined && len < 6 ? this.dest.yaw : this.face + Math.PI;
              const angle = bearing - this.lookYaw;
              this.lookYaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 5);
            }
            // Ramp intent with distance on the last leg; hold a full run between waypoints.
            wantRun =
              sprint || (this.dest.run && !this.indoor && !finalLeg)
                ? 1
                : !this.dest.run || this.indoor
                  ? 0
                  : THREE.MathUtils.smoothstep(len - stop, 1.2, 5.5);
            wantMove = true;
            // Speed up long trail runs, easing back down at the village and destination.
            const top = this.following
              ? 8.6 +
                6 *
                  (options.geo.inTown
                    ? Number(!options.geo.inTown(this.px, this.pz))
                    : THREE.MathUtils.smoothstep(Math.hypot(this.px, this.pz), 60, 110)) *
                  THREE.MathUtils.smoothstep(this.route.length, 1, 4)
              : 10;
            this.travel(dx, dz, THREE.MathUtils.lerp(walk, top, this.runBlend), dt, len);
            if (Math.hypot(this.px - startX, this.pz - startZ) < walk * dt * 0.015) this.halt();
          }
        }
      }
      if (options.liftView && allowMove) {
        const from = this.foot(startX, startZ);
        const to = this.foot(this.px, this.pz);
        if (Math.abs(to - from) > 100) {
          this.lift = { from, to, elapsed: 0 };
          this.glidePitch = 0;
        }
      }
      this.indoor = inRoom(this.px, this.pz);
      this.moving = roomTarget === Number(this.indoor) && (this.px !== startX || this.pz !== startZ);
      if (this.indoor || (!this.moving && !this.following)) this.glidePitch = 0;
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

    // A desk, counter or wall is often underneath the hotspot. Approach the
    // visible side, and require the same room and reach as a manual interaction.
    approach(id: string): { target: Hotspot; path: Point[] } | null {
      const target = this.hotspots.find((hot) => hot.id === id && hot.mesh.visible);
      if (!target) return null;
      if (this.withinReach(target)) return { target, path: [] };
      const bearing = options.approach?.(id) ?? 0;
      for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
        const angle = bearing + (step * Math.PI) / 6;
        const x = target.x + Math.sin(angle) * 1.62;
        const z = target.z + Math.cos(angle) * 1.62;
        if (!this.available(target, x, z) || !this.free(x, z) || danger(x, z)) continue;
        const path = this.land.geo.route(this.pose(), { x, z });
        if (path.length) return { target, path };
      }
      return null;
    }

    withinReach(target: Hotspot) {
      return this.available(target) && Math.hypot(target.x - this.px, target.z - this.pz) < 2.3;
    }

    faceTarget(target: Point, dt: number) {
      this.face = Math.atan2(target.x - this.px, target.z - this.pz);
      const angle = this.face + Math.PI - this.lookYaw;
      this.lookYaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 7);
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
        if (d < 2.3) {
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

    private downhill(x: number, z: number, toX: number, toZ: number) {
      const drop = this.foot(x, z) - this.foot(toX, toZ);
      return drop > 0.0001 ? Math.min(0.8, Math.atan2(drop, Math.hypot(toX - x, toZ - z))) : 0;
    }

    // Keyboard, free clicks and guided routes use the same terrain probe and
    // collision steps. Never spend the extra glide distance past the next turn.
    private travel(dx: number, dz: number, speed: number, dt: number, limit = Infinity) {
      const x = this.px,
        z = this.pz;
      // Wheels work on level streets too, including map walks and Auto-test.
      if (options.ride && this.hasGear && !this.indoor) {
        this.takeSteps(dx, dz, Math.min(options.ride.speed * dt, limit));
        this.glidePitch = Number(this.px !== x || this.pz !== z);
        return;
      }
      const probe = Math.min(0.65, limit) / Math.hypot(dx, dz);
      const slope = this.hasGear && !this.indoor ? this.downhill(x, z, x + dx * probe, z + dz * probe) : 0;
      const pace = slope ? 18 + 6 * THREE.MathUtils.smoothstep(slope, 0, 0.42) : speed;
      this.takeSteps(dx, dz, Math.min(pace * dt, limit));
      this.glidePitch = slope && this.downhill(x, z, this.px, this.pz) ? slope : 0;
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
      if (this.free(nx, nz)) {
        this.px = nx;
        this.pz = nz;
        return;
      }
      if (this.free(nx, this.pz)) this.px = nx;
      else if (this.free(this.px, nz)) this.pz = nz;
    }

    private free(x: number, z: number): boolean {
      return this.land.free(x, z);
    }

    private hazardAt(x: number, z: number): Hazard<Kind> | null {
      return danger(x, z) ? { kind: options.hazard, x, z, r: 4 } : null;
    }

    private available(h: Hotspot, x = this.px, z = this.pz) {
      if (this.lift || !h.mesh.visible) return false;
      const room = roomZone(h.x, h.z);
      if (room !== roomZone(x, z)) return false;
      return options.accessible?.(room, h, x, z) ?? true;
    }

    private foot(x: number, z: number) {
      return this.land.foot(x, z);
    }

    private updateCamera(): void {
      const cos = Math.cos(this.lookPitch);
      const gy = this.foot(this.px, this.pz);
      const cam = this.camera.position;
      const eye = this.streetView && !this.attract;
      const portrait = this.camera.aspect < 0.9;
      let fov: number;
      if (this.attract) {
        const narrow = this.renderer.domElement.clientWidth <= 800;
        fov = options.title(this.camera, this.clock, narrow);
      } else if (this.lift && options.liftView) {
        options.liftView(this.camera, this.px, this.liftHeight!, this.pz);
        fov = 72;
      } else if (eye) {
        fov = this.eyeFov * (1 - 0.17 * this.roomBlend);
        this.stride += ((this.moving ? Math.sin(this.strideClock * 9) * 0.019 : 0) - this.stride) * 0.32;
        cam.set(this.px, gy + 1.62 + this.stride, this.pz);
        this.camera.rotation.set(-this.lookPitch, this.lookYaw, 0, "YXZ");
      } else {
        // Slightly off-centre follow framing leaves doors and clues ahead visible.
        const shoulder = portrait ? 0.32 : 0.58;
        const aimY = gy + THREE.MathUtils.lerp(1.29, 1.12, this.roomBlend);
        const distance = THREE.MathUtils.lerp(this.dist, 3.65, this.roomBlend);
        this.aim.set(this.px, aimY, this.pz);
        cam.set(
          this.px + Math.sin(this.lookYaw) * distance * cos + Math.cos(this.lookYaw) * shoulder,
          aimY + Math.sin(this.lookPitch) * distance,
          this.pz + Math.cos(this.lookYaw) * distance * cos - Math.sin(this.lookYaw) * shoulder,
        );
        const behind = this.foot(cam.x, cam.z);
        if (behind < gy + 4) cam.y = Math.max(cam.y, behind + 0.85);
        // A follow camera must stop at the first wall, from either side.
        for (let i = 1; i <= 64; i++) {
          const t = i / 64;
          const x = this.px + (cam.x - this.px) * t,
            z = this.pz + (cam.z - this.pz) * t;
          if (this.land.blocked(x, z, true) || (inRoom(x, z) && aimY + (cam.y - aimY) * t > this.foot(x, z) + 3.54)) {
            cam.lerp(this.aim, 1 - (i - 1) / 64);
            break;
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
      this.motes.position.set(
        this.attract ? -4 : this.px,
        this.attract && !autumn ? 2 : gy,
        this.attract ? 27 : this.pz,
      );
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

    private updateMotes(dt: number): void {
      if (summer && !this.motesCelebrate) {
        this.motes.visible = false;
        return;
      }
      const blizzard = !autumn && this.time === "night";
      const attr = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
      this.motes.geometry.setDrawRange(
        0,
        blizzard || this.motesCelebrate || this.attract ? attr.count : autumn ? 160 : 1100,
      );
      for (let i = 0; i < attr.count; i++) {
        const x = attr.getX(i) + dt * (blizzard ? 5 + 2 * Math.sin(this.clock) : 0.38);
        const y =
          attr.getY(i) -
          dt * (autumn ? 0.32 + Math.cos(i + this.clock) * 0.52 : blizzard ? 3.6 : 0.95) * (1 + (i % 5) * 0.12);
        attr.setXYZ(i, x > 18 ? x - 36 : x, y < 0 ? y + 14 : y, attr.getZ(i));
      }
      attr.needsUpdate = true;
      this.motes.visible = this.attract || !this.indoor;
    }

    private applySky(time: "day" | "night"): void {
      this.sun.shadow.needsUpdate = true;
      this.time = time;
      const day = time === "day";
      this.skyUniforms.uDay.value = day ? 1 : 0;
      this.scene.fog = new THREE.FogExp2(
        day ? (summer ? "#c1dbe5" : autumn ? "#f6dcae" : "#c4d6d8") : "#24344e",
        summer ? (day ? 0.00068 : 0.002) : day ? 0.001 : this.attract ? 0.006 : 0.018,
      );
      this.renderer.setClearColor(day ? "#6eadd8" : "#10182c");
      this.renderer.toneMappingExposure = day ? 1.12 : 1.04;
      this.ambient.color.set(day ? "#ffe6c8" : "#b7c6ea");
      this.ambient.intensity = day ? 0.5 : 0.48;
      this.hemi.color.set(day ? "#b7d4ef" : "#8aa0cc");
      this.hemi.groundColor.set(day ? (summer ? "#d2c5ab" : autumn ? "#ebc281" : "#c8d9ee") : "#515979");
      this.hemi.intensity = day ? 1.23 : 0.52;
      this.sun.color.set(day ? "#ffe1ad" : "#a9cafe");
      this.sun.intensity = day ? 2.5 : 0.87;
      this.fill.color.set(day ? "#fff3dc" : "#a8bce0");
      this.fill.intensity = day ? 0.75 : 0.48;
      this.fill.position.set(12, 8, 8);
      this.stars.visible = !day;
      this.starBright.visible = !day;
    }

    private cursorAt(clientX: number, clientY: number): { kind: CursorKind; label: string } {
      const hit = this.pick(clientX, clientY);
      if (hit?.hot) {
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
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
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
      const point = this.ray.intersectObject(this.land.floor, this.land.floor.children.length > 0)[0]?.point;
      if (point) return { point };
      return null;
    }
  };
}
