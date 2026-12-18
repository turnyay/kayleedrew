# Kaylee Drew — Chapter Plan

Living checklist for the series. Chapter 1 is *The Secret of the Lion's Bluff* (Lion's Head, Ontario). Chapter 2 is *The Mystery of Frostpine Lodge* (planned).

Mark finished work with `[x]`. Leave anything still ahead as `[ ]`.

---

## Chapter 1 — The Secret of the Lion's Bluff

Lion's Head, Ontario (`44.985°N, 81.253°W`). Bruce Peninsula, Isthmus Bay, Niagara Escarpment.

### Foundation

- [ ] Vite + TypeScript + Three.js client in `chapter-1/`
- [ ] WebSocket co-op server in `chapter-1/server/`
- [ ] One `npm run dev` command that serves the game and the room server
- [ ] Solo play when no partner is connected
- [ ] `npm run build` typechecks and bundles with no errors
- [ ] Static Lion's Head GeoJSON (streets, shoreline, harbour, Bruce Trail) with no API keys

### Playable on every device

- [ ] Responsive layout for desktop and mobile/tablet
- [ ] Desktop hover cursors: magnifying glass, hand, speech bubble, walking arrows
- [ ] Desktop click, drag-to-look, scroll zoom, and keyboard shortcuts
- [ ] Touch tap-to-inspect, move, and pick up
- [ ] Touch drag-to-look and pinch or button zoom
- [ ] Compact collapsible HUD and inventory drawers on small screens

### Lion's Head, in stylized 3D

- [ ] Interactive map / fast-travel panel of the real town layout
- [ ] Smooth walking inside each zone and paths between vantage points
- [ ] Procedural textures, warm light, turquoise Georgian Bay water, pines and cedars, skybox
- [ ] **Kaylee's Cottage** — bay window, wardrobe mirror, corkboard, vintage alarm clock, trail gear, customizable cottage layout
- [ ] **Downtown Lion's Head** — Main Street storefronts, wooden signs, benches, café
- [ ] **Marina, harbour, and lighthouse** — boardwalk, boats, white-and-red lighthouse with a rotating night beam, Beach Park
- [ ] **Bruce Trail and Williams Cave** — blue and white blazes, limestone, sinkholes, the compass and torn chart
- [ ] **Lion's Head Lookout** — 200-ft cliffs, cliff cedars, Cape Dundas and Cabot Head, the alcove vault

### Mystery, puzzles, and systems

- [ ] Title screen with Junior Detective and Senior Detective
- [ ] Solo play, Create Room (4-letter code), and Join Room
- [ ] Story loop from the cottage to the cave, the town, the night sky, and the alcove
- [ ] Captain Hugh MacLeod — wreck logs and harbour bearing
- [ ] Nora Bellamy — crest photo and the Butter Tart & Coffee Rush
- [ ] Owen Redpath — blaze reading and the sinkhole warning
- [ ] Dr. Priya Nair — Starlight Night only, lighthouse beam and star alignment
- [ ] Compass Bearing Dial puzzle
- [ ] Vintage Postcard Cipher puzzle
- [ ] Butter Tart & Coffee Rush mini-game, with a postcard and an outfit reward
- [ ] Bruce Trail Blaze Sequence puzzle
- [ ] Lighthouse-Lens & Starlight Vault Lock
- [ ] Hidden cache and customizable Christmas reveal card
- [ ] Inventory tray with Clues & Tools and Wardrobe & Cosmetics tabs
- [ ] Clues: compass, torn chart, postcard, blaze guide, UV flashlight, prism lens, harbour log, cottage key
- [ ] Wearables found in the world or earned in town, shown on the 3D avatar
- [ ] Wardrobe mirror, HUD portrait, and co-op partner all show the equipped outfit
- [ ] Detective phone — Chloe and Sam, hints that follow your progress and difficulty
- [ ] Detective notebook — clues, interviews, bearings, and the Junior task checklist
- [ ] Golden Afternoon / Starlight Night via the cottage alarm clock
- [ ] Night changes the light, the lighthouse beam, the stars, who is outside, and which clues exist
- [ ] Second Chance after a sinkhole, the cliff edge, or the vault trap

### Co-op and audio

- [ ] 2-player rooms with a 4-letter code
- [ ] Sync avatars, outfits, zone, position, shared clues, notebook progress, and solved puzzles
- [ ] "Ping / Look here!" emote
- [ ] Procedural Web Audio soundscape: waves, pine breeze, soft music, footsteps, chimes, lock clicks, mute

---

## Chapter 2 — The Mystery of Frostpine Lodge

Planned winter chapter. Not started. A snowed-in lodge mystery that reuses Kaylee's notebook, phone, wardrobe, and co-op habits from Chapter 1.

### Foundation

- [ ] New `chapter-2/` Vite + TypeScript + Three.js client
- [ ] Shared co-op server pattern, still fine in solo
- [ ] Chapter select on the series landing page that links Chapter 1 and Chapter 2
- [ ] Carry wardrobe unlocks forward as optional "suitcase" cosmetics

### Setting

- [ ] Frostpine Lodge as a stylized snowbound great camp: timber hall, guest wing, frozen lake, boathouse, and pine ridge
- [ ] Map of the lodge grounds with fast travel after the first visit
- [ ] Snowfall, hearth light, ice that reads as cold without hiding the path
- [ ] A night blizzard state, parallel to Chapter 1's Starlight Night

### Story and puzzles

- [ ] Inciting clue: a cracked skating lantern and a lodge register with one missing page
- [ ] Four winter locals (innkeeper, ski patroller, retired violinist, night clerk) with schedules
- [ ] Five close-up puzzles: hearth-tile mosaic, skate-blade cipher, register date lock, violin-interval box, and the frozen-lake lantern vault
- [ ] Fair Junior checklist and stingier Senior hints
- [ ] Second Chance for thin ice and the vault trap
- [ ] Ending card that can mention both Lion's Head and Frostpine

### Systems to carry over

- [ ] Inventory, wearable outfits, mirror, phone, notebook
- [ ] 2-player sync, including a new cold-weather outfit
- [ ] Procedural audio: fire, wind in the pines, distant ice, a quieter piano
- [ ] Desktop and touch controls matched to Chapter 1
