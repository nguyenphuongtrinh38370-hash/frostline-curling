# Frostline Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/nguyenphuongtrinh38370-hash/frostline-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/nguyenphuongtrinh38370-hash/frostline-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An original top-down curling game for the [make.fun "Make the best curling game" bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

Four ends, four stones a side, one house. You are RUBY against an AZURE AI: aim from the hack, slide down the sheet, and sweep to carry your stone farther and straighter. Stones in the rings count; closest to the button takes the end, and the hammer (last stone) goes to the team that did not score. Real curling rules in miniature: hog-line violations and stones past the back line or out the side are removed, takeouts knock rivals out of the house, and guards park in front of it.

## How to play

Open `game/index.html` in a desktop browser (Chrome recommended), or serve the folder with `node serve.ts` and open http://localhost:8080. No network, no install, no external assets — all art is drawn on canvas, all sound is synthesized with WebAudio.

- **Aim** — drag from the stone (or ← → for angle, ↑ ↓ for power); the dotted arrow shows your line and the ✛ marks where the stone should stop
- **Throw** — release the mouse, or press Space / Enter
- **Sweep** — while a stone slides, hold SPACE or the mouse button: the brushers appear, a brush trail marks the swept ice, and the stone glides farther
- **Curl** — the stone curls gently left or right with its handle turn, shown by the aim arrow
- **Score** — after all 8 stones of an end, the team with stones closest to the button scores; after 4 ends the higher total wins
- **Pause** — P · **Mute** — M · **Restart** — R · **Start / next end** — Enter

## Files

- `game/index.html` — the page: canvas sheet, HUD (end, hammer, score, stones), menu and results screens
- `game/style.css` — frost-night styling for the HUD and overlays
- `game/src/main.js` — boot, game loop, match flow, input, HUD, screenshot scenes, test hooks
- `game/src/config.js` — sheet geometry, physics tuning, teams, AI settings
- `game/src/physics.js` — friction, curl, collisions, out-of-play rules, end scoring
- `game/src/ai.js` — the AZURE opponent: draws, guards and takeouts
- `game/src/render.js` — sheet, house, stones, aim arrow, brush trail, sweepers
- `game/src/audio.js` — synthesized slide, sweep, collision, score and win sounds
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library
