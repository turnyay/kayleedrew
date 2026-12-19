# Kaylee Drew

A multi-chapter 3D web mystery in the spirit of the classic Nancy Drew adventure games, made as a Christmas gift.

You play as Kaylee Drew, a curious detective with a notebook, a phone full of friends, and a habit of finding the one loose board in every room. Each case has its own stylized 3D setting to explore on a laptop, tablet, or phone.

## Chapters

| Chapter | Title | Setting | Status |
| --- | --- | --- | --- |
| 1 | **The Secret of the Lion's Bluff** | Lion's Head, Ontario — Isthmus Bay, the Bruce Trail, and the Niagara Escarpment (`44.985°N, 81.253°W`) | Playable |
| 2 | **The Mystery of Frostpine Lodge** | A snowed-in lodge in a fictional mountain valley | Playable |
| 3 | **The Case of Missing Remi** | Who stole Kaylee’s Yorkie? | Story preview |

Chapter 1 takes place in one continuous Lion's Head landscape. Walk from Main Street along Moore Street and McCurdy Drive, then climb the Bruce Trail to the lookout without a scene change. The mystery includes a day-and-night cycle, close-up puzzles, a wearable wardrobe, phone-a-friend hints, Second Chance, and optional two-player co-op.

Chapter 2 begins in Timber Hall. A torn page threatens the future of the local skating rink, and a cracked lantern has turned up on the ice. Interview ten locals and follow the evidence across 1.44 km² of snowy mountain trails. The case has 25 objectives and five puzzles, with a checklist and extra hints on Junior.

## Play

From this repository:

```bash
cd chapter-1
npm install
npm run dev
```

Then open [the chapter selector](http://localhost:5173). The single server hosts [Chapter 1](http://localhost:5173/chapter-1/) and [Chapter 2](http://localhost:5173/chapter-2/). Saves and co-op rooms are separate. Chapter 2 offers to unpack winter versions of any eligible clothes from your Chapter 1 save.

`npm run dev` starts the game and the co-op room server together. Solo play works in the same session. To play with a friend on the same machine or network, one detective creates a 4-letter room and the other joins it.

A production build:

```bash
cd chapter-1
npm install
npm run build
npm start
```

`npm run build` typechecks the project and bundles the client. `npm start` serves that bundle and the co-op server.

### How to play Chapter 1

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

### How to play Chapter 2

- Speak to the innkeeper and collect the field kit from the table. Click objects, tap the nearby action or use `E`. Read clues in the notebook (`N`) and use the phone (`P`) if you get stuck.
- The guest wing is through the passage on the right. The corridor behind the hall leads to North Wing rooms 101–108. Search the rooms for evidence, keepsakes and winter clothes.
- The main entrance leads to the lake, boathouse and Pine Ridge. Open the atlas (`M` or tap the minimap) to **Walk** to any of the 12 destinations. **Go** unlocks after your first visit. Follow the marked trails to Cedar, Birch and Summit lodges and step inside to meet their staff.
- Pick up the red **Downhill skis** beside the front doors in Timber Hall. They engage automatically on descents, including map walks. Level terrain and climbs switch you back to walking or running.
- To watch the case play out, close the opening letter and select **Auto-test** beside **Map** (under **Kit** on small screens). Kaylee follows the next unfinished objective, interviews witnesses and operates each puzzle. **This advances the current save and shared co-op progress.** Use **Pause test** or `Esc` to take over. Resume with the same button.
- Use the lodge clock (`T`) to switch between Snowfall and Night Blizzard. The staff follow different schedules. `F` switches on the UV lamp once you have the field kit.
- Stay off the dark cracked ice. Second Chance restores your last safe position after a fall or a vault trap.

## Project layout

```
README.md                 This introduction
TODO.md                   Chapter checklist
chapter-1/                Series launcher, Vite build and Chapter 1 client
chapter-1/server/         Shared web and co-op server
chapter-1/public/geo/     Static Lion's Head layout (no API keys)
chapter-2/src/game/       Frostpine terrain, lodge, characters and case
chapter-*/shared/         Per-chapter co-op protocols
```

Chapter 1 uses a 5 × 4 km offline survey area with 545 building footprints. Terrain and water follow Natural Resources Canada elevation data. Streets, trails and buildings use © OpenStreetMap contributors, Microsoft Global ML Building Footprints and additional LiDAR estimates. Contains information licensed under the Open Government Licence – Canada.

The atlas can open the player's coordinates in Google Maps. The world is a reconstruction, not Google Street View imagery or a complete property survey. See [map sources, licences and limitations](chapter-1/DATA.md).

### Regression checks

With `npm run dev` running, open [the walking check](http://localhost:5173/tests/walk.html) to simulate paths between all ten map landmarks. In another terminal in `chapter-1`, run `node --test tests/room.mjs` to check that two players can share positions, outfits, pings and progress at the lookout. Restart the dev server after changes to `server/` or `shared/protocol.ts`.

For Frostpine, open the [walking check](http://localhost:5173/chapter-2/tests/walk.html) and [case check](http://localhost:5173/chapter-2/tests/case.html). They exercise the routes and interactions, then play through the case on both difficulties without writing to your save. Run `node --test ../chapter-2/tests/room.mjs` from `chapter-1` for the winter co-op check.

The [accelerated auto-test check](http://localhost:5173/chapter-2/tests/auto.html) runs both difficulties without writing saves or rendering intermediate frames. It checks ski speed and visibility, guided movement, pausing on the trail and mid-puzzle, and completion of all objectives.
