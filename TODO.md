# Kaylee Drew — Chapter Plan

Living checklist for the series. Chapters 1–6 are playable.

Mark finished work with `[x]`. Leave anything still ahead as `[ ]`.

---

## Chapter 1 — The Secret of the Lion's Bluff

Lion's Head, Ontario (`44.985°N, 81.253°W`). Bruce Peninsula, Isthmus Bay, Niagara Escarpment.

### Foundation

- [x] Vite + TypeScript + Three.js client in `chapter-1/`
- [x] WebSocket co-op server in `chapter-1/server/`
- [x] One `npm run dev` command that serves the game and the room server
- [x] Solo play when no partner is connected
- [x] `npm run build` typechecks and bundles with no errors
- [x] Static Lion's Head GeoJSON (streets, shoreline, harbour, Bruce Trail) with no API keys

### Playable on every device

- [x] Responsive layout for desktop and mobile/tablet
- [x] Desktop hover cursors: magnifying glass, hand, speech bubble, walking arrows
- [x] Desktop click, drag-to-look, scroll zoom, and keyboard shortcuts
- [x] Touch tap-to-inspect, move, and pick up
- [x] Touch drag-to-look and pinch or button zoom
- [x] Compact collapsible HUD and inventory drawers on small screens

### Lion's Head, in stylized 3D

- [x] Interactive map / fast-travel panel of the real town layout
- [x] One continuous outdoor world, with a separate enclosed cottage interior
- [x] Third-person follow camera by default, with optional eye-level view and forward-step control
- [x] Real streets, piers and trails on a persistent minimap and zoomable atlas with elevation, current coordinates and Google Maps link
- [x] Route selection and guided walking separate from optional fast travel
- [x] Verify all ten landmarks in both directions at two movement step sizes (180 walks)
- [x] Sample the 2023 Bruce Peninsula LiDAR terrain, forest cover and distant horizon
- [x] Generate buildings and collision from 545 footprints, including 82 estimated roofs
- [ ] Validate remaining gaps and individual façades against licensed local reference data
- [x] Procedural textures, warm light, turquoise Georgian Bay water, pines and cedars, skybox
- [x] Fixed-size trees anchored to survey cells, with road and cottage clearance
- [x] Blonde hair and braid for Kaylee, including the portrait, mirror and co-op model
- [x] Photographic pass: real shadows without a dark disk, fresnel bay water, white pine and cliff cedar, stratified limestone, Golden Afternoon and a readable Starlight Night
- [x] **Kaylee's Cottage** — inland Bruin Street house, front porch facing the bay, garden exit, four walls, beamed ceiling, lake windows, wardrobe mirror, corkboard, vintage alarm clock and trail gear
- [x] Narrow Bruin Street lane with a grassy verge, hedges and a pale limestone shore across the road
- [x] **Downtown Lion's Head** — Main Street storefronts, wooden signs, benches, café
- [x] **Marina, harbour, and lighthouse** — boardwalk, boats, white-and-red lighthouse with a rotating night beam, Beach Park
- [x] **Bruce Trail and Williams Cave** — blue and white blazes, limestone, sinkholes, the compass and torn chart
- [x] **Lion's Head Lookout** — 200-ft cliffs, cliff cedars, Cape Dundas and Cabot Head, the alcove vault

### Mystery, puzzles, and systems

