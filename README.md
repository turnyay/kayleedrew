# Kaylee Drew

A multi-chapter 3D web mystery in the spirit of the classic Nancy Drew adventure games, made as a Christmas gift.

You play as Kaylee Drew, a curious detective with a notebook, a phone full of friends, and a habit of finding the one loose board in every harbour. Each chapter is its own playable story set in a real place, rebuilt as a stylized 3D world you can walk, tap, and puzzle through on a laptop, tablet, or phone.

## Chapters

| Chapter | Title | Setting | Status |
| --- | --- | --- | --- |
| 1 | **The Secret of the Lion's Bluff** | Lion's Head, Ontario — Isthmus Bay, the Bruce Trail, and the Niagara Escarpment (`44.985°N, 81.253°W`) | Playable |
| 2 | **The Mystery of Frostpine Lodge** | A snowed-in winter lodge | Planned |

Chapter 1 takes place in one continuous Lion's Head landscape. Walk from Main Street along Moore Street and McCurdy Drive, then climb the Bruce Trail to the lookout without a scene change. The mystery includes a day-and-night cycle, close-up puzzles, a wearable wardrobe, phone-a-friend hints, Second Chance, and optional two-player co-op.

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

- **Start on Bruin Street.** Walk up to the green door or tap it to enter Kaylee's cottage. The purple trail pack is on the table. The back door leads to the garden. From the front porch, cross the road and follow the break in the hedge down to the limestone shore of Isthmus Bay.
- **Getting around:** click or tap a destination at least six metres away outdoors and Kaylee runs, slowing down as she approaches. She walks for short trips and indoors. The camera moves closer inside and pulls back when you leave.
- **Junior Detective** keeps an interactive task checklist and generous hints from Chloe and Sam.
- **Senior Detective** hides the checklist, tightens puzzle tolerances, and makes the café rush a little meaner.
- **Desktop:** start in third person. Walk with `WASD` or arrow keys, hold `Shift` to run, drag to look around, and scroll to zoom. Click to walk, investigate, collect or talk. `V` switches between third person and first person, `E` interacts, `I` opens the kit, `M` the map, `N` the notebook, `P` the phone, and `T` winds the clock.
- **Phone and tablet:** tap the ground to walk or use the forward arrow for ten metres at a time. Drag to look, pinch or use the zoom buttons, tap **1st / 3rd** to change perspective, and use Kit and Bag for the other controls.
- **Try a continuous hike:** tap the round minimap, select **Main Street**, and press **Walk**. Once there, select **Lion's Head Lookout** and press **Walk** again. The gold line follows mapped streets and trails. Use **Stop** or take over manually at any time. **Go** is a separate fast-travel shortcut unlocked by story progress. Custom waypoints off the network may require manual navigation.
- The cottage **wardrobe mirror**, the portrait on your kit, and your partner's view all show the outfit you have equipped.
- Stepping into a sinkhole, walking off the bluff, or forcing the vault brings up a **Second Chance** instead of ending the story.

The fictional cottage replaces a mapped house on the inland side of Bruin Street near its midpoint. `chapter-1/src/game/cottageLayout.ts` defines the orientation, doorways and furniture coordinates.

## Project layout

```
README.md                 This introduction
TODO.md                   Chapter 1 and Chapter 2 task list
chapter-1/                Vite + TypeScript + Three.js client
chapter-1/server/         WebSocket co-op server (also serves the game)
chapter-1/public/geo/     Static Lion's Head layout (no API keys)
chapter-1/shared/         Messages shared by the client and the server
```

The game uses a 5 × 4 km offline survey area with 545 building footprints. Terrain and water follow Natural Resources Canada elevation data. Streets, trails and buildings use © OpenStreetMap contributors, Microsoft Global ML Building Footprints and additional LiDAR estimates. Contains information licensed under the Open Government Licence – Canada.

The atlas can open the player's coordinates in Google Maps. The world is a reconstruction, not Google Street View imagery or a complete property survey. See [map sources, licences and limitations](chapter-1/DATA.md).

### Regression checks

With `npm run dev` running, open [the walking check](http://localhost:5173/tests/walk.html) to simulate paths between all ten map landmarks. In another terminal in `chapter-1`, run `node --test tests/room.mjs` to check that two players can share positions, outfits, pings and progress at the lookout. Restart the dev server after changes to `server/` or `shared/protocol.ts`.
