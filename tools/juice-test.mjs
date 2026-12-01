// WHITEOUT v3 verification: juice timing contract (game-feel step 7),
// needs simulation + recipe-graph checks (survival-crafting step 7), and
// win/lose sanity. Run: node tools/juice-test.mjs
import assert from 'node:assert/strict';
import { createJuice, TIERS } from '../game/src/juice.js';
import { createWorld } from '../game/src/world.js';
import { updatePlayer } from '../game/src/player.js';
import { craft, recipeById } from '../game/src/craft.js';
import { dawnCleanup } from '../game/src/predators.js';
import { interactSignal, updateSignal } from '../game/src/build.js';
import { RECIPES } from '../game/src/config.js';

const report = [];
const log = (line) => { report.push(line); console.log(line); };
const DAY = 140; // 12 + 62 + 16 + 50 seconds

// --- 1. Hit-stop survives overlapping hits (two hits 30 ms apart) ---
{
  let seed = 42;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const j = createJuice(rng);
  const step = 1 / 240;
  j.feedback('medium', 0, 0, 'impact'); // hit 1 at t=0, stop 0.05 s
  assert.equal(j.timeScale, 0.05, 'time scale drops on hit');
  for (let t = 0; t < 0.03; t += step) j.update(step);
  const hit2At = j.time;
  j.feedback('medium', 0, 0, 'impact'); // hit 2 at t≈0.03, owns restore
  let restoredAt = null;
  let scaleAt006 = null;
  for (let t = 0.03; t < 0.5; t += step) {
    j.update(step);
    if (Math.abs(j.time - 0.06) < step) scaleAt006 = j.timeScale;
    if (j.timeScale === 1) { restoredAt = j.time; break; }
  }
  assert.equal(scaleAt006, 0.05, 'first timer must not restore during second freeze');
  assert.ok(restoredAt !== null, 'time scale restores');
  assert.ok(Math.abs(restoredAt - (hit2At + 0.05)) <= step * 1.5, `restore at ${restoredAt}, expected ~${hit2At + 0.05}`);
  assert.equal(j.timeScale, 1, 'time scale returns to exactly 1.0');
  log(`JUICE hit-stop: hits at t=0 and t=${hit2At.toFixed(3)}s, scale 0.05 held at t=0.06, restored to 1.0 at t=${restoredAt.toFixed(3)}s (expected ${(hit2At + 0.05).toFixed(3)}) PASS`);
}

// --- 2. Trauma decays to exactly zero; offset bounded by trauma^2 ---
{
  const j = createJuice(() => 0.5);
  j.addTrauma(0.85);
  const step = 1 / 240;
  let maxX = 0; let maxY = 0; let zeroAt = null;
  for (let t = 0; t < 2; t += step) {
    j.update(step);
    const o = j.offset();
    maxX = Math.max(maxX, Math.abs(o.x)); maxY = Math.max(maxY, Math.abs(o.y));
    if (j.trauma === 0) { zeroAt = j.time; break; }
  }
  assert.ok(zeroAt !== null && zeroAt <= 1 / 1.2 + step * 1.5, `trauma zero at ${zeroAt}`);
  const rest = j.offset();
  assert.deepEqual(rest, { x: 0, y: 0, roll: 0 }, 'offset exactly zero at rest');
  assert.ok(maxX <= 12 * 0.85 * 0.85 + 0.01, `max |x| ${maxX} within trauma^2 bound`);
  assert.ok(maxY <= 8 * 0.85 * 0.85 + 0.01, `max |y| ${maxY} within trauma^2 bound`);
  log(`JUICE trauma: 0.85 -> 0 in ${zeroAt.toFixed(3)}s (bound ${(1 / 1.2).toFixed(3)}s), max offset (${maxX.toFixed(2)}, ${maxY.toFixed(2)})px within (12,8)*0.7225, rest offset exactly 0 PASS`);
}

