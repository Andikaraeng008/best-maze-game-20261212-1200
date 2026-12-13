// Run rules: one gardener, counted steps, a ticking clock, the brass key, gear
// gates that close on a schedule, time levers, stars, and the filling map.
import { LEVELS, starRating } from './config.js';
import { DIRECTIONS, canCross, cellKey, gearPhase, growMaze, stepsUntilRotation } from './maze.js';

export function newRun(seed) {
  return {
    seed, levelIndex: 0, screen: 'title', totalSteps: 0, totalSeconds: 0,
    finished: [], message: 'Find the brass key, then reach the glowing exit.',
    ...freshLevel(0, seed),
  };
}
function freshLevel(levelIndex, seed) {
  const maze = growMaze(levelIndex, seed);
  return {
    maze, player: { ...maze.start }, previous: { ...maze.start }, facing: 'east',
    steps: 0, seconds: 0, shift: 0, hasKey: false, starsTaken: new Set(),
    explored: new Set([cellKey(maze.start.x, maze.start.y)]),
    trail: [{ ...maze.start }], bumps: 0, waits: 0, leverPulls: 0, won: false,
  };
}
export function startLevel(run, levelIndex) {
  Object.assign(run, freshLevel(levelIndex, run.seed));
  run.levelIndex = levelIndex;
  run.screen = 'play';
  run.message = `Garden ${levelIndex + 1}: ${LEVELS[levelIndex].name}. Find the brass key.`;
  return run;
}
export function objectiveText(run) {
  if (run.won) return 'The gate swings wide. Garden complete!';
  if (!run.hasKey) return 'Objective: find the brass key, then reach the EXIT arch.';
  return 'Objective: key in hand — reach the glowing EXIT arch.';
}
export function gearStatusText(run) {
  const phase = gearPhase(run.steps, run.shift);
  const closed = [...run.maze.gates.values()].filter((g) => g.closedPhase === phase).length;
  return `Gears turn in ${stepsUntilRotation(run.steps)} steps · ${closed} gate${closed === 1 ? '' : 's'} shut`;
}
function markExplored(run) {
  run.explored.add(cellKey(run.player.x, run.player.y));
  for (const d of DIRECTIONS) {
    const nx = run.player.x + d.dx; const ny = run.player.y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < run.maze.size && ny < run.maze.size) run.explored.add(cellKey(nx, ny));
  }
}
function afterCountedStep(run, events) {
  run.steps += 1; run.totalSteps += 1;
  markExplored(run);
  if (!run.hasKey && run.player.x === run.maze.key.x && run.player.y === run.maze.key.y) {
    run.hasKey = true; run.message = 'Brass key taken. The EXIT arch will open now.';
    events.push('key');
  }
  run.maze.stars.forEach((star, i) => {
    if (!run.starsTaken.has(i) && run.player.x === star.x && run.player.y === star.y) {
      run.starsTaken.add(i); run.message = `Star seed gathered (${run.starsTaken.size}/${run.maze.stars.length}).`;
      events.push('star');
    }
  });
  if (stepsUntilRotation(run.steps) === GEAR_WARN) events.push('gearWarn');
  if (run.player.x === run.maze.exit.x && run.player.y === run.maze.exit.y && run.hasKey) {
    run.won = true; run.screen = run.levelIndex === LEVELS.length - 1 ? 'complete' : 'levelDone';
    run.finished[run.levelIndex] = {
      steps: run.steps, seconds: run.seconds, stars: run.starsTaken.size,
      rating: starRating(run.steps, run.maze.par),
    };
    run.message = 'Garden complete!';
    events.push('win');
  }
  return events;
}
const GEAR_WARN = 4; // steps % period === 0 right after a rotation
/** Apply one counted action; returns event names for sound and animation. */
export function applyAction(run, action) {
  if (run.screen !== 'play' || run.won) return [];
  const events = [];
  if (action === 'wait') {
    run.waits += 1; run.message = 'You wait, watching the gears turn.';
    return afterCountedStep(run, [...events, 'wait']);
  }
  if (action === 'lever') {
    const onLever = run.maze.levers.some((c) => c.x === run.player.x && c.y === run.player.y);
    if (!onLever) { run.message = 'Stand on a brass lever, then press E to turn the gears.'; return ['denied']; }
    run.shift = (run.shift + 1) % 4; run.leverPulls += 1;
    run.message = 'Ratchet! Every gear gate turns one phase.';
    return afterCountedStep(run, [...events, 'lever']);
  }
  const direction = DIRECTIONS.find((d) => d.name === action);
  if (!direction) return [];
  run.facing = action;
  const to = { x: run.player.x + direction.dx, y: run.player.y + direction.dy };
  const verdict = canCross(run.maze, run.player, to, run.steps, run.shift, run.hasKey);
  if (verdict !== 'open') {
    run.bumps += 1;
    run.message = {
      hedge: 'A hedge blocks the way.',
      gate: 'That gear gate is shut. Wait (Space) or pull a lever (E).',
      oneway: 'One-way vines: this path only runs the other way.',
      locked: 'The EXIT arch is locked. Find the brass key first.',
    }[verdict];
    return [verdict === 'gate' ? 'gateShut' : 'bump'];
  }
  run.previous = { ...run.player };
  run.player = to;
  run.trail.push({ ...to });
  if (run.trail.length > 400) run.trail.shift();
  return afterCountedStep(run, [...events, 'step']);
}
export function tickClock(run, deltaSeconds) {
  if (run.screen === 'play' && !run.won) { run.seconds += deltaSeconds; run.totalSeconds += deltaSeconds; }
}
export function mapFillPercent(run) {
  return Math.round((run.explored.size / (run.maze.size * run.maze.size)) * 100);
}
export function runSummary(run) {
  const done = run.finished.filter(Boolean);
  return {
    gardens: done.length,
    ratingStars: done.reduce((sum, f) => sum + f.rating, 0),
    starSeeds: done.reduce((sum, f) => sum + f.stars, 0),
    steps: run.totalSteps, seconds: run.totalSeconds,
  };
}
