import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";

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

test("co-op relays survey coordinates and shared progress at the lookout", { timeout: 5000 }, async (t) => {
  const connect = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${process.env.PORT || 5173}/room`);
    t.after(() => socket.terminate());
    await once(socket, "open");
    return socket;
  };
  const [host, guest] = await Promise.all([connect(), connect()]);
  const send = (message) => host.send(JSON.stringify(message));
  const outfit = { torso: "sweater", hat: "beanie", glasses: true, charm: true, outer: null };
  const created = receive(host, (m) => m.t === "welcome");
  send({ t: "create", mode: "junior", name: "Kaylee", outfit });
  const { code } = await created;
  assert.match(code, /^[A-Z]{4}$/);
  const joined = receive(guest, (m) => m.t === "welcome");
  guest.send(JSON.stringify({ t: "join", name: "Sam", code, outfit }));
  assert.equal((await joined).code, code);

  const position = { x: 1804, z: -1678, zone: "lookout" };
  const rackOutfit = { ...outfit, torso: "sailor-top", hat: "sunhat", pants: "plum-cords", footwear: "rain-boots" };
  const replies = Promise.all([
    receive(guest, (m) => m.t === "peer" && m.zone === "lookout"),
    receive(guest, (m) => m.t === "progress" && m.time === "night"),
    receive(guest, (m) => m.t === "ping"),
  ]);
  send({ t: "pose", ...position, yaw: 2, outfit: rackOutfit });
  send({ t: "item", id: "postcard" });
  send({ t: "item", id: "rain-boots" });
  send({ t: "puzzle", id: "tart" });
  send({ t: "time", time: "night" });
  send({ t: "ping", ...position });
  const [peer, progress, ping] = await replies;
  for (const { x, z, zone } of [peer, ping]) assert.deepEqual({ x, z, zone }, position);
  assert.deepEqual(peer.outfit, rackOutfit);
  assert.deepEqual(progress.items, ["postcard", "rain-boots"]);
  assert.deepEqual(progress.puzzles, ["tart"]);
});
