# tideline-keepers-tactics-game

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oqzl/tideline-keepers-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/oqzl/tideline-keepers-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

TIDELINE KEEPERS is a turn-based tactics game on an 8x8 rock around a lighthouse. Four lighthouse keepers — the Warden, the Archer, the Tidecaller and the Lantern — hold the rock against six storm spirits. Every third round the tide rises and floods the low tiles: any unit standing in the water at the end of its turn takes damage, so the safe ground keeps shrinking and moving. High ground extends attack range by one, and a turn-order bar at the top always shows who acts next, so every plan is made with full information. Win by breaking the storm — defeat every spirit before the keepers fall.

Pixel-art sprites, game-feel effects (screen shake, hit flashes, particles, damage numbers) and synthesized WebAudio sound (no audio files) — all in plain static files, no build step and no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Click a keeper to select it, click a highlighted tile to move, then click an enemy in range to attack; skills, waiting and potions are on the buttons beside the board. Press M to mute. Add `?seed=` to fix a game's randomness or `?scene=` (tide, battle, victory) to open on a set scene.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gxxgpc1d&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
