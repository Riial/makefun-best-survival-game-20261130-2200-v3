// Juice: the feedback layer that makes impacts read. Trauma-based screen
// shake, real-time hit-stop, and arctic particle bursts, fired per event
// tier from one dispatcher so the whole game stays proportional.
//
// Hard rules (game-feel skill):
// - Juice never touches the simulation. Shake writes a render offset only;
//   hit-stop scales the dt the simulation receives, nothing else.
// - Trauma adds, never resets; shake = trauma^2 so light hits barely move
//   and heavy hits punch. Decay runs on REAL time so the shake never
//   freezes off-centre during a hit-stop.
// - Hit-stop restores on a real-time deadline and only the newest call
//   owns the restore, so two hits 30 ms apart cannot cut each other short.
// - Every effect returns to rest: trauma 0 means offset exactly (0,0,0),
//   particles are culled at end of life, time scale returns to exactly 1.
//
// This module is DOM-free on purpose: tools/juice-test.mjs imports it in
// Node and asserts the timing contract headlessly.

export const TIERS = {
  // Routine confirmation: gather complete, craft, bear moves on.
  pickup: { trauma: 0.10, hitStop: 0, particles: 8 },
  // Normal impact: spear hit lands, wolf bite taken.
  medium: { trauma: 0.38, hitStop: 0.05, particles: 9 },
  // Heavy impact: bear charge connects, snow wall blocks, bear driven off.
  large: { trauma: 0.85, hitStop: 0.12, particles: 28 },
  // Big positive moment: signal lit, rescue. No freeze — the player is
  // meant to keep moving through it.
  celebrate: { trauma: 0.30, hitStop: 0, particles: 36 },
};

const PALETTES = {
  // Kicked-up snow and ice chips: fall under gravity.
  snow: { colors: ['#ffffff', '#eaf7ff', '#bfe3ff', '#8fc7e8'], grav: 150, speed: 130, life: 0.55, size: 3.2 },
  // Fire sparks: buoyant, drift upward.
  ember: { colors: ['#ffd166', '#ffb347', '#ff8c42', '#ffe3a3'], grav: -70, speed: 110, life: 0.7, size: 2.6 },
  // Mixed impact spray: snow plus a few hot flecks.
  impact: { colors: ['#ffffff', '#ffd166', '#eaf7ff', '#ffb347', '#bfe3ff'], grav: 120, speed: 190, life: 0.5, size: 3.0 },
  // Player hurt: red flecks in snow.
  hurt: { colors: ['#ff6b6b', '#ffffff', '#ff9f8a', '#eaf7ff'], grav: 140, speed: 170, life: 0.5, size: 3.0 },
};

const DECAY = 1.2; // trauma lost per real second
const MAX_OFFSET = { x: 12, y: 8 };
const MAX_ROLL = 0.02; // radians at full trauma — a hint of tilt, not a spin
const SLOW_SCALE = 0.05; // time scale during hit-stop

export function createJuice(random = Math.random) {
  const juice = {
    time: 0, // real-time clock, seconds; the only clock juice reads
    trauma: 0,
    strength: 1, // player setting 0..1 (accessibility toggle)
    timeScale: 1,
    stopUntil: 0,
    stopId: 0,
    phase: 0, // shake oscillator phase, advances 30/s of real time
    particles: [],

    addTrauma(amount) {
      juice.trauma = Math.min(1, Math.max(0, juice.trauma + amount));
    },

    // Freeze the simulation briefly. Waits in real time; only the newest
    // call restores. A hit landing inside an active stop only extends the
    // stop when its own duration reaches further — never stacks freezes.
    hitStop(duration) {
      if (!(duration > 0)) return;
      const until = juice.time + duration;
      if (juice.timeScale < 1 && until <= juice.stopUntil) return;
      juice.stopId += 1;
      juice.stopUntil = until;
      juice.timeScale = SLOW_SCALE;
    },

    burst(x, y, count, paletteName = 'snow', opts = {}) {
      const pal = PALETTES[paletteName] ?? PALETTES.snow;
      const age = opts.age ?? 0; // pre-age for staged stills
      for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2;
        const speed = pal.speed * (0.35 + random() * 0.85);
        juice.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - pal.speed * 0.35,
          born: juice.time - age,
          life: pal.life * (0.6 + random() * 0.7),
          grav: pal.grav,
          size: pal.size * (0.5 + random()),
          color: pal.colors[Math.floor(random() * pal.colors.length) % pal.colors.length],
        });
      }
    },

    // One dispatcher for every event: tier decides trauma, hit-stop and
    // particle count together so feedback stays proportional game-wide.
    feedback(tierName, x, y, paletteName = 'impact') {
      const tier = TIERS[tierName] ?? TIERS.pickup;
      juice.addTrauma(tier.trauma);
      juice.hitStop(tier.hitStop);
      if (tier.particles > 0) juice.burst(x, y, tier.particles, paletteName);
    },

    // Advance on real dt. Shake decay, hit-stop restore and particle
    // culling all read this clock, so they keep moving while the
    // simulation is frozen.
    update(realDt) {
      juice.time += realDt;
      juice.phase += realDt * 30;
      juice.trauma = Math.max(0, juice.trauma - DECAY * realDt);
      if (juice.timeScale < 1 && juice.time >= juice.stopUntil) juice.timeScale = 1;
      juice.particles = juice.particles.filter((p) => juice.time - p.born < p.life);
    },

    // Render offset for this frame. Summed sines at unrelated rates:
    // smooth, never a per-frame random buzz. Exactly zero at rest.
    offset() {
      if (juice.trauma <= 0) return { x: 0, y: 0, roll: 0 };
      const shake = juice.trauma * juice.trauma * juice.strength;
      return {
        x: MAX_OFFSET.x * shake * Math.sin(juice.phase * 1.7),
        y: MAX_OFFSET.y * shake * Math.sin(juice.phase * 2.3),
        roll: MAX_ROLL * shake * Math.sin(juice.phase * 1.1),
      };
    },

    // Particle position is a pure function of age, so a staged still and
    // a live frame agree, and repeated draws cannot drift.
    particleState(p) {
      const age = juice.time - p.born;
      const t = Math.min(1, Math.max(0, age / p.life));
      return {
        x: p.x + p.vx * age,
        y: p.y + p.vy * age + 0.5 * p.grav * age * age,
        alpha: 1 - t,
        size: p.size * (1 - t * 0.5),
        color: p.color,
      };
    },
  };
  return juice;
}

// Push a body away from an impact source. The velocity lives on the
// player (p.kb, px/s) and decays fast in updatePlayer; juice only sets it.
export function knockback(player, fromX, power) {
  const dir = player.x >= fromX ? 1 : -1;
  player.kb = dir * power;
}
