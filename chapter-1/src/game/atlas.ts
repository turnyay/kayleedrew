import type { ZoneId } from "../../shared/protocol";
import { canVisit } from "./content";
import { metres as project, PLACES, type GeoCollection } from "./geo";
import type { SaveState } from "./state";
import { Paths, type Point } from "./paths";
import { CABIN, DECK, DOORS, DRIVE, GARDEN_PATH, WING } from "./cottageLayout";
import "./atlas.css";

type View = Point & { scale: number; width: number; height: number };
type Travel = (zone: ZoneId, place?: string) => void;
type Pen = CanvasRenderingContext2D;
const west = -1500,
  north = -3000,
  east = 3500,
  south = 1000;
const pine = "#123d37",
  ivory = "#fff8df",
  gold = "#ffce64";
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
const screen = (v: View, p: Point) => ({ x: v.width / 2 + (p.x - v.x) * v.scale, y: v.height / 2 + (p.z - v.z) * v.scale });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const metres = (n: number) => (n < 1000 ? `${Math.round(n)} m` : `${(n / 1000).toFixed(1)} km`);

// Single set of 24-unit engraving paths for the chart symbols and the place index.
const symbols = {
  cottage: "M2 11 12 3 22 11M5 9V21H19V9M10 21V14H14V21M16 6V3H19V9",
  main: "M3 10 5 4H19L21 10Q19 15 15 11Q12 15 9 11Q5 15 3 10ZM5 13V21H19V13M10 21V16H14V21",
  cafe: "M3 8H17V14Q17 19 10 19T3 14ZM17 9H19Q23 12 19 15H17M2 22H19M7 3V5M13 3V5",
  marina: "M12 8A3 3 0 1 0 12 2A3 3 0 1 0 12 8V21M7 11H17M3 14Q4 20 12 21Q20 20 21 14M2 17 3 14 6 16M18 16 21 14 22 17",
  lighthouse: "M8 21 10 10H14L16 21ZM7 10H17M9 10V5L12 2 15 5V10M2 5 6 7 2 9M22 5 18 7 22 9M5 21H19",
  beach: "M3 8Q11 -2 20 12L3 8ZM12 10 10 17M2 20Q5 17 9 20T16 20T22 20",
  cave: "M2 19 5 9 11 4 18 6 22 19H16Q16 11 12 11T8 19ZM7 8 10 9",
  bannister: "M2 18 10 5 15 13 18 9 22 18ZM7 10 10 12 13 10",
  lookout: "M2 12Q12 -2 22 12Q12 26 2 12ZM16 12A4 4 0 1 0 8 12A4 4 0 1 0 16 12",
  trailhead: "M12 2V22M4 4H18L22 7 18 10H4ZM20 13H6L2 16 6 19H20Z",
  locate: "M12 2V6M12 18V22M2 12H6M18 12H22M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M14 12A2 2 0 1 0 10 12A2 2 0 1 0 14 12",
  fit: "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
  lock: "M6 10H18V21H6ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17",
  close: "M5 5 19 19M5 19 19 5",
};
const svg = (key: keyof typeof symbols) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[key]}"/></svg>`;
const routes = {
  cottage: "cottage",
  main: "downtown",
  cafe: "downtown",
  beach: "marina",
  marina: "marina",
  lighthouse: "marina",
  cave: "trail",
  bannister: "trail",
  trailhead: "lookout",
  lookout: "lookout",
} as const satisfies Record<string, ZoneId>;
type Key = keyof typeof routes;
type Waypoint = Point & { key?: Key };
const places = (Object.keys(routes) as Key[]).map((key) => {
  const { name, lon, lat } = PLACES[key];
  return { key, name, zone: routes[key], path: new Path2D(symbols[key]), ...project(lon, lat) };
});

function resize(canvas: HTMLCanvasElement, width: number, height: number): Pen {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const pen = canvas.getContext("2d")!;
  pen.scale(canvas.width / width, canvas.height / height);
  return pen;
}

