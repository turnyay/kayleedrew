import type { Point } from "./routes";
import "../chapter-2/src/game/atlas.css";
type Pen = CanvasRenderingContext2D;
type Relief = [number, number, number];
export function createAtlas<ZoneId extends string, SaveState>(config: {
  geo: {
    BOUNDS: number;
    LANDINGS: Record<ZoneId, Point>;
    TRAILS: [Point, Point][];
    TRAIL_NAMES: string[];
    ZONE_LABEL: Record<ZoneId, string>;
    roomZone(x: number, z: number): ZoneId | null | undefined;
  };
  zones: readonly ZoneId[];
  ground(x: number, z: number): number;
  canVisit(zone: ZoneId, state: SaveState): boolean;
  symbols: Record<ZoneId, string>;
  title: string;
  subtitle: string;
  legend: string;
  origin: string;
  elevationLabel?: string;
  town?: {
    centre: Point;
    width: number;
    height: number;
    streetSegments: number;
    contains(x: number, z: number): boolean;
  };
  streets?: boolean;
  hazard(x: number, z: number): boolean;
  warning: string;
  danger?: Point;
  waterName?(p: Point): string | undefined;
  buildings(): Path2D;
  water(ctx: Pen, scale: number): void;
  low: Relief;
  high: Relief;
}) {
  const {
    geo: { BOUNDS, LANDINGS, TRAILS, TRAIL_NAMES, ZONE_LABEL, roomZone },
    zones: ZONES,
    ground,
    canVisit,
    danger,
    low,
    high,
  } = config;
  type GeoCollection = { route(start: Point, end: ZoneId | Point): Point[] };
  type View = Point & { scale: number; width: number; height: number };
  type Travel = (zone: ZoneId) => void;

  type Waypoint = Point & { key?: ZoneId };
  const west = -BOUNDS,
    north = -BOUNDS,
    east = BOUNDS,
    south = BOUNDS;
  const pine = "#123d37",
    ivory = "#fff8df",
    gold = "#ffce64";
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
  const screen = (v: View, p: Point) => ({
    x: v.width / 2 + (p.x - v.x) * v.scale,
    y: v.height / 2 + (p.z - v.z) * v.scale,
  });
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const metres = (n: number) => (n < 1000 ? `${Math.round(n)} m` : `${(n / 1000).toFixed(1)} km`);

  // One set of engravings for the chart symbols and the place index.
  const symbols = {
    ...config.symbols,
    locate:
      "M12 2V6M12 18V22M2 12H6M18 12H22M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M14 12A2 2 0 1 0 10 12A2 2 0 1 0 14 12",
    fit: "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
    lock: "M6 10H18V21H6ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17",
    close: "M5 5 19 19M5 19 19 5",
  };
  const svg = (key: keyof typeof symbols) =>
    `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[key]}"/></svg>`;
  const places = ZONES.map((key) => ({ key, name: ZONE_LABEL[key], path: new Path2D(symbols[key]), ...LANDINGS[key] }));
  const trails = TRAILS.map(([a, b], i) => ({ a, b, name: TRAIL_NAMES[i] }));
  function locationAt(p: Point) {
    const room = roomZone(p.x, p.z);
    if (room) return ZONE_LABEL[room];
    if (config.hazard(p.x, p.z)) return config.warning;
    const water = config.waterName?.(p);
    if (water) return water;
    for (const place of places) {
      if (distance(place, p) < 10) return place.name;
    }
    let nearest = 5;
    let label = config.title;
    for (const { a, b, name } of trails) {
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const d = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
      if (d < nearest && name) {
        nearest = d;
        label = name;
      }
    }
    return label;
  }

  function resize(canvas: HTMLCanvasElement, width: number, height: number): Pen {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const pen = canvas.getContext("2d")!;
    pen.scale(canvas.width / width, canvas.height / height);
    return pen;
  }

  // Keep a bounded relief raster on large maps; roads, buildings and markers
  // remain vector layers at every zoom.
  function relief() {
    const image = document.createElement("canvas");
    const cell = Math.ceil((east - west) / 1280);
    image.width = Math.ceil((east - west) / cell);
    image.height = Math.ceil((south - north) / cell);
    const ctx = image.getContext("2d")!;
    const pixels = ctx.createImageData(image.width, image.height);
    const stride = image.width + 1;
    const heights = new Float32Array(stride * (image.height + 1));
    let peak = 1;
    for (let z = 0, i = 0; z <= image.height; z++) {
      for (let x = 0; x <= image.width; x++) {
        const h = ground(west + x * cell, north + z * cell);
        heights[i++] = h;
        peak = Math.max(peak, h);
      }
    }
    for (let y = 0, i = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const k = y * stride + x;
        const a = heights[k],
          b = heights[k + 1],
          c = heights[k + stride],
          d = heights[k + stride + 1];
        const h = (a + b + c + d) / 4;
        const dx = (b + d - a - c) / (2 * cell),
          dz = (c + d - a - b) / (2 * cell);
        const slope = Math.sqrt(dx * dx + dz * dz);
        const light = (dx + dz) / (0.4 + slope);
        const level = Math.round(h / 5);
        const ink = clamp(1 - Math.abs(h - level * 5) / (1.35 * slope + 0.001), 0, 1);
        const shade = 40 * light - ink * (level % 5 ? 24 : 46) * Math.min(1, slope * 12);
        const t = Math.sqrt(clamp(h / peak, 0, 1));
        pixels.data[i++] = low[0] + (high[0] - low[0]) * t + shade;
        pixels.data[i++] = low[1] + (high[1] - low[1]) * t + shade * 0.86;
        pixels.data[i++] = low[2] + (high[2] - low[2]) * t + shade * 0.64;
        pixels.data[i++] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return image;
  }

  class Terrain {
    private image?: HTMLCanvasElement;
    private tracks = new Path2D();
    private streets = new Path2D();
    private buildings = config.buildings();
    constructor() {
      for (const [i, { a, b }] of trails.entries()) {
        const path = config.streets || i < (config.town?.streetSegments ?? 0) ? this.streets : this.tracks;
        path.moveTo(a.x, a.z);
        path.lineTo(b.x, b.z);
      }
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
      this.image ??= relief();
      ctx.drawImage(this.image, west, north, east - west, south - north);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.beginPath();
      config.water(ctx, v.scale);
      if (config.town || config.streets) {
        ctx.strokeStyle = "#776859";
        ctx.lineWidth = 8;
        ctx.stroke(this.streets);
        ctx.strokeStyle = "#fff1d2";
        ctx.lineWidth = 6.7;
        ctx.stroke(this.streets);
      }
      ctx.fillStyle = "#813b31";
      ctx.fill(this.buildings);
      ctx.strokeStyle = ivory;
      ctx.lineWidth = 0.8 / v.scale;
      ctx.stroke(this.buildings);
      ctx.lineWidth = clamp(2.4 * v.scale, 2.5, 7) / v.scale;
      ctx.strokeStyle = "#fff2d8e0";
      ctx.stroke(this.tracks);
      ctx.setLineDash([4 / v.scale, 3 / v.scale]);
      ctx.lineWidth = 1.7 / v.scale;
      ctx.strokeStyle = "#893824";
      ctx.stroke(this.tracks);
      ctx.beginPath();
      if (danger) disc(ctx, danger.x, danger.z, 4, "#873332", ivory);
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
    // The compass shows a bearing at the rim even for distant destinations.
    const ratio = mini ? Math.min(1, (v.width / 2 - 13) / Math.max(1, distance(from, to) * v.scale)) : 1;
    const x = a.x + (b.x - a.x) * ratio,
      y = a.y + (b.y - a.y) * ratio;
    ctx.save();
    if (points.length) {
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
    }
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
    private cache?: View;
    private size = 0;
    private pen!: Pen;
    private dirty = true;
    private open?: () => void;

    constructor() {
      this.button.className = "atlas-mini";
      this.button.type = "button";
      this.button.dataset.testid = "minimap";
      this.button.title = "Open map (M)";
      this.button.setAttribute("aria-label", `Open ${config.title} map`);
      this.button.innerHTML = `<b>N</b><small>${config.title}</small>`;
      const stats = document.createElement("div");
      stats.append(this.height, this.range);
      this.button.append(this.canvas, stats);
      this.button.onclick = () => this.open?.();
      document.getElementById("overlay")!.append(this.button);
      new ResizeObserver(([entry]) => {
        this.size = entry.contentRect.width;
        if (!this.size) return;
        this.pen = resize(this.canvas, this.size, this.size);
        this.cache = undefined;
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
        v = { x, z, width: size, height: size, scale: size / 128 };
      if (!this.cache || Math.max(Math.abs(x - this.cache.x), Math.abs(z - this.cache.z)) > 60) {
        this.cache = { ...v, width: size * 2, height: size * 2 };
        terrain.draw(resize(this.patch, this.cache.width, this.cache.height), this.cache);
      }
      const origin = screen(v, this.cache);
      ctx.drawImage(this.patch, origin.x - size, origin.y - size, size * 2, size * 2);
      const radius = size > 135 ? 9 : 7;
      const shown: Point[] = [];
      for (const p of places) {
        const d = distance(p, v) * v.scale;
        if (p.key === target?.key || d > size / 2 || d < radius * 2) continue;
        if (shown.some((q) => distance(q, p) * v.scale < radius * 2)) continue;
        const pos = screen(v, p);
        badge(ctx, p.path, pos.x, pos.y, radius, false);
        shown.push(p);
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
    private geo: GeoCollection | null = null;
    street = "";
    private lastStreetPoint: Point = { x: Infinity, z: Infinity };
    private lastRoutePoint: Point = { x: Infinity, z: Infinity };
    walk?: (route: Point[]) => void;

    routeTo(target?: Waypoint) {
      this.target = target;
      this.lastRoutePoint = { x: this.x, z: this.z };
      this.route =
        target && !config.hazard(target.x, target.z)
          ? (this.geo?.route(this.lastRoutePoint, target.key ?? target) ?? [])
          : [];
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
    private lastTarget?: Waypoint;

    update(
      x: number,
      z: number,
      heading: number,
      elevation: number,
      visible: boolean,
      geo: GeoCollection | null,
      open: () => void,
      guidedRoute?: Point[],
    ) {
      const changed =
        this.target !== this.lastTarget ||
        this.x !== x ||
        this.z !== z ||
        this.heading !== heading ||
        this.elevation !== elevation;
      this.geo = geo;
      this.x = x;
      this.z = z;
      this.heading = heading;
      this.elevation = elevation;
      if (distance(this, this.lastStreetPoint) > 2) {
        this.lastStreetPoint = { x, z };
        this.street = locationAt(this);
      }
      if (visible && this.target && distance(this, this.target) < 3) this.routeTo();
      // Follow the same turns as the walker instead of recomputing a path
      // through several square kilometres of streets every six metres.
      else if (this.target && guidedRoute) {
        this.route = guidedRoute;
        this.lastRoutePoint = { x, z };
      } else if (this.target && distance(this, this.lastRoutePoint) > 6) this.routeTo(this.target);
      this.lastTarget = this.target;
      if (this.chart && !this.chart.root.isConnected) {
        this.chart.observer.disconnect();
        this.chart = undefined;
      }
      if (changed) this.chart?.refresh();
      if (visible && !this.compass) this.compass = new Compass();
      this.compass?.update(this, visible && !this.chart, open, changed);
    }

    showMap(
      modal: HTMLElement,
      geo: GeoCollection | null,
      state: SaveState,
      here: ZoneId,
      onTravel: Travel,
      onClose: () => void,
    ) {
      this.geo = geo;
      if (this.target) this.routeTo(this.target);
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
    private townView = false;
    private minScale = 0;
    private atlas: Atlas;

    constructor(
      atlas: Atlas,
      modal: HTMLElement,
      state: SaveState,
      here: ZoneId,
      onTravel: Travel,
      onClose: () => void,
    ) {
      this.atlas = atlas;
      this.root.className = "atlas-sheet";
      this.root.innerHTML = `
      <section class="atlas-book" data-testid="map" role="dialog" aria-modal="true" aria-label="${config.title} map">
        <header>
          <div><small>${config.subtitle}</small><h2>${config.title}</h2></div>
          <div class="atlas-position"><strong></strong><span></span></div>
          <button data-testid="puzzle-close" aria-label="Close map" title="Close map (Esc)">${svg("close")}</button>
        </header>
        <div class="atlas-field">
          <canvas id="map-canvas" tabindex="0" aria-label="Drag to pan. Tap to mark a waypoint. Use plus or minus to zoom."></canvas>
          ${config.town ? `<button class="atlas-area" data-testid="map-area"></button>` : ""}
          <b class="atlas-north" aria-hidden="true">N</b>
          <div class="atlas-tools">
            <button title="Zoom in" aria-label="Zoom in" data-testid="map-zoom-in">+</button>
            <button title="Zoom out" aria-label="Zoom out" data-testid="map-zoom-out">−</button>
            <button title="Centre on me" aria-label="Centre on me">${svg("locate")}</button>
            <button title="Show all landmarks" aria-label="Show all landmarks">${svg("fit")}</button>
          </div>
        </div>
        <div class="atlas-guide"><span aria-live="polite"></span><button hidden>Clear</button><button data-testid="walk-route" hidden>Walk</button></div>
        <aside><h3>Landmarks</h3><div class="atlas-index"></div></aside>
        <footer>
          <div>${config.legend}</div>
          <span class="atlas-google" title="Distances measured from ${config.origin}">Local grid · 5 m contours</span>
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
        const allowed = canVisit(p.key, state);
        row.innerHTML = `<button class="atlas-place">${svg(p.key)}<span></span></button>
        <button class="atlas-go">${allowed ? "Go" : svg("lock")}</button>`;
        const [mark, go] = row.querySelectorAll("button");
        mark.querySelector("span")!.textContent = p.name;
        mark.title = `Set waypoint at ${p.name}`;
        mark.dataset.place = p.key;
        if (p.key === here) mark.classList.add("nearby");
        mark.onclick = () => {
          this.select(p);
          this.centre(p);
        };
        go.title = allowed ? `Fast travel to ${p.name}` : `Visit ${p.name} to unlock fast travel`;
        go.setAttribute("aria-label", go.title);
        go.dataset.testid = `travel-${p.key}`;
        go.disabled = !allowed;
        go.onclick = () => onTravel(p.key);
        index.append(row);
      }
      const [plus, minus, locate, fit] = this.root.querySelectorAll<HTMLButtonElement>(".atlas-tools button");
      plus.onclick = () => this.zoom(1.6);
      minus.onclick = () => this.zoom(1 / 1.6);
      locate.onclick = () => this.centre(atlas);
      fit.onclick = () => this.fit(false);
      if (config.town) {
        this.townView =
          config.town.contains(atlas.x, atlas.z) &&
          (!atlas.target || config.town.contains(atlas.target.x, atlas.target.z));
        this.root.querySelector<HTMLButtonElement>(".atlas-area")!.onclick = () => this.fit(!this.townView);
      }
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
      const height = this.root.querySelector(".atlas-position strong")!;
      const coords = this.root.querySelector(".atlas-position span")!;
      const guideText = this.root.querySelector(".atlas-guide span")!;
      const clear = this.root.querySelector<HTMLButtonElement>(".atlas-guide button")!;
      const follow = this.root.querySelector<HTMLButtonElement>('[data-testid="walk-route"]')!;
      follow.hidden = !a.route.length;
      const label = `${Math.round(a.elevation)} m ${config.elevationLabel ?? "above lake"}`;
      const position = `${Math.round(Math.abs(a.x))} m ${a.x < 0 ? "W" : "E"}  ·  ${Math.round(Math.abs(a.z))} m ${a.z > 0 ? "S" : "N"}`;
      if (height.textContent !== label) height.textContent = label;
      if (coords.textContent !== position) coords.textContent = position;
      let message = "Choose a pin to walk · Visit once to unlock Go";
      if (target) {
        const name = target.key ? ZONE_LABEL[target.key] : "Custom waypoint";
        message = config.hazard(target.x, target.z)
          ? `${config.warning} · Choose a safe waypoint`
          : `${name} · ${a.route.length ? metres(a.remaining()) : "No clear route"}`;
      }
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

    private fit(townView = this.townView) {
      this.overview = true;
      const v = this.view;
      const town = config.town;
      if (town) {
        this.townView = townView;
        this.root.querySelector(".atlas-area")!.textContent = townView ? "Show region" : "Show town";
        if (townView) {
          v.scale = Math.min((v.width - 34) / town.width, (v.height - 50) / town.height);
          v.x = town.centre.x;
          v.z = town.centre.z;
          this.draw();
          return;
        }
      }
      const pts: Point[] = [...TRAILS.flat(), ...places, this.atlas];
      if (this.atlas.target) pts.push(this.atlas.target);
      const xs = pts.map((p) => p.x),
        zs = pts.map((p) => p.z);
      const x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        z0 = Math.min(...zs),
        z1 = Math.max(...zs);
      const portrait = v.height > v.width;
      v.scale = Math.max(
        this.minScale,
        Math.min((v.width - (portrait ? 60 : 104)) / (x1 - x0), (v.height - 100) / (z1 - z0)),
      );
      v.x = (x0 + x1) / 2 + (portrait ? 0 : 20 / v.scale);
      v.z = (z0 + z1) / 2;
      this.draw();
    }

    private centre(p: Point) {
      if (config.town) {
        this.fit(config.town.contains(p.x, p.z));
        return;
      }
      this.overview = false;
      this.view.x = p.x;
      this.view.z = p.z;
      const span = Math.hypot(p.x, p.z) < 80 ? 155 : 400;
      this.view.scale = Math.max(this.view.scale, Math.min(this.view.width, this.view.height) / span);
      this.draw();
    }

    private zoom(factor: number, anchor?: Pixel, dest = anchor) {
      const v = this.view;
      this.overview = false;
      const prev = v.scale;
      v.scale = clamp(v.scale * factor, this.minScale, 8);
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
      v.scale = clamp(v.scale, this.minScale, 8);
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
        // Offset clustered badges, keeping a leader line to the actual landmark.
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
        { width, height, scale } = this.view;
      const taken = [...this.pins, me].map((p) => ({ x: p.x, y: p.y, w: 17, h: 17 }));
      taken.push(this.tools, { x: 30, y: 34, w: 30, h: 35 }, { x: 62, y: height - 25, w: 66, h: 25 });
      ctx.save();
      ctx.font = "600 12px system-ui";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#fff9e6ed";
      ctx.lineWidth = 3.5;
      const label = (pin: Pixel, text: string, radius: number) => {
        const w = ctx.measureText(text).width / 2 + 3;
        for (const [dx, dy] of [
          [0, radius + 9],
          [0, -radius - 9],
          [w + radius, 0],
          [-w - radius, 0],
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
      };
      if (danger) {
        const pos = screen(this.view, danger);
        if (scale > 1.4 && pos.x >= 0 && pos.x <= width && pos.y >= 0 && pos.y <= height) {
          ctx.fillStyle = "#873332";
          label(pos, config.warning, 4 * scale + 4);
          taken.push({ ...pos, w: 4 * scale, h: 4 * scale });
        }
      }
      ctx.fillStyle = "#102f2c";
      for (const pin of this.pins) label(pin, pin.place.name, 16);
      if (scale > 0.75) {
        const placed = new Set<string>();
        ctx.font = "600 11px system-ui";
        ctx.fillStyle = "#374339";
        for (const { name, a, b } of trails) {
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

  return new Atlas();
}
