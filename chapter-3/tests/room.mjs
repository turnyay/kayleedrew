import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

// The single series server owns the WebSocket dependency.
const WebSocket = createRequire(new URL("../../chapter-1/package.json", import.meta.url))("ws");

function receive(socket, match) {
  return new Promise((resolve) => {
    function onMessage(raw) {
      const message = JSON.parse(raw.toString());
      if (match(message)) {
        socket.off("message", onMessage);
        resolve(message);
      }
    }
    socket.on("message", onMessage);
  });
}

test(
  "Bramblewick detectives share autumn outfits, clues, puzzle progress and festival time",
  { timeout: 5000 },
  async (t) => {
    const connect = async (path = "/chapter-3/room") => {
      const socket = new WebSocket(`ws://127.0.0.1:${process.env.PORT || 5173}${path}`);
      t.after(() => socket.terminate());
      await once(socket, "open");
      return socket;
    };
    const [host, guest] = await Promise.all([connect(), connect()]);
    const send = (message) => host.send(JSON.stringify(message));
    const outfit = {
      torso: null,
      hat: "berry-beret",
      glasses: false,
      charm: true,
      outer: "plum-mac",
      pants: null,
      footwear: null,
    };
    const created = receive(host, (m) => m.t === "welcome");
    send({ t: "create", mode: "senior", name: "Kaylee", outfit });
    const { code } = await created;
    assert.match(code, /^[A-Z]{4}$/);
    const otherChapter = await connect("/chapter-2/room");
    const denied = receive(otherChapter, (m) => m.t === "error");
    otherChapter.send(JSON.stringify({ t: "join", name: "Visitor", code, outfit: { ...outfit, outer: null, hat: null } }));
    assert.match((await denied).message, /no room/i);

    const found = receive(host, (m) => m.t === "progress" && m.flags.includes("gate"));
    send({ t: "item", id: "field-kit" });
    send({ t: "item", id: "trail-skates" });
    send({ t: "flag", key: "gate" });
    await found;
    const joined = receive(guest, (m) => m.t === "welcome");
    const snapshot = receive(guest, (m) => m.t === "progress");
    const firstPose = receive(guest, (m) => m.t === "peer");
    guest.send(JSON.stringify({ t: "join", name: "Sam", code, outfit }));
    const welcome = await joined;
    assert.equal(welcome.code, code);
    assert.equal(welcome.mode, "senior");
    assert.deepEqual((await snapshot).items, ["field-kit", "trail-skates"]);
    assert.equal((await firstPose).zone, "home");
    assert.deepEqual((await firstPose).outfit, outfit);

    const position = { x: -310, z: -190, zone: "pass" };
    const rackOutfit = {
      ...outfit,
      torso: "ink-stripe",
      hat: "sun-hat",
      pants: "moss-cords",
      outer: "orchard-coat",
      glasses: true,
      footwear: "canvas-shoes",
    };
    const replies = Promise.all([
      receive(guest, (m) => m.t === "peer" && m.zone === "pass"),
      receive(guest, (m) => m.t === "progress" && m.time === "night"),
      receive(guest, (m) => m.t === "ping"),
    ]);
    send({ t: "pose", ...position, yaw: 2, outfit: rackOutfit });
    send({ t: "item", id: "treat-tin" });
    send({ t: "item", id: "mail-route" });
    send({ t: "item", id: "trail-bow" });
    send({ t: "item", id: "canvas-shoes" });
    send({ t: "item", id: "dock-key" });
    send({ t: "flag", key: "grower" });
    const puzzles = ["tracks", "tickets", "press", "chimes", "kennel"];
    for (const id of puzzles) send({ t: "puzzle", id });
    send({ t: "puzzle", id: "kennel" });
    send({ t: "flag", key: "dresser" });
    send({ t: "time", time: "night" });
    send({ t: "ping", ...position });
    const [peer, progress, ping] = await replies;
    for (const { x, z, zone } of [peer, ping]) assert.deepEqual({ x, z, zone }, position);
    assert.deepEqual(peer.outfit, rackOutfit);
    assert.deepEqual(progress.items, [
      "field-kit",
      "trail-skates",
      "treat-tin",
      "mail-route",
      "trail-bow",
      "canvas-shoes",
      "dock-key",
    ]);
    assert.deepEqual(progress.flags, ["gate", "grower", "dresser"]);
    assert.deepEqual(progress.puzzles, puzzles);
    const ending = receive(host, (m) => m.t === "progress" && m.flags.includes("ending-seen"));
    guest.send(JSON.stringify({ t: "flag", key: "ending-seen" }));
    assert.deepEqual((await ending).puzzles, puzzles);
  },
);
