import * as THREE from "three";
import type { Outfit, ZoneId } from "../../shared/protocol";
import { animateWalk, applyOutfit, createAvatar, type AvatarRig } from "./avatar";
import { COTTAGE_PROPS } from "./cottageLayout";
import { TEX, matte } from "./textures";
import type { SaveState } from "./state";

export type Hotspot = {
  id: string;
  kind: "inspect" | "pickup" | "npc" | "exit" | "puzzle" | "clock";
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
  box?: { minX: number; maxX: number; minZ: number; maxZ: number };
};

export type ExitVol = { zone: ZoneId; spawn: string; x: number; z: number; r: number };

export type CursorKind = "walk" | "look" | "inspect" | "hand" | "talk" | "n" | "e" | "s" | "w";

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
type Spawn = { x: number; z: number; yaw: number };

const GLSL1 = THREE.GLSL1;

const WATER_VERT = `
uniform float uTime;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
void main() {
  vec3 p = position;
  float w1 = sin(p.x * 0.23 + uTime * 0.85) * 0.07;
  float w2 = cos(p.y * 0.19 + uTime * 0.65) * 0.05;
  float w3 = sin((p.x + p.y) * 0.11 + uTime * 1.15) * 0.035;
  vH = w1 + w2 + w3;
  p.z += vH;
  float dx = cos(p.x * 0.23 + uTime * 0.85) * 0.016 + cos((p.x + p.y) * 0.11 + uTime * 1.15) * 0.004;
  float dy = -sin(p.y * 0.19 + uTime * 0.65) * 0.01 + cos((p.x + p.y) * 0.11 + uTime * 1.15) * 0.004;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vN = normalize(mat3(modelMatrix) * vec3(-dx, -dy, 1.0));
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const WATER_FRAG = `
uniform float uNight;
uniform float uKind;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
void main() {
  vec3 bayDeep = mix(vec3(0.015, 0.20, 0.26), vec3(0.012, 0.05, 0.10), uNight);
  vec3 bayShallow = mix(vec3(0.28, 0.74, 0.52), vec3(0.06, 0.20, 0.28), uNight);
  vec3 cliffDeep = mix(vec3(0.02, 0.12, 0.28), vec3(0.01, 0.035, 0.09), uNight);
  vec3 cliffShallow = mix(vec3(0.16, 0.42, 0.62), vec3(0.04, 0.10, 0.20), uNight);
  vec3 deep = mix(bayDeep, cliffDeep, uKind);
  vec3 shallow = mix(bayShallow, cliffShallow, uKind);
  vec3 skyCol = mix(vec3(0.98, 0.82, 0.55), vec3(0.55, 0.68, 0.88), uNight);
  vec3 col = mix(deep, shallow, smoothstep(-0.05, 0.08, vH));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vN);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  col = mix(col, skyCol, fres * 0.62);
  vec3 lightDir = normalize(mix(vec3(0.55, 0.72, 0.28), vec3(-0.25, 0.82, 0.2), uNight));
  float spec = pow(max(dot(reflect(-lightDir, n), viewDir), 0.0), 48.0);
  col += spec * mix(0.85, 0.28, uNight);
  float foam = smoothstep(0.045, 0.1, vH);
  col = mix(col, vec3(0.92, 0.96, 0.9), foam * mix(0.45, 0.16, uNight));
  gl_FragColor = vec4(col, 0.96);
}
`;

const SKY_VERT = "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }";
const SKY_FRAG = `
varying vec3 vPos;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform float uDay;
void main(){
  vec3 dir = normalize(vPos);
  float h = dir.y;
  float lift = smoothstep(0.0, 0.1, h);
  vec3 col = mix(uHorizon, uTop, lift);
  float band = exp(-h * h * 500.0);
  col = mix(col, uHorizon, band * 0.8 * uDay);
  vec3 sea = mix(vec3(0.55, 0.7, 0.8), vec3(0.07, 0.11, 0.18), 1.0 - uDay);
  col = mix(col, sea, smoothstep(0.008, -0.1, h));
  vec3 sunDir = normalize(uSun);
  float sunDot = max(dot(dir, sunDir), 0.0);
  float disk = pow(sunDot, mix(40.0, 220.0, uDay));
  float glow = pow(sunDot, 6.0);
  vec3 sunCol = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.72, 0.38), uDay);
  col += disk * sunCol * 1.15 + glow * sunCol * mix(0.05, 0.22, uDay);
  float cloud = sin(dir.x * 9.0 + dir.z * 4.0) * sin(dir.z * 8.0 - dir.x * 3.0);
  cloud = smoothstep(0.62, 0.92, cloud) * smoothstep(0.02, 0.2, h) * uDay;
  col = mix(col, vec3(1.0, 0.95, 0.88), cloud * 0.28);
  gl_FragColor = vec4(col, 1.0);
}
`;

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 260);
  readonly player: THREE.Group;
  readonly partner: THREE.Group;
  zone: ZoneId = "cottage";
  attract = false;
  hover: { kind: CursorKind; label: string } | null = null;
  partnerVisible = false;
  pings: { x: number; z: number; until: number; name: string }[] = [];

  private readonly rig: AvatarRig;
  private readonly partnerRig: AvatarRig;
  private zoneGroup = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private owned: THREE.Material[] = [];
  private hotspots: Hotspot[] = [];
  private obstacles: { x: number; z: number; r: number }[] = [];
  private hazards: Hazard[] = [];
  private exits: ExitVol[] = [];
  private bounds: Bounds = { minX: -8, maxX: 8, minZ: -5, maxZ: 8 };
  private spawns: Record<string, Spawn> = { default: { x: 0, z: 1, yaw: 0 } };
  private px = 0;
  private pz = 1;
  private face = 0;
  private lookYaw = 0.15;
  private lookPitch = 0.42;
  private dist = 7.2;
  private dest: { x: number; z: number; id?: string } | null = null;
  private keys = new Set<string>();
  private exitLock = 0;
  private clock = 0;
  private moving = false;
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
  private readonly waterUniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
  private readonly skyUniforms = {
    uTop: { value: new THREE.Color("#4f97cf") },
    uHorizon: { value: new THREE.Color("#f6d7a8") },
    uSun: { value: new THREE.Vector3(0.55, 0.7, 0.28) },
    uDay: { value: 1 },
  };
  private readonly tiles = new Map<string, THREE.Texture>();
  private readonly paints = new Map<string, THREE.MeshStandardMaterial>();
  private stars: THREE.Points;
  private starBright: THREE.Points;
  private snow: THREE.Points;
  private snowCelebrate = false;
  private beam: { light: THREE.SpotLight; target: THREE.Object3D; pivot: THREE.Object3D; power: number } | null = null;
  private mirrorRT: THREE.WebGLRenderTarget | null = null;
  private mirrorCam: THREE.PerspectiveCamera | null = null;
  private mirrorMesh: THREE.Mesh | null = null;
  private readonly scratch = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private sway: THREE.Object3D[] = [];
  private art: {
    pineTrunk: THREE.CylinderGeometry;
    cedarTrunk: THREE.CylinderGeometry;
    pineWhorl: THREE.ConeGeometry;
    cedarPuff: THREE.ConeGeometry;
    pineBark: THREE.MeshStandardMaterial;
    cedarBark: THREE.MeshStandardMaterial;
    pineLeaf: THREE.MeshStandardMaterial;
    pineTiers: THREE.MeshStandardMaterial[];
    cedarLeaf: THREE.MeshStandardMaterial;
    blazeWhite: THREE.MeshStandardMaterial;
    blazeBlue: THREE.MeshStandardMaterial;
    iron: THREE.MeshStandardMaterial;
    whitewash: THREE.MeshStandardMaterial;
    red: THREE.MeshStandardMaterial;
  } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor("#e7c49a");
    this.scene.fog = new THREE.Fog("#e7c4a0", 22, 120);

    this.ambient = new THREE.AmbientLight("#ffe2c2", 0.32);
    this.hemi = new THREE.HemisphereLight("#8ec4ea", "#6a8a48", 0.55);
    this.sun = new THREE.DirectionalLight("#ffb15a", 1.85);
    this.sun.position.set(20, 18, 10);
    this.sun.castShadow = true;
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
    this.snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: "#ffffff", size: 0.05, transparent: true, opacity: 0.45, fog: false }));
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
    this.player.add(this.uvLight);
    this.scene.add(this.player, this.partner, this.zoneGroup);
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
    this.partner.visible = zoneMatch && this.partnerVisible;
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

  place(x: number, z: number, yaw: number): void {
    this.px = x;
    this.pz = z;
    this.face = yaw;
    this.dest = null;
    this.player.position.set(x, this.foot(x, z), z);
    this.player.rotation.y = yaw;
  }

  zoom(delta: number): void {
    this.dist = Math.max(4.2, Math.min(14, this.dist + delta));
  }

  key(down: boolean, code: string): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  halt(): void {
    this.dest = null;
    this.keys.clear();
  }

  enter(zone: ZoneId, spawn: string, state: SaveState, keep = false): void {
    this.zone = zone;
    this.time = state.time;
    this.clearZone();
    if (zone === "cottage") this.buildCottage(state);
    else if (zone === "downtown") this.buildDowntown(state);
    else if (zone === "marina") this.buildMarina(state);
    else if (zone === "trail") this.buildTrail(state);
    else this.buildLookout(state);
    this.camera.fov = zone === "lookout" ? 68 : 52;
    this.camera.updateProjectionMatrix();
    this.applySky(state.time);
    if (!keep) {
      const at = this.spawns[spawn] ?? this.spawns.default ?? { x: 0, z: 1, yaw: 0 };
      this.place(at.x, at.z, at.yaw);
      if (zone === "marina") {
        this.lookYaw = -1.15;
        this.lookPitch = 0.34;
      } else if (zone === "lookout") {
        this.lookYaw = 0.04;
        this.lookPitch = 0.3;
        this.dist = 5.4;
      } else if (zone === "downtown") {
        this.lookYaw = 0.45;
        this.lookPitch = 0.36;
      } else if (zone === "trail") {
        this.lookYaw = Math.PI;
        this.lookPitch = 0.42;
      } else {
        this.lookYaw = 0.22;
        this.lookPitch = 0.4;
      }
    } else {
      this.player.position.set(this.px, 0, this.pz);
    }
    this.setUv(state.uvOn);
    this.exitLock = 0.8;
  }

  update(dt: number, allowMove: boolean): { hazard: Hazard | null; exit: ExitVol | null; arrived?: string } {
    const total = Math.min(Math.max(dt, 0), 0.45);
    let left = total;
    let hazard: Hazard | null = null;
    let exit: ExitVol | null = null;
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
      if (slice.exit) {
        exit = slice.exit;
        break;
      }
    }
    this.waterUniforms.uTime.value = this.clock;
    const bob = this.moving ? Math.abs(Math.sin(this.clock * 8)) * 0.035 : 0;
    const gy = this.foot(this.px, this.pz);
    this.player.position.set(this.px, gy + bob, this.pz);
    this.player.rotation.y = this.face;
    animateWalk(this.rig, this.moving, this.clock);
    if (this.partner.visible) animateWalk(this.partnerRig, true, this.clock + 1);
    this.updateCamera();
    this.updateShadows();
    this.updateBeam();
    this.updateSnow(total);
    if (this.time === "night") {
      this.stars.rotation.y = this.clock * 0.004;
      this.starBright.rotation.y = this.clock * 0.004;
    }
    this.sway.forEach((obj, index) => {
      obj.rotation.z = Math.sin(this.clock * 0.9 + index) * 0.035;
    });
    this.renderMirror();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    return { hazard, exit, arrived };
  }

  private integrate(dt: number, allowMove: boolean): { hazard: Hazard | null; exit: ExitVol | null; arrived?: string } {
    this.clock += dt;
    if (this.attract) this.lookYaw += dt * 0.12;
    let arrived: string | undefined;
    if (allowMove) {
      const speed = (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? 9 : 5.4) * dt;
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
        const len = Math.hypot(mx, mz) || 1;
        this.face = Math.atan2(mx, mz);
        this.step((mx / len) * speed, (mz / len) * speed);
      } else if (this.dest) {
        const dx = this.dest.x - this.px;
        const dz = this.dest.z - this.pz;
        const len = Math.hypot(dx, dz);
        if (len < 0.75) {
          arrived = this.dest.id;
          this.dest = null;
        } else {
          this.face = Math.atan2(dx, dz);
          this.step((dx / len) * speed, (dz / len) * speed);
        }
      }
    }
    this.moving = allowMove && (this.dest !== null || this.keys.has("KeyW") || this.keys.has("KeyA") || this.keys.has("KeyS") || this.keys.has("KeyD") || this.keys.has("ArrowUp"));
    this.exitLock = Math.max(0, this.exitLock - dt);
    const hazard = allowMove ? this.hazardAt(this.px, this.pz) : null;
    const exit = allowMove && this.exitLock <= 0 ? this.exitAt(this.px, this.pz) : null;
    if (exit) this.exitLock = 0.9;
    return { hazard, exit, arrived };
  }

  nearest(): Hotspot | null {
    let best: Hotspot | null = null;
    let bestD = 2.3;
    for (const hot of this.hotspots) {
      const d = Math.hypot(hot.x - this.px, hot.z - this.pz);
      if (d < bestD) {
        best = hot;
        bestD = d;
      }
    }
    return best;
  }

  pointerDown(event: PointerEvent): void {
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.down = { x: event.clientX, y: event.clientY };
    this.dragging = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
    }
  }

  pointerMove(event: PointerEvent): void {
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size >= 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()];
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoom((this.pinch - dist) * 0.02);
      this.pinch = dist;
      this.dragging = true;
      return;
    }
    if (this.pointers.has(event.pointerId) && (event.buttons & 1) === 1) {
      const dx = event.clientX - this.down.x;
      const dy = event.clientY - this.down.y;
      if (Math.hypot(dx, dy) > 8) this.dragging = true;
      if (this.dragging) {
        this.lookYaw -= event.movementX * 0.005;
        this.lookPitch = Math.max(0.18, Math.min(1.05, this.lookPitch + event.movementY * 0.004));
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
      if (d < 2.3) return { id: hit.hot.id, immediate: true };
      this.dest = { x: hit.hot.x, z: hit.hot.z, id: hit.hot.id };
      return { id: hit.hot.id };
    }
    if (hit.point) this.dest = { x: hit.point.x, z: hit.point.z };
    return {};
  }

  wheel(event: WheelEvent): void {
    this.zoom(event.deltaY * 0.008);
  }

  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this.scratch.set(x, y, z).project(this.camera);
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
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#fff6e4", size, sizeAttenuation: true, transparent: true, opacity, fog: false, depthWrite: false }));
    points.visible = false;
    return points;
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
    if (x < this.bounds.minX || x > this.bounds.maxX || z < this.bounds.minZ || z > this.bounds.maxZ) return false;
    return !this.obstacles.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.38) ** 2);
  }

  private hazardAt(x: number, z: number): Hazard | null {
    return this.hazards.find((h) => {
      if (h.box) return x > h.box.minX && x < h.box.maxX && z > h.box.minZ && z < h.box.maxZ;
      return (h.x - x) ** 2 + (h.z - z) ** 2 < h.r * h.r;
    }) ?? null;
  }

  private exitAt(x: number, z: number): ExitVol | null {
    return this.exits.find((e) => (e.x - x) ** 2 + (e.z - z) ** 2 < e.r * e.r) ?? null;
  }

  private updateCamera(): void {
    const cos = Math.cos(this.lookPitch);
    const gy = this.foot(this.px, this.pz);
    this.camera.position.set(
      this.px + Math.sin(this.lookYaw) * this.dist * cos,
      gy + 1.55 + Math.sin(this.lookPitch) * this.dist,
      this.pz + Math.cos(this.lookYaw) * this.dist * cos,
    );
    this.camera.lookAt(this.px, gy + 1.3, this.pz);
  }

  private updateShadows(): void {
    const day = this.time === "day";
    const yaw = this.lookYaw;
    const ox = day ? Math.sin(yaw) * 12 + Math.cos(yaw) * 9 : -12;
    const oy = day ? 14 : 20;
    const oz = day ? Math.cos(yaw) * 12 - Math.sin(yaw) * 9 : 7;
    const gy = this.foot(this.px, this.pz);
    this.sun.position.set(this.px + ox, gy + oy, this.pz + oz);
    this.sun.target.position.set(this.px, gy, this.pz);
    this.sun.target.updateMatrixWorld();
    const cam = this.sun.shadow.camera;
    const size = 18;
    cam.left = -size;
    cam.right = size;
    cam.top = size;
    cam.bottom = -size;
    cam.near = 1;
    cam.far = oy + 28;
    cam.updateProjectionMatrix();
    this.skyUniforms.uSun.value.set(ox, oy, oz);
  }

  private updateBeam(): void {
    if (!this.beam) return;
    const angle = Math.sin(this.clock * 0.35) * 0.45 + Math.PI / 2;
    const night = this.time === "night";
    this.beam.pivot.rotation.y = angle;
    this.beam.pivot.visible = night;
    this.beam.target.position.set(this.beam.pivot.position.x + Math.cos(angle) * 16, 1.2, this.beam.pivot.position.z + Math.sin(angle) * 16);
    this.beam.light.intensity = night ? this.beam.power : 0;
  }

  private updateSnow(dt: number): void {
    const show = this.time === "night" || this.snowCelebrate;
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

  private renderMirror(): void {
    if (!this.mirrorMesh || !this.mirrorCam || !this.mirrorRT || this.zone !== "cottage") return;
    // A shadow pass into this small target corrupts the directional shadow map and paints a dark disk over the scene.
    const shadows = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = false;
    this.mirrorMesh.visible = false;
    try {
      this.mirrorCam.position.set(3.8, 1.5, -3.05);
      this.mirrorCam.lookAt(this.px, 1.4, this.pz);
      this.renderer.setRenderTarget(this.mirrorRT);
      this.renderer.clear();
      this.renderer.render(this.scene, this.mirrorCam);
    } finally {
      this.renderer.setRenderTarget(null);
      this.renderer.shadowMap.enabled = shadows;
      this.mirrorMesh.visible = true;
    }
  }

  private applySky(time: "day" | "night"): void {
    this.time = time;
    const day = time === "day";
    this.skyUniforms.uTop.value.set(day ? "#3c8ed0" : "#0c1224");
    this.skyUniforms.uHorizon.value.set(day ? "#f3d2a2" : "#24344e");
    this.skyUniforms.uDay.value = day ? 1 : 0;
    this.waterUniforms.uNight.value = day ? 0 : 1;
    const reach = this.zone === "lookout" ? 165 : this.zone === "trail" ? 130 : this.zone === "marina" ? 140 : 110;
    this.scene.fog = new THREE.Fog(day ? "#d9c4a2" : "#24344e", day ? 34 : 18, day ? reach : reach * 0.72);
    this.renderer.setClearColor(day ? "#6eadd8" : "#10182c");
    this.renderer.toneMappingExposure = day ? 1.12 : 1.04;
    this.ambient.color.set(day ? "#ffe6c8" : "#b7c6ea");
    this.ambient.intensity = day ? 0.26 : 0.48;
    this.hemi.color.set(day ? "#b7d4ef" : "#8aa0cc");
    this.hemi.groundColor.set(day ? "#6f9348" : "#3c4a3e");
    this.hemi.intensity = day ? 0.78 : 0.62;
    this.sun.color.set(day ? "#ffc16a" : "#d5e4ff");
    this.sun.intensity = day ? 2.35 : 0.95;
    this.fill.color.set(day ? "#fff3dc" : "#a8bce0");
    this.fill.intensity = day ? 0.34 : 0.48;
    this.fill.position.set(day ? -12 : 10, 8, day ? 14 : -8);
    this.stars.visible = !day;
    this.starBright.visible = !day;
  }

  private clearZone(): void {
    this.scene.remove(this.zoneGroup);
    this.geos.forEach((geo) => geo.dispose());
    this.owned.forEach((material) => material.dispose());
    this.geos = [];
    this.owned = [];
    this.zoneGroup = new THREE.Group();
    this.scene.add(this.zoneGroup);
    this.hotspots = [];
    this.obstacles = [];
    this.hazards = [];
    this.exits = [];
    this.beam = null;
    this.mirrorMesh = null;
    this.sway = [];
  }

  /** North climbs the escarpment. The village end stays in the valley. */
  private trailHeight(x: number, z: number): number {
    const north = Math.min(1, Math.max(0, (z + 5) / 17));
    const valley = Math.min(1, Math.max(0, (-x - 6) / 12));
    const grade = north * (1 - valley * 0.22);
    const swell = Math.sin(x * 0.42 + 0.6) * Math.cos(z * 0.18) * 0.4 * Math.max(grade, 0.12);
    return grade * 14 + grade * grade * 2 + swell;
  }

  private foot(x: number, z: number): number {
    return this.zone === "trail" ? this.trailHeight(x, z) : 0;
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
      pineTrunk: new THREE.CylinderGeometry(0.11, 0.18, 1, 7),
      cedarTrunk: new THREE.CylinderGeometry(0.14, 0.22, 1, 7),
      pineWhorl: new THREE.ConeGeometry(1, 1.05, 7),
      cedarPuff: new THREE.ConeGeometry(1, 0.7, 6),
      pineBark: matte("#ffffff", TEX.pineBark(), { roughness: 0.9 }),
      cedarBark: matte("#ffffff", TEX.cedarBark(), { roughness: 0.92 }),
      pineLeaf: matte("#6aa24a", TEX.pineLeaf(), { roughness: 0.72 }),
      pineTiers: ["#4e9a40", "#6eb44e", "#97cc62", "#d7e68a", "#f4f7c2"].map((color) => matte(color, TEX.pineLeaf(), { roughness: 0.68 })),
      cedarLeaf: matte("#9fbf78", TEX.cedarLeaf(), { roughness: 0.74 }),
      blazeWhite: matte("#f7f4ee", undefined, { roughness: 0.45, emissive: "#fff8e8", emissiveIntensity: 0.18 }),
      blazeBlue: matte("#1d4e89", undefined, { roughness: 0.45, emissive: "#163e6e", emissiveIntensity: 0.12 }),
      iron: matte("#3e4650", undefined, { roughness: 0.45, metalness: 0.35 }),
      whitewash: matte("#f4f1ea", undefined, { roughness: 0.72 }),
      red: matte("#9c2f2b", undefined, { roughness: 0.55 }),
    };
    return this.art;
  }

  private paint(key: string, texture: THREE.Texture | undefined, rx: number, ry: number, color = "#ffffff", extra?: Partial<THREE.MeshStandardMaterialParameters>): THREE.MeshStandardMaterial {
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

  private solid(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, block = false): THREE.Mesh {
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

  private ground(material: THREE.Material, size = 46): void {
    const mesh = new THREE.Mesh(this.g(new THREE.CircleGeometry(size, 40)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.ground = true;
    this.add(mesh);
  }

  private plot(material: THREE.Material, x: number, z: number, w: number, d: number, y = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(this.g(new THREE.PlaneGeometry(w, d)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.ground = true;
    this.add(mesh);
    return mesh;
  }

  private water(x: number, z: number, w: number, d: number, y = -0.08, kind = 0): void {
    const material = this.own(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      glslVersion: GLSL1,
      uniforms: {
        uTime: this.waterUniforms.uTime,
        uNight: this.waterUniforms.uNight,
        uKind: { value: kind },
      },
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
    }));
    const mesh = new THREE.Mesh(this.g(new THREE.PlaneGeometry(w, d, 18, 18)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    this.add(mesh);
  }

  private hot(mesh: THREE.Object3D, hot: Omit<Hotspot, "mesh">): void {
    const full: Hotspot = { ...hot, mesh };
    mesh.userData.hot = full;
    this.hotspots.push(full);
    this.add(mesh);
  }

  private post(label: string, id: string, kind: Hotspot["kind"], x: number, z: number, dir: Hotspot["dir"]): void {
    const art = this.bootArt();
    const gy = this.foot(x, z);
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.95, 0.42, 0.08)), this.paint("plank", TEX.plank(), 1, 1, "#f4ead4"));
    board.position.set(x, gy + 1.5, z);
    board.castShadow = true;
    const face = new THREE.Mesh(this.g(new THREE.PlaneGeometry(0.86, 0.32)), this.own(new THREE.MeshBasicMaterial({ map: TEX.sign(label) })));
    face.position.set(x, gy + 1.5, z + 0.05);
    const pole = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 6)), art.cedarBark);
    pole.position.set(x, gy + 0.75, z);
    pole.castShadow = true;
    this.add(pole);
    this.add(face);
    this.hot(board, { id, kind, label, x, z, dir });
  }

  private tree(x: number, z: number, cedar = false, blaze?: "white" | "blue", scale = 1, y = 0): void {
    const art = this.bootArt();
    if (cedar) {
      const height = 1.7 * scale;
      const trunk = new THREE.Mesh(art.cedarTrunk, art.cedarBark);
      trunk.scale.set(scale, height, scale);
      trunk.position.set(x, y + height / 2, z);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      this.add(trunk);
      const puffs: [number, number, number, number][] = [
        [0.15, 1.15, 1.25, 1.15],
        [-0.2, 1.65, 0.95, 1.05],
        [0.08, 2.05, 0.62, 0.9],
      ];
      for (const [dx, py, r, sy] of puffs) {
        const leaf = new THREE.Mesh(art.cedarPuff, art.cedarLeaf);
        leaf.scale.set(r * scale, sy * scale, r * scale * 0.85);
        leaf.position.set(x + dx * scale, y + py * scale, z);
        leaf.castShadow = true;
        this.add(leaf);
      }
      if (blaze) this.blazeMark(x, y + height * 0.55, z + 0.2 * scale, blaze);
      return;
    }
    const height = 2.6 * scale;
    const trunk = new THREE.Mesh(art.pineTrunk, art.pineBark);
    trunk.scale.set(scale * 0.85, height, scale * 0.85);
    trunk.position.set(x, y + height / 2, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.add(trunk);
    const tiers: [number, number, number][] = [
      [1.35, 0.95, 1.15],
      [1.12, 1.55, 1.05],
      [0.86, 2.15, 0.95],
      [0.58, 2.7, 0.82],
      [0.32, 3.15, 0.68],
    ];
    tiers.forEach(([radius, py, sy], index) => {
      const leaf = new THREE.Mesh(art.pineWhorl, art.pineTiers[index] ?? art.pineLeaf);
      leaf.scale.set(radius * scale, sy * scale, radius * scale);
      leaf.position.set(x, y + py * scale, z);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      this.add(leaf);
    });
    if (blaze) this.blazeMark(x, y + 1.15 * scale, z + 0.2 * scale, blaze);
  }

  private blazeMark(x: number, y: number, z: number, blaze: "white" | "blue"): void {
    const art = this.bootArt();
    const mark = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.2, 0.34, 0.04)), blaze === "white" ? art.blazeWhite : art.blazeBlue);
    mark.position.set(x, y, z);
    mark.castShadow = false;
    this.add(mark);
  }

  private scatter(count: number, area: Bounds, cedar = false, avoid: (x: number, z: number) => boolean = () => false): void {
    let seed = cedar ? 19 : 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i += 1) {
      const x = area.minX + rnd() * (area.maxX - area.minX);
      const z = area.minZ + rnd() * (area.maxZ - area.minZ);
      if (avoid(x, z)) continue;
      const scale = 0.85 + rnd() * 0.4;
      this.tree(x, z, cedar || rnd() > 0.72, undefined, scale, this.foot(x, z));
    }
  }

  private tufts(count: number, area: Bounds, avoid: (x: number, z: number) => boolean = () => false): void {
    const geo = this.g(new THREE.PlaneGeometry(0.7, 0.7));
    const mat = this.own(new THREE.MeshStandardMaterial({
      map: TEX.blade(),
      color: "#ffffff",
      side: THREE.DoubleSide,
      alphaTest: 0.35,
      roughness: 0.78,
    }));
    const meshA = new THREE.InstancedMesh(geo, mat, count);
    const meshB = new THREE.InstancedMesh(geo, mat, count);
    let n = 0;
    let seed = 91;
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
      const s = 0.85 + rnd() * 0.7;
      dummy.position.set(x, this.foot(x, z) + 0.34 * s, z);
      dummy.rotation.set(0, rnd() * Math.PI, 0);
      dummy.scale.set(s * (0.85 + rnd() * 0.4), s, 1);
      dummy.updateMatrix();
      meshA.setMatrixAt(n, dummy.matrix);
      dummy.rotateY(Math.PI / 2);
      dummy.updateMatrix();
      meshB.setMatrixAt(n, dummy.matrix);
      color.setHSL(0.22 + rnd() * 0.08, 0.5 + rnd() * 0.2, 0.32 + rnd() * 0.16);
      meshA.setColorAt(n, color);
      meshB.setColorAt(n, color);
      n += 1;
    }
    if (n === 0) return;
    meshA.count = n;
    meshB.count = n;
    meshA.instanceMatrix.needsUpdate = true;
    meshB.instanceMatrix.needsUpdate = true;
    if (meshA.instanceColor) meshA.instanceColor.needsUpdate = true;
    if (meshB.instanceColor) meshB.instanceColor.needsUpdate = true;
    this.add(meshA);
    this.add(meshB);
  }

  private flowers(count: number, area: Bounds, avoid: (x: number, z: number) => boolean = () => false): void {
    const geo = this.g(new THREE.PlaneGeometry(0.28, 0.42));
    const mat = this.own(new THREE.MeshStandardMaterial({
      map: TEX.flower(),
      color: "#ffffff",
      side: THREE.DoubleSide,
      alphaTest: 0.3,
      roughness: 0.7,
    }));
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
      dummy.position.set(x, this.foot(x, z) + 0.2 * s, z);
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
      dummy.position.set(x, this.foot(x, z) + 0.05, z);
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
      const mesh = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, 0.08, d)), this.paint(`deck${i % 3}`, TEX.plank(), 1, 1, tones[i % 3] ?? "#c4a27a"));
      mesh.position.set(axis === "x" ? x + along : x, 0.06, axis === "z" ? z + along : z);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.add(mesh);
    }
  }

  private strata(x: number, y: number, z: number, w: number, h: number, d: number, block = false, tones: [string, string] = ["#e4ddd0", "#c9c2b2"]): void {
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

  private lighthouse(x: number, z: number, scale = 1, baseY = 0): void {
    const art = this.bootArt();
    const group = new THREE.Group();
    group.position.y = baseY;
    const base = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.95 * scale, 1.05 * scale, 0.45 * scale, 10)), this.paint("lbase", TEX.stone(), 2, 1));
    base.position.set(x, 0.22 * scale, z);
    base.castShadow = true;
    base.receiveShadow = true;
    const tower = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.48 * scale, 0.78 * scale, 3.6 * scale, 12)), art.whitewash);
    tower.position.set(x, 2.15 * scale, z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    const band = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.58 * scale, 0.62 * scale, 0.28 * scale, 12)), art.red);
    band.position.set(x, 3.15 * scale, z);
    const lantern = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.5 * scale, 0.5 * scale, 0.72 * scale, 12)), art.red);
    lantern.position.set(x, 4.15 * scale, z);
    lantern.castShadow = true;
    const glow = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.34 * scale, 0.34 * scale, 0.48 * scale, 10)),
      this.own(matte("#fff1c4", undefined, { emissive: "#ffd27a", emissiveIntensity: this.time === "night" ? 1.6 : 0.45, roughness: 0.2 })),
    );
    glow.position.set(x, 4.15 * scale, z);
    const roof = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.68 * scale, 0.62 * scale, 12)), art.red);
    roof.position.set(x, 4.75 * scale, z);
    roof.castShadow = true;
    const rail = new THREE.Mesh(this.g(new THREE.TorusGeometry(0.62 * scale, 0.03 * scale, 6, 16)), art.iron);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(x, 3.72 * scale, z);
    group.add(base, tower, band, lantern, glow, roof, rail);
    this.add(group);
    this.obstacles.push({ x, z, r: 0.95 * scale });
  }

  private beamAt(x: number, z: number, power: number, baseY = 0): void {
    const light = new THREE.SpotLight("#fff4d0", 0, 38, Math.PI / 9, 0.55, 1);
    light.position.set(x, baseY + 4.4, z);
    light.castShadow = false;
    const target = new THREE.Object3D();
    target.position.set(x + 8, 1, z);
    light.target = target;
    const pivot = new THREE.Group();
    pivot.position.set(x, baseY + 4.3, z);
    pivot.visible = false;
    const cone = new THREE.Mesh(
      this.g(new THREE.ConeGeometry(4.2, 28, 16, 1, true)),
      this.own(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        glslVersion: GLSL1,
        uniforms: { uColor: { value: new THREE.Color("#ffe6b0") } },
        vertexShader: "varying vec3 vN; varying vec3 vW; varying float vAlong; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vAlong = position.y; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: "varying vec3 vN; varying vec3 vW; varying float vAlong; uniform vec3 uColor; void main(){ vec3 viewDir = normalize(cameraPosition - vW); float rim = pow(1.0 - abs(dot(normalize(vN), viewDir)), 1.35); float along = clamp((vAlong + 14.0) / 28.0, 0.0, 1.0); float alpha = mix(0.22, 0.62, rim) * (1.0 - along * 0.85); if (alpha < 0.04) discard; gl_FragColor = vec4(uColor, alpha); }",
      })),
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 13;
    pivot.add(cone);
    this.add(light);
    this.add(target);
    this.add(pivot);
    this.beam = { light, target, pivot, power };
  }

  private pickup(id: string, label: string, x: number, y: number, z: number, color: string): void {
    const mesh = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.22)), this.own(matte(color, undefined, { emissive: color, emissiveIntensity: 0.45 })));
    mesh.position.set(x, y + this.foot(x, z), z);
    mesh.castShadow = true;
    this.hot(mesh, { id, kind: "pickup", label, x, z });
  }

  private person(id: string, label: string, x: number, z: number, shirt: string, hair = "#3a2416"): void {
    const group = new THREE.Group();
    const legs = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(0.16, 0.45, 4, 8)), this.own(matte("#2c3d55")));
    legs.position.y = 0.48;
    const body = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(0.22, 0.46, 4, 8)), this.own(matte(shirt)));
    body.position.y = 1.02;
    const head = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.16, 12, 10)), this.own(matte("#e7b894")));
    head.position.y = 1.52;
    const cap = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), this.own(matte(hair)));
    cap.position.y = 1.56;
    group.add(legs, body, head, cap);
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    group.position.set(x, 0, z);
    this.hot(group, { id, kind: "npc", label, x, z });
  }

  private signBoard(label: string, x: number, y: number, z: number): void {
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.5, 0.48, 0.08)), this.paint("signwood", TEX.wood(), 1, 1));
    board.position.set(x, y, z);
    board.castShadow = true;
    const face = new THREE.Mesh(this.g(new THREE.PlaneGeometry(2.35, 0.38)), this.own(new THREE.MeshBasicMaterial({ map: TEX.sign(label) })));
    face.position.set(x, y, z + 0.05);
    this.add(board);
    this.add(face);
  }

  private buildCottage(state: SaveState): void {
    this.bounds = { minX: -6.2, maxX: 6.4, minZ: -3.4, maxZ: 7.2 };
    this.spawns = {
      default: { x: 0, z: 1.2, yaw: 0 },
      fromTown: { x: 0, z: 4.6, yaw: Math.PI },
      fromTrail: { x: 3.4, z: 3.2, yaw: -1.2 },
    };
    this.plot(this.paint("grass", TEX.grass(), 6, 4), 0, 4.2, 22, 9);
    this.water(0, -26, 80, 40, -0.55, 0);
    this.horizonRidge(0, -38, 70, 9, -0.2);
    const floor = new THREE.Mesh(this.g(new THREE.PlaneGeometry(12.2, 6.6)), this.paint("floor", TEX.wood(), 5, 3));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.02, -1.15);
    floor.receiveShadow = true;
    floor.userData.ground = true;
    this.add(floor);
    const plaster = this.paint("plaster", TEX.plaster(), 2, 2);
    const wood = this.paint("trim", TEX.wood(), 2, 1);
    this.solid(5.4, 2.7, 0.28, plaster, -4.2, 1.35, -4.7);
    this.solid(5.0, 2.7, 0.28, plaster, 3.6, 1.35, -4.7);
    this.solid(2.2, 0.85, 0.28, plaster, 0.1, 0.42, -4.7);
    this.solid(2.2, 0.5, 0.28, plaster, 0.1, 2.45, -4.7);
    this.solid(0.28, 2.7, 8, plaster, -6.2, 1.35, -1, true);
    this.solid(0.28, 2.7, 4.2, plaster, 6.2, 1.35, -2.6, true);
    this.solid(12.4, 0.18, 0.12, wood, 0, 0.1, -4.52);
    this.solid(2.4, 2.2, 0.16, wood, -4.6, 1.1, -4.52);
    this.solid(1.15, 2.05, 0.32, wood, 3.8, 1.02, -4.48);
    const rug = COTTAGE_PROPS.find((prop) => prop.kind === "rug");
    if (rug) this.solid(3.2, 0.04, 2.2, matte("#8f3d3a"), rug.x, 0.04, rug.z);
    this.solid(1.8, 0.48, 1.1, wood, -4.2, 0.28, 1.5, true);
    this.solid(1.5, 0.12, 0.9, matte("#f2efe6"), -4.2, 0.54, 1.5);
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
    const glass = this.own(new THREE.MeshStandardMaterial({ color: "#b7e4ee", transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.05 }));
    this.solid(1.7, 1.15, 0.05, glass, 0.1, 1.65, -4.52);
    this.solid(1.9, 0.08, 0.08, wood, 0.1, 2.26, -4.5);
    this.solid(1.9, 0.08, 0.08, wood, 0.1, 1.05, -4.5);
    this.solid(0.08, 1.2, 0.08, wood, -0.75, 1.65, -4.5);
    this.solid(0.08, 1.2, 0.08, wood, 0.95, 1.65, -4.5);
    if (!this.mirrorRT) this.mirrorRT = new THREE.WebGLRenderTarget(512, 512);
    if (!this.mirrorCam) this.mirrorCam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    const mirror = new THREE.Mesh(this.g(new THREE.PlaneGeometry(0.7, 1.15)), this.own(new THREE.MeshBasicMaterial({ map: this.mirrorRT.texture })));
    mirror.position.set(3.8, 1.45, -4.28);
    mirror.castShadow = false;
    mirror.receiveShadow = false;
    this.mirrorMesh = mirror;
    this.add(mirror);
    this.solid(0.84, 0.06, 0.06, this.paint("frame", TEX.wood(), 1, 1, "#5c3a22"), 3.8, 2.06, -4.26);
    this.solid(0.84, 0.06, 0.06, this.paint("frame", TEX.wood(), 1, 1, "#5c3a22"), 3.8, 0.84, -4.26);
    this.solid(0.06, 1.28, 0.06, this.paint("frame", TEX.wood(), 1, 1, "#5c3a22"), 3.35, 1.45, -4.26);
    this.solid(0.06, 1.28, 0.06, this.paint("frame", TEX.wood(), 1, 1, "#5c3a22"), 4.25, 1.45, -4.26);
    const clock = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.28, 0.32, 0.12)), matte("#e8d7b0"));
    clock.position.set(0.85, 1.55, -3.85);
    clock.castShadow = true;
    this.hot(clock, { id: "clock", kind: "clock", label: "Vintage alarm clock", x: 0.85, z: -2.5 });
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.15, 0.85, 0.06)), matte("#a36b3c"));
    board.position.set(-4.55, 1.7, -4.5);
    this.hot(board, { id: "inspect:corkboard", kind: "inspect", label: "Corkboard", x: -4.2, z: -3.15 });
    const windowHot = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1.2, 0.8)), this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })));
    windowHot.position.set(0.1, 1.6, -4.4);
    this.hot(windowHot, { id: "inspect:window", kind: "inspect", label: "Bay window", x: 0.1, z: -3.2 });
    const hearthHot = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.7, 0.5, 0.08)), this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })));
    hearthHot.position.set(-0.7, 0.7, -3.7);
    this.hot(hearthHot, { id: "inspect:hearth", kind: "inspect", label: "Stone hearth", x: -0.7, z: -2.7 });
    const blotter = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.42, 0.02, 0.3)), matte("#efe6d4"));
    blotter.position.set(-3.2, 0.82, -2.75);
    this.hot(blotter, { id: "inspect:blotter", kind: "inspect", label: "Blotter", x: -2.6, z: -2.15 });
    if (!state.items.includes("glasses")) this.pickup("pickup:glasses", "Tortoiseshell glasses", -2.2, 0.9, -1.6, "#6a3e22");
    if (!state.items.includes("flannel")) this.pickup("pickup:flannel", "Plaid flannel", -1.2, 0.85, 0.6, "#8f2e2a");
    if (!state.items.includes("cottage-key")) this.pickup("pickup:cottage-key", "Cottage key", 1.5, 1.05, 0.4, "#d4b15a");
    if (!state.items.includes("bucket-hat")) this.pickup("pickup:bucket-hat", "Explorer bucket hat", 1.9, 1.2, 1.1, "#c2a36b");
    if (!state.items.includes("uv-flashlight")) this.pickup("pickup:uv-flashlight", "Trail pack", 1.2, 0.9, 1.5, "#6d5cff");
    this.lampPost(4.6, 2.4);
    this.post("To Main Street", "exit:downtown", "exit", 0, 6.4, "s");
    this.post("To the Bruce Trail", "exit:trail", "exit", 5.6, 3.4, "e");
    this.exits.push({ zone: "downtown", spawn: "fromCottage", x: 0, z: 6.5, r: 1 });
    this.exits.push({ zone: "trail", spawn: "fromCottage", x: 5.8, z: 3.5, r: 1 });
    this.strata(0, -1.1, -16.5, 24, 2.4, 3.2);
    this.tree(-4.6, 3.1, true, undefined, 1.15);
    this.tree(5.2, 2.8, false, undefined, 1);
    this.tufts(90, { minX: -6, maxX: 6, minZ: 2.4, maxZ: 6.8 });
    this.flowers(18, { minX: -5, maxX: 5, minZ: 2.6, maxZ: 6.2 });
  }

  private buildDowntown(state: SaveState): void {
    this.bounds = { minX: -17, maxX: 17, minZ: -2.2, maxZ: 6.4 };
    this.spawns = {
      default: { x: -12, z: 2, yaw: 0.4 },
      fromCottage: { x: -13, z: 2.2, yaw: 0.5 },
      fromMarina: { x: 13, z: 2.2, yaw: 2.4 },
    };
    this.ground(this.paint("street", TEX.dirt(), 10, 6, "#cbb892"), 48);
    this.deck(0, 2.15, 34, 3.1, "x");
    const shops: [number, string, string][] = [
      [-10, "General Store", "#e4d3b4"],
      [-4, "Café & Bakery", "#f3d7c2"],
      [3, "Post Office", "#ece4d4"],
      [10, "Outfitter", "#dcc7a4"],
    ];
    for (const [x, label, color] of shops) {
      this.solid(4.6, 2.8, 2.5, this.paint(`shop${label}`, TEX.plaster(), 2, 2, color), x, 1.4, -1.3, true);
      this.solid(4.9, 0.28, 2.9, this.paint("shingle", TEX.shingle(), 3, 2), x, 2.9, -1.2);
      this.solid(1.05, 1.7, 0.08, this.paint("door", TEX.wood(), 1, 2, "#5c3a24"), x, 0.9, -0.02);
      const night = this.time === "night" ? 0.9 : 0.18;
      const windowMat = this.own(matte("#ffd7a8", undefined, { emissive: "#ffb15a", emissiveIntensity: night, roughness: 0.15 }));
      this.solid(0.7, 0.85, 0.06, windowMat, x - 1.15, 1.45, -0.02);
      this.solid(0.7, 0.85, 0.06, windowMat, x + 1.15, 1.45, -0.02);
      this.signBoard(label, x, 2.35, 0.05);
      const awning = new THREE.Mesh(this.g(new THREE.BoxGeometry(2.3, 0.05, 0.7)), matte(label.includes("Café") ? "#8f3d3a" : "#2f4f5f"));
      awning.position.set(x, 1.95, 0.28);
      awning.rotation.x = 0.25;
      awning.castShadow = true;
      this.add(awning);
    }
    this.solid(1.5, 0.42, 0.45, this.paint("bench", TEX.wood(), 1, 1), 2, 0.28, 4.2);
    this.solid(1.5, 0.42, 0.45, this.paint("bench", TEX.wood(), 1, 1), -8, 0.28, 4.4);
    const frame = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.55, 0.7, 0.05)), this.own(matte("#5c3a22")));
    frame.position.set(-5.15, 1.55, 0.08);
    this.hot(frame, { id: "inspect:cafe-frame", kind: "inspect", label: "Hargreave photograph", x: -5.15, z: 1.2 });
    this.person("npc:nora", "Nora Bellamy", -4, 1.35, "#b5524a", "#6a3418");
    if (!state.items.includes("trench")) this.pickup("pickup:trench", "Detective trench", -6.2, 0.9, 1.1, "#c4a574");
    this.lampPost(-14.2, 4.6);
    this.lampPost(0.2, 4.8);
    this.lampPost(14.2, 4.6);
    this.tree(-15.4, 5.5, true, undefined, 1.1);
    this.tree(15.2, 5.5, false, undefined, 0.95);
    this.tufts(70, { minX: -16, maxX: 16, minZ: 4.6, maxZ: 6.2 });
    this.flowers(16, { minX: -12, maxX: 12, minZ: 5, maxZ: 6 });
    this.horizonRidge(0, -30, 50, 8, 0.2);
    this.post("Kaylee's Cottage", "exit:cottage", "exit", -15.6, 2.2, "w");
    this.post("Marina", "exit:marina", "exit", 15.6, 2.2, "e");
    this.exits.push({ zone: "cottage", spawn: "fromTown", x: -16.2, z: 2.2, r: 1.1 });
    this.exits.push({ zone: "marina", spawn: "fromTown", x: 16.2, z: 2.2, r: 1.1 });
  }

  private buildMarina(state: SaveState): void {
    this.bounds = { minX: -16, maxX: 16, minZ: -1.2, maxZ: 11 };
    this.spawns = {
      default: { x: 1, z: 5.2, yaw: Math.PI },
      fromTown: { x: -12, z: 3, yaw: 0.4 },
      fromTrail: { x: 12, z: 5, yaw: 2.6 },
    };
    this.plot(this.paint("sand", TEX.sand(), 8, 5), 0, 5.2, 36, 13);
    this.water(0, -32, 110, 56, -0.35, 0);
    this.horizonRidge(0, -52, 90, 11, -0.4);
    this.deck(0, 1.15, 26, 2.8, "x");
    this.deck(4, -0.35, 1.6, 1.5, "z");
    for (const x of [-10, -4, 2, 8, 12]) {
      const pile = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 6)), this.paint("pile", TEX.wood(), 1, 2, "#6b4228"));
      pile.position.set(x, 0.3, -0.15);
      pile.castShadow = true;
      this.add(pile);
    }
    this.lighthouse(8.2, -0.15, 1);
    this.beamAt(8.2, -0.15, 14);
    this.boat(-4.2, -3.4, "#f4f1ea", "#1f4d6a");
    this.boat(1.6, -4.2, "#d8c4a4", "#9c2b2b");
    this.boat(12.2, -3.5, "#f7f7f4", "#2f4f5f");
    this.solid(2.4, 1.7, 1.7, this.paint("shed", TEX.wood(), 2, 2, "#d9c7a4"), -6, 0.85, 3.2, true);
    this.solid(2.6, 0.16, 1.9, this.paint("shedroof", TEX.shingle(), 2, 1), -6, 1.75, 3.2);
    this.person("npc:hugh", "Captain Hugh MacLeod", -3.4, 3.1, "#1f4d6a", "#d8d2c8");
    if (state.time === "day") this.person("npc:owen", "Owen Redpath", 2.2, 7.4, "#3d6b45", "#4a3424");
    else this.post("Owen's board", "inspect:owen-sign", "inspect", 2.2, 7.2, "n");
    if (state.time === "night") this.person("npc:priya", "Dr. Priya Nair", 11, 4.2, "#24345c", "#1a120e");
    else this.post("Bayside Astronomy", "inspect:priya-sign", "inspect", 11, 4.2, "e");
    const wreck = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 7)), this.paint("wreck", TEX.wood(), 1, 1, "#4a3828"));
    wreck.position.set(-1.4, 0.4, 2.55);
    wreck.rotation.z = 0.4;
    wreck.castShadow = true;
    this.hot(wreck, { id: "inspect:wreck", kind: "inspect", label: "Merry Widow piling", x: -1.4, z: 2.55 });
    if (!state.items.includes("slicker")) this.pickup("pickup:slicker", "Rain slicker", -8.5, 1, 4.2, "#e1b000");
    if (!state.items.includes("phone-charm")) this.pickup("pickup:phone-charm", "Lighthouse charm", 6.4, 0.8, 0.8, "#e4c56a");
    const lamp = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 8)), this.bootArt().whitewash);
    lamp.position.set(8.2, 0.35, 0.7);
    this.hot(lamp, { id: "inspect:lamp-plaque", kind: "inspect", label: "Under the lamp", x: 8.2, z: 0.85 });
    if (!state.items.includes("prism-lens") && state.time === "night" && state.uvOn && state.puzzles.includes("cipher")) {
      this.pickup("pickup:prism-lens", "Prism lens", 8.45, 0.55, 0.4, "#d9f6ff");
    }
    this.lampPost(-12, 2.4);
    this.lampPost(0.4, 2.6);
    this.tree(-11.5, 4.6, true, undefined, 1.2);
    this.tree(11.5, 5.2, true, undefined, 1.05);
    this.tree(-14, 8.6, false, undefined, 0.9);
    this.tree(13.4, 8.4, true, undefined, 0.85);
    this.tufts(80, { minX: -14, maxX: 14, minZ: 7.2, maxZ: 10.4 });
    this.flowers(20, { minX: -12, maxX: 12, minZ: 7.4, maxZ: 10 });
    this.pebbles(30, { minX: -14, maxX: 14, minZ: 5.5, maxZ: 8.5 }, (x, z) => z < 6.2 && Math.abs(x) < 3);
    this.post("Main Street", "exit:downtown", "exit", -14.6, 3, "w");
    this.post("Bruce Trail", "exit:trail", "exit", 14.6, 6.2, "e");
    this.exits.push({ zone: "downtown", spawn: "fromMarina", x: -15.4, z: 3, r: 1.1 });
    this.exits.push({ zone: "trail", spawn: "fromMarina", x: 15.2, z: 6.4, r: 1.1 });
  }

  private boat(x: number, z: number, hullColor: string, trim: string): void {
    const hullMat = this.own(matte(hullColor, undefined, { roughness: 0.48 }));
    const hull = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.55, 0.26, 0.58)), hullMat);
    hull.position.set(x, -0.02, z);
    hull.castShadow = true;
    const bow = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.3, 0.62, 4)), hullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(x + 1.0, -0.02, z);
    bow.castShadow = true;
    const stern = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.12, 0.34, 0.58)), this.own(matte(trim)));
    stern.position.set(x - 0.72, 0.04, z);
    const cabin = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.48, 0.28, 0.4)), this.own(matte(trim, undefined, { roughness: 0.6 })));
    cabin.position.set(x + 0.05, 0.2, z);
    cabin.castShadow = true;
    const mast = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.025, 0.035, 1.35, 6)), this.paint("mast", TEX.wood(), 1, 1));
    mast.position.set(x - 0.28, 0.78, z);
    mast.castShadow = true;
    this.add(hull);
    this.add(bow);
    this.add(stern);
    this.add(cabin);
    this.add(mast);
  }

  private trailSpine(): { x: number; z: number }[] {
    return [
      { x: -13.2, z: 3.25 },
      { x: -12.0, z: 5.4 },
      { x: -7.2, z: 6.15 },
      { x: -1.15, z: 5.5 },
      { x: 3.2, z: 7.1 },
      { x: 1.2, z: 8.8 },
      { x: 4.5, z: 10.7 },
      { x: 5.8, z: 12.1 },
    ];
  }

  private nearSpine(x: number, z: number, radius: number): boolean {
    const spine = this.trailSpine();
    for (let i = 0; i < spine.length - 1; i += 1) {
      const a = spine[i];
      const b = spine[i + 1];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      if ((x - px) ** 2 + (z - pz) ** 2 < radius * radius) return true;
    }
    return false;
  }

  private slopeMesh(): void {
    const minX = -22;
    const maxX = 18;
    const minZ = -16;
    const maxZ = 28;
    const segX = 48;
    const segZ = 64;
    const positions = new Float32Array((segX + 1) * (segZ + 1) * 3);
    const colors = new Float32Array((segX + 1) * (segZ + 1) * 3);
    const uvs = new Float32Array((segX + 1) * (segZ + 1) * 2);
    const indices: number[] = [];
    for (let j = 0; j <= segZ; j += 1) {
      for (let i = 0; i <= segX; i += 1) {
        const x = minX + (i / segX) * (maxX - minX);
        const z = minZ + (j / segZ) * (maxZ - minZ);
        const n = j * (segX + 1) + i;
        positions[n * 3] = x;
        positions[n * 3 + 1] = this.trailHeight(x, z);
        positions[n * 3 + 2] = z;
        uvs[n * 2] = x / 2.4;
        uvs[n * 2 + 1] = z / 2.4;
        const patch = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(x * 0.16 + 0.7) * Math.cos(z * 0.12));
        colors[n * 3] = patch * 0.82;
        colors[n * 3 + 1] = patch;
        colors[n * 3 + 2] = patch * 0.48;
      }
    }
    for (let j = 0; j < segZ; j += 1) {
      for (let i = 0; i < segX; i += 1) {
        const a = j * (segX + 1) + i;
        indices.push(a, a + segX + 1, a + 1, a + 1, a + segX + 1, a + segX + 2);
      }
    }
    const geo = this.g(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.paint("slope", TEX.grass(), 1, 1, "#ffffff", { vertexColors: true, roughness: 0.94 }));
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.ground = true;
    this.add(mesh);
  }

  private climbRibbon(): void {
    const spine = this.trailSpine();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    spine.forEach((point, index) => {
      const prev = spine[Math.max(0, index - 1)] ?? point;
      const next = spine[Math.min(spine.length - 1, index + 1)] ?? point;
      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const half = 1.25;
      const y = this.trailHeight(point.x, point.z) + 0.28;
      positions.push(point.x - dz * half, y, point.z + dx * half, point.x + dz * half, y, point.z - dx * half);
      uvs.push(0, index * 0.5, 1, index * 0.5);
    });
    for (let i = 0; i < spine.length - 1; i += 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = this.g(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const pathMat = this.paint("climb", TEX.dirt(), 1, 1, "#e7c9a2");
    pathMat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, pathMat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.renderOrder = 2;
    this.add(mesh);
  }

  private buildTrail(state: SaveState): void {
    this.bounds = { minX: -16, maxX: 12, minZ: -8, maxZ: 13 };
    this.spawns = {
      default: { x: -8, z: -1.2, yaw: 0.4 },
      fromCottage: { x: -13.2, z: 3.6, yaw: 0.4 },
      fromMarina: { x: -11.4, z: -2.4, yaw: 0.5 },
      fromLookout: { x: 4.8, z: 10.6, yaw: Math.PI },
    };
    this.slopeMesh();
    this.climbRibbon();
    this.water(0, -36, 90, 36, -2.2, 0);
    this.horizonRidge(0, 58, 80, 7, 14);
    const caveY = this.trailHeight(-1, 7.1);
    this.boulder(-1.7, 7.55, 1.55, false);
    this.boulder(0.35, 7.7, 1.25, false);
    this.boulder(-0.4, 8.15, 1.05, false);
    this.obstacles.push({ x: -1, z: 7.35, r: 1.15 });
    const mouth = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.55, 10)), this.own(matte("#1a1614")));
    mouth.position.set(-1, caveY + 0.85, 6.2);
    this.add(mouth);
    const sill = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.7, 0.12, 0.7)), this.paint("sill", TEX.stone(), 1, 1, "#c9d2bc"));
    sill.position.set(-1, this.trailHeight(-1, 5.55) + 0.08, 5.55);
    sill.receiveShadow = true;
    this.add(sill);
    this.crag(9.2, 3.4, 2.2, 2.4, 1.8);
    this.crag(-14.2, 7.4, 2, 1.8, 1.6);
    this.crag(10.4, 9.2, 2.4, 2.6, 1.8);
    const steps = [
      { x: 1.2, z: 7.6 },
      { x: 2.4, z: 8.8 },
      { x: 3.6, z: 10 },
    ];
    for (const step of steps) {
      const slab = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.6, 0.08, 0.55)), this.paint("step", TEX.stone(), 1, 1, "#d5d8cc"));
      slab.position.set(step.x, this.trailHeight(step.x, step.z) + 0.1, step.z);
      slab.receiveShadow = true;
      this.add(slab);
    }
    this.tree(-8.4, -1.6, false, "white", 1.05, this.foot(-8.4, -1.6));
    this.tree(4.6, 1.1, true, "blue", 0.95, this.foot(4.6, 1.1));
    this.tree(-5.2, 6.8, false, "white", 1, this.foot(-5.2, 6.8));
    this.tree(2.2, 9.4, true, "white", 0.9, this.foot(2.2, 9.4));
    this.scatter(26, { minX: -15, maxX: 11, minZ: -6, maxZ: 12 }, false, (x, z) => this.nearSpine(x, z, 1.7) || (Math.abs(x + 1) < 2.2 && z > 5.2 && z < 8));
    this.tufts(1100, { minX: -15, maxX: 11, minZ: -6, maxZ: 12 }, (x, z) => this.nearSpine(x, z, 0.45));
    this.flowers(56, { minX: -14, maxX: 10, minZ: -5, maxZ: 11 }, (x, z) => this.nearSpine(x, z, 1.05));
    this.pebbles(36, { minX: -14, maxX: 10, minZ: -5, maxZ: 12 }, (x, z) => this.nearSpine(x, z, 0.9));
    this.sink(-7.4, 6.2);
    this.sink(6.2, 8.4);
    this.post("Sinkhole", "inspect:sink-sign", "inspect", -6.2, 6.4, "n");
    const marginY = this.foot(1.6, 4.2);
    const margin = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.7, 0.45, 0.06)), matte("#efe6d4"));
    margin.position.set(1.6, marginY + 1.05, 4.2);
    this.hot(margin, { id: "inspect:blaze-margin", kind: "inspect", label: "Blaze margin", x: 1.6, z: 4.2 });
    const noteY = this.foot(-2.2, 5.4);
    const caveNote = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.5, 0.32, 0.05)), matte("#d7d1c4"));
    caveNote.position.set(-2.2, noteY + 0.9, 5.4);
    this.hot(caveNote, { id: "inspect:cave-mouth", kind: "inspect", label: "Williams Cave", x: -2.2, z: 5.4 });
    if (!state.items.includes("brass-compass")) this.pickup("pickup:brass-compass", "Brass compass", -1.5, 0.55, 5.25, "#d4b15a");
    if (!state.items.includes("torn-chart")) this.pickup("pickup:torn-chart", "Torn chart", -0.45, 0.48, 5.05, "#efe6d4");
    if (!state.items.includes("beanie")) this.pickup("pickup:beanie", "Wool beanie", -9.2, 0.7, -1.4, "#6e2f3a");
    const boardY = this.foot(0.4, 3.5);
    const blaze = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.2, 0.8, 0.08)), this.paint("blazeboard", TEX.wood(), 1, 1, "#efe6d4"));
    blaze.position.set(0.4, boardY + 0.9, 3.5);
    blaze.castShadow = true;
    this.hot(blaze, { id: "puzzle:blaze", kind: "puzzle", label: "Blaze board", x: 0.4, z: 3.5 });
    this.post("Cottage", "exit:cottage", "exit", -14.4, 3.8, "w");
    this.post("Marina", "exit:marina", "exit", -13.2, -4.2, "s");
    this.post("Lookout", "exit:lookout", "exit", 6.4, 12.2, "n");
    this.exits.push({ zone: "cottage", spawn: "fromTrail", x: -15.2, z: 3.8, r: 1.15 });
    this.exits.push({ zone: "marina", spawn: "fromTrail", x: -14.2, z: -5.2, r: 1.2 });
    this.exits.push({ zone: "lookout", spawn: "fromTrail", x: 6.2, z: 12.4, r: 1.15 });
  }

  private cliffSkirt(): void {
    const cols = 22;
    const rows = 18;
    const positions = new Float32Array((cols + 1) * (rows + 1) * 3);
    const uvs = new Float32Array((cols + 1) * (rows + 1) * 2);
    const indices: number[] = [];
    for (let j = 0; j <= rows; j += 1) {
      const t = j / rows;
      const z = 1.18 - Math.pow(t, 1.25) * 16;
      const y = -Math.pow(t, 0.62) * 22 + Math.sin(t * 16) * 0.45;
      for (let i = 0; i <= cols; i += 1) {
        const x = -26 + (i / cols) * 52 + Math.sin(i * 0.7 + t * 3) * t * 1.6;
        const n = j * (cols + 1) + i;
        positions[n * 3] = x;
        positions[n * 3 + 1] = y;
        positions[n * 3 + 2] = z;
        uvs[n * 2] = i / 4;
        uvs[n * 2 + 1] = j / 3;
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = j * (cols + 1) + i;
        indices.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
    const geo = this.g(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.paint("skirt", TEX.stone(), 1, 1, "#cfc6b4"));
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.add(mesh);
  }

  private buttress(x: number, z: number): void {
    const rocks: [number, number, number, number][] = [
      [0.15, -0.6, 1.7, 1.15],
      [-1.6, -2.8, 2.3, 1.7],
      [-3.6, -6.2, 2.8, 2.2],
    ];
    rocks.forEach(([dz, y, s, sy], i) => {
      const mesh = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(1, 0)),
        this.paint(`butt${i % 3}`, TEX.stone(), 1, 1, i === 0 ? "#d8d2c2" : i === 1 ? "#b7c2a4" : "#8f9788"),
      );
      mesh.position.set(x, y, z + dz);
      mesh.scale.set(s, sy, s * 0.8);
      mesh.rotation.set(0.4 + i, i * 0.8, 0.2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.add(mesh);
    });
    this.tree(x * 0.92, z + 0.2, false, undefined, 0.7, 0.15);
  }

  private boulder(x: number, z: number, scale: number, block = false): void {
    const y = this.foot(x, z);
    const parts: [number, number, number, number, number, string][] = [
      [0, 0.42, 0, 1, 0.7, "#b9b6aa"],
      [0.42, 0.78, 0.16, 0.68, 0.5, "#9aaa78"],
      [-0.34, 0.58, -0.12, 0.55, 0.42, "#d4cfc2"],
    ];
    parts.forEach(([ox, oy, oz, s, sy, color], i) => {
      const mesh = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(0.8, 0)),
        this.paint(`rock${color}`, TEX.stone(), 1, 1, color),
      );
      mesh.position.set(x + ox * scale, y + oy * scale, z + oz * scale);
      mesh.scale.set(s * scale, sy * scale, s * scale * 0.9);
      mesh.rotation.set(i * 0.4, i * 0.9, 0.15);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.add(mesh);
    });
    if (block) this.obstacles.push({ x, z, r: 0.75 * scale });
  }

  private crag(x: number, z: number, w: number, h: number, d: number): void {
    this.boulder(x, z, Math.max(w, h, d) * 0.5, true);
  }

  private horizonRidge(x: number, z: number, width: number, height: number, baseY: number): void {
    const hills = Math.max(4, Math.round(width / 18));
    for (let i = 0; i < hills; i += 1) {
      const px = x - width * 0.42 + (hills === 1 ? 0 : (i / (hills - 1)) * width * 0.84);
      const h = height * (0.45 + (i % 3) * 0.28);
      const mesh = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(1, 0)),
        this.paint(`hill${i % 3}`, TEX.grass(), 1, 1, i % 2 ? "#8fb85a" : "#6f9450"),
      );
      mesh.position.set(px, baseY + h * 0.45, z + (i % 2) * 4);
      mesh.scale.set(Math.min(7.5, (width / hills) * 0.42), h * 1.35, 5.5);
      mesh.rotation.y = i * 0.5;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.add(mesh);
      if (i % 2 === 0) this.tree(px, z + (i % 2) * 2.2, false, undefined, 0.6 + (i % 3) * 0.25, baseY + h * 0.55);
    }
  }

  private sink(x: number, z: number): void {
    const gy = this.foot(x, z) + 0.04;
    const pit = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.9, 18)), this.own(matte("#1a1612")));
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(x, gy, z);
    this.add(pit);
    const lip = new THREE.Mesh(this.g(new THREE.RingGeometry(0.85, 1.15, 18)), this.paint("liplimestone", TEX.stone(), 1, 1, "#b7b1a4"));
    lip.rotation.x = -Math.PI / 2;
    lip.position.set(x, gy + 0.01, z);
    this.add(lip);
    this.hazards.push({ kind: "sinkhole", x, z, r: 0.75 });
  }

  private buildLookout(state: SaveState): void {
    this.bounds = { minX: -12, maxX: 12, minZ: -8, maxZ: 12.4 };
    this.spawns = { default: { x: 0, z: 1.85, yaw: Math.PI }, fromTrail: { x: 0, z: 1.95, yaw: Math.PI } };
    this.plot(this.paint("cap", TEX.caprock(), 4, 3), 0, 7.1, 24, 11.6);
    this.plot(this.paint("rimgrass", TEX.grass(), 3, 2, "#e7f0c8"), -8.2, 6.4, 7.2, 9.2, 0.04);
    this.plot(this.paint("rimgrass", TEX.grass(), 3, 2, "#e7f0c8"), 9.6, 7.4, 5.4, 7.2, 0.04);
    this.cliffSkirt();
    this.buttress(-2.5, 0.15);
    this.buttress(2.7, -0.05);
    this.water(0, -48, 240, 150, -22, 1);
    const rail = this.paint("rail", TEX.wood(), 2, 1, "#6b4228");
    this.solid(9, 0.48, 0.1, rail, -6.4, 0.28, 1.45, true);
    this.solid(6, 0.48, 0.1, rail, 7.6, 0.28, 1.45, true);
    const rimCedars: [number, number, number][] = [[-5.2, 0.55, 1.2], [5.4, 0.7, 1.05], [-8.4, 2.4, 0.9], [3.2, 5.8, 0.85]];
    for (const [x, z, scale] of rimCedars) {
      this.tree(x, z, true, undefined, scale);
      const root = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.7, 0.12, 0.28)), this.bootArt().cedarBark);
      root.position.set(x, 0.06, z + 0.35);
      root.castShadow = true;
      this.add(root);
    }
    this.sway.push(...this.zoneGroup.children.filter((child) => child.position.z < 1.2 && child.position.y > 1));
    this.tufts(260, { minX: -11, maxX: 11, minZ: 2.2, maxZ: 11 }, (x, z) => Math.abs(x) < 1.6 && z < 6);
    this.flowers(28, { minX: -10, maxX: 10, minZ: 3, maxZ: 10 }, (x, z) => Math.abs(x) < 2.4 && z < 8);
    this.pebbles(22, { minX: -9, maxX: 9, minZ: 1.4, maxZ: 8 });
    this.horizonRidge(0, -64, 80, 9, -22);
    this.boulder(8.1, 1.7, 1.35, true);
    const door = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.8, 1.15, 0.1)), this.paint("vaultdoor", TEX.wood(), 1, 1, "#8a6a3a"));
    door.position.set(8, 0.7, 2.45);
    door.castShadow = true;
    this.hot(door, { id: "puzzle:vault", kind: "puzzle", label: "Lens vault", x: 8, z: 2.6 });
    const seam = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.55, 0.4, 0.05)), matte("#efe6d4"));
    seam.position.set(6.55, 1.15, 2.15);
    this.hot(seam, { id: "inspect:alcove", kind: "inspect", label: "Alcove seam", x: 6.55, z: 2.2 });
    const plaquePost = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 6)), this.bootArt().cedarBark);
    plaquePost.position.set(-3.4, 0.55, 3.4);
    plaquePost.castShadow = true;
    const plaque = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.15, 0.5, 0.06)), this.paint("plaque", TEX.wood(), 1, 1, "#f4ead4"));
    plaque.position.set(-3.4, 1.2, 3.4);
    plaque.castShadow = true;
    this.add(plaquePost);
    this.hot(plaque, { id: "inspect:view-plaque", kind: "inspect", label: "Lookout plaque", x: -3.4, z: 3.4 });
    const starBase = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.28, 0.34, 0.7, 6)), this.paint("starbase", TEX.stone(), 1, 1, "#d9d3c4"));
    starBase.position.set(1.6, 0.35, 3.1);
    const star = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16)),
      this.own(matte("#d9c27a", undefined, { metalness: 0.45, roughness: 0.35, emissive: "#d9c27a", emissiveIntensity: state.time === "night" ? 0.45 : 0.05 })),
    );
    star.rotation.x = Math.PI / 2;
    star.position.set(1.6, 0.78, 3.1);
    this.add(starBase);
    this.hot(star, { id: "inspect:star-plate", kind: "inspect", label: "Star plate", x: 1.6, z: 3.1 });
    this.headland(-28, -46, "Cape Dundas", -22);
    this.headland(22, -58, "Cabot Head", -22);
    this.lighthouse(-9.5, -22, 2.15, -19.4);
    this.beamAt(-9.5, -22, 32, -19.4);
    const drop = new THREE.Mesh(this.g(new THREE.PlaneGeometry(14, 8)), this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })));
    drop.rotation.x = -Math.PI / 2;
    drop.position.set(1.2, 0.02, -3.2);
    drop.userData.ground = true;
    this.add(drop);
    this.hazards.push({ kind: "cliff", x: 1.2, z: -2, r: 1, box: { minX: -1.8, maxX: 4.4, minZ: -8, maxZ: 1.05 } });
    this.post("Bruce Trail", "exit:trail", "exit", 0, 11.2, "s");
    this.exits.push({ zone: "trail", spawn: "fromLookout", x: 0, z: 12, r: 1.1 });
  }

  private headland(x: number, z: number, label: string, baseY = -22): void {
    const rocks: [number, number, number, number, number, number][] = [
      [0, 1.6, 0.4, 5.2, 3.2, 4.4],
      [1.6, 3.4, -0.6, 3.4, 2.6, 3.1],
      [-1.8, 2.4, 1.1, 2.8, 2.2, 2.6],
      [0.4, 5.2, 0.2, 2.2, 2.4, 2.0],
    ];
    rocks.forEach(([ox, oy, oz, sx, sy, sz], i) => {
      const mesh = new THREE.Mesh(
        this.g(new THREE.DodecahedronGeometry(1, 0)),
        this.paint(`head${i}`, TEX.stone(), 1, 1, i === 3 ? "#9aaa78" : i % 2 ? "#c9c3b4" : "#8e9788"),
      );
      mesh.position.set(x + ox, baseY + oy, z + oz);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.y = i * 0.7;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.add(mesh);
    });
    this.tree(x + 0.5, z, false, undefined, 0.85, baseY + 6.4);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = "#f4ead4";
    ctx.font = "600 28px Palatino, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 128, 40);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(this.own(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })) as THREE.SpriteMaterial);
    sprite.position.set(x, baseY + 9.2, z);
    sprite.scale.set(6, 1.5, 1);
    this.add(sprite);
  }

  private cursorAt(clientX: number, clientY: number): { kind: CursorKind; label: string } {
    const hit = this.pick(clientX, clientY);
    if (hit?.hot) {
      if (hit.hot.kind === "npc") return { kind: "talk", label: hit.hot.label };
      if (hit.hot.kind === "pickup") return { kind: "hand", label: hit.hot.label };
      if (hit.hot.kind === "exit") return { kind: hit.hot.dir ?? "n", label: hit.hot.label };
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
    const meshes = this.hotspots.map((hot) => hot.mesh);
    const hits = this.ray.intersectObjects(meshes, true);
    if (hits[0]) {
      let node: THREE.Object3D | null = hits[0].object;
      while (node && !node.userData.hot) node = node.parent;
      if (node?.userData.hot) return { hot: node.userData.hot as Hotspot };
    }
    const grounds = this.zoneGroup.children.filter((child) => child.userData.ground);
    const ghit = this.ray.intersectObjects(grounds, false)[0];
    if (ghit) return { point: ghit.point };
    return null;
  }
}
