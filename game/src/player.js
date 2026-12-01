// The survivor: movement, gathering, and body meters that make cold and
// hunger real threats. Hunger is sized to the 140 s day so a full bar
// lasts roughly two days of normal activity (survival-crafting pacing):
// base drain 0.30/s, +0.08 while moving, +0.06 while gathering. Warnings
// stay graded — the HUD flags hunger under 25-30 long before the 1.7 HP/s
// starvation attrition at 0 — so hunger pressures without instant deaths.
import { WORLD } from './config.js';
import { clamp } from './utils.js';
import { floater, ring, say } from './world.js';
import { nearFire, nearShelter, warmthTarget } from './build.js';
import { lose } from './combat.js';

export function nearestNode(state) {
  const p = state.player;
  let best = null; let bestD = 92;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) { best = node; bestD = d; }
  }
  return best;
}
export function startGather(state) {
  const p = state.player; const node = nearestNode(state);
  if (!node) return false;
  if (p.stamina < 8) { say(state, 'Exhausted — rest by the fire'); return false; }
  p.gathering = { node, t: 0, need: 0.78 }; p.pose = 'gather'; return true;
}
function finishGather(state, node) {
  const p = state.player; node.amount -= 1; p.stamina = clamp(p.stamina - 8, 0, 100);
  let type = node.type; let amount = 1;
  if (type === 'crate') type = state.rng.chance(0.52) ? 'cloth' : 'fuel';
  if (state.inv.sled && state.rng.chance(0.45)) amount += 1;
  state.inv[type] += amount; state.stats.gathered += amount;
  floater(state, node.x, node.y - 105, `+${amount} ${type.toUpperCase()}`, '#ffe3a3', 21);
  ring(state, node.x, node.y - 35, '#ffe3a3'); state.events.push('pickup');
  state.juice.feedback('pickup', node.x, node.y - 30, 'snow');
  if (node.amount <= 0) floater(state, node.x, node.y - 135, 'DEPLETED — RETURNS AT DAWN', '#b8c4cf', 16);
}
export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (state.mode !== 'play') return;
  p.attackCd = Math.max(0, p.attackCd - dt); p.attackTime = Math.max(0, p.attackTime - dt);
  p.dodgeTime = Math.max(0, p.dodgeTime - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.hurtTime = Math.max(0, p.hurtTime - dt); p.torchTime = Math.max(0, p.torchTime - dt);
  if (p.torchTime <= 0) state.inv.torch = 0;
  const frozen = p.warmth < 25;
  const speed = (state.inv.sled ? 238 : 205) * (frozen ? 0.68 : 1) * (p.stamina < 12 ? 0.72 : 1);
  let moving = false;
  if (!p.gathering && !p.resting) {
    if (input.left) { p.x -= speed * dt; p.dir = -1; moving = true; }
    if (input.right) { p.x += speed * dt; p.dir = 1; moving = true; }
    if (input.up) { p.y -= 150 * dt; moving = true; }
    if (input.down) { p.y += 150 * dt; moving = true; }
  }
  p.x = clamp(p.x, 45, WORLD.width - 45); p.y = clamp(p.y, WORLD.lanes[0] - 18, WORLD.lanes[2] + 18);
  // Impact knockback: a brief shove set by combat, decaying with a
  // ~0.09 s half-life so it reads as a flinch, not a slide. Applied after
  // voluntary movement and re-clamped so a shove can never push the
  // survivor out of the valley.
  if (p.kb) {
    p.x = clamp(p.x + p.kb * dt, 45, WORLD.width - 45);
    p.kb *= Math.pow(0.0005, dt);
    if (Math.abs(p.kb) < 2) p.kb = 0;
  }
  p.lane = WORLD.lanes.reduce((best, y, i) => Math.abs(y - p.y) < Math.abs(WORLD.lanes[best] - p.y) ? i : best, 0);
  if (moving) p.stamina = clamp(p.stamina - 4.2 * dt, 0, 100);
  if (p.gathering) {
    p.gathering.t += dt; p.pose = 'gather';
    if (p.gathering.t >= p.gathering.need) { finishGather(state, p.gathering.node); p.gathering = null; }
  }
  const resting = p.resting && (nearFire(state) || nearShelter(state));
  p.stamina = clamp(p.stamina + (resting ? 16 : moving ? 0 : 6.5) * dt * (frozen ? 0.55 : 1), 0, 100);
  p.hunger = clamp(p.hunger - (0.30 + (moving ? 0.08 : 0) + (p.gathering ? 0.06 : 0)) * dt, 0, 100);
  const target = warmthTarget(state);
  const rate = target < p.warmth ? (state.inv.coat ? 1.35 : 2.05) : 3.4;
  p.warmth += clamp(target - p.warmth, -rate * dt, rate * dt);
  p.warmth = clamp(p.warmth, 0, 100);
  if (resting && p.hunger > 42 && p.warmth > 42) p.health = clamp(p.health + 1.25 * dt, 0, 100);
  if (p.hunger <= 0) { p.health -= 1.7 * dt; if (p.health <= 0) lose(state, 'Starved'); }
  if (p.warmth <= 0) { p.health -= 2.5 * dt; if (p.health <= 0) lose(state, 'Frozen'); }
  if (p.attackTime > 0) p.pose = 'spear';
  else if (p.gathering) p.pose = 'gather';
  else if (resting || (nearFire(state, 95) && !moving)) p.pose = 'fire';
  else if (moving) p.pose = p.torchTime > 0 && state.phaseIndex >= 2 ? 'torch' : 'walk';
  else p.pose = 'idle';
  const camTarget = clamp(p.x - 640, 0, WORLD.width - 1280);
  state.camera.x += (camTarget - state.camera.x) * Math.min(1, dt * 5);
}
export function toggleRest(state) {
  const p = state.player;
  if (!nearFire(state) && !nearShelter(state)) { say(state, 'Rest by the fire or shelter'); return false; }
  p.resting = !p.resting; say(state, p.resting ? 'Resting — recovering' : 'Back into the cold'); return true;
}
