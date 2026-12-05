# STARLIGHT HARVEST

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/archer0505/starlight-harvest/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/archer0505/starlight-harvest/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship SV MERIDIAN across a six-planet star map in STARLIGHT HARVEST, a complete original space exploration game for the make.fun best space exploration game bounty: land on planets, harvest Helium-3, crystals and data cores, recover the 3 Star Relics, and fly home to HELIX STATION before the fuel runs out.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: `game/` is plain static files.

## Controls

- **WASD / Arrow keys** — thrust (the ship drifts: thrust and drag are real)
- **E** — land on a planet / dock at HELIX STATION
- **SPACE** — scan for resources on nearby uncharted planets
- **Click a planet** — open the route card and pick DIRECT BURN (1) or SLINGSHOT (2); Esc cancels
- **P** — pause

Every flight is a choice: DIRECT BURN is fast and thirsty, a SLINGSHOT sips fuel but costs days. The right-side discovery log writes the voyage as sentences, and the sector map at the bottom left always shows where the ship is.

## The mission

Recover the 3 Star Relics hidden on THALASSA, PYRE and LUMEN, then dock at HELIX STATION. Landing on a planet empties its cache (Helium-3, crystals or data cores, plus fuel). Docking at the station refuels the ship and patches the hull. The mission fails if the fuel reaches zero (stranded) or the hull reaches zero (asteroid fields and the sun's solar flares both hurt).

Same seed, same input, same game: `?seed=N` fixes the star map, and `?shot=start|survey|relic|victory&seed=1` stages the four screenshots in `screenshots/`.

## Layout

- `main.ts` — the Node 22 entrypoint: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/` — the playable game (`index.html` + `src/` modules: config, random, world, input, render, shots, main)
- `screenshots/` — four real renders of the game's own code (1280×720)
- `serve.ts` — a tiny static server for local play-testing

MIT licensed. Built for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
