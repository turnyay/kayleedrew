import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import * as bluff from "../shared/protocol.js";
import * as lodge from "../../chapter-2/shared/protocol.js";
import * as bramble from "../../chapter-3/shared/protocol.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const isProd = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) || 5173;
const bindHost = process.env.BIND_HOST || "0.0.0.0";

// The relay is shared, but each chapter validates its own outfits, clues and zones.
function chapterFor(path: string) {
  if (path === "/room") return { parseClient: bluff.parseClient, startingZone: "cottage" } as const;
  if (path === "/chapter-2/room") return { parseClient: lodge.parseClient, startingZone: "hall" } as const;
  if (path === "/chapter-3/room") return { parseClient: bramble.parseClient, startingZone: "home" } as const;
}

type ClientMsg = bluff.ClientMsg | lodge.ClientMsg | bramble.ClientMsg;
type ServerMsg =
  | Exclude<bluff.ServerMsg | lodge.ServerMsg | bramble.ServerMsg, { t: "progress" | "peer" | "ping" }>
  | ({ t: "ping"; from: string } & Pick<Player, "zone" | "x" | "z">)
  | ({ t: "progress" } & Pick<Room, "time" | "items" | "flags" | "puzzles">)
  | ({ t: "peer" } & Pick<Player, "id" | "name" | "outfit" | "zone" | "x" | "z" | "yaw">);

type Player = {
  id: string;
  name: string;
  ws: WebSocket;
  outfit: bluff.Outfit | lodge.Outfit | bramble.Outfit;
  zone: bluff.ZoneId | lodge.ZoneId | bramble.ZoneId;
  x: number;
  z: number;
  yaw: number;
  lastPose: number;
  lastPing: number;
};

type Room = {
  code: string;
  path: string;
  mode: bluff.Difficulty | lodge.Difficulty;
  time: bluff.TimeOfDay | lodge.TimeOfDay;
  items: (bluff.ItemId | lodge.ItemId | bramble.ItemId)[];
  flags: (bluff.FlagKey | lodge.FlagKey | bramble.FlagKey)[];
  puzzles: (bluff.PuzzleId | lodge.PuzzleId | bramble.PuzzleId)[];
  players: Player[];
};

const rooms = new Map<string, Room>();
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";

function makeCode(): string {
  let code = "";
  do {
    code = "";
    for (let i = 0; i < 4; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)] ?? "A";
  } while (rooms.has(code));
  return code;
}

function send(ws: WebSocket, message: ServerMsg): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

function progress(room: Room): ServerMsg {
  return { t: "progress", items: room.items, flags: room.flags, puzzles: room.puzzles, time: room.time };
}

function broadcast(room: Room, message: ServerMsg, except?: Player): void {
  for (const player of room.players) {
    if (player !== except) send(player.ws, message);
  }
}

function peerMessage(player: Player): ServerMsg {
  return {
    t: "peer",
    id: player.id,
    name: player.name,
    zone: player.zone,
    x: player.x,
    z: player.z,
    yaw: player.yaw,
    outfit: player.outfit,
  };
}

function drop(room: Room, player: Player): void {
  room.players = room.players.filter((entry) => entry !== player);
  broadcast(room, { t: "peer-left", id: player.id });
  if (room.players.length === 0) rooms.delete(room.code);
}

function handle(room: Room, player: Player, message: ClientMsg): void {
  if (message.t === "pose") {
    const now = Date.now();
    if (now - player.lastPose < 40) return;
    player.lastPose = now;
    player.zone = message.zone;
    player.x = message.x;
    player.z = message.z;
    player.yaw = message.yaw;
    player.outfit = message.outfit;
    broadcast(room, peerMessage(player), player);
    return;
  }
  if (message.t === "item") {
    if (!room.items.includes(message.id)) room.items.push(message.id);
    broadcast(room, progress(room));
    return;
  }
  if (message.t === "flag") {
    if (!room.flags.includes(message.key)) room.flags.push(message.key);
    broadcast(room, progress(room));
    return;
  }
  if (message.t === "puzzle") {
    if (!room.puzzles.includes(message.id)) room.puzzles.push(message.id);
    broadcast(room, progress(room));
    return;
  }
  if (message.t === "time") {
    room.time = message.time;
    broadcast(room, progress(room));
    return;
  }
  if (message.t === "ping") {
    const now = Date.now();
    if (now - player.lastPing < 1200) return;
    player.lastPing = now;
    broadcast(room, { t: "ping", from: player.name, zone: message.zone, x: message.x, z: message.z }, player);
  }
}

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.get("/health", (_req, res) => {
  res.type("text/plain").send("ok");
});

wss.on("connection", (ws, req) => {
  const roomPath = req.url?.split("?")[0] ?? "";
  const chapter = chapterFor(roomPath);
  if (!chapter) return ws.close(1008, "Unknown chapter");
  let player: Player | null = null;
  let room: Room | null = null;
  ws.on("message", (data) => {
    const text = typeof data === "string" ? data : data.toString();
    if (text.length > 4000) return;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return;
    }
    const message = chapter.parseClient(raw);
    if (!message) return;
    if (!room || !player) {
      if (message.t !== "create" && message.t !== "join") {
        send(ws, { t: "error", message: "Join a room first." });
        return;
      }
      if (message.t === "create") {
        room = {
          code: makeCode(),
          path: roomPath,
          mode: message.mode,
          time: "day",
          items: [],
          flags: [],
          puzzles: [],
          players: [],
        };
        rooms.set(room.code, room);
      } else {
        const found = rooms.get(message.code);
        if (!found || found.path !== roomPath) {
          send(ws, { t: "error", message: "No room uses that code." });
          return;
        }
        if (found.players.length >= 2) {
          send(ws, { t: "error", message: "This room already has two detectives." });
          return;
        }
        room = found;
      }
      const joined = room;
      player = {
        id: Math.random().toString(36).slice(2, 8),
        name: message.name,
        ws,
        outfit: message.outfit,
        zone: chapter.startingZone,
        x: 0,
        z: 1,
        yaw: 0,
        lastPose: 0,
        lastPing: 0,
      };
      joined.players.push(player);
      const host = joined.players[0]?.id === player.id;
      send(ws, { t: "welcome", code: joined.code, you: player.id, mode: joined.mode, host });
      send(ws, progress(joined));
      for (const other of joined.players) {
        if (other === player) continue;
        send(other.ws, peerMessage(player));
        send(ws, peerMessage(other));
      }
      return;
    }
    if (message.t === "create" || message.t === "join") return;
    handle(room, player, message);
  });
  ws.on("close", () => {
    if (room && player) drop(room, player);
  });
});

app.get(["/", "/index.html"], (req, _res, next) => {
  req.url = "/chapter-1/chapters.html";
  next();
});
app.get(/^\/chapter-[123]$/, (req, res) => res.redirect(`${req.path}/`));

if (isProd) {
  app.use(express.static(path.join(root, "dist")));
} else {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    configFile: path.join(root, "vite.config.ts"),
    server: { middlewareMode: true, hmr: false },
  });
  app.get("/tests/walk.html", (_req, res) => res.redirect("/chapter-1/tests/walk.html"));
  app.use(vite.middlewares);
}

server.listen(port, bindHost, () => {
  console.log(`Kaylee Drew is awake at http://${bindHost === "0.0.0.0" ? "127.0.0.1" : bindHost}:${port}`);
});
