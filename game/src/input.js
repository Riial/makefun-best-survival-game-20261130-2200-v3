// Keyboard and mouse input, translated into one held-state plus one-shot actions.
export function createInput(canvas, onAction) {
  const held = { left: false, right: false, up: false, down: false };
  const keys = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  const actions = {
    KeyE: 'interact', KeyF: 'eat', KeyB: 'bandage', KeyQ: 'craft', Space: 'attack',
    ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyR: 'rest', KeyP: 'pause', KeyM: 'mute', KeyV: 'shake', Enter: 'confirm',
  };
  addEventListener('keydown', (event) => {
    if (keys[event.code]) { held[keys[event.code]] = true; event.preventDefault(); }
    if (actions[event.code] && !event.repeat) { onAction(actions[event.code]); event.preventDefault(); }
    if (/^Digit[1-9]$/.test(event.code)) onAction(`recipe:${Number(event.code.slice(5)) - 1}`);
    if (event.code === 'Digit0') onAction('recipe:9');
    if (event.code === 'Minus') onAction('recipe:10');
    if (event.code === 'Equal') onAction('recipe:11');
  });
  addEventListener('keyup', (event) => { if (keys[event.code]) held[keys[event.code]] = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    onAction('click', { x, y });
  });
  return held;
}
