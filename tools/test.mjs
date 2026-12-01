// WHITEOUT logic play-tests: gather -> craft -> survive, plus WIN and LOSE paths.
import assert from 'node:assert/strict';
import { createWorld, objectives } from '../game/src/world.js';
import { updatePlayer, startGather } from '../game/src/player.js';
import { craft, recipeById, eat } from '../game/src/craft.js';
import { spawnNight, updatePredators } from '../game/src/predators.js';
import { interactSignal, updateSignal } from '../game/src/build.js';
import { stageShot } from '../game/src/shots.js';

const idle = { left: false, right: false, up: false, down: false };
function fresh() { const s = createWorld(7); s.mode = 'play'; return s; }
function step(s, seconds) { for (let t = 0; t < seconds; t += 1 / 60) { updatePlayer(s, 1 / 60, idle); updatePredators(s, 1 / 60); } }

// 1. Gather by day increases inventory.
{
  const s = fresh(); const node = s.nodes[0]; s.player.x = node.x; s.player.y = node.y;
  const before = s.inv.wood; assert.equal(startGather(s), true); step(s, 1);
  assert.ok(s.inv.wood > before, 'gather should add wood');
}
// 2. Crafting answers cold: shelter + coat + meal.
{
  const s = fresh(); Object.assign(s.inv, { wood: 20, cloth: 10, herbs: 5, food: 4, fuel: 2 });
  assert.equal(craft(s, recipeById('shelter')), true); assert.equal(s.built.shelter, true);
  assert.equal(craft(s, recipeById('coat')), true); assert.equal(s.inv.coat, 1);
  assert.equal(craft(s, recipeById('meal')), true); s.player.hunger = 20; assert.equal(eat(s), true); assert.ok(s.player.hunger > 60);
}
// 3. Night wolves threaten, spear drives them off.
{
  const s = fresh(); s.day = 2; s.phaseIndex = 3; s.inv.spear = 1; spawnNight(s);
  assert.ok(s.wolves.length >= 3, 'wolves spawn at night');
  const wolf = s.wolves[0]; wolf.x = s.player.x + 60; wolf.y = s.player.y; s.player.dir = 1;
  const { attack } = await import('../game/src/combat.js');
  attack(s); s.player.attackCd = 0; attack(s);
  assert.ok(wolf.fleeing || wolf.hp < 55, 'spear should hit wolf');
}
// 4. WIN path: signal lit on night 7, survive rescue timer.
{
  const s = fresh(); s.day = 7; s.phaseIndex = 3; s.built.signalPyre = true; s.built.signalFuel = 12;
  assert.equal(interactSignal(s), true); assert.equal(s.built.signalLit, true);
  updateSignal(s, 31); assert.equal(s.mode, 'win');
}
// 5. LOSE paths: starved, frozen, wolves.
{
  const s = fresh(); s.player.hunger = 0; s.player.health = 1; step(s, 1); assert.equal(s.mode, 'lose'); assert.equal(s.cause, 'Starved');
}
{
  const s = fresh(); s.phaseIndex = 3; s.weather.kind = 'blizzard'; s.player.warmth = 0; s.player.health = 1; s.fire.level = 0; s.player.x = 2500; step(s, 1); assert.equal(s.mode, 'lose'); assert.equal(s.cause, 'Frozen');
}
{
  const s = fresh(); s.player.health = 5; spawnNight(s); const wolf = s.wolves[0]; wolf.x = s.player.x + 20; wolf.y = s.player.y; wolf.biteCd = 0; step(s, 0.2);
  assert.equal(s.mode, 'lose'); assert.equal(s.cause, 'Killed by wolves');
}
// 6. Screenshot staging: objectives are consistent with their labels.
{
  const s = fresh(); stageShot(s, 'night7'); const objs = objectives(s);
  assert.equal(objs.filter((o) => o.done).length, 2);
  assert.equal(objs[2].label, 'Signal fuel 9/12'); assert.equal(objs[2].done, false);
  assert.equal(objs[0].done, true); assert.equal(objs[1].done, true);
}
{
  const s = fresh(); stageShot(s, 'craft'); const objs = objectives(s);
  assert.equal(objs[2].done, true); assert.equal(s.craftOpen, true);
}
// 7. Deterministic staging: same shot, same key state.
{
  const snap = (s) => JSON.stringify({ p: s.player, inv: s.inv, built: s.built, fire: s.fire, wolves: s.wolves, bear: s.bear, day: s.day, phase: s.phaseIndex });
  const a = fresh(); stageShot(a, 'storm'); const b = fresh(); stageShot(b, 'storm');
  assert.equal(snap(a), snap(b));
}
console.log('WHITEOUT logic tests: PASS (gather, craft, wolves, WIN, 3x LOSE, objectives, determinism)');