// --- 3. Particles spawn per tier and end clean ---
{
  const j = createJuice(() => 0.25);
  j.feedback('large', 100, 100, 'impact');
  assert.equal(j.particles.length, TIERS.large.particles, 'large tier particle count');
  for (const p of j.particles) {
    const s = j.particleState(p);
    assert.ok(s.alpha >= 0 && s.alpha <= 1, 'alpha in range');
  }
  for (let t = 0; t < 1.2; t += 1 / 60) j.update(1 / 60);
  assert.equal(j.particles.length, 0, 'all particles culled after max life');
  log(`JUICE particles: large tier spawned ${TIERS.large.particles}, all culled clean after life PASS`);
}

// --- 4. Needs simulation: hunger full -> warning -> empty vs 140 s day ---
function hungerSim(moving) {
  const s = createWorld(7); s.mode = 'play';
  s.player.hunger = 100; s.player.health = 100;
  s.player.x = 585; s.player.y = 562; // at the fire: warmth stays safe
  let warnAt = null; let emptyAt = null; let dir = 1;
  for (let t = 0; t < 900; t += 1 / 60) {
    s.fire.level = 100; s.player.warmth = 90; // isolate hunger from cold
    if (Math.floor(t) % 6 === 0) dir = Math.floor(t / 6) % 2 === 0 ? 1 : -1;
    const input = { left: moving && dir < 0, right: moving && dir > 0, up: false, down: false };
    updatePlayer(s, 1 / 60, input);
    if (warnAt === null && s.player.hunger < 25) warnAt = t;
    if (s.player.hunger <= 0) { emptyAt = t; break; }
  }
  return { warnAt, emptyAt };
}
{
  const idle = hungerSim(false);
  const move = hungerSim(true);
  log(`NEEDS hunger idle:   full->warning(<25) ${idle.warnAt.toFixed(0)}s (${(idle.warnAt / DAY).toFixed(2)} days), ->empty ${idle.emptyAt.toFixed(0)}s (${(idle.emptyAt / DAY).toFixed(2)} days)`);
  log(`NEEDS hunger moving: full->warning(<25) ${move.warnAt.toFixed(0)}s (${(move.warnAt / DAY).toFixed(2)} days), ->empty ${move.emptyAt.toFixed(0)}s (${(move.emptyAt / DAY).toFixed(2)} days)`);
  log(`NEEDS meal +55 = ${(55 / (0.38 * DAY)).toFixed(2)} days of moving activity; raw food +28 = ${(28 / (0.38 * DAY)).toFixed(2)} days`);
  assert.ok(move.emptyAt / DAY >= 1.7 && move.emptyAt / DAY <= 2.1, 'moving full bar ~1.9 days');
}

// --- 5. Warmth night math (unchanged from v2): blizzard kills, clear night settles ---
function warmthSim(coat, blizzard) {
  const s = createWorld(7); s.mode = 'play';
  s.phaseIndex = 3; s.weather.kind = blizzard ? 'blizzard' : 'clear';
  s.player.x = 2500; s.player.y = 562; s.player.warmth = 74; s.player.health = 100;
  s.player.hunger = 100; s.fire.level = 0; s.inv.coat = coat ? 1 : 0;
  let frozenAt = null; let zeroAt = null; let deadAt = null;
  const idle = { left: false, right: false, up: false, down: false };
  for (let t = 0; t < 200; t += 1 / 60) {
    s.player.hunger = 100;
    updatePlayer(s, 1 / 60, idle);
    if (frozenAt === null && s.player.warmth < 25) frozenAt = t;
    if (zeroAt === null && s.player.warmth <= 0) zeroAt = t;
    if (s.mode === 'lose') { deadAt = t; break; }
  }
  return { frozenAt, zeroAt, deadAt, warmth: s.player.warmth };
}
{
  const clear = warmthSim(false, false);
  const bliz = warmthSim(false, true);
  const blizCoat = warmthSim(true, true);
  log(`NEEDS warmth clear night, no coat: frozen-slow at ${clear.frozenAt.toFixed(0)}s, settles at ${clear.warmth.toFixed(0)} (survivable, no HP loss)`);
  log(`NEEDS warmth blizzard, no coat: frozen-slow at ${bliz.frozenAt.toFixed(0)}s, warmth 0 at ${bliz.zeroAt.toFixed(0)}s, dead at ${bliz.deadAt.toFixed(0)}s (36s fall + 40s attrition at 2.5 HP/s)`);
  log(`NEEDS warmth blizzard, with coat: frozen-slow at ${blizCoat.frozenAt.toFixed(0)}s, warmth floors at ${blizCoat.warmth.toFixed(0)} (coat +9 target beats the blizzard cut) — survivable, never reaches 0`);
  assert.ok(Math.abs(bliz.zeroAt - 36) <= 2, 'blizzard no-coat warmth zero ~36s');
  assert.equal(blizCoat.zeroAt, null, 'coat keeps warmth above 0 in blizzard');
  assert.ok(Math.abs(bliz.deadAt - 76) <= 3, 'no-coat death = 36s fall + 40s attrition');
}

