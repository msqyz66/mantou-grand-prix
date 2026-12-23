[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/msqyz66/mantou-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/msqyz66/mantou-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
# Mantou Grand Prix

A tiny top-down kart racer that plays offline in a desktop browser.
Eight karts, three laps, one sunny circuit: grab item boxes for chili
boosts, bubble shields, soap slicks and lucky magnets, hit the orange
boost pads, drift through corners for a free burst, and cross the
finish line first.

## Play

Serve the folder and open the game:

```sh
node serve.ts        # then open http://localhost:8080
```

- Arrow keys / WASD — drive
- Space — use item
- Shift — drift (release for a drift boost)
- P — pause · R — restart · M — mute
- Touch: hold left/right side to steer, upper half to accelerate,
  two-finger tap for the item

## Layout

- `game/` — the playable game, plain static files, no network requests
  - `game/src/track.js` — the sampled circuit and scenery
  - `game/src/world.js` — race simulation: karts, AI rivals, items, laps
  - `game/src/render.js` — canvas renderer and HUD
  - `game/src/audio.js` — synthesized engine and jingles (no audio files)
  - `game/src/shots.js` — deterministic screenshot scenes (`?shot=race`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  the output folder and writes the dossier
- `screenshots/` — real renders of the game (first by name is the cover)

MIT licensed. All art, names and sounds are original.
