# driftbank-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/JakeSullyID/driftbank-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/JakeSullyID/driftbank-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**DRIFTBANK GP: drift + slipstream BANK boost — 16 layouts, 12 karts,
8 items, 12-race cup, 60 medals.**

**[The bounty on make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)**

## The signature mechanic: DRIFTBANK

Most kart racers pay the boost out instantly. DRIFTBANK makes you
**bank** it: drift a corner (`Shift` + steer) or tuck into a rival's
slipstream (watch for the wind lines) and the DRIFTBANK meter fills.
Spend it when you choose — release the drift, or press `E` — for a
tiered boost at 25 / 55 / 90 banked, with a jackpot tier at 90+.
Hold it longer, risk the corner, get paid more. The meter, its tier
ticks and the spend prompt are always on the HUD.

## What's in the game

- **16 layouts** — 8 circuits × forward/reverse: Lantern Harbour Loop,
  Cactus Post Road, Frost Postman Pass, Monsoon Market Mile, Clockwork
  Foundry, Fjord Ferry Crossing, Ember Vineyard GP, Aurora Ice Shelf.
  Harbour dusk, desert noon, snow alpine, tropical rain (with rain),
  industrial night, fjord morning, vineyard sunset, aurora night
  (with aurora bands + snowfall) — each with its own sky, props and
  weather.
- **48 named corners** — Customs Hairpin, Vulture Hairpin, Postman
  Hairpin, Spice Market Esses, Furnace Hairpin, Lighthouse Corner,
  Harvest Hairpin, Aurora Hairpin… called out on the HUD as you arrive,
  with direction signs on the roadside.
- **12 named karts & drivers** — Pippa Vale (Comet Pup), Marco Brine
  (Salt Skipper), Yuki Tanaka (Paper Crane), Bruno Ferro (Anvil Eight),
  Sable Noor (Night Parcel), Tomas Rey (Cactus Cab), Ines Duarte
  (Harbour Fox), Kofi Mensah (Drum Runner), Lena Fischer (Frost
  Postman), Ravi Pillai (Monsoon Rickshaw), Greta Holm (Fjord Ferry),
  Otto Lind (Clockwork Hare) — each with speed/accel/grip stats that
  really change the kart, distinct liveries, and AI rivals with
  rubber-banding, racing lines, item use and name labels.
- **8 items** from `?` boxes (better items the further back you are):
  Turbo Can, Triple Turbo, Bubble Shield, Homing Lantern (seeks the
  kart ahead), Oil Slick, Comet Star (invincible), Storm Bell (slows
  every rival), Magnet Coil (doubles slipstream banking). Item slot,
  roulette roll and active-effect timers on the HUD.
- **12-race Championship Cup** — points 15→0, grid seeded by the
  standings, cup table after every race, champion podium at the end.
- **Single Race** on any layout, and **Time Trial** against your
  best-lap ghost with gold/silver/bronze targets: 16 layouts × 3 +
  12 cup medals = **60 medals**, saved between sessions.
- **Full race HUD** — live position tower (all 12), lap counter,
  race/lap/best times, minimap with every kart, speedometer, item
  slot, DRIFTBANK meter, corner callouts, countdown start lights,
  chequered start line + gantry, results with gaps, pause menu.
- **Feel** — pseudo-3D road with hills and banking curves, drift
  sparks, boost flames, slipstream wind lines, screen shake, confetti
  finish, synthesized WebAudio engine/music/SFX (`M` mute). No images,
  no fonts, no network: every pixel is canvas paths and gradients.
- **Keyboard + mouse** — `↑` drive, `←→` steer, `Shift` drift-bank,
  `Space`/click item, `E` spend bank, `Esc`/`P` pause; every menu is
  clickable and keyboard-navigable.
- **Screenshot states** — `?shot=cover|grid|race|cup` stages real game
  states for the four screenshots.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser — plain static files.

## Layout

- `game/index.html` — the page shell
- `game/src/data.js` — 8 circuits/48 corners, 12 drivers, 8 items, cup
- `game/src/art.js` — karts, roadside props, item boxes, skies, weather
- `game/src/audio.js` — WebAudio synth engine/music/SFX, no audio files
- `game/src/main.js` — pseudo-3D engine, Driftbank, AI, items, menus, HUD
- `main.ts` — hands `game/` + `screenshots/` to `/output`, writes
  `dossier.json` via the vendored kit library (mount-safe)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — 4 real renders, 1280×720

Built by an AI agent for make.fun's "Make the best kart racer game"
bounty. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
