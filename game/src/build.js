// Built things and what they do for a freezing human: fire, shelter, walls, signal.
import { WORLD } from './config.js';
import { clamp } from './utils.js';
import { floater, ring, say, setBanner } from './world.js';

export function fireRadius(state) {
  const base = 82 + state.fire.level * 1.75 + (state.built.hearth ? 58 : 0);
  const blizzardCut = state.weather.kind === 'blizzard' ? 0.78 : 1;
  return base * blizzardCut;
}
export function nearFire(state, radius = fireRadius(state)) {
  const p = state.player;
  return Math.abs(p.x - WORLD.fireX) < radius && Math.abs(p.y - WORLD.lanes[1]) < 120;
}
export function nearShelter(state) {
  const p = state.player;
  return state.built.shelter && Math.abs(p.x - WORLD.shelterX) < 190 && Math.abs(p.y - WORLD.lanes[1]) < 130;
}
export function warmthTarget(state) {
  const phaseWarmth = [58, 74, 46, 24][state.phaseIndex];
  let target = phaseWarmth;
  if (state.weather.kind === 'blizzard') target -= 30;
  else if (state.weather.kind === 'wind') target -= 10;
  if (nearFire(state)) target += 34 + state.fire.level * 0.34;
  if (nearShelter(state)) target += state.weather.kind === 'blizzard' ? 22 : 12;
  if (state.inv.coat) target += 9;
  if (state.player.torchTime > 0) target += 7;
  return clamp(target, 0, 100);
}
export function feedFire(state) {
  if (state.inv.wood > 0) {
    state.inv.wood -= 1; state.fire.level = clamp(state.fire.level + 20, 0, 100);
    floater(state, WORLD.fireX, 470, '+FIRE', '#ffd166', 22); ring(state, WORLD.fireX, 540, '#ffb347');
    state.events.push('fire'); return true;
  }
  if (state.inv.fuel > 0) {
    state.inv.fuel -= 1; state.fire.level = clamp(state.fire.level + 30, 0, 100);
    floater(state, WORLD.fireX, 470, '+FIRE', '#ffd166', 22); ring(state, WORLD.fireX, 540, '#ffb347');
    state.events.push('fire'); return true;
  }
  say(state, 'No wood or fuel for the fire'); return false;
}
export function interactSignal(state) {
  const b = state.built;
  if (!b.signalPyre) { say(state, 'Craft the Signal Pyre first (Q)'); return false; }
  if (b.signalFuel < 12) {
    if (state.inv.fuel <= 0) { say(state, 'Signal needs fuel bundles'); return false; }
    state.inv.fuel -= 1; b.signalFuel += 1;
    floater(state, WORLD.signalX, 430, `SIGNAL FUEL ${b.signalFuel}/12`, '#ffd166', 21);
    ring(state, WORLD.signalX, 535, '#ffd166'); state.events.push('pickup'); return true;
  }
  if (state.day === 7 && state.phaseIndex >= 2 && !b.signalLit) {
    b.signalLit = true; b.rescueTimer = 30;
    state.juice.feedback('celebrate', WORLD.signalX, 500, 'ember');
    setBanner(state, 'SIGNAL LIT — SURVIVE UNTIL RESCUE', 6);
    floater(state, WORLD.signalX, 390, 'RESCUE COMING', '#8ce99a', 24);
    state.events.push('signal'); return true;
  }
  say(state, state.day === 7 ? 'Wait for dusk to light the signal' : 'Signal is ready for night 7');
  return false;
}
export function updateSignal(state, dt) {
  const b = state.built;
  if (!b.signalLit || state.mode !== 'play') return;
  b.rescueTimer -= dt;
  if (b.rescueTimer <= 0) {
    state.mode = 'win'; state.scoreBonus += 3000; state.cause = 'Rescued at dawn';
    state.juice.feedback('celebrate', state.player.x, state.player.y - 80, 'ember');
    setBanner(state, 'RESCUE — YOU SURVIVED', 8); state.events.push('win');
  }
}
