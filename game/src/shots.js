// Deterministic screenshot staging: real gameplay states, frozen at the decisive moment.
import { WORLD } from './config.js';
import { setBanner } from './world.js';

function base(state, day, phaseIndex, phaseTime) {
  state.mode = 'play'; state.day = day; state.phaseIndex = phaseIndex; state.phaseTime = phaseTime;
  state.tick = 4200; state.time = 70; state.craftOpen = false; state.floaters = []; state.effects = [];
  state.stats = { gathered: 86, crafted: 0, driven: 7, meals: 5, bandages: 2, days: day - 1, structures: 4 };
  state.scoreBonus = 0; state.best = 12480;
}
// RECIPES CRAFTED counts unique recipes whose product is present in the staged
// state (built structure, gear in inventory, or a torch currently burning) —
// derived per shot, never hardcoded, so the HUD always matches the frame.
function craftedCount(state) {
  const b = state.built; const inv = state.inv;
  const crafted = [
    b.campfire, inv.torch > 0 || state.player.torchTime > 0, b.hearth, b.shelter,
    b.snowwall > 0, inv.spear > 0, inv.snare > 0, inv.bandage > 0,
    inv.coat > 0, inv.meal > 0, inv.sled > 0, b.signalPyre,
  ];
  return crafted.filter(Boolean).length;
}
function wolves(state, positions) {
  state.wolves = positions.map(([x, lane], i) => ({
    x, y: WORLD.lanes[lane], lane, hp: 55, vx: 0, stun: 0, biteCd: 1, fleeing: false, seed: i * 1.7, pose: i % 3,
  }));
}
export function stageShot(state, name) {
  const p = state.player;
  if (name === 'night7') {
    base(state, 7, 3, 8); // night, dawn in 42s
    Object.assign(p, { x: 560, y: WORLD.lanes[1], lane: 1, dir: 1, health: 63, hunger: 24, warmth: 18, stamina: 31, pose: 'fire', torchTime: 40 });
    Object.assign(state.inv, { wood: 6, food: 1, cloth: 2, stone: 4, fuel: 3, herbs: 2, bandage: 1, meal: 0, torch: 1, spear: 1, coat: 0, sled: 1, snare: 1 });
    Object.assign(state.built, { campfire: true, hearth: false, shelter: true, snowwall: 2, signalPyre: true, signalFuel: 9, signalLit: false, rescueTimer: 0 });
    state.fire.level = 46; state.weather = { kind: 'wind', timer: 30, intensity: 0.55 };
    wolves(state, [[380, 1], [920, 1], [1040, 0], [150, 1]]);
    state.bear = null; state.camera.x = 0; state.scoreBonus = 4270;
    setBanner(state, 'NIGHT 7 — KEEP THE FIRE ALIVE', 99);
  } else if (name === 'day3') {
    base(state, 3, 1, 18);
    Object.assign(p, { x: 1270, y: WORLD.lanes[1], lane: 1, dir: 1, health: 86, hunger: 58, warmth: 64, stamina: 72, pose: 'gather', torchTime: 0 });
    Object.assign(state.inv, { wood: 5, food: 3, cloth: 2, stone: 2, fuel: 1, herbs: 2, bandage: 0, meal: 1, torch: 0, spear: 1, coat: 0, sled: 0, snare: 1 });
    Object.assign(state.built, { campfire: true, hearth: false, shelter: true, snowwall: 0, signalPyre: false, signalFuel: 0, signalLit: false, rescueTimer: 0 });
    state.fire.level = 24; state.weather = { kind: 'clear', timer: 30, intensity: 0.12 };
    state.wolves = []; state.bear = null; state.camera.x = 720;
    const berry = state.nodes.find((n) => n.x === 1290); berry.amount = 3;
    p.gathering = { node: berry, t: 0.52, need: 0.78 };
    setBanner(state, 'DAY 3 — GATHER BEFORE DARK', 99);
  } else if (name === 'craft') {
    base(state, 4, 2, 4);
    Object.assign(p, { x: 560, y: WORLD.lanes[1], lane: 1, dir: 1, health: 78, hunger: 46, warmth: 52, stamina: 66, pose: 'idle', torchTime: 0 });
    Object.assign(state.inv, { wood: 9, food: 3, cloth: 5, stone: 6, fuel: 4, herbs: 3, bandage: 1, meal: 1, torch: 1, spear: 1, coat: 0, sled: 1, snare: 1 });
    Object.assign(state.built, { campfire: true, hearth: true, shelter: true, snowwall: 1, signalPyre: true, signalFuel: 12, signalLit: false, rescueTimer: 0 });
    state.fire.level = 68; state.weather = { kind: 'clear', timer: 30, intensity: 0.12 };
    state.wolves = []; state.bear = null; state.camera.x = 200; state.craftOpen = true;
    setBanner(state, 'CRAFT — SPEND TO SURVIVE', 99);
  } else if (name === 'storm') {
    base(state, 6, 3, 20);
    Object.assign(p, { x: 620, y: WORLD.lanes[1], lane: 1, dir: 1, health: 54, hunger: 31, warmth: 9, stamina: 38, pose: 'spear', attackTime: 0.2, torchTime: 0 });
    Object.assign(state.inv, { wood: 3, food: 1, cloth: 1, stone: 2, fuel: 2, herbs: 1, bandage: 1, meal: 0, torch: 0, spear: 1, coat: 0, sled: 1, snare: 1 });
    Object.assign(state.built, { campfire: true, hearth: false, shelter: true, snowwall: 1, signalPyre: true, signalFuel: 5, signalLit: false, rescueTimer: 0 });
    state.fire.level = 29; state.weather = { kind: 'blizzard', timer: 30, intensity: 1 };
    wolves(state, [[430, 1], [1080, 0]]);
    state.bear = { x: 1010, y: WORLD.lanes[1], lane: 1, hp: 150, state: 'telegraph', t: 0.55, charges: 0, stun: 0, dir: -1 };
    state.camera.x = 120;
    setBanner(state, 'BLIZZARD — BEAR CHARGE!', 99);
  }
  state.stats.crafted = craftedCount(state);
  state.message = ''; state.messageTime = 0;
  // Stage the feedback layer mid-flight so the stills prove the juice
  // exists: bursts are pre-aged on the juice clock and positioned purely
  // from age, and the world rng is seeded, so repeated captures of the
  // same shot stay byte-identical.
  const j = state.juice;
  j.particles = []; j.trauma = 0; j.time = 0; j.phase = 0;
  if (name === 'storm') {
    j.burst(1010, WORLD.lanes[1] - 70, 34, 'impact', { age: 0.17 });
    j.burst(p.x, p.y - 60, 14, 'hurt', { age: 0.12 });
    j.trauma = 0.55;
  } else if (name === 'night7') {
    j.burst(WORLD.fireX, 520, 22, 'ember', { age: 0.2 });
    j.burst(920, WORLD.lanes[1] - 50, 10, 'snow', { age: 0.14 });
  } else if (name === 'craft') {
    j.burst(p.x, p.y - 60, 14, 'ember', { age: 0.16 });
  } else if (name === 'day3') {
    j.burst(1290, WORLD.lanes[1] - 30, 10, 'snow', { age: 0.12 });
  }
  return state;
}
