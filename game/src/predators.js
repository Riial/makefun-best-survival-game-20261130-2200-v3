// Enemy AI and threats: wolves that fear fire, a telegraphed bear charge, and the blizzard itself.
import { WORLD } from './config.js';
import { clamp } from './utils.js';
import { floater, setBanner } from './world.js';
import { fireRadius } from './build.js';
import { damagePlayer } from './combat.js';

export function spawnNight(state) {
  const count = Math.min(7, 2 + state.day);
  state.wolves = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    state.wolves.push({
      x: state.player.x + side * state.rng.range(420, 680), y: WORLD.lanes[state.rng.int(0, 2)], lane: state.rng.int(0, 2),
      hp: 55, vx: 0, stun: 0, biteCd: state.rng.range(0.2, 1), fleeing: false, seed: state.rng.range(0, 6.28), pose: i % 3,
    });
  }
  if (state.day >= 3 && state.rng.chance(0.72)) {
    state.bear = { x: state.player.x + 760, y: WORLD.lanes[1], lane: 1, hp: 150, state: 'approach', t: 0, charges: 0, stun: 0, dir: -1 };
    setBanner(state, 'BEAR NEAR — WATCH FOR THE CHARGE', 5);
  } else {
    setBanner(state, `NIGHT ${state.day} — KEEP THE FIRE ALIVE`, 5);
  }
  state.events.push('wolves');
}
function wolfTarget(state, wolf) {
  const p = state.player;
  const fear = fireRadius(state) + (p.torchTime > 0 ? 72 : 0);
  const fireSafe = Math.abs(p.x - WORLD.fireX) < fear;
  const distToPlayer = Math.abs(wolf.x - p.x);
  const bold = state.fire.level < 26 || !fireSafe || state.weather.kind === 'blizzard';
  const desired = bold ? 34 : Math.max(150, fear * 0.72);
  const side = wolf.x < p.x ? -1 : 1;
  return { x: p.x + side * desired, y: p.y + Math.sin(state.tick * 0.7 + wolf.seed) * 34, bold, distToPlayer };
}
export function updatePredators(state, dt) {
  const p = state.player;
  for (const wolf of state.wolves) {
    wolf.stun = Math.max(0, wolf.stun - dt); wolf.biteCd -= dt;
    if (wolf.fleeing) {
      wolf.x += (wolf.x < p.x ? -1 : 1) * 330 * dt; wolf.y += Math.sin(state.tick * 3 + wolf.seed) * 22 * dt; continue;
    }
    if (wolf.stun > 0) { wolf.x += wolf.vx * dt; wolf.vx *= Math.pow(0.02, dt); continue; }
    const t = wolfTarget(state, wolf);
    const speed = t.bold ? 168 : 112;
    wolf.x += clamp(t.x - wolf.x, -speed * dt, speed * dt);
    wolf.y += clamp(t.y - wolf.y, -88 * dt, 88 * dt);
    wolf.y = clamp(wolf.y, WORLD.lanes[0] - 25, WORLD.lanes[2] + 25);
    if (Math.hypot(wolf.x - p.x, wolf.y - p.y) < 58 && wolf.biteCd <= 0) {
      wolf.biteCd = 1.15;
      if (damagePlayer(state, 7, 'Killed by wolves', wolf.x, 'medium')) floater(state, wolf.x, wolf.y - 100, 'WOLF BITE', '#ff6b6b', 19);
    }
  }
  state.wolves = state.wolves.filter((w) => !(w.fleeing && (w.x < -120 || w.x > WORLD.width + 120)));
  const bear = state.bear;
  if (!bear) return;
  bear.stun = Math.max(0, bear.stun - dt);
  if (bear.stun > 0) return;
  bear.t += dt;
  if (bear.state === 'approach') {
    bear.dir = bear.x < p.x ? 1 : -1;
    bear.x += bear.dir * 92 * dt; bear.y += clamp(p.y - bear.y, -55 * dt, 55 * dt);
    if (Math.abs(bear.x - p.x) < 430) { bear.state = 'telegraph'; bear.t = 0; bear.lane = p.lane; setBanner(state, 'BEAR CHARGE — DODGE!', 2.2); state.events.push('bear'); }
  } else if (bear.state === 'telegraph') {
    bear.y += clamp(WORLD.lanes[bear.lane] - bear.y, -160 * dt, 160 * dt);
    if (bear.t >= 1.25) { bear.state = 'charge'; bear.t = 0; bear.charges += 1; }
  } else if (bear.state === 'charge') {
    bear.x += bear.dir * 540 * dt;
    if (Math.abs(bear.x - p.x) < 78 && Math.abs(bear.y - p.y) < 62) {
      if (state.built.snowwall > 0 && p.dodgeTime <= 0) {
        state.built.snowwall -= 1; bear.state = 'recover'; bear.t = 0;
        state.juice.feedback('large', state.player.x, state.player.y - 50, 'snow');
        floater(state, bear.x, bear.y - 155, 'SNOW WALL BLOCKS!', '#a5d8ff', 22); state.events.push('wall');
      } else if (damagePlayer(state, 18, 'Killed by the bear', bear.x, 'large')) {
        bear.state = 'recover'; bear.t = 0;
      }
    }
    if (bear.t > 1.15 || bear.x < -100 || bear.x > WORLD.width + 100) { bear.state = 'recover'; bear.t = 0; }
  } else if (bear.state === 'recover') {
    bear.x += bear.dir * 70 * dt;
    if (bear.t >= 1.8) {
      if (bear.charges >= 2) { state.juice.feedback('pickup', bear.x, bear.y - 60, 'snow'); state.bear = null; setBanner(state, 'THE BEAR MOVES ON', 3.5); }
      else { bear.state = 'approach'; bear.t = 0; }
    }
  }
}
export function dawnCleanup(state) {
  state.wolves = []; state.bear = null;
  for (const node of state.nodes) node.amount = Math.min(node.max, node.amount + 2);
  if (state.inv.snare > 0 && state.rng.chance(0.72)) {
    state.inv.food += 1; state.stats.gathered += 1;
    floater(state, state.player.x, state.player.y - 150, 'SNARE: +1 FOOD', '#ffe3a3', 20);
  }
}
