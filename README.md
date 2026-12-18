# Kaylee Drew

A multi-chapter 3D web mystery in the spirit of the classic Nancy Drew adventure games, made as a Christmas gift.

You play as Kaylee Drew, a curious detective with a notebook, a phone full of friends, and a habit of finding the one loose board in every harbour. Each chapter is its own playable story set in a real place, rebuilt as a stylized 3D world you can walk, tap, and puzzle through on a laptop, tablet, or phone.

## Chapters

| Chapter | Title | Setting | Status |
| --- | --- | --- | --- |
| 1 | **The Secret of the Lion's Bluff** | Lion's Head, Ontario — Isthmus Bay, the Bruce Trail, and the Niagara Escarpment (`44.985°N, 81.253°W`) | Playable |
| 2 | **The Mystery of Frostpine Lodge** | A snowed-in winter lodge | Planned |

Chapter 1 is a full mystery: five linked places in Lion's Head, a day-and-night cycle, close-up puzzles, a wearable wardrobe, phone-a-friend hints, a second-chance safety net, and optional two-player co-op.

## Play Chapter 1

From this repository:

```bash
cd chapter-1
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

`npm run dev` starts the game and the co-op room server together. Solo play works in the same session. To play with a friend on the same machine or network, one detective creates a 4-letter room and the other joins it.

A production build:

```bash
cd chapter-1
npm install
npm run build
npm start
```

`npm run build` typechecks the project and bundles the client. `npm start` serves that bundle and the co-op server.

### How to play

- **Junior Detective** keeps an interactive task checklist and generous hints from Chloe and Sam.
- **Senior Detective** hides the checklist, tightens puzzle tolerances, and makes the café rush a little meaner.
- **Desktop:** point and click, drag to look around, and scroll to zoom. The cursor becomes a magnifying glass, a hand, a speech bubble, or a walking arrow. `E` interacts, `I` opens the kit, `M` the map, `N` the notebook, `P` the phone, and `T` winds the cottage clock.
- **Phone and tablet:** tap to walk, inspect, talk, and pick up. Drag to look, pinch or use the brass buttons to zoom, and open the drawers for the map, notebook, phone, and inventory.
- The **Lion's Head map** follows the real harbour, Main Street, beach, Bruce Trail, and lookout. Walk between places, or fast-travel to anywhere you have already been.
- The cottage **wardrobe mirror**, the portrait on your kit, and your partner's view all show the outfit you have equipped.
- Stepping into a sinkhole, walking off the bluff, or forcing the vault brings up a **Second Chance** instead of ending the story.

The cottage yard is data in `chapter-1/src/game/cottageLayout.ts`, so that corner of Isthmus Bay can be restyled later without rewriting the chapter.

## Project layout

```
README.md                 This introduction
TODO.md                   Chapter 1 and Chapter 2 task list
chapter-1/                Vite + TypeScript + Three.js client
chapter-1/server/         WebSocket co-op server (also serves the game)
chapter-1/public/geo/     Static Lion's Head layout (no API keys)
chapter-1/shared/         Messages shared by the client and the server
```

Landmark coordinates for the marina, harbour lighthouse, and Lion's Head Lookout are the published positions of those places. Street lines, the shoreline, and the Bruce Trail path are simplified so the map matches the real layout and still loads instantly. Williams Cave and Kaylee's cottage sit on that real corridor: the cave on the escarpment trail, the cottage on the bay shore.
