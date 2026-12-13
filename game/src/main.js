// Clockwork Garden entry point: wires rules, rendering, input, sound, and the
// animation loop (smooth walking, turning gears, celebration particles).
import { VIEW } from './config.js';
import { makeSoundBox } from './audio.js';
import { bindKeyboard, bindMouse, directionToward } from './input.js';
import { BOARD, buttonAtPoint, cellAtPoint, drawGame, levelPillAtPoint } from './render.js';
import { applyAction, newRun, startLevel, tickClock } from './rules.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const run = newRun(seed);
const sound = makeSoundBox();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const anim = { time: 0, playerX: run.player.x, playerY: run.player.y, particles: [] };
const shot = params.get('shot');
if (shot) stageShot(shot, run);
anim.playerX = run.player.x; anim.playerY = run.player.y;

function burst(color, count = 26) {
  const cell = BOARD.size / run.maze.size;
  const x = BOARD.x + (run.player.x + 0.5) * cell;
  const y = BOARD.y + (run.player.y + 0.5) * cell;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    anim.particles.push({
      x, y, vx: Math.cos(a) * (40 + (i % 5) * 22), vy: Math.sin(a) * (40 + (i % 5) * 22) - 30,
      r: 3 + (i % 3), life: 1, color,
    });
  }
}
function announce() {
  status.textContent = `${run.message} Steps ${run.steps}, par ${run.maze.par}.`;
}
function doAction(action) {
  if (run.screen === 'title') { startLevel(run, 0); return; }
  const events = applyAction(run, action);
  events.forEach((event) => {
    sound.play(event);
    if (event === 'key') burst('#e8b34b');
    if (event === 'star') burst('#f59e0b', 16);
    if (event === 'win') { burst('#57e6a9', 44); burst('#e8b34b', 30); }
  });
  announce();
}
function doCommand(command) {
  if (command === 'retry' && run.screen !== 'title') { startLevel(run, run.levelIndex); sound.play('wait'); }
  else if (command === 'pause') {
    if (run.screen === 'play') run.screen = 'paused';
    else if (run.screen === 'paused') run.screen = 'play';
  } else if (command === 'mute') { run.message = sound.toggleMute() ? 'Sound off.' : 'Sound on.'; }
  else if (command === 'confirm') {
    if (run.screen === 'title') startLevel(run, 0);
    else if (run.screen === 'levelDone') startLevel(run, run.levelIndex + 1);
    else if (run.screen === 'complete') { Object.assign(run, newRun(seed)); startLevel(run, 0); }
  } else if (command.startsWith('level')) {
    startLevel(run, Number(command.slice(5)) - 1);
  }
  announce();
}
bindKeyboard(doAction, doCommand);
bindMouse(canvas, VIEW,
  (x, y) => {
    const cell = cellAtPoint(run, x, y);
    if (!cell) return false;
    if (cell.x === run.player.x && cell.y === run.player.y) { doAction('lever'); return true; }
    const direction = directionToward(run.player, cell);
    if (direction) doAction(direction);
    return true;
  },
  (x, y) => {
    const pill = levelPillAtPoint(x, y);
    if (pill >= 0) { startLevel(run, pill); announce(); return true; }
    const button = buttonAtPoint(x, y);
    if (!button) return false;
    if (button.id === 'wait' || button.id === 'lever') doAction(button.id);
    else doCommand(button.id);
    return true;
  });
let last = performance.now();
function frame(now) {
  const delta = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) { anim.time += delta; tickClock(run, delta); }
  else anim.time = 2.4; // frozen, readable screenshot moment
  anim.playerX += (run.player.x - anim.playerX) * Math.min(1, delta * 14);
  anim.playerY += (run.player.y - anim.playerY) * Math.min(1, delta * 14);
  anim.particles = anim.particles.filter((p) => (p.life -= delta * 0.9) > 0);
  anim.particles.forEach((p) => { p.x += p.vx * delta; p.y += p.vy * delta; p.vy += 130 * delta; });
  drawGame(ctx, run, anim);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
