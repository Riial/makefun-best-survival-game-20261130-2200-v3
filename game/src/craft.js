// Crafting: spend scarce resources to answer cold, hunger, wounds, and predators.
import { RECIPES } from './config.js';
import { clamp } from './utils.js';
import { floater, ring, say } from './world.js';

export const recipeById = (id) => RECIPES.find((r) => r.id === id);
export function costText(recipe) {
  return Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
}
export function canCraft(state, recipe) {
  if (!recipe.repeat) {
    if (recipe.id === 'hearth' && state.built.hearth) return false;
    if (recipe.id === 'shelter' && state.built.shelter) return false;
    if (recipe.id === 'signal' && state.built.signalPyre) return false;
    if (['spear', 'coat', 'sled'].includes(recipe.id) && state.inv[recipe.id] > 0) return false;
  }
  if (recipe.id === 'snowwall' && state.built.snowwall >= 3) return false;
  return Object.entries(recipe.cost).every(([k, v]) => state.inv[k] >= v);
}
export function craft(state, recipe) {
  if (!canCraft(state, recipe)) { say(state, `Need ${costText(recipe)}`); state.events.push('deny'); return false; }
  for (const [k, v] of Object.entries(recipe.cost)) state.inv[k] -= v;
  const p = state.player;
  switch (recipe.id) {
    case 'campfire': state.fire.level = clamp(state.fire.level + 48, 0, 100); break;
    case 'torch': state.inv.torch = 1; p.torchTime = 95; break;
    case 'hearth': state.built.hearth = true; state.stats.structures += 1; break;
    case 'shelter': state.built.shelter = true; state.stats.structures += 1; break;
    case 'snowwall': state.built.snowwall += 1; state.stats.structures += 1; break;
    case 'signal': state.built.signalPyre = true; state.stats.structures += 1; break;
    case 'bandage': state.inv.bandage += 1; break;
    case 'meal': state.inv.meal += 1; break;
    case 'snare': state.inv.snare += 1; break;
    default: state.inv[recipe.id] = 1;
  }
  state.stats.crafted += 1;
  state.juice.feedback('pickup', p.x, p.y - 60, 'ember');
  floater(state, p.x, p.y - 150, `CRAFTED ${recipe.name.toUpperCase()}`, '#8ce99a', 21);
  ring(state, p.x, p.y - 40, '#8ce99a'); state.events.push('craft');
  return true;
}
export function eat(state) {
  const p = state.player;
  if (state.inv.meal > 0) {
    state.inv.meal -= 1; p.hunger = clamp(p.hunger + 55, 0, 100); p.health = clamp(p.health + 10, 0, 100);
    state.stats.meals += 1; floater(state, p.x, p.y - 145, '+55 HUNGER', '#ff9f8a', 21);
  } else if (state.inv.food > 0) {
    state.inv.food -= 1; p.hunger = clamp(p.hunger + 28, 0, 100);
    floater(state, p.x, p.y - 145, '+28 HUNGER', '#ff9f8a', 21);
  } else { say(state, 'No food — gather berries or fish'); state.events.push('deny'); return false; }
  state.events.push('eat'); return true;
}
export function useBandage(state) {
  const p = state.player;
  if (state.inv.bandage <= 0) { say(state, 'No bandage — craft one (Q)'); state.events.push('deny'); return false; }
  state.inv.bandage -= 1; p.health = clamp(p.health + 28, 0, 100); state.stats.bandages += 1;
  floater(state, p.x, p.y - 145, '+28 HEALTH', '#8ce99a', 21); state.events.push('heal'); return true;
}
