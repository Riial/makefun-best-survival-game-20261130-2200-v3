// WHITEOUT configuration: one place for the survival rules the whole game shares.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2800, lanes: [512, 562, 612], campX: 560, fireX: 585, shelterX: 430, signalX: 790 };
export const PHASES = [
  { id: 'dawn', label: 'DAWN', seconds: 12, warmth: 58 },
  { id: 'day', label: 'DAY', seconds: 62, warmth: 74 },
  { id: 'dusk', label: 'DUSK', seconds: 16, warmth: 46 },
  { id: 'night', label: 'NIGHT', seconds: 50, warmth: 24 },
];
export const RESOURCES = [
  { id: 'wood', label: 'WOOD', color: '#d99a55' },
  { id: 'food', label: 'FOOD', color: '#ff7b72' },
  { id: 'cloth', label: 'CLOTH', color: '#d8c7ff' },
  { id: 'stone', label: 'STONE', color: '#b8c4cf' },
  { id: 'fuel', label: 'FUEL', color: '#ffd166' },
  { id: 'herbs', label: 'HERBS', color: '#8ce99a' },
];
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 1 }, desc: 'Feed the fire. Wolves fear it.', repeat: true },
  { id: 'torch', name: 'Torch', cost: { wood: 1, cloth: 1, fuel: 1 }, desc: 'Carry fire into the dark.', repeat: true },
  { id: 'hearth', name: 'Stone Hearth', cost: { stone: 5, wood: 2 }, desc: 'Fire lasts longer, warms farther.' },
  { id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 6, cloth: 2 }, desc: 'Rest, recover, blunt the blizzard.' },
  { id: 'snowwall', name: 'Snow Wall', cost: { stone: 3, wood: 2 }, desc: 'Blocks one bear charge. Max 3.', repeat: true },
  { id: 'spear', name: 'Spear', cost: { wood: 2, stone: 1 }, desc: 'Drive wolves back. Interrupt bears.' },
  { id: 'snare', name: 'Snare', cost: { wood: 2, cloth: 1 }, desc: 'Chance of food at dawn.', repeat: true },
  { id: 'bandage', name: 'Bandage', cost: { herbs: 2, cloth: 1 }, desc: 'Press B: +28 health.', repeat: true },
  { id: 'coat', name: 'Warm Coat', cost: { cloth: 4, herbs: 2 }, desc: 'Warmth falls 35% slower.' },
  { id: 'meal', name: 'Cooked Meal', cost: { food: 2, fuel: 1 }, desc: 'Press F: +55 hunger, +10 health.', repeat: true },
  { id: 'sled', name: 'Supply Sled', cost: { wood: 5, cloth: 2 }, desc: 'Gather more. Move faster.' },
  { id: 'signal', name: 'Signal Pyre', cost: { wood: 8, fuel: 4, stone: 3 }, desc: 'Build it, feed 12 fuel, light night 7.' },
];
export const ASSETS = {
  bgDay: 'assets/bg-day.jpg', bgNight: 'assets/bg-night.jpg', portrait: 'assets/survivor-portrait.jpg',
  idle: 'assets/survivor-idle.png', walk: 'assets/survivor-walk.png', gather: 'assets/survivor-gather.png',
  firePose: 'assets/survivor-fire.png', spearPose: 'assets/survivor-spear.png', torchPose: 'assets/survivor-torch.png',
  wolf1: 'assets/wolf-1.png', wolf2: 'assets/wolf-2.png', wolf3: 'assets/wolf-3.png', bear: 'assets/bear.png',
  shelter: 'assets/shelter.png', campfire: 'assets/campfire.png', sled: 'assets/sled.png',
  berries: 'assets/berries.png', logs: 'assets/logs.png', crates: 'assets/crates.png',
  stones: 'assets/stones.png', herbs: 'assets/herbs.png', fish: 'assets/fish.png',
};
export const SHOTS = ['night7', 'day3', 'craft', 'storm'];
