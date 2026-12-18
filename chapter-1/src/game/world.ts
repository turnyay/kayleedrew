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

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 240);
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
  private dist = 8;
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
  private readonly uvLight: THREE.PointLight;
  private waterUniforms = { uTime: { value: 0 } };
  private skyUniforms = {
    uTop: { value: new THREE.Color("#7eb6dd") },
    uHorizon: { value: new THREE.Color("#f2c79a") },
  };
  private stars: THREE.Points;
  private snow: THREE.Points;
  private snowCelebrate = false;
  private beam: { light: THREE.SpotLight; target: THREE.Object3D; x: number; z: number; power: number } | null = null;
  private mirrorRT: THREE.WebGLRenderTarget | null = null;
  private mirrorCam: THREE.PerspectiveCamera | null = null;
  private mirrorMesh: THREE.Mesh | null = null;
  private readonly scratch = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor("#f2c79a");
    this.scene.fog = new THREE.Fog("#f2c79a", 28, 78);

    this.ambient = new THREE.AmbientLight("#fff4e5", 0.45);
    this.hemi = new THREE.HemisphereLight("#9fd0ef", "#6a8f55", 0.7);
    this.sun = new THREE.DirectionalLight("#ffd7a1", 1.35);
    this.sun.position.set(24, 36, 14);
    this.sun.castShadow = false;
    const fill = new THREE.DirectionalLight("#fff6e8", 0.55);
    fill.position.set(-8, 10, 12);
    this.scene.add(this.ambient, this.hemi, this.sun, fill);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(140, 20, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        glslVersion: GLSL1,
        uniforms: this.skyUniforms,
        vertexShader: "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "varying vec3 vPos; uniform vec3 uTop; uniform vec3 uHorizon; void main(){ float h = normalize(vPos).y; gl_FragColor = vec4(mix(uHorizon, uTop, smoothstep(-0.02, 0.55, h)), 1.0); }",
      }),
    );
    this.scene.add(sky);

    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * 1.1;
      const r = 90;
      starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = 20 + Math.sin(phi) * r;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#fff8e8", size: 0.55, sizeAttenuation: true }));
    this.stars.visible = false;
    this.scene.add(this.stars);

    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i += 1) {
      snowPos[i * 3] = (Math.random() - 0.5) * 30;
      snowPos[i * 3 + 1] = Math.random() * 12;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    this.snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: "#ffffff", size: 0.06 }));
    this.snow.visible = false;
    this.scene.add(this.snow);

    this.rig = createAvatar();
    this.partnerRig = createAvatar();
    this.player = this.rig.group;
    this.partner = this.partnerRig.group;
    this.partner.visible = false;
    this.uvLight = new THREE.PointLight("#6d5cff", 0, 5.5, 2);
    this.uvLight.position.set(0, 1.3, 0.2);
    this.player.add(this.uvLight);
    this.scene.add(this.player, this.partner, this.zoneGroup);
    this.resize();
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    this.renderer.setSize(width, height, false);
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
    this.aim.set(pose.x, 0, pose.z);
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
    this.player.position.set(x, 0, z);
    this.player.rotation.y = yaw;
  }

  zoom(delta: number): void {
    this.dist = Math.max(4.5, Math.min(14, this.dist + delta));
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
    else this.buildLookout();
    this.applySky(state.time);
    if (!keep) {
      const at = this.spawns[spawn] ?? this.spawns.default ?? { x: 0, z: 1, yaw: 0 };
      this.place(at.x, at.z, at.yaw);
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
    this.player.position.set(this.px, 0, this.pz);
    this.player.rotation.y = this.face;
    animateWalk(this.rig, this.moving, this.clock);
    if (this.partner.visible) animateWalk(this.partnerRig, true, this.clock + 1);
    this.updateCamera();
    this.updateBeam();
    this.updateSnow(total);
    this.renderMirror();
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
    this.camera.position.set(
      this.px + Math.sin(this.lookYaw) * this.dist * cos,
      1.45 + Math.sin(this.lookPitch) * this.dist,
      this.pz + Math.cos(this.lookYaw) * this.dist * cos,
    );
    this.camera.lookAt(this.px, 1.25, this.pz);
  }

  private updateBeam(): void {
    if (!this.beam) return;
    const angle = this.clock * 0.65;
    this.beam.target.position.set(this.beam.x + Math.cos(angle) * 16, 1.2, this.beam.z + Math.sin(angle) * 16);
    this.beam.light.intensity = this.time === "night" ? this.beam.power : 0;
  }

  private updateSnow(dt: number): void {
    const show = this.time === "night" || this.snowCelebrate;
    this.snow.visible = show;
    if (!show) return;
    const attr = this.snow.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i += 1) {
      let y = attr.getY(i) - dt * (this.snowCelebrate ? 1.4 : 0.6);
      if (y < 0) y = 10;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  }

  private renderMirror(): void {
    if (!this.mirrorMesh || !this.mirrorCam || !this.mirrorRT || this.zone !== "cottage") return;
    this.mirrorMesh.visible = false;
    this.mirrorCam.position.set(3.8, 1.5, -3.15);
    this.mirrorCam.lookAt(this.px, 1.45, this.pz);
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.render(this.scene, this.mirrorCam);
    this.renderer.setRenderTarget(null);
    this.mirrorMesh.visible = true;
  }

  private applySky(time: "day" | "night"): void {
    this.time = time;
    const day = time === "day";
    this.skyUniforms.uTop.value.set(day ? "#7eb6dd" : "#14182e");
    this.skyUniforms.uHorizon.value.set(day ? "#f3c99a" : "#243044");
    this.scene.fog = new THREE.Fog(day ? "#f3c99a" : "#1a2233", day ? 26 : 18, day ? 80 : 58);
    this.renderer.setClearColor(day ? "#f3c99a" : "#14182e");
    this.ambient.intensity = day ? 0.55 : 0.42;
    this.hemi.color.set(day ? "#b7daf3" : "#8ea4d4");
    this.hemi.groundColor.set(day ? "#73925a" : "#3d4a3a");
    this.hemi.intensity = day ? 0.72 : 0.55;
    this.sun.color.set(day ? "#ffd7a1" : "#c5d4f5");
    this.sun.intensity = day ? 1.25 : 0.55;
    this.sun.position.set(day ? 24 : -16, day ? 36 : 18, 12);
    this.stars.visible = !day;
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

  private solid(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, block = false): THREE.Mesh {
    const mesh = new THREE.Mesh(this.g(new THREE.BoxGeometry(w, h, d)), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = h > 0.4;
    mesh.receiveShadow = true;
    this.add(mesh);
    if (block) {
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
    return mesh;
  }

  private ground(material: THREE.Material, size = 46): void {
    const mesh = new THREE.Mesh(this.g(new THREE.CircleGeometry(size, 28)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.userData.ground = true;
    this.add(mesh);
  }

  private water(x: number, z: number, w: number, d: number, y = -0.08): void {
    const material = this.own(new THREE.ShaderMaterial({
      transparent: true,
      glslVersion: GLSL1,
      uniforms: this.waterUniforms,
      vertexShader: "uniform float uTime; varying float vH; void main(){ vec3 p = position; vH = sin(p.x*0.35+uTime*1.3)*0.12 + cos(p.y*0.25+uTime)*0.08; p.z += vH; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }",
      fragmentShader: "varying float vH; void main(){ vec3 deep = vec3(0.05,0.45,0.52); vec3 shallow = vec3(0.62,0.9,0.86); gl_FragColor = vec4(mix(deep, shallow, smoothstep(-0.08,0.12,vH)), 0.94); }",
    }));
    const mesh = new THREE.Mesh(this.g(new THREE.PlaneGeometry(w, d, 24, 24)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.add(mesh);
  }

  private hot(mesh: THREE.Object3D, hot: Omit<Hotspot, "mesh">): void {
    const full: Hotspot = { ...hot, mesh };
    mesh.userData.hot = full;
    this.hotspots.push(full);
    this.add(mesh);
  }

  private post(label: string, id: string, kind: Hotspot["kind"], x: number, z: number, dir: Hotspot["dir"]): void {
    const board = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.9, 0.42, 0.08)), matte("#f4ead4"));
    board.position.set(x, 1.5, z);
    const pole = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6)), matte("#6b4228"));
    pole.position.set(x, 0.75, z);
    this.add(pole);
    this.hot(board, { id, kind, label, x, z, dir });
  }

  private tree(x: number, z: number, cedar = false, blaze?: "white" | "blue"): void {
    const trunk = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 5)), matte("#ffffff", TEX.bark()));
    trunk.position.set(x, 0.55, z);
    const leaves = new THREE.Mesh(
      this.g(new THREE.ConeGeometry(cedar ? 0.55 : 1.05, cedar ? 2.8 : 2.2, 6)),
      matte(cedar ? "#1e4d3a" : "#2f6b3a"),
    );
    leaves.position.set(x, cedar ? 2.1 : 1.8, z);
    this.add(trunk);
    this.add(leaves);
    if (blaze) {
      const mark = new THREE.Mesh(this.g(new THREE.PlaneGeometry(0.16, 0.28)), matte(blaze === "white" ? "#f7f4ee" : "#1d4e89"));
      mark.position.set(x, 0.9, z + 0.16);
      this.add(mark);
    }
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
      this.tree(x, z, cedar || rnd() > 0.72);
    }
  }

  private lighthouse(x: number, z: number, scale = 1): void {
    const white = matte("#f4f1ea");
    const red = matte("#9c2b2b");
    const tower = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.55 * scale, 0.85 * scale, 4.2 * scale, 10)), white);
    tower.position.set(x, 2.1 * scale, z);
    tower.castShadow = true;
    const lamp = new THREE.Mesh(
      this.g(new THREE.CylinderGeometry(0.48 * scale, 0.48 * scale, 0.7 * scale, 10)),
      this.own(matte("#d9f6ff", undefined, { emissive: "#fff1c4", emissiveIntensity: 0.7 })),
    );
    lamp.position.set(x, 4.4 * scale, z);
    const roof = new THREE.Mesh(this.g(new THREE.ConeGeometry(0.7 * scale, 0.7 * scale, 10)), red);
    roof.position.set(x, 5 * scale, z);
    this.add(tower);
    this.add(lamp);
    this.add(roof);
    this.obstacles.push({ x, z, r: 0.9 * scale });
  }

  private beamAt(x: number, z: number, power: number): void {
    const light = new THREE.SpotLight("#fff4d0", 0, 36, Math.PI / 8, 0.45, 1);
    light.position.set(x, 5.2, z);
    const target = new THREE.Object3D();
    target.position.set(x + 8, 1, z);
    light.target = target;
    this.add(light);
    this.add(target);
    this.beam = { light, target, x, z, power };
  }

  private pickup(id: string, label: string, x: number, y: number, z: number, color: string): void {
    const mesh = new THREE.Mesh(this.g(new THREE.OctahedronGeometry(0.28)), this.own(matte(color, undefined, { emissive: color, emissiveIntensity: 0.45 })));
    mesh.position.set(x, y, z);
    this.hot(mesh, { id, kind: "pickup", label, x, z });
  }

  private person(id: string, label: string, x: number, z: number, shirt: string): void {
    const group = new THREE.Group();
    const body = new THREE.Mesh(this.g(new THREE.CapsuleGeometry(0.22, 0.7, 4, 8)), matte(shirt));
    body.position.y = 0.85;
    const head = new THREE.Mesh(this.g(new THREE.SphereGeometry(0.16, 10, 8)), matte("#e2b898"));
    head.position.y = 1.45;
    group.add(body, head);
    group.position.set(x, 0, z);
    this.hot(group, { id, kind: "npc", label, x, z });
  }

  private buildCottage(state: SaveState): void {
    this.bounds = { minX: -6.2, maxX: 6.4, minZ: -3.4, maxZ: 7.2 };
    this.spawns = {
      default: { x: 0, z: 1.2, yaw: 0 },
      fromTown: { x: 0, z: 4.6, yaw: Math.PI },
      fromTrail: { x: 3.4, z: 3.2, yaw: -1.2 },
    };
    this.ground(matte("#ffffff", TEX.grass()));
    this.water(0, -8, 18, 8, -0.2);
    this.solid(14, 2.6, 0.25, matte("#ffffff", TEX.plaster()), 0, 1.3, -4.7);
    this.solid(0.25, 2.6, 8, matte("#ffffff", TEX.plaster()), -6.2, 1.3, -1, true);
    this.solid(0.25, 2.6, 4.2, matte("#ffffff", TEX.plaster()), 6.2, 1.3, -2.6, true);
    this.solid(2.4, 2.2, 0.2, matte("#6a4630", TEX.wood()), -4.6, 1.1, -4.55);
    this.solid(2.2, 2.4, 0.2, matte("#6a4630", TEX.wood()), 3.8, 1.2, -4.5);
    const rug = COTTAGE_PROPS.find((prop) => prop.kind === "rug");
    if (rug) this.solid(3.2, 0.04, 2.2, matte("#8f3d3a"), rug.x, 0.03, rug.z);
    this.solid(1.8, 0.5, 1.1, matte("#9a6540", TEX.wood()), -4.2, 0.3, 1.5, true);
    this.solid(1.4, 0.7, 0.7, matte("#8a5a32", TEX.wood()), -3.6, 0.4, -3, true);
    this.solid(2.2, 1.3, 0.6, matte("#d9d3c8", TEX.stone()), 0.2, 0.65, -4, true);
    this.solid(0.5, 0.5, 0.5, matte("#6b4228", TEX.wood()), -1.5, 0.3, 0.4);
    const glass = this.own(new THREE.MeshStandardMaterial({ color: "#9fd7e2", transparent: true, opacity: 0.45, roughness: 0.1 }));
    this.solid(1.6, 1.1, 0.06, glass, 0.1, 1.6, -4.55);
    if (!this.mirrorRT) this.mirrorRT = new THREE.WebGLRenderTarget(256, 256);
    if (!this.mirrorCam) this.mirrorCam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    const mirror = new THREE.Mesh(this.g(new THREE.PlaneGeometry(0.62, 1.05)), this.own(new THREE.MeshBasicMaterial({ map: this.mirrorRT.texture })));
    mirror.position.set(3.8, 1.45, -4.35);
    this.mirrorMesh = mirror;
    this.add(mirror);
    const clock = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.28, 0.28, 0.12)), matte("#e8d7b0"));
    clock.position.set(0.2, 1.5, -3.7);
    this.hot(clock, { id: "clock", kind: "clock", label: "Vintage alarm clock", x: 0.2, z: -2.4 });
    const board = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1.1, 0.8)), matte("#a36b3c"));
    board.position.set(-3.6, 1.7, -4.5);
    this.hot(board, { id: "inspect:corkboard", kind: "inspect", label: "Corkboard", x: -3.6, z: -3.2 });
    const windowHot = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1.2, 0.8)), this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })));
    windowHot.position.set(0.1, 1.6, -4.4);
    this.hot(windowHot, { id: "inspect:window", kind: "inspect", label: "Bay window", x: 0.1, z: -3.3 });
    if (!state.items.includes("glasses")) this.pickup("pickup:glasses", "Tortoiseshell glasses", -2.2, 0.9, -1.6, "#6a3e22");
    if (!state.items.includes("flannel")) this.pickup("pickup:flannel", "Plaid flannel", -1.2, 0.85, 0.6, "#8f2e2a");
    if (!state.items.includes("cottage-key")) this.pickup("pickup:cottage-key", "Cottage key", 1.5, 1.05, 0.4, "#d4b15a");
    if (!state.items.includes("bucket-hat")) this.pickup("pickup:bucket-hat", "Explorer bucket hat", 1.9, 1.2, 1.1, "#c2a36b");
    if (!state.items.includes("uv-flashlight")) this.pickup("pickup:uv-flashlight", "Trail pack", 1.2, 0.9, 1.5, "#6d5cff");
    this.post("To Main Street", "exit:downtown", "exit", 0, 6.4, "s");
    this.post("To the Bruce Trail", "exit:trail", "exit", 5.6, 3.4, "e");
    this.exits.push({ zone: "downtown", spawn: "fromCottage", x: 0, z: 6.5, r: 1 });
    this.exits.push({ zone: "trail", spawn: "fromCottage", x: 5.8, z: 3.5, r: 1 });
    this.tree(-5.2, 5.4, true);
    this.tree(5.4, 6.2);
  }

  private buildDowntown(state: SaveState): void {
    this.bounds = { minX: -17, maxX: 17, minZ: -2.2, maxZ: 6.4 };
    this.spawns = {
      default: { x: -12, z: 2, yaw: 0.4 },
      fromCottage: { x: -13, z: 2.2, yaw: 0.5 },
      fromMarina: { x: 13, z: 2.2, yaw: 2.4 },
    };
    this.ground(matte("#cbb892"));
    this.solid(36, 0.08, 3.2, matte("#ffffff", TEX.plank()), 0, 0.04, 2.2);
    const shops: [number, string, string][] = [
      [-10, "General Store", "#d9c7a4"],
      [-4, "Café & Bakery", "#f0d8c0"],
      [3, "Post Office", "#e7e1d4"],
      [10, "Outfitter", "#d7c3a2"],
    ];
    for (const [x, label, color] of shops) {
      this.solid(4.4, 2.6, 2.4, matte(color, TEX.plaster()), x, 1.3, -1.3, true);
      this.solid(4.8, 0.3, 2.8, matte("#ffffff", TEX.shingle()), x, 2.7, -1.3);
      const sign = new THREE.Mesh(this.g(new THREE.PlaneGeometry(2.4, 0.5)), new THREE.MeshBasicMaterial({ map: TEX.sign(label) }));
      sign.position.set(x, 2.15, -0.05);
      this.add(sign);
      const windowMat = this.own(matte("#ffd7a8", undefined, { emissive: "#ffb15a", emissiveIntensity: this.time === "night" ? 0.8 : 0.2 }));
      this.solid(0.7, 0.7, 0.08, windowMat, x - 0.8, 1.3, -0.05);
      this.solid(0.7, 0.7, 0.08, windowMat, x + 0.8, 1.3, -0.05);
    }
    this.solid(1.4, 0.4, 0.4, matte("#6b4228", TEX.wood()), 2, 0.35, 4.2);
    this.solid(1.4, 0.4, 0.4, matte("#6b4228", TEX.wood()), -8, 0.35, 4.4);
    this.person("npc:nora", "Nora Bellamy", -4, 1.3, "#b5524a");
    if (!state.items.includes("trench")) this.pickup("pickup:trench", "Detective trench", -6.2, 0.9, 1.1, "#c4a574");
    this.tree(-15, 5.2, true);
    this.tree(15, 5.4);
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
    this.ground(matte("#ffffff", TEX.sand()));
    this.water(0, -8, 36, 16, -0.15);
    this.solid(28, 0.12, 3, matte("#ffffff", TEX.plank()), 0, 0.08, 1.2);
    this.solid(3, 0.1, 1.4, matte("#ffffff", TEX.plank()), 4, 0.1, -0.4);
    this.lighthouse(8, -0.2, 1);
    this.beamAt(8, -0.2, 12);
    this.boat(-4, -3.2);
    this.boat(1.5, -4);
    this.boat(12, -3.4);
    this.solid(2.2, 1.6, 1.6, matte("#d9c7a4", TEX.wood()), -6, 0.8, 3.2, true);
    this.person("npc:hugh", "Captain Hugh MacLeod", -3.4, 3.1, "#1f4d6a");
    if (state.time === "day") this.person("npc:owen", "Owen Redpath", 2.2, 7.4, "#3d6b45");
    else this.post("Owen's board", "inspect:owen-sign", "inspect", 2.2, 7.2, "n");
    if (state.time === "night") this.person("npc:priya", "Dr. Priya Nair", 11, 4.2, "#24345c");
    else this.post("Bayside Astronomy", "inspect:priya-sign", "inspect", 11, 4.2, "e");
    if (!state.items.includes("slicker")) this.pickup("pickup:slicker", "Rain slicker", -8.5, 1, 4.2, "#e1b000");
    if (!state.items.includes("phone-charm")) this.pickup("pickup:phone-charm", "Lighthouse charm", 6.4, 0.8, 0.8, "#e4c56a");
    const lamp = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 8)), matte("#f4f1ea"));
    lamp.position.set(8, 0.4, 0.6);
    this.hot(lamp, { id: "inspect:lamp-plaque", kind: "inspect", label: "Under the lamp", x: 8, z: 0.7 });
    if (!state.items.includes("prism-lens") && state.time === "night" && state.uvOn && state.puzzles.includes("cipher")) {
      this.pickup("pickup:prism-lens", "Prism lens", 8.3, 0.55, 0.35, "#d9f6ff");
    }
    this.tree(-14, 9, true);
    this.tree(14, 9, true);
    this.post("Main Street", "exit:downtown", "exit", -14.6, 3, "w");
    this.post("Bruce Trail", "exit:trail", "exit", 14.6, 6.2, "e");
    this.exits.push({ zone: "downtown", spawn: "fromMarina", x: -15.4, z: 3, r: 1.1 });
    this.exits.push({ zone: "trail", spawn: "fromMarina", x: 15.2, z: 6.4, r: 1.1 });
  }

  private boat(x: number, z: number): void {
    const hull = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.8, 0.35, 0.7)), matte("#f4f1ea"));
    hull.position.set(x, 0.15, z);
    const cabin = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.6, 0.35, 0.45)), matte("#9c2b2b"));
    cabin.position.set(x + 0.2, 0.4, z);
    this.add(hull);
    this.add(cabin);
  }

  private buildTrail(state: SaveState): void {
    this.bounds = { minX: -16, maxX: 12, minZ: -8, maxZ: 13 };
    this.spawns = {
      default: { x: -8, z: 2, yaw: 0.8 },
      fromCottage: { x: -12, z: 5, yaw: 0.7 },
      fromMarina: { x: -10, z: -2, yaw: 0.4 },
      fromLookout: { x: 6, z: 9, yaw: Math.PI },
    };
    this.ground(matte("#ffffff", TEX.dirt()));
    this.solid(2.2, 0.06, 18, matte("#c4a06a"), -6, 0.04, 2);
    this.solid(10, 0.06, 2, matte("#c4a06a"), 1, 0.04, -4);
    this.solid(2, 0.06, 12, matte("#c4a06a"), 5, 0.04, 4);
    this.solid(3.2, 1.8, 2.4, matte("#ffffff", TEX.stone()), 4.2, 0.9, -5.4, true);
    this.solid(1.4, 1.4, 1.2, matte("#b7b1a4", TEX.stone()), 2.6, 0.7, -4.2);
    this.tree(-2, -5.2, false, "white");
    this.tree(0.2, -2.2, true, "blue");
    this.tree(7, 2, false, "white");
    this.tree(-9, 0, true, "white");
    const avoid = (x: number, z: number) => Math.abs(x + 4) < 2.2 || (z < -2 && z > -6 && x > -1 && x < 8) || (x > 3 && x < 8);
    this.scatter(16, { minX: -15, maxX: 11, minZ: -7, maxZ: 12 }, true, avoid);
    this.sink(-3.2, 6.4);
    this.sink(8.2, 1.2);
    this.post("Sinkhole", "inspect:sink-sign", "inspect", -3.2, 5.2, "n");
    if (!state.items.includes("brass-compass")) this.pickup("pickup:brass-compass", "Brass compass", 3.4, 0.7, -3.1, "#d4b15a");
    if (!state.items.includes("torn-chart")) this.pickup("pickup:torn-chart", "Torn chart", 4.3, 0.55, -2.8, "#efe6d4");
    if (!state.items.includes("beanie")) this.pickup("pickup:beanie", "Wool beanie", -8.2, 1.1, 2.4, "#6e2f3a");
    const blaze = new THREE.Mesh(this.g(new THREE.BoxGeometry(1.2, 0.8, 0.1)), matte("#efe6d4"));
    blaze.position.set(1.2, 1.1, -1.2);
    this.hot(blaze, { id: "puzzle:blaze", kind: "puzzle", label: "Blaze board", x: 1.2, z: -1.2 });
    this.post("Cottage", "exit:cottage", "exit", -14.2, 6, "w");
    this.post("Marina", "exit:marina", "exit", -13.2, -3.2, "s");
    this.post("Lookout", "exit:lookout", "exit", 7.2, 11.2, "n");
    this.exits.push({ zone: "cottage", spawn: "fromTrail", x: -14.8, z: 6.2, r: 1.1 });
    this.exits.push({ zone: "marina", spawn: "fromTrail", x: -14, z: -4.2, r: 1.1 });
    this.exits.push({ zone: "lookout", spawn: "fromTrail", x: 7.4, z: 12.2, r: 1.1 });
  }

  private sink(x: number, z: number): void {
    const pit = new THREE.Mesh(this.g(new THREE.CircleGeometry(0.9, 16)), this.own(matte("#1a1612")));
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(x, 0.03, z);
    this.add(pit);
    this.hazards.push({ kind: "sinkhole", x, z, r: 0.75 });
  }

  private buildLookout(): void {
    this.bounds = { minX: -12, maxX: 12, minZ: -8, maxZ: 12.4 };
    this.spawns = { default: { x: 0, z: 6, yaw: Math.PI }, fromTrail: { x: 0, z: 8, yaw: Math.PI } };
    this.ground(matte("#ffffff", TEX.stone()), 40);
    this.water(0, -28, 70, 36, -16);
    this.solid(24, 12, 2, matte("#d7d1c6", TEX.stone()), 0, -4, -7, true);
    this.solid(10, 0.9, 0.15, matte("#6b4228", TEX.wood()), -6, 0.5, -2, true);
    this.solid(6, 0.9, 0.15, matte("#6b4228", TEX.wood()), 7, 0.5, -2, true);
    this.tree(-4, 3, true);
    this.tree(4.5, 4, true);
    this.tree(-7, 7, true);
    this.solid(2.4, 1.6, 1.6, matte("#c5bfb2", TEX.stone()), 8, 0.8, 1.6, true);
    const door = new THREE.Mesh(this.g(new THREE.BoxGeometry(0.8, 1.1, 0.12)), matte("#8a6a3a"));
    door.position.set(8, 0.7, 2.5);
    this.hot(door, { id: "puzzle:vault", kind: "puzzle", label: "Lens vault", x: 8, z: 2.6 });
    const plaque = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1.1, 0.5)), matte("#f4ead4"));
    plaque.position.set(-2, 1.2, 1);
    this.hot(plaque, { id: "inspect:view-plaque", kind: "inspect", label: "Lookout plaque", x: -2, z: 1.2 });
    this.headland(-18, -24, "Cape Dundas");
    this.headland(16, -30, "Cabot Head");
    this.lighthouse(-10, -18, 0.45);
    this.beamAt(-10, -18, 6);
    this.hazards.push({ kind: "cliff", x: 2, z: -5, r: 1, box: { minX: -1.2, maxX: 5.2, minZ: -7.5, maxZ: -3.1 } });
    this.post("Bruce Trail", "exit:trail", "exit", 0, 11.2, "s");
    this.exits.push({ zone: "trail", spawn: "fromLookout", x: 0, z: 12, r: 1.1 });
  }

  private headland(x: number, z: number, label: string): void {
    const mesh = new THREE.Mesh(this.g(new THREE.ConeGeometry(3.5, 7, 6)), matte("#8ea0b0"));
    mesh.position.set(x, -12, z);
    this.add(mesh);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "rgba(20,30,40,0.0)";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#f4ead4";
    ctx.font = "600 28px Palatino, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 128, 40);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(this.own(new THREE.SpriteMaterial({ map: texture, transparent: true })) as THREE.SpriteMaterial);
    sprite.position.set(x, -6, z);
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
    const ground = this.zoneGroup.children.find((child) => child.userData.ground);
    if (ground) {
      const ghit = this.ray.intersectObject(ground, false)[0];
      if (ghit) return { point: ghit.point };
    }
    return null;
  }
}