class Terrain {
  private source: GeoCollection | null = null;
  private layers = new Map<string, Path2D>();
  readonly streets: { name: string; a: Point; b: Point }[] = [];
  private image = new Image();
  revision = 0;

  constructor() {
    this.image.onload = () => this.revision++;
    this.image.src = "/geo/relief.png";
  }

  setGeo(geo: GeoCollection | null) {
    if (!geo || geo === this.source) return;
    this.source = geo;
    this.layers.clear();
    this.streets.length = 0;
    for (const {
      geometry,
      properties: { kind, name },
    } of geo.features) {
      if (geometry.type === "Point") continue;
      let path = this.layers.get(kind);
      if (!path) this.layers.set(kind, (path = new Path2D()));
      const rings = geometry.type === "Polygon" ? geometry.coordinates : [geometry.coordinates];
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i++) {
          const { x, z } = project(ring[i][0], ring[i][1]);
          if (i && kind === "street" && name) {
            this.streets.push({ name, a: project(ring[i - 1][0], ring[i - 1][1]), b: { x, z } });
          }
          if (i === 0) path.moveTo(x, z);
          else path.lineTo(x, z);
        }
        if (geometry.type === "Polygon") path.closePath();
      }
    }
    this.revision++;
  }

  draw(ctx: Pen, v: View) {
    ctx.save();
    ctx.fillStyle = "#254943";
    ctx.fillRect(0, 0, v.width, v.height);
    ctx.translate(v.width / 2 - v.x * v.scale, v.height / 2 - v.z * v.scale);
    ctx.scale(v.scale, v.scale);
    ctx.beginPath();
    ctx.rect(west, north, east - west, south - north);
    ctx.clip();
    if (this.image.naturalWidth) ctx.drawImage(this.image, west, north, east - west, south - north);
    else {
      ctx.fillStyle = "#92aa8d";
      ctx.fillRect(west, north, east - west, south - north);
    }
    ctx.lineJoin = ctx.lineCap = "round";
    const fill = (kind: string, color: string) => {
      const layer = this.layers.get(kind);
      ctx.fillStyle = color;
      if (layer) ctx.fill(layer, "evenodd");
    };
    const line = (kind: string, color: string, width: number) => {
      const layer = this.layers.get(kind);
      ctx.lineWidth = width / v.scale;
      ctx.strokeStyle = color;
      if (layer) ctx.stroke(layer);
    };
    fill("beach", "#efda9e");
    fill("building", "#493f36a6");
    ctx.save();
    ctx.translate(CABIN.x, CABIN.z);
    ctx.rotate(-CABIN.yaw);
    ctx.fillStyle = "#7e362c";
    ctx.fillRect(-6.2, -4.7, 12.4, 9.4);
    ctx.fillRect(-11.4, WING.rear, 5.2, WING.depth);
    ctx.fillRect(6.2, WING.rear, 5.2, WING.depth);
    ctx.fillStyle = "#8a8070";
    ctx.fillRect(DRIVE.x - DRIVE.halfW, DRIVE.garageZ, DRIVE.halfW * 2, DRIVE.roadZ - DRIVE.garageZ);
    const { x, z, halfW } = GARDEN_PATH;
    ctx.fillRect(x - halfW, z - halfW, DRIVE.x - x + halfW, 2 * halfW);
    ctx.fillRect(x - halfW, z, 2 * halfW, DECK.edge - z);
    ctx.fillStyle = "#ab7146";
    ctx.fillRect(DECK.x - DECK.halfW, DECK.edge, DECK.halfW * 2, DOORS.garden.z - DECK.edge);
    ctx.fillStyle = "#5a5550";
    ctx.fillRect(DRIVE.x - DRIVE.garageHalfW, DRIVE.garageZ - DRIVE.garageHalfD, DRIVE.garageHalfW * 2, DRIVE.garageHalfD * 2);
    ctx.restore();
    if (v.scale > 0.65) line("building", "#ffeec6ab", 0.8);
    const road = clamp(v.scale * 6, 1.35, 9);
    line("street", "#36433290", road + 1.6);
    line("street", "#fff1ca", road);
    line("pier", "#172e29", 3);
    line("pier", "#e4bd86", 1.6);
    line("trail", "#fff3d4b0", 2.5);
    ctx.setLineDash([4 / v.scale, 3 / v.scale]);
    line("trail", "#893824", 1.7);
    ctx.restore();
  }
}

