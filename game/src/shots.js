// Screenshot scenes (?shot=cover|title|late|win): each one plays the real rules
// forward along the solver's route, so every frame is a true moment of the game.
import { applyAction, startLevel } from './rules.js';

function playRoute(run, fraction) {
  const route = run.maze.solution;
  const count = Math.floor(route.length * fraction);
  for (let i = 0; i < count; i += 1) applyAction(run, route[i]);
  run.seconds = run.steps * 1.35 + 4;
  run.totalSeconds = run.seconds;
}
export function stageShot(name, run) {
  if (name === 'title') { startLevel(run, 0); playRoute(run, 0.22); run.screen = 'title'; }
  else if (name === 'late') { startLevel(run, 5); playRoute(run, 0.58); }
  else if (name === 'win') {
    startLevel(run, 2); playRoute(run, 1);
    run.seconds = run.steps * 1.35 + 4;
    if (run.finished[2]) run.finished[2].seconds = run.seconds;
  } else { // cover: mid-run in Garden 3, key hunt under turning gears
    startLevel(run, 2); playRoute(run, 0.46);
  }
  return run;
}
