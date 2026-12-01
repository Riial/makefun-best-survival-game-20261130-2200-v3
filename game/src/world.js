// World state: the arctic valley, resource nodes, weather, and the seven-night clock.
import { PHASES, WORLD } from './config.js';
import { createRandom } from './random.js';
import { clamp } from './utils.js';
import { createJuice } from './juice.js';

const NODE_DEFS = [
  ['logs', 'wood', 170, 1, 'Fallen pines'], ['berries', 'food', 330, 2, 'Winter berries'],
  ['herbs', 'herbs', 680, 0, 'Frost herbs'], ['stones', 'stone', 900, 2, 'Ice stones'],
  ['logs', 'wood', 1040, 0, 'Fallen pines'], ['crates', 'crate', 1160, 1, 'Supply crates'],
  ['berries', 'food', 1290, 1, 'Winter berries'], ['herbs', 'herbs', 1480, 2, 'Frost herbs'],
  ['stones', 'stone', 1640, 0, 'Ice stones'], ['logs', 'wood', 1810, 2, 'Fallen pines'],
  ['fish', 'food', 1970, 1, 'Ice fishing hole'], ['berries', 'food', 2130, 0, 'Winter berries'],
  ['crates', 'crate', 2280, 2, 'Supply crates'], ['logs', 'wood', 2440, 1, 'Fallen pines'],
  ['stones', 'stone', 2590, 1, 'Ice stones'],
];

export function createWorld(seed = 7) {
  const rng = createRandom(seed);
  const state = {
    seed, rng, tick: 0, time: 0, mode: 'title', paused: false, craftOpen: false, muted: false,
    day: 1, phaseIndex: 1, phaseTime: 0, cause: '', message: '', messageTime: 0,
    banner: 'DAY 1 — GATHER BEFORE DARK', bannerTime: 5, scoreBonus: 0, best: 0,
    player: {
      x: WORLD.campX, y: WORLD.lanes[1], lane: 1, dir: 1, health: 100, hunger: 82, warmth: 76, stamina: 100,
      pose: 'idle', poseTime: 0, attackCd: 0, attackTime: 0, dodgeTime: 0, dodgeCd: 0, hurtTime: 0,
      gathering: null, resting: false, torchTime: 0, dead: false, kb: 0,
    },
    // Feedback layer (shake, hit-stop, particles). Seeded from the world
    // rng so staged screenshots stay byte-deterministic.
    juice: createJuice(() => rng.next()),
    inv: { wood: 2, food: 1, cloth: 1, stone: 0, fuel: 1, herbs: 0, bandage: 0, meal: 0, torch: 0, spear: 0, coat: 0, sled: 0, snare: 0 },
    built: { campfire: true, hearth: false, shelter: false, snowwall: 0, signalPyre: false, signalFuel: 0, signalLit: false, rescueTimer: 0 },
    fire: { level: 34 },
    nodes: NODE_DEFS.map(([icon, type, x, lane, label], i) => ({
      id: i, icon, type, x, lane, y: WORLD.lanes[lane], label, amount: 4, max: 4, pulse: rng.range(0, 6),
    })),
    wolves: [], bear: null, weather: { kind: 'clear', timer: 24, intensity: 0 },
    camera: { x: 0 }, floaters: [], effects: [], events: [],
    stats: { gathered: 0, crafted: 0, driven: 0, meals: 0, bandages: 0, days: 0, structures: 1 },
    snow: Array.from({ length: 460 }, () => ({ x: rng.range(0, 1280), y: rng.range(0, 720), s: rng.range(0.7, 2.6), v: rng.range(18, 64), drift: rng.range(-12, 24) })),
    embers: Array.from({ length: 42 }, () => ({ a: rng.range(0, 6.28), r: rng.range(2, 24), v: rng.range(8, 28), s: rng.range(1, 2.4) })),
    breath: Array.from({ length: 18 }, () => ({ a: rng.range(0, 6.28), r: rng.range(1, 9), v: rng.range(5, 13) })),
  };
  return state;
}

export const phase = (state) => PHASES[state.phaseIndex];
export const phaseLeft = (state) => Math.max(0, phase(state).seconds - state.phaseTime);
export const isNight = (state) => phase(state).id === 'night' || phase(state).id === 'dusk';

export function setBanner(state, text, seconds = 4) {
  state.banner = text; state.bannerTime = seconds;
}
export function say(state, text, seconds = 2.6) {
  state.message = text; state.messageTime = seconds;
}
export function floater(state, x, y, text, color = '#ffffff', size = 20) {
  state.floaters.push({ x, y, text, color, size, life: 1.35, max: 1.35 });
}
export function ring(state, x, y, color = '#ffd166') {
  state.effects.push({ kind: 'ring', x, y, color, life: 0.45, max: 0.45 });
}
export function score(state) {
  const s = state.stats;
  return state.scoreBonus + s.gathered * 25 + s.crafted * 120 + s.driven * 180 + s.days * 500 + s.structures * 150;
}
export function objectives(state) {
  const b = state.built;
  return [
    { label: 'Shelter built', done: b.shelter },
    { label: `Fire burning ${Math.round(state.fire.level)}%`, done: state.fire.level > 0 },
    { label: `Signal fuel ${b.signalFuel}/12`, done: b.signalPyre && b.signalFuel >= 12 },
    { label: 'Survive to dawn', done: state.mode === 'win' },
  ];
}
export function updateClock(state, dt, hooks) {
  state.phaseTime += dt;
  if (state.phaseTime < phase(state).seconds) return;
  state.phaseTime = 0;
  const ended = phase(state).id;
  state.phaseIndex = (state.phaseIndex + 1) % PHASES.length;
  const now = phase(state).id;
  if (ended === 'night' && now === 'dawn') hooks.onDawn(state);
  if (now === 'night') hooks.onNight(state);
  if (now === 'dusk') setBanner(state, `DUSK — WOLVES ARE COMING`, 4);
  if (now === 'day') setBanner(state, `DAY ${state.day} — GATHER BEFORE DARK`, 4);
}
export function updateWeather(state, dt) {
  const w = state.weather;
  w.timer -= dt;
  if (w.timer <= 0) {
    const night = phase(state).id === 'night';
    const roll = state.rng.next();
    w.kind = roll < (night ? 0.34 : 0.16) ? 'blizzard' : roll < 0.58 ? 'wind' : 'clear';
    w.timer = state.rng.range(18, 34);
    if (w.kind === 'blizzard') setBanner(state, 'BLIZZARD — WARMTH FALLING FAST', 4.5);
  }
  const target = w.kind === 'blizzard' ? 1 : w.kind === 'wind' ? 0.45 : 0.12;
  w.intensity += (target - w.intensity) * Math.min(1, dt * 0.7);
  const decay = (phase(state).id === 'night' ? 0.55 : 0.28) * (w.kind === 'blizzard' ? 2.1 : 1) * (state.built.hearth ? 0.62 : 1);
  state.fire.level = clamp(state.fire.level - decay * dt, 0, 100);
}
export function updateFx(state, dt) {
  state.messageTime = Math.max(0, state.messageTime - dt);
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  for (const f of state.floaters) { f.life -= dt; f.y -= 28 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const e of state.effects) e.life -= dt;
  state.effects = state.effects.filter((e) => e.life > 0);
}