function disc(ctx: Pen, x: number, y: number, radius: number, fill: string, stroke: string) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function badge(ctx: Pen, path: Path2D, x: number, y: number, r: number, active: boolean) {
  ctx.save();
  disc(ctx, x, y, r + 1, pine, "#0a292588");
  disc(ctx, x, y, r, active ? gold : pine, active ? pine : ivory);
  ctx.translate(x, y);
  ctx.scale(r / 16, r / 16);
  ctx.translate(-12, -12);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = r < 10 ? 2.7 : 2;
  ctx.strokeStyle = active ? pine : ivory;
  ctx.stroke(path);
  ctx.restore();
}

const arrow = new Path2D("M0 -15 10 11 0 6 -10 11Z");
function player(ctx: Pen, x: number, y: number, heading: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(size, size);
  const beam = ctx.createRadialGradient(0, 0, 5, 0, 0, 48);
  beam.addColorStop(0, "#ffffffcd");
  beam.addColorStop(1, "#ffffff00");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 48, -2.12, -1.02);
  ctx.fill();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#092a3c";
  ctx.lineWidth = 6;
  ctx.stroke(arrow);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3.4;
  ctx.stroke(arrow);
  ctx.fillStyle = "#1471bd";
  ctx.fill(arrow);
  ctx.restore();
}

