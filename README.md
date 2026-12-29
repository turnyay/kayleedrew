# Kaylee Drew

A multi-chapter 3D web mystery in the spirit of the classic Nancy Drew adventure games, made as a Christmas gift.

You play as Kaylee Drew, a curious detective with a notebook, a phone full of friends, and a habit of finding the one loose board in every room. Each case has its own stylized 3D setting to explore on a laptop, tablet, or phone.

## Chapters

| Chapter | Title | Setting | Status |
| --- | --- | --- | --- |
| 1 | **The Secret of the Lion's Bluff** | Lion's Head, Ontario — Isthmus Bay, the Bruce Trail, and the Niagara Escarpment (`44.985°N, 81.253°W`) | Playable |
| 2 | **The Mystery of Frostpine Lodge** | A snowed-in lodge in a fictional mountain valley | Playable |
| 3 | **The Case of Missing Remi** | Bramblewick, a lakeside harbour town below the high orchards | Playable |
| 4 | **The Skyline Switch** | CityPlace, King West and the Toronto waterfront | Playable |
| 5 | **The Sloth in the Storm** | Bahía Cacao, a fictional Costa Rican rainforest town | Playable |
| 6 | **The Wooden Shoe Cipher** | Amsterdam’s canal ring, Jordaan and museum quarter | Playable |

Chapter 1 takes place in one continuous Lion's Head landscape. Walk from Main Street along Moore Street and McCurdy Drive, then climb the Bruce Trail to the lookout without a scene change. The mystery includes a day-and-night cycle, close-up puzzles, a wearable wardrobe, phone-a-friend hints, Second Chance, and optional two-player co-op.

Chapter 2 begins in Timber Hall. A torn page threatens the future of the local skating rink, and a cracked lantern has turned up on the ice. Interview ten locals and follow the evidence across 1.44 km² of snowy mountain trails. The case has 25 objectives and five puzzles, with a checklist and extra hints on Junior.

Chapter 3 begins at Rose Cottage. Kaylee's Yorkie, Remi, has disappeared. Trace a parcel through the shops and post office, climb into the high orchards, then follow the evidence back to the harbour. The case has 26 objectives, five puzzles and 17 wardrobe pieces.

## Play

From the repository root with Bash, Node.js (24 LTS recommended) and npm:

```bash
./deploy.sh local
```

