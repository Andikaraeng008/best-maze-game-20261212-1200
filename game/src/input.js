// Keyboard and mouse input: WASD/arrows walk, Space waits for the gears,
// E pulls a lever, R retries, P pauses, M mutes; clicking a neighbour walks there.
export const KEY_ACTIONS = {
  ArrowUp: 'north', KeyW: 'north', ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west', ArrowRight: 'east', KeyD: 'east',
  Space: 'wait', KeyE: 'lever',
};
export function bindKeyboard(onAction, onCommand) {
  window.addEventListener('keydown', (event) => {
    if (KEY_ACTIONS[event.code]) { event.preventDefault(); onAction(KEY_ACTIONS[event.code]); }
    else if (event.code === 'KeyR') onCommand('retry');
    else if (event.code === 'KeyP' || event.code === 'Escape') onCommand('pause');
    else if (event.code === 'KeyM') onCommand('mute');
    else if (event.code === 'Enter') onCommand('confirm');
    else if (/^Digit[1-7]$/.test(event.code)) onCommand(`level${event.code.slice(5)}`);
  });
}
export function directionToward(from, to) {
  const dx = to.x - from.x; const dy = to.y - from.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  if (dx === 1) return 'east'; if (dx === -1) return 'west';
  if (dy === 1) return 'south'; return 'north';
}
export function bindMouse(canvas, view, onCell, onButton) {
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * view.width;
    const y = ((event.clientY - rect.top) / rect.height) * view.height;
    onButton(x, y) || onCell(x, y);
  });
}
