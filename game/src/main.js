// WHITEOUT boot and loop: input, simulation order, win/lose transitions, deterministic shots.
import { RECIPES, WORLD } from './config.js';
import { createWorld, say, setBanner, updateClock, updateFx, updateWeather, score } from './world.js';
import { updatePlayer, startGather, toggleRest, nearestNode } from './player.js';
import { spawnNight, updatePredators, dawnCleanup } from './predators.js';
import { attack, dodge, lose } from './combat.js';
import { craft, eat, useBandage } from './craft.js';
import { feedFire, interactSignal, updateSignal } from './build.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawGame, loadAssets } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('#status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const assets = loadAssets();
const audio = createAudio();
let state = createWorld(seed);
let clickTarget = null;
try { state.best = Number(localStorage.getItem('whiteout-best') || 0); } catch { state.best = 0; }

function saveBest() {
  state.best = Math.max(state.best, score(state));
  try { localStorage.setItem('whiteout-best', String(state.best)); } catch { /* private mode */ }
}
function startGame() {
  const best = state.best;
  state = createWorld(seed); state.best = best; state.mode = 'play';
  setBanner(state, 'DAY 1 — GATHER BEFORE DARK', 5); clickTarget = null; audio.unlock();
}
const hooks = {
  onNight(s) { spawnNight(s); },
  onDawn(s) {
    s.stats.days += 1; dawnCleanup(s);
    if (s.day === 7) {
      if (s.built.signalLit) { s.mode = 'win'; s.scoreBonus += 3000; s.cause = 'Rescued at dawn'; s.juice.feedback('celebrate', s.player.x, s.player.y - 80, 'ember'); s.events.push('win'); }
      else lose(s, 'Rescue passed — signal never lit');
    } else {
      s.day += 1; setBanner(s, `DAWN — DAY ${s.day} OF 7`, 4.5);
    }
  },
};
function step(dt, held) {
  if (state.mode !== 'play' || state.paused) return;
  state.tick += dt * 60; state.time += dt;
  const input = { ...held };
  if (clickTarget !== null) {
    if (Math.abs(clickTarget - state.player.x) < 12) clickTarget = null;
    else if (clickTarget < state.player.x) input.left = true;
    else input.right = true;
  }
  updateClock(state, dt, hooks);
  if (state.mode !== 'play') return;
  updateWeather(state, dt);
  updatePlayer(state, dt, input);
  updatePredators(state, dt);
  updateSignal(state, dt);
  updateFx(state, dt);
  for (const name of state.events.splice(0)) audio.play(name);
  if (state.mode === 'win' || state.mode === 'lose') saveBest();
}
function interact() {
  const p = state.player;
  if (Math.abs(p.x - WORLD.signalX) < 110) return interactSignal(state);
  if (Math.abs(p.x - WORLD.fireX) < 105 && p.y > WORLD.lanes[0]) return feedFire(state);
  if (startGather(state)) return true;
  if (nearestNode(state)) return startGather(state);
  return feedFire(state);
}
function recipeHit(x, y) {
  for (let i = 0; i < RECIPES.length; i++) {
    const rx = 452 + (i % 2) * 340; const ry = 162 + Math.floor(i / 2) * 72;
    if (x >= rx && x <= rx + 320 && y >= ry && y <= ry + 62) return RECIPES[i];
  }
  return null;
}
function onAction(action, data = {}) {
  audio.unlock();
  // Accessibility: cycle screen-shake strength 100 -> 60 -> 30 -> 0 %.
  // Available on the title screen too, before the run starts.
  if (action === 'shake') {
    const steps = [1, 0.6, 0.3, 0];
    const next = steps[(steps.indexOf(state.juice.strength) + 1) % steps.length] ?? 1;
    state.juice.strength = next;
    say(state, `Screen shake ${Math.round(next * 100)}%`);
    return;
  }
  if (action === 'confirm' || (action === 'click' && state.mode !== 'play')) {
    if (state.mode === 'title' || state.mode === 'win' || state.mode === 'lose') startGame();
    return;
  }
  if (state.mode !== 'play') return;
  if (action === 'pause') { state.paused = !state.paused; return; }
  if (action === 'mute') { state.muted = !state.muted; audio.setMuted(state.muted); return; }
  if (state.paused) return;
  if (action === 'craft') state.craftOpen = !state.craftOpen;
  else if (action.startsWith('recipe:')) { if (state.craftOpen) craft(state, RECIPES[Number(action.slice(7))]); }
  else if (action === 'interact') interact();
  else if (action === 'eat') eat(state);
  else if (action === 'bandage') useBandage(state);
  else if (action === 'attack') attack(state);
  else if (action === 'dodge') dodge(state);
  else if (action === 'rest') toggleRest(state);
  else if (action === 'click') {
    if (state.craftOpen) { const recipe = recipeHit(data.x, data.y); if (recipe) craft(state, recipe); return; }
    const worldX = data.x + state.camera.x;
    const enemyNear = state.wolves.some((w) => Math.abs(w.x - state.player.x) < 150) || (state.bear && Math.abs(state.bear.x - state.player.x) < 190);
    if (enemyNear) { state.player.dir = worldX < state.player.x ? -1 : 1; attack(state); }
    else if (Math.abs(worldX - WORLD.signalX) < 90) interactSignal(state);
    else if (Math.abs(worldX - WORLD.fireX) < 90) feedFire(state);
    else clickTarget = worldX;
  }
  for (const name of state.events.splice(0)) audio.play(name);
}
const held = createInput(canvas, onAction);
function draw() {
  drawGame(ctx, state, assets);
  statusEl.textContent = `${state.mode} day ${state.day} health ${Math.round(state.player.health)} hunger ${Math.round(state.player.hunger)} warmth ${Math.round(state.player.warmth)}`;
}
function waitAssets() {
  return Promise.all(Object.values(assets).map((img) => img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; })));
}
if (shot) {
  stageShot(state, shot);
  waitAssets().then(() => {
    draw(); window.__whiteoutReady = true;
    setInterval(draw, 250);
  });
} else {
  let last = performance.now();
  const frame = (now) => {
    // Two clocks: juice (shake decay, hit-stop restore, particles) runs
    // on real time so it never freezes mid-effect; the simulation gets
    // real dt scaled by the juice time scale, which is how hit-stop
    // freezes the world for 0.05-0.12 s without stalling input or UI.
    const realDt = Math.min(0.033, (now - last) / 1000); last = now;
    state.juice.update(realDt);
    step(realDt * state.juice.timeScale, held);
    draw(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.__whiteout = { get state() { return state; }, startGame, step, stageShot: (name) => stageShot(state, name), draw };
