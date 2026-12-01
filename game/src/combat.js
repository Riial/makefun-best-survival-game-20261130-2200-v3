// Combat and harm: readable hits, honest lose causes, and impact feedback
// fired through the juice tiers so every blow lands with weight.
//
// Feedback contract (game-feel skill): a spear hit that connects and a wolf
// bite taken are MEDIUM (trauma 0.38, 0.05 s hit-stop, 9 particles); a bear
// charge connecting or a bear driven off is LARGE (trauma 0.85, 0.12 s
// hit-stop, 28 particles). A swing that misses stays quiet — juice is for
// impacts, and a whiff must not shake the screen.
import { clamp } from './utils.js';
import { floater, ring, setBanner } from './world.js';
import { knockback } from './juice.js';

// Harm the survivor. `fromX` is the attacker's x so the knockback pushes
// the player away from the blow; `tier` lets the bear hit harder in feel
// as well as in damage. Returns false when the blow does not land (dodge
// i-frames or the run already ended) — no feedback fires for a miss.
export function damagePlayer(state, amount, cause, fromX = state.player.x, tier = 'medium') {
  const p = state.player;
  if (state.mode !== 'play' || p.dodgeTime > 0) return false;
  p.health = clamp(p.health - amount, 0, 100);
  p.hurtTime = 0.45;
  knockback(p, fromX, tier === 'large' ? 420 : 240);
  state.juice.feedback(tier, p.x, p.y - 60, 'hurt');
  floater(state, p.x, p.y - 155, `-${Math.round(amount)} HEALTH`, '#ff6b6b', 22);
  ring(state, p.x, p.y - 45, '#ff6b6b');
  state.events.push('hit');
  if (p.health <= 0) lose(state, cause);
  return true;
}

export function lose(state, cause) {
  if (state.mode !== 'play') return;
  state.mode = 'lose';
  state.cause = cause;
  state.player.dead = true;
  state.juice.addTrauma(0.7);
  state.juice.burst(state.player.x, state.player.y - 60, 24, 'snow');
  setBanner(state, `LOST — ${cause.toUpperCase()}`, 8);
  state.events.push('lose');
}

// Spear (or bare hands) swing. Wolves in the facing arc take damage,
// stun and knockback; a bear caught mid-telegraph loses its charge.
// Feedback fires once per swing that connects, at the first body hit,
// so a multi-wolf swing reads as one impact, not three freezes.
export function attack(state) {
  const p = state.player;
  if (p.attackCd > 0 || state.mode !== 'play') return false;
  const armed = state.inv.spear > 0;
  p.attackCd = armed ? 0.42 : 0.62;
  p.attackTime = 0.24;
  p.pose = 'spear';
  const range = armed ? 118 : 72;
  const damage = armed ? 36 : 14;
  let hit = false;
  let hitX = p.x + p.dir * range * 0.6;
  let hitY = p.y - 55;

  for (const wolf of state.wolves) {
    const dx = wolf.x - p.x;
    const inArc = Math.sign(dx || p.dir) === p.dir && Math.abs(dx) < range && Math.abs(wolf.y - p.y) < 70;
    if (!inArc) continue;
    wolf.hp -= damage;
    wolf.vx = p.dir * 260;
    wolf.stun = 0.45;
    if (!hit) { hitX = wolf.x; hitY = wolf.y - 55; }
    hit = true;
    floater(state, wolf.x, wolf.y - 95, `-${damage}`, '#ffd166', 21);
    ring(state, wolf.x, wolf.y - 35, '#ffd166');
    if (wolf.hp <= 0 && !wolf.fleeing) {
      wolf.fleeing = true;
      state.stats.driven += 1;
      floater(state, wolf.x, wolf.y - 125, 'DRIVEN OFF', '#8ce99a', 20);
      state.juice.burst(wolf.x, wolf.y - 50, 10, 'snow');
    }
  }

  const bear = state.bear;
  if (bear && Math.abs(bear.x - p.x) < range + 50 && Math.abs(bear.y - p.y) < 90) {
    const interrupted = bear.state === 'telegraph';
    bear.hp -= damage;
    bear.stun = interrupted ? 1.5 : 0.5;
    if (!hit) { hitX = bear.x; hitY = bear.y - 80; }
    hit = true;
    floater(state, bear.x, bear.y - 150, interrupted ? 'CHARGE INTERRUPTED' : `-${damage}`, '#ffd166', 21);
    ring(state, bear.x, bear.y - 60, '#ffd166');
    if (bear.hp <= 0) {
      state.stats.driven += 1;
      state.bear = null;
      state.juice.feedback('large', bear.x, bear.y - 80, 'impact');
      setBanner(state, 'BEAR DRIVEN OFF', 4);
    }
  }

  if (hit) state.juice.feedback('medium', hitX, hitY, 'impact');
  state.events.push(hit ? 'hit' : 'swing');
  return hit;
}

export function dodge(state) {
  const p = state.player;
  if (p.dodgeCd > 0 || p.stamina < 14 || state.mode !== 'play') return false;
  p.dodgeTime = 0.32;
  p.dodgeCd = 0.75;
  p.stamina -= 14;
  p.x += p.dir * 54;
  state.juice.burst(p.x, p.y - 20, 5, 'snow');
  ring(state, p.x, p.y - 35, '#a5d8ff');
  state.events.push('dodge');
  return true;
}