function guide(ctx: Pen, v: View, from: Point, to: Waypoint, points: Point[], mini = false) {
  const a = screen(v, from),
    b = screen(v, to);
  // The compass shows a bearing at the rim even when the destination is kilometres away.
  const ratio = mini ? Math.min(1, (v.width / 2 - 13) / Math.max(1, distance(from, to) * v.scale)) : 1;
  const x = a.x + (b.x - a.x) * ratio,
    y = a.y + (b.y - a.y) * ratio;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (const point of points) {
    const p = screen(v, point);
    ctx.lineTo(p.x, p.y);
  }
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = "#593512a6";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([5, 3]);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (mini || !to.key) {
    ctx.setLineDash([]);
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = gold;
    ctx.strokeStyle = "#5d330c";
    const r = mini ? 5 : 8;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

class Compass {
  private button = document.createElement("button");
  private canvas = document.createElement("canvas");
  private height = document.createElement("span");
  private range = document.createElement("span");
  private patch = document.createElement("canvas");
  private cache: View & { revision: number } = { x: 0, z: 0, width: 0, height: 0, scale: 0, revision: -1 };
  private size = 0;
  private pen!: Pen;
  private dirty = true;
  private open?: () => void;

  constructor() {
    this.button.className = "atlas-mini";
    this.button.type = "button";
    this.button.dataset.testid = "minimap";
    this.button.title = "Open map (M)";
    this.button.setAttribute("aria-label", "Open Lion’s Head map");
    this.button.innerHTML = `<b>N</b><small>© OSM · Microsoft · NRCan</small>`;
    const stats = document.createElement("div");
    stats.append(this.height, this.range);
    this.button.append(this.canvas, stats);
    this.button.onclick = () => this.open?.();
    document.getElementById("overlay")!.append(this.button);
    new ResizeObserver(([entry]) => {
      this.size = entry.contentRect.width;
      if (!this.size) return;
      this.pen = resize(this.canvas, this.size, this.size);
      this.cache.revision = -1;
      this.dirty = true;
    }).observe(this.canvas);
  }

  update(atlas: Atlas, visible: boolean, open: () => void, changed: boolean) {
    this.open = open;
    if (this.button.hidden === visible) this.button.hidden = !visible;
    this.dirty ||= changed;
    const size = this.size;
    if (!visible || !size || !this.dirty) return;
    this.dirty = false;
    const { terrain, target, x, z, heading, elevation } = atlas;
    const ctx = this.pen,
      v = { x, z, width: size, height: size, scale: size / 420 };
    // Reuse the nearby terrain between frames. Rotating only changes the player symbol.
    const cache = this.cache;
    if (cache.revision !== terrain.revision || Math.max(Math.abs(x - cache.x), Math.abs(z - cache.z)) > 195) {
      Object.assign(cache, v, { width: size * 2, height: size * 2, revision: terrain.revision });
      terrain.draw(resize(this.patch, cache.width, cache.height), cache);
    }
    const origin = screen(v, cache);
    ctx.drawImage(this.patch, origin.x - size, origin.y - size, size * 2, size * 2);
    for (const p of places) {
      if (p.key === target?.key || distance(p, v) > 212) continue;
      const pos = screen(v, p);
      badge(ctx, p.path, pos.x, pos.y, size > 135 ? 9 : 7, false);
    }
    if (target) guide(ctx, v, v, target, atlas.route, true);
    player(ctx, size / 2, size / 2, heading, size > 135 ? 0.86 : 0.69);
    const height = `${Math.round(elevation)} m`;
    const range = target ? metres(atlas.remaining()) : "";
    if (this.height.textContent !== height) this.height.textContent = height;
    if (this.range.textContent !== range) this.range.textContent = range;
  }
}

class Atlas {
  readonly terrain = new Terrain();
  x = 0;
  z = 0;
  heading = 0;
  elevation = 0;
  target?: Waypoint;
  route: Point[] = [];
  private paths?: Paths;
  street = "";
  private lastStreetPoint: Point = { x: Infinity, z: Infinity };
  private lastRoutePoint: Point = { x: Infinity, z: Infinity };
  walk?: (route: Point[]) => void;

  routeTo(target?: Waypoint) {
    this.target = target;
    this.lastRoutePoint = { x: this.x, z: this.z };
    this.route = target ? (this.paths?.route(this, target) ?? []) : [];
  }

  remaining() {
    let from: Point = this,
      total = 0;
    for (const p of this.route) {
      total += distance(from, p);
      from = p;
    }
    return total + (this.target ? distance(from, this.target) : 0);
  }
  private compass?: Compass;
  private chart?: Chart;
  private revision = -1;
  private lastTarget?: Waypoint;

  update(
    x: number,
    z: number,
    heading: number,
    elevation: number,
    visible: boolean,
    geo: GeoCollection | null,
    open: () => void,
  ) {
    this.terrain.setGeo(geo);
    if (geo && !this.paths) this.paths = new Paths(geo);
    const changed =
      this.revision !== this.terrain.revision ||
      this.target !== this.lastTarget ||
      this.x !== x ||
      this.z !== z ||
      this.heading !== heading ||
      this.elevation !== elevation;
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.elevation = elevation;
    if (this.paths && distance(this, this.lastStreetPoint) > 2) {
      this.lastStreetPoint = { x, z };
      this.street = this.paths.streetAt(this);
    }
    if (this.target && distance(this, this.target) < 3) this.routeTo();
    else if (this.target && distance(this, this.lastRoutePoint) > 6) this.routeTo(this.target);
    this.revision = this.terrain.revision;
    this.lastTarget = this.target;
    if (this.chart && !this.chart.root.isConnected) {
      this.chart.observer.disconnect();
      this.chart = undefined;
    }
    if (changed) this.chart?.refresh();
    if (visible && !this.compass) this.compass = new Compass();
    this.compass?.update(this, visible && !this.chart, open, changed);
  }

  showMap(modal: HTMLElement, geo: GeoCollection | null, state: SaveState, here: ZoneId, onTravel: Travel, onClose: () => void) {
    this.terrain.setGeo(geo);
    this.chart?.observer.disconnect();
    this.chart = new Chart(this, modal, state, here, onTravel, onClose);
  }
}

type Pixel = { x: number; y: number };
type Pin = Pixel & { place: (typeof places)[number] };

class Chart {
  readonly root = document.createElement("div");
  readonly observer: ResizeObserver;
  private canvas: HTMLCanvasElement;
  private pen!: Pen;
  private view: View = { x: 0, z: 0, scale: 0, width: 0, height: 0 };
  private tools = { x: 0, y: 0, w: 0, h: 0 };
  private pins: Pin[] = [];
  private overview = true;
  private minScale = 0;
  private atlas: Atlas;

  constructor(atlas: Atlas, modal: HTMLElement, state: SaveState, here: ZoneId, onTravel: Travel, onClose: () => void) {
    this.atlas = atlas;
    this.root.className = "atlas-sheet";
    this.root.innerHTML = `
      <section class="atlas-book" data-testid="map" role="dialog" aria-modal="true" aria-label="Lion’s Head map">
        <header>
          <div><small>Bruce Peninsula · Ontario</small><h2>Lion’s Head</h2></div>
          <div class="atlas-position"><strong></strong><span></span></div>
          <button data-testid="puzzle-close" aria-label="Close map" title="Close map (Esc)">${svg("close")}</button>
        </header>
        <div class="atlas-field">
          <canvas id="map-canvas" tabindex="0" aria-label="Drag to pan. Tap to mark a waypoint. Use plus or minus to zoom."></canvas>
          <b class="atlas-north" aria-hidden="true">N</b>
          <div class="atlas-tools">
            <button title="Zoom in" aria-label="Zoom in" data-testid="map-zoom-in">+</button>
            <button title="Zoom out" aria-label="Zoom out" data-testid="map-zoom-out">−</button>
            <button title="Centre on me" aria-label="Centre on me">${svg("locate")}</button>
            <button title="Show all landmarks" aria-label="Show all landmarks">${svg("fit")}</button>
          </div>
        </div>
        <div class="atlas-guide"><span aria-live="polite"></span><button hidden>Clear</button><button data-testid="walk-route" hidden>Run</button></div>
        <aside><h3>Landmarks</h3><div class="atlas-index"></div></aside>
        <footer>
          <div><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors / ODbL</a>
          · <a href="https://github.com/microsoft/GlobalMLBuildingFootprints" target="_blank" rel="noopener noreferrer">Microsoft</a> · Natural Resources Canada</div>
          <a class="atlas-google" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
        </footer>
      </section>`;
    this.canvas = this.root.querySelector("canvas")!;
    this.root.querySelector("header button")!.addEventListener("click", onClose);
    this.root.querySelector(".atlas-guide button")!.addEventListener("click", () => this.select());
    this.root.querySelector('[data-testid="walk-route"]')!.addEventListener("click", () => {
      onClose();
      atlas.walk?.(atlas.route);
    });
    const index = this.root.querySelector(".atlas-index")!;
    for (const p of places) {
      const row = document.createElement("div");
      const allowed = canVisit(p.zone, state);
      row.innerHTML = `<button class="atlas-place">${svg(p.key)}<span></span></button>
        <button class="atlas-go">${allowed ? "Go" : svg("lock")}</button>`;
      const [mark, go] = row.querySelectorAll("button");
      mark.querySelector("span")!.textContent = p.name;
      mark.title = `Set waypoint at ${p.name}`;
      mark.dataset.place = p.key;
      if (p.zone === here) mark.classList.add("nearby");
      mark.onclick = () => {
        this.select(p);
        this.centre(p);
      };
      go.title = allowed ? `Fast travel to ${p.name}` : `${p.name} · fast travel locked`;
      go.setAttribute("aria-label", go.title);
      go.dataset.testid = `travel-${p.key === "main" || p.key === "cave" ? p.zone : p.key}`;
      go.disabled = !allowed;
      go.onclick = () => onTravel(p.zone, p.key);
      index.append(row);
    }
    const [plus, minus, locate, fit] = this.root.querySelectorAll<HTMLButtonElement>(".atlas-tools button");
    plus.onclick = () => this.zoom(1.6);
    minus.onclick = () => this.zoom(1 / 1.6);
    locate.onclick = () => this.centre(atlas);
    fit.onclick = () => this.fit();
    this.root.onkeydown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "+" || event.key === "=") this.zoom(1.6);
      else if (event.key === "-") this.zoom(1 / 1.6);
      else if (event.code === "KeyM" && !event.repeat) onClose();
      else return;
      event.stopPropagation();
      event.preventDefault();
    };
    this.bindPointers();
    modal.replaceChildren(this.root);
    this.canvas.focus({ preventScroll: true });
    const tools = this.root.querySelector<HTMLElement>(".atlas-tools")!;
    this.observer = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        if (!width || !height) return;
        this.pen = resize(this.canvas, width, height);
        const w = tools.offsetWidth / 2,
          h = tools.offsetHeight / 2;
        this.tools = { x: tools.offsetLeft + w, y: tools.offsetTop + h, w, h };
        this.view.width = width;
        this.view.height = height;
        this.minScale = Math.min(width / (east - west), height / (south - north));
        if (this.overview) this.fit();
        else this.draw();
      },
    );
    this.observer.observe(this.canvas);
    this.refresh();
  }

  refresh() {
    const a = this.atlas,
      target = a.target;
    const lat = (44.99 - a.z / 111132).toFixed(5),
      lon = (81.25 - a.x / 78850).toFixed(5);
    const height = this.root.querySelector(".atlas-position strong")!;
    const coords = this.root.querySelector(".atlas-position span")!;
    const guideText = this.root.querySelector(".atlas-guide span")!;
    const clear = this.root.querySelector<HTMLButtonElement>(".atlas-guide button")!;
    const follow = this.root.querySelector<HTMLButtonElement>('[data-testid="walk-route"]')!;
    follow.hidden = !a.route.length;
    const label = `${Math.round(a.elevation)} m ASL`;
    const position = `${lat}° N  ·  ${lon}° W`;
    if (height.textContent !== label) height.textContent = label;
    if (coords.textContent !== position) {
      coords.textContent = position;
      this.root.querySelector<HTMLAnchorElement>(".atlas-google")!.href =
        `https://www.google.com/maps/search/?api=1&query=${lat}%2C-${lon}`;
    }
    const message = target
      ? `${target.key ? PLACES[target.key].name : "Custom waypoint"} · ${metres(a.remaining())}`
      : "Choose a pin to walk · Go for fast travel";
    if (guideText.textContent !== message) {
      guideText.textContent = message;
      clear.hidden = !target;
      for (const mark of this.root.querySelectorAll<HTMLButtonElement>("[data-place]")) {
        mark.setAttribute("aria-pressed", String(mark.dataset.place === target?.key));
      }
    }
    this.draw();
  }

  private select(point?: Waypoint) {
    this.atlas.routeTo(point);
    this.refresh();
  }

  private fit() {
    this.overview = true;
    const v = this.view;
    const pts: Point[] = [...places, this.atlas];
    if (this.atlas.target) pts.push(this.atlas.target);
    const xs = pts.map((p) => p.x),
      zs = pts.map((p) => p.z);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs);
    const portrait = v.height > v.width;
    v.scale = Math.max(this.minScale, Math.min((v.width - (portrait ? 60 : 104)) / (x1 - x0), (v.height - 100) / (z1 - z0)));
    v.x = (x0 + x1) / 2 + (portrait ? 0 : 20 / v.scale);
    v.z = (z0 + z1) / 2;
    this.draw();
  }

  private centre(p: Point) {
    this.overview = false;
    this.view.x = p.x;
    this.view.z = p.z;
    this.view.scale = Math.max(this.view.scale, Math.min(this.view.width, this.view.height) / 550);
    this.draw();
  }

  private zoom(factor: number, anchor?: Pixel, dest = anchor) {
    const v = this.view;
    this.overview = false;
    const prev = v.scale;
    v.scale = clamp(v.scale * factor, this.minScale, 4);
    if (anchor && dest) {
      v.x += (anchor.x - v.width / 2) / prev - (dest.x - v.width / 2) / v.scale;
      v.z += (anchor.y - v.height / 2) / prev - (dest.y - v.height / 2) / v.scale;
    }
    this.draw();
  }

  private bindPointers() {
    const canvas = this.canvas;
    const fingers = new Map<number, Pixel>();
    let tap: Pixel | undefined;
    const gesture = () => {
      const [a, b] = fingers.values();
      return !b
        ? { centre: a, span: 1 }
        : {
            centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          };
    };
    const point = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    canvas.onwheel = (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -180, 180) * 0.0035), point(e));
    };
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || fingers.size === 2) return;
      canvas.setPointerCapture(e.pointerId);
      const pos = point(e);
      fingers.set(e.pointerId, pos);
      tap = fingers.size === 1 ? pos : undefined;
    };
    canvas.onpointermove = (e) => {
      if (!fingers.has(e.pointerId)) return;
      const pos = point(e);
      if (tap && Math.hypot(pos.x - tap.x, pos.y - tap.y) < 6) return;
      tap = undefined;
      const before = gesture();
      fingers.set(e.pointerId, pos);
      const after = gesture();
      this.zoom(after.span / before.span, before.centre, after.centre);
    };
    canvas.onpointerup = (e) => {
      if (!fingers.delete(e.pointerId) || !tap) return;
      const { x, y } = tap;
      tap = undefined;
      const pin = this.pins.find((p) => Math.hypot(p.x - x, p.y - y) <= 18);
      if (pin) return this.select(pin.place);
      const v = this.view;
      const mark = { x: v.x + (x - v.width / 2) / v.scale, z: v.z + (y - v.height / 2) / v.scale };
      if (mark.x >= west && mark.x <= east && mark.z >= north && mark.z <= south) this.select(mark);
    };
    canvas.onlostpointercapture = (e) => {
      if (fingers.delete(e.pointerId)) tap = undefined;
    };
  }

  private draw() {
    if (!this.pen) return;
    const ctx = this.pen,
      v = this.view,
      a = this.atlas;
    v.scale = clamp(v.scale, this.minScale, 4);
    // Keep the paper edge close to the bezel, except when viewing the entire region.
    const dx = Math.min((east - west) / 2, Math.max(0, v.width / 2 - 65) / v.scale);
    const dz = Math.min((south - north) / 2, Math.max(0, v.height / 2 - 45) / v.scale);
    v.x = clamp(v.x, west + dx, east - dx);
    v.z = clamp(v.z, north + dz, south - dz);
    a.terrain.draw(ctx, v);
    if (a.target) guide(ctx, v, a, a.target, a.route);
    const me = screen(v, a);
    const t = this.tools;
    this.pins = [];
    for (const place of places) {
      const pos = screen(v, place);
      if (pos.x < -12 || pos.x > v.width + 12 || pos.y < -12 || pos.y > v.height + 12) continue;
      // Offset clustered badges, keeping a leader line to the actual survey point.
      const pin = { ...pos, place };
      for (let step = 0; step < 32; step++) {
        if (
          Math.hypot(me.x - pin.x, me.y - pin.y) > 30 &&
          (Math.abs(t.x - pin.x) > t.w + 15 || Math.abs(t.y - pin.y) > t.h + 15) &&
          (pin.x > 137 || pin.y < v.height - 57) &&
          this.pins.every((p) => Math.hypot(p.x - pin.x, p.y - pin.y) > 29)
        )
          break;
        const radius = 32 + Math.floor(step / 8) * 16;
        pin.x = clamp(pos.x + radius * Math.sin((step * Math.PI) / 4), 16, v.width - 16);
        pin.y = clamp(pos.y - radius * Math.cos((step * Math.PI) / 4), 16, v.height - 16);
      }
      if (pos.x !== pin.x || pos.y !== pin.y) {
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(pin.x, pin.y);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pine;
        ctx.stroke();
        disc(ctx, pos.x, pos.y, 3, ivory, pine);
      }
      this.pins.push(pin);
    }
    for (const p of this.pins) badge(ctx, p.place.path, p.x, p.y, 12, p.place.key === a.target?.key);
    player(ctx, me.x, me.y, a.heading, 1);
    this.labels(me);
    const length = [1000, 500, 250, 100, 50, 25, 10, 5].find((n) => n * v.scale < 95) ?? 5;
    const width = length * v.scale;
    ctx.fillStyle = "#10302cda";
    ctx.fillRect(12, v.height - 42, width + 18, 30);
    ctx.textAlign = "center";
    ctx.fillStyle = ivory;
    ctx.font = "bold 11px system-ui";
    ctx.fillText(metres(length), 21 + width / 2, v.height - 27);
    ctx.fillRect(21, v.height - 22, width, 2);
    ctx.fillRect(21, v.height - 25, 2, 5);
    ctx.fillRect(19 + width, v.height - 25, 2, 5);
  }

  private labels(me: Pixel) {
    const ctx = this.pen,
      { width, height } = this.view;
    const taken = [...this.pins, me].map((p) => ({ x: p.x, y: p.y, w: 17, h: 17 }));
    taken.push(this.tools, { x: 30, y: 34, w: 30, h: 35 }, { x: 62, y: height - 25, w: 66, h: 25 });
    ctx.save();
    ctx.font = "600 12px system-ui";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#fff9e6ed";
    ctx.lineWidth = 3.5;
    ctx.fillStyle = "#102f2c";
    for (const pin of this.pins) {
      const text = pin.place.name;
      const w = ctx.measureText(text).width / 2 + 3;
      for (const [dx, dy] of [
        [0, 25],
        [0, -25],
        [w + 16, 0],
        [-w - 16, 0],
      ]) {
        const x = pin.x + dx,
          y = pin.y + dy;
        if (x < w || x > width - w || y < 10 || y > height - 10) continue;
        if (taken.some((t) => Math.abs(t.x - x) < t.w + w && Math.abs(t.y - y) < t.h + 8)) continue;
        ctx.strokeText(text, x, y);
        ctx.fillText(text, x, y);
        taken.push({ x, y, w, h: 9 });
        break;
      }
    }
    if (this.view.scale > 0.75) {
      const placed = new Set<string>();
      ctx.font = "600 11px system-ui";
      ctx.fillStyle = "#374339";
      for (const { name, a, b } of this.atlas.terrain.streets) {
        if (placed.has(name)) continue;
        const p = screen(this.view, a),
          q = screen(this.view, b);
        const dx = q.x - p.x,
          dy = q.y - p.y;
        const w = ctx.measureText(name).width / 2 + 5;
        if (Math.hypot(dx, dy) < w * 2) continue;
        const angle = Math.atan2(dy, dx) + (dx < 0 ? Math.PI : 0);
        const box = { w: Math.abs(Math.cos(angle)) * w + 7, h: Math.abs(Math.sin(angle)) * w + 7 };
        for (const fraction of [0.5, 0.25, 0.75]) {
          const x = p.x + dx * fraction,
            y = p.y + dy * fraction;
          if (x < box.w || y < box.h || x > width - box.w || y > height - box.h) continue;
          if (taken.some((t) => Math.abs(t.x - x) < t.w + box.w && Math.abs(t.y - y) < t.h + box.h)) continue;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(angle);
          ctx.strokeText(name, 0, 0);
          ctx.fillText(name, 0, 0);
          ctx.restore();
          placed.add(name);
          taken.push({ x, y, ...box });
          break;
        }
      }
    }
    ctx.restore();
  }
}

export const atlas = new Atlas();