- [x] Title screen with Junior Detective and Senior Detective
- [x] Solo play, Create Room (4-letter code), and Join Room
- [x] Story loop from the cottage to the cave, the town, the night sky, and the alcove
- [x] Captain Hugh MacLeod — wreck logs and harbour bearing
- [x] Nora Bellamy — crest photo and the Butter Tart & Coffee Rush
- [x] Owen Redpath — blaze reading and the sinkhole warning
- [x] Dr. Priya Nair — Starlight Night only, lighthouse beam and star alignment
- [x] Compass Bearing Dial puzzle
- [x] Vintage Postcard Cipher puzzle
- [x] Butter Tart & Coffee Rush mini-game, with a postcard and an outfit reward
- [x] Bruce Trail Blaze Sequence puzzle
- [x] Lighthouse-Lens & Starlight Vault Lock
- [x] Hidden cache and customizable Christmas reveal card
- [x] Inventory tray with Clues & Tools and Wardrobe & Cosmetics tabs
- [x] Clues: compass, torn chart, postcard, blaze guide, UV flashlight, prism lens, harbour log, cottage key
- [x] Wearables found in the world or earned in town, shown on the 3D avatar
- [x] Wardrobe mirror, HUD portrait, and co-op partner all show the equipped outfit
- [x] Detective phone — Chloe and Sam, hints that follow your progress and difficulty
- [x] Detective notebook — clues, interviews, bearings, and the Junior task checklist
- [x] Golden Afternoon / Starlight Night via the cottage alarm clock
- [x] Night changes the light, the lighthouse beam, the stars, who is outside, and which clues exist
- [x] Case notes in the cottage, on Main Street, at the harbour wreck, on the blaze margin, and at the alcove, one story about the Merry Widow and the Lion's Crest
- [x] Second Chance after a sinkhole, the cliff edge, or the vault trap

### Co-op and audio

- [x] 2-player rooms with a 4-letter code
- [x] Sync avatars, outfits, zone, position, shared clues, notebook progress, and solved puzzles
- [x] "Ping / Look here!" emote
- [x] Procedural Web Audio soundscape: waves, pine breeze, soft music, footsteps, chimes, lock clicks, mute

---

## Chapter 2 — The Mystery of Frostpine Lodge

A snowed-in lodge mystery that reuses Kaylee's notebook, phone, wardrobe, and co-op habits from Chapter 1.

### Foundation

- [x] New `chapter-2/` Vite + TypeScript + Three.js client
- [x] Shared co-op server pattern, still fine in solo
- [x] Chapter select on the series landing page that links Chapter 1 and Chapter 2
- [x] Carry wardrobe unlocks forward as optional "suitcase" cosmetics

### Setting

- [x] Frostpine Lodge as a stylized snowbound great camp: timber hall, guest wing, frozen lake, boathouse, and pine ridge
- [x] Chapter 1 atlas and minimap UI with Frostpine relief, 15 marked trails and fast travel after the first visit
- [x] Eight searchable North Wing hotel rooms; Cedar, Birch and Summit lodges; Elk Meadow, Fox Pass and Silver Falls
- [x] Snowfall, hearth light, ice that reads as cold without hiding the path
- [x] A night blizzard state, parallel to Chapter 1's Starlight Night

### Story and puzzles

- [x] Inciting clue: a cracked skating lantern and a lodge register with one missing page
- [x] Ten locals, including the hotel porter, archivist, postmaster, engineer, photographer and courier
- [x] Trace a radio broadcast across the valley; collect seven new clues and six wearable items
- [x] Five close-up puzzles: hearth-tile mosaic, skate-blade cipher, register date lock, violin-interval box, and the frozen-lake lantern vault
- [x] Fair Junior checklist and stingier Senior hints
- [x] Second Chance for thin ice and the vault trap
- [x] Ending card that can mention both Lion's Head and Frostpine

### Systems to carry over

- [x] Inventory, wearable outfits, mirror, phone, notebook
- [x] 2-player sync, including a new cold-weather outfit
- [x] Procedural audio: fire, wind in the pines, distant ice, a quieter piano
- [x] Desktop and touch controls matched to Chapter 1

## Chapter 3 — The Case of Missing Remi

- [x] Playable from the chapter selector, with independent saves and co-op rooms
- [x] Bramblewick: ten harbour town stops, four mountain destinations, marked trails, downhill skates and autumn wardrobe
- [x] Five puzzles, witness interviews, evidence-based accusation and Remi’s rescue
- [x] Junior and Senior Auto-test playthroughs and a post-case companion

## Chapters 4–6

- [x] The Skyline Switch: two-level condo, CityPlace dog park, King West, CN Tower lift and outdoor rollerblades
- [x] The Sloth in the Storm: rescue centre, forest crossings, river controls and a baby sloth reunion on foot
- [x] The Wooden Shoe Cipher: workshop, canal bridges, museum quarter, street organ and bicycle
- [x] Separate saves and co-op rooms, shared controls and minimap, chapter wardrobes, five puzzles per case and Auto-test