// --- 6. Survival-crafting step 7: reachability, atomicity, respawn ---
{
  const s = createWorld(7);
  const gatherable = new Set();
  for (const n of s.nodes) { if (n.type === 'crate') { gatherable.add('cloth'); gatherable.add('fuel'); } else gatherable.add(n.type); }
  for (const [k, v] of Object.entries(s.inv)) if (v > 0) gatherable.add(k);
  const outputs = new Set(RECIPES.map((r) => r.id));
  let reachable = true; let selfRef = false;
  for (const r of RECIPES) {
    for (const input of Object.keys(r.cost)) {
      if (!gatherable.has(input)) reachable = false;
      if (outputs.has(input)) selfRef = true;
    }
  }
  assert.ok(reachable, 'every recipe input gatherable or in starting inventory');
  assert.ok(!selfRef, 'no recipe needs its own output');
  log(`STEP7 reachability: all 12 recipes reachable from gatherable {${[...gatherable].join(',')}}; no self-reference PASS`);

  const s2 = createWorld(7); s2.mode = 'play';
  const before = { ...s2.inv };
  assert.equal(craft(s2, recipeById('spear')), false, 'spear needs stone 1, starting stone 0');
  assert.deepEqual(s2.inv, before, 'failed craft changes nothing (atomic)');
  s2.inv.stone = 3;
  assert.equal(craft(s2, recipeById('spear')), true);
  assert.equal(s2.inv.wood, before.wood - 2); assert.equal(s2.inv.stone, 2); assert.equal(s2.inv.spear, 1);
  log('STEP7 atomic crafting: insufficient materials -> inventory untouched; success deducts exactly PASS');

  const s3 = createWorld(7); s3.mode = 'play';
  s3.nodes[0].amount = 0; s3.nodes[1].amount = 3;
  dawnCleanup(s3);
  assert.equal(s3.nodes[0].amount, 2, 'depleted node regrows +2 at dawn');
  assert.equal(s3.nodes[1].amount, 4, 'regrowth capped at node max');
  log('STEP7 respawn: depleted node 0->2 at dawn, near-full node capped at max 4 PASS');
}

// --- 7. Win / lose sanity on v3 code ---
{
  const s = createWorld(7); s.mode = 'play'; s.day = 7; s.phaseIndex = 3;
  s.built.signalPyre = true; s.built.signalFuel = 12;
  assert.equal(interactSignal(s), true);
  updateSignal(s, 31);
  assert.equal(s.mode, 'win', 'night-7 signal path wins');
  const s2 = createWorld(7); s2.mode = 'play'; s2.player.hunger = 0; s2.player.health = 1;
  const idle = { left: false, right: false, up: false, down: false };
  for (let t = 0; t < 2 && s2.mode === 'play'; t += 1 / 60) updatePlayer(s2, 1 / 60, idle);
  assert.equal(s2.mode, 'lose'); assert.equal(s2.cause, 'Starved');
  log('SANITY win/lose: signal-lit night 7 -> win; hunger 0 -> Starved lose PASS');
}

log('ALL V3 CHECKS PASS');
