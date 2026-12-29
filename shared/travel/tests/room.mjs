import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createRequire } from "node:module";

const WebSocket = createRequire(new URL("../../../chapter-1/package.json", import.meta.url))("ws");
const outfit = { torso: null, outer: null, hat: null, pants: null, footwear: null, glasses: false, charm: false };
const send = (ws, msg) => ws.send(JSON.stringify(msg));
function receive(ws, match) {
  return new Promise((resolve) => {
    const listener = (raw) => {
      const message = JSON.parse(raw.toString());
      if (!match(message)) return;
      ws.off("message", listener);
      resolve(message);
    };
    ws.on("message", listener);
  });
}
for (const [chapter, item, zone, torso] of [
  [4, "blades", "tower", "skyline-tee"],
  [5, "relay-key", "grove", "toucan-print"],
  [6, "bike", "jordaan", "delft-knit"],
]) {
  test(`Chapter ${chapter}: room isolation, discoveries, puzzles and wardrobe`, { timeout: 5000 }, async (t) => {
    async function connect(n) {
      const socket = new WebSocket(`ws://127.0.0.1:${process.env.PORT || 5173}/chapter-${n}/room`);
      t.after(() => socket.terminate());
      await once(socket, "open");
      return socket;
    }
    const [host, guest, other] = await Promise.all([
      connect(chapter),
      connect(chapter),
      connect(chapter === 6 ? 4 : 6),
    ]);
    const welcome = receive(host, (m) => m.t === "welcome");
    send(host, { t: "create", name: "Kaylee", mode: "senior", outfit });
    const { code } = await welcome;
    const denied = receive(other, (m) => m.t === "error");
    send(other, { t: "join", code, name: "Sam", outfit });
    assert.match((await denied).message, /no room/i);
    const joined = receive(guest, (m) => m.t === "welcome");
    send(guest, { t: "join", code, name: "Chloe", outfit });
    assert.equal((await joined).mode, "senior");
    const shared = receive(guest, (m) => m.t === "progress" && m.time === "night");
    send(host, { t: "item", id: chapter === 4 ? "bike" : "blades" });
    send(host, { t: "item", id: item });
    send(host, { t: "flag", key: "field-kit" });
    send(host, { t: "puzzle", id: `${chapter}-2` });
    send(host, { t: "time", time: "night" });
    assert.deepEqual(await shared, {
      t: "progress",
      items: [item],
      flags: ["field-kit"],
      puzzles: [`${chapter}-2`],
      time: "night",
    });
    const pose = receive(guest, (m) => m.t === "peer" && m.zone === zone);
    send(host, { t: "pose", zone, x: 1010, z: -1302, yaw: 1, outfit: { ...outfit, torso } });
    assert.equal((await pose).outfit.torso, torso);
  });
}
