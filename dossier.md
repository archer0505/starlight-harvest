# STARLIGHT HARVEST — dossier

An original 2D space exploration game for the make.fun bounty "Make the best
space exploration game". Everything is drawn with canvas shapes; there are no
images, sounds, libraries or network requests. The game is deterministic: the
same seed and the same input always produce the same game.

## Story

The survey ship SV MERIDIAN works a six-planet star system out of HELIX
STATION. Three Star Relics — the system's old navigation beacons — are
scattered on THALASSA, PYRE and LUMEN. The Meridian's job: land on the
worlds, harvest what each one holds, bring all three relics home, and do it
before the tanks run dry.

## Goal — winnable and losable

- **Win:** recover all 3 Star Relics, then dock at HELIX STATION.
- **Lose:** fuel reaches 0 (the ship is stranded) or hull reaches 0
  (asteroid impacts and solar flares).

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Thrust (the ship has real drift: thrust vs drag) |
| E | Land on a nearby planet / dock at HELIX STATION |
| SPACE | Scan: reveals what a nearby uncharted planet holds (2 fuel) |
| Click a planet | Opens the route card: pick DIRECT BURN (1) or SLINGSHOT (2) |
| 1 / 2 | Choose the route on the card |
| Esc | Cancel the route card (the ship holds position while it is open) |
| P | Pause |

## Systems

- **Ship** — position, velocity, facing; thrust acceleration with drag, a
  soft top speed, and an invulnerability window after a hit.
- **Fuel** — drained by thrusting, by scans and by the route chosen; landing
  on a planet replenishes 12; docking at HELIX STATION refills it and
  repairs 30 hull.
- **Route choice** — every flight is a decision. Clicking a planet opens a
  card with two real options: DIRECT BURN (more fuel, 1 day, straight
  there) or SLINGSHOT (less fuel, 3 days, swinging wide around the belt
  through a waypoint). Both charge their fuel, count their days (shown in
  the HUD as DAY) and fly their own path; a route the tanks cannot pay for
  is shown as NOT ENOUGH FUEL.
- **Planets** — six distinct worlds, each with its own look: NEREID, the
  ringed gas giant that dominates the map, plus desert VELMORA, ice
  KESTREL-9, ocean THALASSA, volcanic PYRE and crystal LUMEN. Each holds
  one cache of Helium-3, crystals or data cores; three of them also hold a
  Star Relic. Landing empties the cache once.
- **Hazards** — two drifting asteroid fields (collision: −12 hull, bounce,
  brief invulnerability) and the sun's solar flare cycle (calm → warning →
  flare; the flare burns hull inside its zone). The autopilot's course
  steers around the fields through a detour waypoint.
- **Resources** — Helium-3, crystals and data cores, each with a score
  value; relics are worth 150 each. The HUD always shows fuel, hull, cargo,
  relics (0–3), day, score and mission time.
- **Discovery log** — a journal on the right of the screen: every scan,
  landing, route, relic, hit and docking is written as a sentence with a
  mission timestamp (for example, "Scan of VELMORA: dunes hide 12
  Helium-3 beneath the sand.").
- **Sector map** — a minimap at the bottom left showing the sun, the
  station, every planet, the ship and the current course line.
- **Determinism** — one seeded RNG (mulberry32) builds the map; the
  simulation runs in fixed 1/60 s steps; `?seed=N` fixes the map. The
  engine flame flickers with elapsed time, never with Math.random, so the
  same seed and the same frame always paint the same picture.

## Screenshots (all real renders of the game's own code, seed 1)

1. `1-start.jpg` — title screen over the live star map, ship at HELIX
   STATION, the ringed giant NEREID on the right, log and sector map on
   screen.
2. `2-survey.jpg` — mid-route with the route card open for THALASSA
   (DIRECT BURN 5 fuel / 1 day vs SLINGSHOT 3 fuel / 3 days, 124 units),
   the right-side discovery log full of narrative entries, two caches
   already emptied.
3. `3-relic.jpg` — the first Star Relic recovered on LUMEN, banner low on
   the screen, NEREID's banded disc and rings behind it.
4. `4-victory.jpg` — mission complete: all 3 relics home, final log and
   score, 3 days out.

## Source layout

- `game/index.html` — the page: one canvas, one module script.
- `game/src/config.js` — every tuning number, planet, field and colour.
- `game/src/random.js` — the seeded RNG.
- `game/src/world.js` — the rules and state: ship, planets, asteroids,
  flare cycle, log, routes and days, win/lose. No drawing, no browser.
- `game/src/input.js` — keyboard thrust, one-shot actions, pointer clicks.
- `game/src/render.js` — all drawing: star map, hero planet, ship, HUD,
  right-side log, sector minimap, route card, title / pause / end screens.
- `game/src/shots.js` — the four screenshot scenes: the real rules played
  forward by an autopilot (which picks real routes and steers around the
  asteroid fields), plus the steering shared with click-to-course.
- `game/src/main.js` — boot and the fixed-step loop; `?shot=` stages a
  scene and sets `window.__shotReady`.
- `main.ts` — the Node 22 entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the kit's library.
