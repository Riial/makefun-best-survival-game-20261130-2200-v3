# WHITEOUT — 7 Nights, 12 Recipes, 3 Threats

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Riial/makefun-best-survival-game-20261130-2200-v3/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Riial/makefun-best-survival-game-20261130-2200-v3/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lone survivor in an arctic whiteout. No powers, no heroics — just a torn parka,
a small fire, scarce food, and weather that wants you dead.

## Survive

- Gather wood, food, cloth, stone, fuel, and herbs by day.
- Craft 12 survival recipes: campfire, torch, stone hearth, lean-to shelter,
  snow wall, spear, snare, bandage, warm coat, cooked meal, supply sled, signal pyre.
- Watch HEALTH, HUNGER, WARMTH, and STAMINA. Cold and hunger kill as surely as teeth.
- Wolves circle the firelight. Blizzards drain warmth. A polar bear telegraphs its charge.
- Build the signal pyre, feed it 12 fuel, and light it on night 7 to be rescued.
- Impacts land: trauma screen shake, hit-stop, snow/ember particle bursts and
  knockback on every blow. Press **V** to cycle shake strength (100/60/30/0%).

**WIN:** light the signal fire on night 7 and survive until rescue.
**LOSE:** health reaches 0 — frozen, starved, or killed.

## Controls

- Move: WASD / Arrow keys
- E: gather / feed fire / feed signal
- Q: craft panel (click a recipe, or press 1–9, 0, -, =)
- F: eat · B: bandage · Space: spear · Shift: dodge · R: rest
- P: pause · M: mute · Mouse: click to move, interact, or attack

## Run locally

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are deterministic: `?shot=night7&seed=7`, `?shot=day3&seed=3`,
`?shot=craft&seed=4`, `?shot=storm&seed=5`.