Then open [the chapter selector](http://localhost:5173). The single server hosts all six chapters at `/chapter-1/` through `/chapter-6/`. Saves and co-op rooms are separate. Chapters 2 and 3 offer to unpack seasonal versions of eligible clothes from the previous chapter.

Local mode installs locked dependencies with `npm ci` in `chapter-1` and starts `npm run dev` in the foreground. Stop with Ctrl+C. By default it also listens on the LAN for co-op: one detective creates a 4-letter room and the other joins it. For this computer only, use `BIND_HOST=127.0.0.1 ./deploy.sh local`. Set `PORT` to change the port.

### Deploy to AWS Lightsail

1. Use the Ubuntu instance that already serves other sites, or create a plain **Ubuntu 24.04 LTS** instance. Allow inbound TCP **80** and **443**. Leave 5173 private.
2. Point the `kayleedrew.com` **A** record to that same public IP and wait for it to resolve. The certificate covers `kayleedrew.com`, not `www`.
3. Lightsail Ubuntu has **no login password**. Do not type a password at an SSH or `sudo` prompt. Use one of these:

**Easiest:** in the Lightsail console, open the instance and click **Connect using SSH**. That browser terminal logs in as `ubuntu` with no password. Copy the whole repository there, including `chapter-1`, `chapter-2`, `chapter-3`, `shared`, `deploy` and the root files, then:

```bash
./deploy.sh main you@example.com
```

**From this computer:** download the region default key from Lightsail **Account → SSH keys**, then:

```bash
LIGHTSAIL_HOST=your.static.ip LIGHTSAIL_KEY=~/Downloads/LightsailDefaultKey-your-region.pem ./deploy.sh main you@example.com
```

If a terminal asks for `ubuntu@...'s password`, it is missing the key. Connect with `ssh -i /path/to/key.pem ubuntu@your.static.ip`. If `sudo` asks for a password, you are not the default `ubuntu` user; reconnect with the Lightsail **Connect using SSH** button.

The script uses passwordless `sudo` for system changes. It builds all six chapters and starts the game under systemd on `127.0.0.1:5173`.

If this machine already runs Caddy for `advance.finance`, deploy leaves Caddy in place, keeps the existing Node install, and adds a `kayleedrew.com` site that proxies to the game, including co-op WebSockets. Caddy requests the Let's Encrypt certificate. Do not install Nginx on that shared server.

On a machine with no Caddy, deploy still uses Nginx and Certbot. First Nginx deployment accepts the Let's Encrypt terms and uses the supplied email.

Leave port 80 open for certificate renewals.

To update, refresh the source on the instance and run `./deploy.sh main` again. It deploys the files on disk, not a particular Git branch. Each deployment switches `/opt/kayleedrew/current` to the new build, restarts the game and checks HTTPS locally. A failed health check switches back to the previous release if available. Restarting disconnects active co-op rooms; browser saves are unaffected.

```bash
curl -fsS https://kayleedrew.com/health   # expect ok; run from outside Lightsail
curl -fsS https://advance.finance/        # existing site should still respond
sudo journalctl -u kayleedrew -n 60
sudo journalctl -u caddy -n 60
```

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

### How to play Chapter 3

- Walk into Rose Cottage, speak to Mrs Finch and pick up the field kit. Check the two workbenches for evidence and take the trail skates for faster downhill travel.
- Open the map (`M`) for ten stops in town. **Show region** reveals Cider Mill, Split Pine Pass, Russet Orchard and Fern Glasshouse. Solid lines are town streets; dashed lines are trails. Pick a destination and press **Walk**. Visit once to unlock **Go**.
- The Old Mail Trail leaves the west end of Rose Lane. The pass has a clue on the trail sign. Follow Apple Run and Nursery Ridge, then take Bell Trail downhill into town. The skates switch back to walking or running on the level streets.
- Use `F` to reveal invisible ink, `T` to switch between Harvest Day and Lantern Night, and `N` to compare evidence before making an accusation. A wrong guess lets you try again. Second Chance protects your progress at the shoreline and the final lock.
- Close the opening poster and choose **Auto-test** beside **Map** (under **Kit** on small screens) to watch the investigation. This advances your current save and co-op room. Pause with `Esc` or **Pause test**.
- After the reunion, choose **Take Remi home** to keep exploring together.

### How to play Chapters 4–6

- [Toronto](http://localhost:5173/chapter-4/): Pick up your field kit and rollerblades in the Fort York Boulevard condo. Take the stairs to the three bedrooms, then cross to the dog park. Follow the missing film through King West and take the CN Tower’s south lift to the LookOut.
- [Costa Rica](http://localhost:5173/chapter-5/): Help the rescue team reunite Chispa with his mother. Explore on foot, use the UV lamp and listen for clues. **Show region** on the map reveals trails beyond the village.
- [Amsterdam](http://localhost:5173/chapter-6/): Start at the wooden shoe workshop. Collect the bicycle and investigate the street organ’s history, from Centraal and Dam Square to the flower market and Museumplein.

Each map is a stylized 4.4 × 4.4 km game setting, not a street-by-street survey. Rollerblades and the bicycle activate automatically outdoors, including on **Map → Walk** routes and in **Auto-test**. Each case has five puzzles and twelve wardrobe finds. Select evidence near a lead or choose it when prompted. On Junior, open **Book → Walk to next lead** for directions. Auto-test advances your save; press `Esc` to pause it.

## Project layout

```
README.md                 This introduction
TODO.md                   Chapter checklist
chapter-1/                Series launcher, Vite build and Chapter 1 client
chapter-1/server/         Shared web and co-op server
chapter-1/public/geo/     Static Lion's Head layout (no API keys)
chapter-2/src/game/       Frostpine terrain, lodge, characters and case
chapter-3/src/game/       Bramblewick, Remi, festival characters and case
chapter-{4,5,6}/src/      Regional scenery, maps, clues and stories
shared/                   Shared movement, atlas, controls and pathfinding
shared/travel/            Chapters 4–6: case runner, puzzles, outfits, rides and co-op
chapter-*/shared/         Per-chapter co-op protocols
```

Chapter 1 uses a 5 × 4 km offline survey area with 545 building footprints. Terrain and water follow Natural Resources Canada elevation data. Streets, trails and buildings use © OpenStreetMap contributors, Microsoft Global ML Building Footprints and additional LiDAR estimates. Contains information licensed under the Open Government Licence – Canada.

The atlas can open the player's coordinates in Google Maps. The world is a reconstruction, not Google Street View imagery or a complete property survey. See [map sources, licences and limitations](chapter-1/DATA.md).

### Regression checks

With `npm run dev` running, open [the walking check](http://localhost:5173/tests/walk.html) to simulate paths between all ten map landmarks. In another terminal in `chapter-1`, run `node --test tests/room.mjs` to check that two players can share positions, outfits, pings and progress at the lookout. Restart the dev server after changes to `server/` or `shared/protocol.ts`.

For Frostpine, open the [walking check](http://localhost:5173/chapter-2/tests/walk.html) and [case check](http://localhost:5173/chapter-2/tests/case.html). They exercise the routes and interactions, then play through the case on both difficulties without writing to your save. Run `node --test ../chapter-2/tests/room.mjs` from `chapter-1` for the winter co-op check.

The [accelerated auto-test check](http://localhost:5173/chapter-2/tests/auto.html) runs both difficulties without writing saves or rendering intermediate frames. It checks ski speed and visibility, guided movement, pausing on the trail and mid-puzzle, and completion of all objectives.

For Bramblewick, open the [walking and wardrobe check](http://localhost:5173/chapter-3/tests/walk.html) and [no-save playthrough](http://localhost:5173/chapter-3/tests/auto.html).

For accelerated no-save checks in both modes, open [Toronto](http://localhost:5173/shared/travel/tests/auto.html?chapter=4), [Costa Rica](http://localhost:5173/shared/travel/tests/auto.html?chapter=5) or [Amsterdam](http://localhost:5173/shared/travel/tests/auto.html?chapter=6) on the development server. From the repository root, `node --test chapter-{1,2,3}/tests/room.mjs shared/travel/tests/room.mjs` checks all six co-op protocols. Set `PORT` to match the server if using a non-default port.
