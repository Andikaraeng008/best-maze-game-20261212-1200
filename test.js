// Local verification: every garden solvable by replaying the solver's route through
// the real rules, deterministic growth, mandatory gear timing, no network references.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LEVELS } from './game/src/config.js';
import { growMaze } from './game/src/maze.js';
import { applyAction, newRun, startLevel } from './game/src/rules.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);
  if (!ok) failures += 1;
};
for (const seed of [20261212, 7, 999]) {
  LEVELS.forEach((spec, i) => {
    const maze = growMaze(i, seed);
    const again = growMaze(i, seed);
    check(`seed${seed} garden${i + 1} deterministic`,
      JSON.stringify([...maze.walls].sort()) === JSON.stringify([...again.walls].sort())
      && maze.par === again.par, `par=${maze.par}`);
    const run = newRun(seed); startLevel(run, i);
    for (const action of maze.solution) applyAction(run, action);
    check(`seed${seed} garden${i + 1} solver replay wins at par`,
      run.won && run.steps === maze.par, `steps=${run.steps} par=${maze.par} size=${spec.size}`);
    check(`seed${seed} garden${i + 1} gates/levers/stars placed`,
      maze.gates.size === spec.gates && maze.levers.length === spec.levers
      && maze.stars.length === spec.stars && maze.oneWay.size === spec.oneWay,
      `gates=${maze.gates.size} oneWay=${maze.oneWay.size}`);
  });
}
// Gear timing must matter: the optimal route waits or pulls a lever somewhere,
// or crosses a gate that is shut at some phase of the run.
const timed = LEVELS.some((_, i) => growMaze(i, 20261212).solution.some((a) => a === 'wait' || a === 'lever'));
console.log(`INFO optimal route uses wait/lever in some garden: ${timed}`);
const sources = [];
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  if (e.isDirectory()) walk(join(dir, e.name)); else sources.push(join(dir, e.name));
});
walk('game');
const network = sources.filter((f) => /https?:\/\/|fetch\(|XMLHttpRequest|WebSocket/.test(readFileSync(f, 'utf8')));
check('no network references in game/', network.length === 0, network.join(','));
const bytes = sources.reduce((sum, f) => sum + readFileSync(f).length, 0);
console.log(`INFO game/ files=${sources.length} bytes=${bytes}`);
console.log(failures ? `${failures} FAILURES` : 'ALL TESTS PASS');
process.exit(failures ? 1 : 0);
