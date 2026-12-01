// Rendering: painterly arctic scenes, a visibly struggling survivor, and a clean survival HUD.
import { ASSETS, RECIPES, RESOURCES, VIEW, WORLD } from './config.js';
import { clamp, fmtScore, fmtTime, lerp } from './utils.js';
import { objectives, phase, phaseLeft, score } from './world.js';
import { fireRadius } from './build.js';
import { canCraft, costText } from './craft.js';

const C = {
  panel: 'rgba(5,18,30,0.90)', panel2: 'rgba(8,28,44,0.94)', border: '#6fb7d6', gold: '#ffd166',
  text: '#f4f8fb', muted: '#b8c9d6', red: '#ff5d5d', green: '#8ce99a', blue: '#6fd3ff', orange: '#ffb347',
};
export function loadAssets() {
  const assets = {};
  for (const [key, src] of Object.entries(ASSETS)) { const img = new Image(); img.src = src; assets[key] = img; }
  return assets;
}
const ready = (img) => img && img.complete && img.naturalWidth > 0;
function font(ctx, size, weight = 700) { ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`; }
function text(ctx, value, x, y, size = 16, color = C.text, align = 'left', weight = 700) {
  font(ctx, size, weight); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(value, x, y);
}
function panel(ctx, x, y, w, h, fill = C.panel, border = C.border) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.stroke();
}
function bar(ctx, x, y, w, h, value, color, critical = false) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * clamp(value, 0, 100) / 100), h, h / 2); ctx.fillStyle = color; ctx.fill();
  if (critical) { ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.stroke(); }
}
function sx(state, x) { return x - state.camera.x; }
function shadow(ctx, x, y, w, alpha = 0.34) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, w);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, Math.PI * 2); ctx.fill();
}
function drawSprite(ctx, img, x, yBottom, height, flip = false, alpha = 1) {
  if (!ready(img)) return;
  const w = img.naturalWidth * height / img.naturalHeight;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, yBottom); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -height, w, height); ctx.restore();
}
function drawBackground(ctx, state, assets) {
  const phaseId = phase(state).id;
  const dayAlpha = phaseId === 'day' ? 1 : phaseId === 'dawn' ? 0.62 : phaseId === 'dusk' ? 0.38 : 0;
  const off = -state.camera.x * 0.08 - 110;
  if (ready(assets.bgNight)) ctx.drawImage(assets.bgNight, off, 0, 1500, 720);
  if (ready(assets.bgDay)) { ctx.globalAlpha = dayAlpha; ctx.drawImage(assets.bgDay, off, 0, 1500, 720); ctx.globalAlpha = 1; }
  if (phaseId === 'dusk') { ctx.fillStyle = 'rgba(255,122,61,0.13)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
  if (phaseId === 'night') { ctx.fillStyle = 'rgba(2,8,20,0.18)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
  const ground = ctx.createLinearGradient(0, 430, 0, 720);
  ground.addColorStop(0, 'rgba(190,220,240,0.05)'); ground.addColorStop(1, 'rgba(120,170,210,0.22)');
  ctx.fillStyle = ground; ctx.fillRect(0, 430, VIEW.width, 290);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 9; i++) {
    const x = ((i * 360 - state.camera.x * 0.55) % 1500 + 1500) % 1500 - 100;
    ctx.beginPath(); ctx.ellipse(x, 640 + (i % 3) * 22, 150, 18, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawFire(ctx, state, assets) {
  const x = sx(state, WORLD.fireX); const y = WORLD.lanes[1] + 28;
  if (state.fire.level <= 0) { text(ctx, 'FIRE OUT', x, y - 70, 18, C.red, 'center', 800); return; }
  const pulse = 1 + Math.sin(state.tick * 0.22) * 0.07;
  const radius = fireRadius(state) * pulse;
  const glow = ctx.createRadialGradient(x, y - 35, 4, x, y - 35, radius);
  glow.addColorStop(0, 'rgba(255,190,80,0.42)'); glow.addColorStop(0.45, 'rgba(255,120,40,0.16)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 35, radius, 0, Math.PI * 2); ctx.fill();
  shadow(ctx, x, y + 8, 95, 0.28);
  if (ready(assets.campfire)) ctx.drawImage(assets.campfire, x - 88, y - 128, 176, 129);
  for (const e of state.embers) {
    const t = ((state.tick * e.v + e.a * 40) % 90) / 90;
    ctx.globalAlpha = (1 - t) * 0.85; ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x + Math.cos(e.a) * e.r + Math.sin(state.tick * 0.1 + e.a) * 5, y - 45 - t * 95, e.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawStructures(ctx, state, assets) {
  const shelterX = sx(state, WORLD.shelterX);
  if (state.built.shelter && ready(assets.shelter)) { shadow(ctx, shelterX, 610, 175, 0.25); ctx.drawImage(assets.shelter, shelterX - 170, 414, 340, 196); text(ctx, 'SHELTER', shelterX, 404, 13, C.muted, 'center', 800); }
  else text(ctx, 'NO SHELTER', shelterX, 520, 15, C.muted, 'center', 800);
  if (state.inv.sled && ready(assets.sled)) ctx.drawImage(assets.sled, sx(state, 250), 492, 210, 129);
  for (let i = 0; i < state.built.snowwall; i++) {
    const x = sx(state, 700 + i * 58); const y = WORLD.lanes[1] + 30;
    shadow(ctx, x, y + 4, 46, 0.3);
    for (let row = 0; row < 3; row++) {
      ctx.beginPath(); ctx.roundRect(x - 27 + (row % 2) * 5, y - 18 - row * 15, 52, 14, 5);
      ctx.fillStyle = row === 2 ? '#e8f6ff' : '#a9cfe4'; ctx.fill();
      ctx.strokeStyle = '#6f9fbd'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(80,130,165,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 14, y - 44); ctx.lineTo(x + 2, y - 28); ctx.lineTo(x - 6, y - 12); ctx.stroke();
  }
  const sigX = sx(state, WORLD.signalX);
  if (state.built.signalPyre) {
    ctx.strokeStyle = '#5d3a20'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sigX - 62, 562); ctx.lineTo(sigX + 18, 486); ctx.moveTo(sigX + 62, 562); ctx.lineTo(sigX - 18, 486); ctx.stroke();
    for (let i = 0; i < state.built.signalFuel; i++) {
      const row = Math.floor(i / 4); const col = i % 4;
      const lx = sigX - 56 + col * 29 + row * 7; const ly = 556 - row * 15;
      ctx.beginPath(); ctx.roundRect(lx, ly, 26, 11, 5); ctx.fillStyle = row % 2 ? '#7a4a28' : '#96613a'; ctx.fill();
      ctx.strokeStyle = '#4a2c16'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(lx + 23, ly + 5.5, 4.2, 0, Math.PI * 2); ctx.fillStyle = '#dcb98a'; ctx.fill();
    }
    if (state.built.signalLit) {
      const g = ctx.createRadialGradient(sigX, 500, 5, sigX, 500, 190);
      g.addColorStop(0, 'rgba(255,210,90,0.75)'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sigX, 500, 190, 0, Math.PI * 2); ctx.fill();
      text(ctx, `RESCUE ${fmtTime(state.built.rescueTimer)}`, sigX, 455, 20, C.green, 'center', 800);
    }
    text(ctx, `SIGNAL ${state.built.signalFuel}/12`, sigX, 600, 14, C.gold, 'center', 800);
  }
  drawFire(ctx, state, assets);
}
function nodeImage(assets, node) {
  return { logs: assets.logs, berries: assets.berries, crates: assets.crates, stones: assets.stones, herbs: assets.herbs, fish: assets.fish }[node.icon];
}
function drawNodes(ctx, state, assets) {
  for (const node of state.nodes) {
    const x = sx(state, node.x); if (x < -90 || x > 1370) continue;
    const y = node.y + 24; const depleted = node.amount <= 0;
    shadow(ctx, x, y + 8, 58, 0.3);
    ctx.save(); ctx.globalAlpha = depleted ? 0.42 : 1;
    ctx.beginPath(); ctx.arc(x, y - 24, 24, 0, Math.PI * 2); ctx.clip();
    const img = nodeImage(assets, node);
    if (ready(img)) ctx.drawImage(img, x - 33, y - 51, 66, 54);
    else { ctx.fillStyle = '#31556e'; ctx.fillRect(x - 33, y - 51, 66, 54); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y - 24, 24, 0, Math.PI * 2); ctx.strokeStyle = depleted ? '#71808c' : C.gold; ctx.lineWidth = 2.5; ctx.stroke();
    const nearPlayer = Math.hypot(node.x - state.player.x, node.y - state.player.y) < 150;
    if (nearPlayer || phase(state).id === 'day' || phase(state).id === 'dawn') {
      for (let i = 0; i < node.max; i++) { ctx.fillStyle = i < node.amount ? C.gold : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(x - 18 + i * 12, y - 56, 3.5, 0, Math.PI * 2); ctx.fill(); }
      text(ctx, node.label.toUpperCase(), x, y - 66, 13, depleted ? C.muted : C.text, 'center', 800);
    }
    if (state.player.gathering?.node === node) {
      ctx.beginPath(); ctx.arc(x, y - 24, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.player.gathering.t / state.player.gathering.need);
      ctx.strokeStyle = C.green; ctx.lineWidth = 5; ctx.stroke();
    }
  }
}
function drawPlayer(ctx, state, assets) {
  const p = state.player; const x = sx(state, p.x); const y = p.y + 34;
  const shiver = p.warmth < 30 ? Math.sin(state.tick * 1.7) * 2.4 : Math.sin(state.tick * 0.7) * 0.5;
  shadow(ctx, x, y + 8, 72, 0.4);
  const poseImg = { idle: assets.idle, walk: assets.walk, gather: assets.gather, fire: assets.firePose, spear: assets.spearPose, torch: assets.torchPose }[p.pose] || assets.idle;
  const height = p.pose === 'gather' || p.pose === 'fire' ? 178 : 218;
  if (p.dodgeTime > 0) drawSprite(ctx, poseImg, x - p.dir * 28, y, height, p.dir < 0, 0.35);
  drawSprite(ctx, poseImg, x + shiver, y, height, p.dir < 0, p.hurtTime > 0 ? 0.82 : 1);
  if (p.hurtTime > 0) { ctx.strokeStyle = 'rgba(255,80,80,0.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y - 92, 58, 104, 0, 0, Math.PI * 2); ctx.stroke(); }
  // Breath vapor: the survivor is cold, breathing hard, and alive in the frame.
  const faceX = x + p.dir * 34 + shiver; const faceY = y - height + 42;
  for (let i = 0; i < 4; i++) {
    const t = ((state.tick * 0.035 + i * 0.25) % 1);
    ctx.globalAlpha = (1 - t) * 0.5; ctx.fillStyle = '#eaf7ff';
    ctx.beginPath(); ctx.ellipse(faceX + p.dir * (10 + t * 34), faceY + t * 8, 5 + t * 11, 3 + t * 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (p.warmth < 30) text(ctx, 'SHIVERING', x, y - height - 14, 15, C.blue, 'center', 800);
  else if (p.hunger < 25) text(ctx, 'HUNGRY', x, y - height - 14, 15, C.orange, 'center', 800);
}
function drawPredators(ctx, state, assets) {
  const bear = state.bear;
  if (bear?.state === 'telegraph') {
    ctx.fillStyle = 'rgba(255,60,60,0.20)'; ctx.fillRect(0, WORLD.lanes[bear.lane] - 42, VIEW.width, 92);
    ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.strokeRect(0, WORLD.lanes[bear.lane] - 42, VIEW.width, 92);
  }
  for (const wolf of state.wolves) {
    const x = sx(state, wolf.x); if (x < -160 || x > 1440) continue;
    shadow(ctx, x, wolf.y + 34, 82, 0.34);
    drawSprite(ctx, [assets.wolf1, assets.wolf2, assets.wolf3][wolf.pose], x, wolf.y + 34, 112, wolf.x > state.player.x, wolf.fleeing ? 0.75 : 1);
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(x + (wolf.x > state.player.x ? -34 : 34), wolf.y - 48, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  if (bear) {
    const x = sx(state, bear.x); shadow(ctx, x, bear.y + 42, 150, 0.42);
    if (bear.state === 'charge') { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - bear.dir * (80 + i * 24), bear.y - 70 + i * 22); ctx.lineTo(x - bear.dir * (150 + i * 28), bear.y - 70 + i * 22); ctx.stroke(); } }
    drawSprite(ctx, assets.bear, x, bear.y + 42, 225, bear.dir < 0);
    text(ctx, bear.state === 'telegraph' ? 'BEAR: CHARGE!' : 'POLAR BEAR', x, bear.y - 196, 17, C.red, 'center', 800);
  }
}
function drawSnow(ctx, state) {
  const count = Math.floor(110 + state.weather.intensity * 330);
  const wind = 24 + state.weather.intensity * 95;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < count; i++) {
    const s = state.snow[i % state.snow.length];
    const x = ((s.x + state.tick * (wind + s.drift) * 0.016) % 1340 + 1340) % 1340 - 30;
    const y = ((s.y + state.tick * s.v * 0.016) % 750 + 750) % 750 - 15;
    ctx.beginPath(); ctx.arc(x, y, s.s, 0, Math.PI * 2); ctx.fill();
  }
  if (state.weather.kind === 'blizzard') {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const y = (i * 61 + state.tick * 3) % 720; ctx.beginPath(); ctx.moveTo((i * 173 + state.tick * 9) % 1280, y); ctx.lineTo((i * 173 + state.tick * 9) % 1280 + 90, y - 12); ctx.stroke(); }
  }
}
function drawParticles(ctx, state) {
  // Juice particles live in world coordinates and are positioned purely
  // from their age on the juice clock, so a live frame and a staged
  // screenshot render the same burst identically.
  for (const p of state.juice.particles) {
    const s = state.juice.particleState(p);
    if (s.alpha <= 0) continue;
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(sx(state, s.x), s.y, Math.max(0.6, s.size), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawFx(ctx, state) {
  for (const e of state.effects) {
    const t = 1 - e.life / e.max; ctx.globalAlpha = 1 - t; ctx.strokeStyle = e.color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(sx(state, e.x), e.y, 12 + t * 42, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) { ctx.globalAlpha = clamp(f.life / f.max, 0, 1); text(ctx, f.text, sx(state, f.x), f.y, f.size, f.color, 'center', 800); }
  ctx.globalAlpha = 1;
  const p = state.player;
  if (p.warmth < 38) {
    const a = (38 - p.warmth) / 38 * 0.42;
    const g = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
    g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(1, `rgba(170,225,255,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (p.hurtTime > 0) { ctx.fillStyle = `rgba(255,40,40,${p.hurtTime * 0.22})`; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
}
function meter(ctx, x, y, label, value, color, tag) {
  const critical = value < 25;
  text(ctx, label, x, y + 13, 14, C.muted, 'left', 800);
  text(ctx, `${Math.round(value)}`, x + 262, y + 13, 15, critical ? C.red : C.text, 'right', 800);
  bar(ctx, x, y + 18, 262, 12, value, critical ? C.red : color, critical);
  if (tag) text(ctx, tag, x + 150, y + 13, 12, C.red, 'center', 800);
}
function drawHud(ctx, state, assets) {
  const p = state.player;
  panel(ctx, 0, 0, 1280, 58, 'rgba(4,14,24,0.94)', C.border);
  text(ctx, 'WHITEOUT', 18, 37, 25, C.text, 'left', 800);
  text(ctx, `DAY ${state.day}/7  •  ${phase(state).label}  •  ${phase(state).id === 'night' ? 'DAWN IN' : 'NEXT IN'} ${fmtTime(phaseLeft(state))}`, 640, 37, 22, C.gold, 'center', 800);
  text(ctx, `SCORE ${fmtScore(score(state))}   BEST ${fmtScore(state.best)}`, 1262, 37, 17, C.text, 'right', 800);
  // Survival panel: portrait + body meters are the visual center of the HUD.
  panel(ctx, 16, 70, 302, 246);
  if (ready(assets.portrait)) { ctx.save(); ctx.beginPath(); ctx.roundRect(28, 82, 76, 76, 10); ctx.clip(); ctx.drawImage(assets.portrait, 28, 82, 76, 76); ctx.restore(); ctx.strokeStyle = C.gold; ctx.strokeRect(28, 82, 76, 76); }
  text(ctx, 'LONE SURVIVOR', 116, 103, 18, C.text, 'left', 800);
  const statuses = [];
  if (p.warmth < 30) statuses.push('SHIVERING'); if (p.hunger < 30) statuses.push('HUNGRY');
  if (p.stamina < 25) statuses.push('EXHAUSTED'); if (p.health < 40) statuses.push('WOUNDED');
  text(ctx, statuses.length ? statuses.join(' • ') : 'HOLDING ON', 116, 128, 14, statuses.length ? C.red : C.green, 'left', 800);
  text(ctx, state.weather.kind.toUpperCase(), 116, 150, 13, C.muted, 'left', 800);
  meter(ctx, 28, 166, 'HEALTH', p.health, C.green, p.health < 35 ? 'WOUNDED' : '');
  meter(ctx, 28, 202, 'HUNGER', p.hunger, C.orange, p.hunger <= 0 ? 'STARVING' : p.hunger < 25 ? 'EAT NOW' : '');
  meter(ctx, 28, 238, 'WARMTH', p.warmth, C.blue, p.warmth < 25 ? 'FROSTBITE RISK' : '');
  meter(ctx, 28, 274, 'STAMINA', p.stamina, C.gold, p.stamina < 20 ? 'EXHAUSTED' : '');
  // Objectives with exact checkmarks.
  const objs = objectives(state); const done = objs.filter((o) => o.done).length;
  panel(ctx, 16, 326, 302, 150);
  text(ctx, `TONIGHT ${done}/4`, 28, 352, 18, C.gold, 'left', 800);
  objs.forEach((o, i) => {
    const y = 378 + i * 24;
    text(ctx, o.done ? '✓' : '○', 30, y, 17, o.done ? C.green : C.muted, 'left', 800);
    text(ctx, o.label, 54, y, 15, o.done ? C.text : C.muted, 'left', 700);
  });
  // Center banner + win/lose.
  if (state.bannerTime > 0) {
    panel(ctx, 334, 70, 612, 54, state.weather.kind === 'blizzard' || state.bear?.state === 'telegraph' ? 'rgba(70,14,18,0.92)' : C.panel2, state.weather.kind === 'blizzard' ? C.red : C.gold);
    text(ctx, state.banner, 640, 105, 24, C.text, 'center', 800);
  }
  panel(ctx, 334, 132, 612, 34, 'rgba(4,14,24,0.82)', C.border);
  text(ctx, 'WIN: LIGHT SIGNAL FIRE NIGHT 7   •   LOSE: HEALTH 0', 640, 154, 15, C.text, 'center', 800);
  if (state.messageTime > 0) text(ctx, state.message, 640, 190, 17, C.gold, 'center', 800);
  // Threats.
  panel(ctx, 962, 70, 302, 178);
  text(ctx, 'THREATS', 978, 96, 18, C.red, 'left', 800);
  const wolfText = state.wolves.length ? `${state.wolves.length} circling — ${state.fire.level < 26 ? 'BOLD: fire low' : 'fears fire'}` : 'return at night';
  const bearText = state.bear ? state.bear.state.toUpperCase() : 'none nearby';
  [['WOLF PACK', wolfText, C.orange], ['BLIZZARD', state.weather.kind === 'blizzard' ? 'ACTIVE — warmth drains' : state.weather.kind, C.blue], ['POLAR BEAR', bearText, C.red]].forEach(([name, desc, color], i) => {
    const y = 124 + i * 42; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(986, y - 5, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, name, 1002, y, 15, C.text, 'left', 800); text(ctx, desc, 1002, y + 18, 13, C.muted, 'left', 700);
  });
  // Signal.
  panel(ctx, 962, 258, 302, 120);
  text(ctx, 'RESCUE SIGNAL', 978, 284, 17, C.gold, 'left', 800);
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i < state.built.signalFuel ? C.gold : 'rgba(255,255,255,0.16)'; ctx.fillRect(978 + i * 22, 298, 16, 12); }
  text(ctx, state.built.signalLit ? `RESCUE IN ${fmtTime(state.built.rescueTimer)}` : state.built.signalPyre ? `Fuel ${state.built.signalFuel}/12 — light night 7` : 'Craft Signal Pyre (Q)', 978, 338, 14, C.text, 'left', 700);
  text(ctx, `RECIPES CRAFTED ${state.stats.crafted}`, 978, 362, 13, C.muted, 'left', 800);
  // Inventory + controls.
  panel(ctx, 16, 606, 760, 98);
  text(ctx, 'INVENTORY', 28, 630, 15, C.gold, 'left', 800);
  RESOURCES.forEach((r, i) => {
    const x = 28 + i * 118; ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.roundRect(x, 640, 106, 42, 8); ctx.fill();
    text(ctx, r.label, x + 8, 657, 13, r.color, 'left', 800); text(ctx, `${state.inv[r.id]}`, x + 96, 674, 20, C.text, 'right', 800);
  });
  const items = `Torch ${p.torchTime > 0 ? fmtTime(p.torchTime) : '—'}  Spear ${state.inv.spear ? '✓' : '—'}  Bandage ${state.inv.bandage}  Meal ${state.inv.meal}  Coat ${state.inv.coat ? '✓' : '—'}  Sled ${state.inv.sled ? '✓' : '—'}  Snare ${state.inv.snare}`;
  text(ctx, items, 28, 698, 13, C.muted, 'left', 700);
  panel(ctx, 792, 606, 472, 98);
  text(ctx, 'CONTROLS', 806, 630, 15, C.gold, 'left', 800);
  text(ctx, 'Move WASD/Arrows • E gather/feed • F eat • B bandage', 806, 654, 13, C.text, 'left', 700);
  text(ctx, 'Q craft • Space spear • Shift dodge • R rest • P pause • V shake', 806, 676, 13, C.text, 'left', 700);
  text(ctx, '12 RECIPES — press Q', 806, 698, 13, C.muted, 'left', 800);
}
function drawCraft(ctx, state) {
  ctx.fillStyle = 'rgba(2,8,16,0.58)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 430, 86, 700, 540, C.panel2, C.gold);
  text(ctx, 'CRAFT — SPEND TO SURVIVE', 780, 124, 24, C.gold, 'center', 800);
  text(ctx, 'Click a recipe or press 1–9, 0, -, =.  Q closes.', 780, 146, 14, C.muted, 'center', 700);
  RECIPES.forEach((recipe, i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const x = 452 + col * 340; const y = 162 + row * 72; const ok = canCraft(state, recipe);
    const owned = (recipe.id === 'hearth' && state.built.hearth) || (recipe.id === 'shelter' && state.built.shelter) || (recipe.id === 'signal' && state.built.signalPyre) || state.inv[recipe.id] > 0;
    ctx.beginPath(); ctx.roundRect(x, y, 320, 62, 10); ctx.fillStyle = ok ? 'rgba(60,120,80,0.30)' : 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = owned ? C.gold : ok ? C.green : '#52616d'; ctx.lineWidth = 2; ctx.stroke();
    const key = ['1','2','3','4','5','6','7','8','9','0','-','='][i];
    text(ctx, `${key}. ${recipe.name}`, x + 12, y + 22, 15, C.text, 'left', 800);
    text(ctx, costText(recipe), x + 308, y + 22, 12, owned ? C.muted : ok ? C.green : C.red, 'right', 800);
    text(ctx, recipe.desc, x + 12, y + 44, 13, C.muted, 'left', 700);
    if (owned) text(ctx, 'OWNED', x + 308, y + 44, 12, C.gold, 'right', 800);
  });
}
function drawTitle(ctx, state, assets) {
  drawBackground(ctx, state, assets); drawStructures(ctx, state, assets);
  ctx.fillStyle = 'rgba(2,8,16,0.52)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSprite(ctx, assets.firePose, 850, 610, 330, false);
  text(ctx, 'WHITEOUT', 90, 170, 76, C.text, 'left', 800);
  text(ctx, '7 NIGHTS, 12 RECIPES, 3 THREATS', 94, 212, 25, C.gold, 'left', 800);
  text(ctx, 'One ordinary survivor. No powers. Just fire, food, shelter — and weather that wants you dead.', 94, 258, 19, C.text, 'left', 700);
  text(ctx, 'Gather by day. Craft before dark. Keep warmth and hunger alive. Light the signal on night 7.', 94, 292, 18, C.muted, 'left', 700);
  panel(ctx, 94, 340, 560, 150);
  text(ctx, 'Move WASD / Arrows    E gather / feed fire', 116, 378, 17, C.text, 'left', 700);
  text(ctx, 'Q craft    F eat    B bandage    Space spear', 116, 408, 17, C.text, 'left', 700);
  text(ctx, 'Shift dodge    R rest    P pause    M mute', 116, 438, 17, C.text, 'left', 700);
  text(ctx, `V screen shake ${Math.round(state.juice.strength * 100)}%`, 116, 468, 17, C.muted, 'left', 700);
  text(ctx, 'PRESS ENTER OR CLICK TO SURVIVE', 94, 555, 24, C.green, 'left', 800);
}
function drawEnd(ctx, state) {
  ctx.fillStyle = state.mode === 'win' ? 'rgba(8,40,24,0.72)' : 'rgba(40,8,12,0.74)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, state.mode === 'win' ? 'RESCUED' : 'THE WHITEOUT WINS', 640, 210, 58, C.text, 'center', 800);
  text(ctx, state.cause, 640, 258, 24, C.gold, 'center', 800);
  text(ctx, `SCORE ${fmtScore(score(state))}   BEST ${fmtScore(state.best)}`, 640, 318, 24, C.text, 'center', 800);
  text(ctx, `Days ${state.stats.days} • Gathered ${state.stats.gathered} • Crafted ${state.stats.crafted} • Threats driven off ${state.stats.driven}`, 640, 356, 18, C.muted, 'center', 700);
  text(ctx, 'PRESS ENTER OR CLICK TO TRY AGAIN', 640, 430, 22, C.green, 'center', 800);
}
export function drawGame(ctx, state, assets) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.mode === 'title') { drawTitle(ctx, state, assets); drawSnow(ctx, state); return; }
  // Screen shake moves the WORLD, never the HUD and never the simulation:
  // the trauma offset wraps only the world layers, so meters stay rock
  // steady and readable while impacts punch. At rest the offset is
  // exactly zero and this transform is a no-op.
  const off = state.juice.offset();
  ctx.save();
  ctx.translate(off.x, off.y);
  if (off.roll) { ctx.translate(640, 360); ctx.rotate(off.roll); ctx.translate(-640, -360); }
  drawBackground(ctx, state, assets);
  drawStructures(ctx, state, assets);
  drawNodes(ctx, state, assets);
  drawPredators(ctx, state, assets);
  drawPlayer(ctx, state, assets);
  drawParticles(ctx, state);
  ctx.restore();
  drawSnow(ctx, state);
  drawFx(ctx, state);
  drawHud(ctx, state, assets);
  if (state.craftOpen) drawCraft(ctx, state);
  if (state.paused) { ctx.fillStyle = 'rgba(2,8,16,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height); text(ctx, 'PAUSED', 640, 360, 44, C.text, 'center', 800); }
  if (state.mode === 'win' || state.mode === 'lose') drawEnd(ctx, state);
}
