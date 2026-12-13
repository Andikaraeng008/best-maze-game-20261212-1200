// Maze growing and solving: seeded hedges, timed gear gates, one-way vines, and a
// breadth-first solver that proves every garden can be finished and sets its par.
import { GEAR_PERIOD_STEPS, LEVELS } from './config.js';
import { makeRandom, pick, randomInt, shuffled } from './random.js';

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1 }, { name: 'east', dx: 1, dy: 0 },
  { name: 'south', dx: 0, dy: 1 }, { name: 'west', dx: -1, dy: 0 },
];
export function cellKey(x, y) { return `${x},${y}`; }
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
}
export function gearPhase(steps, shift) {
  return (Math.floor(steps / GEAR_PERIOD_STEPS) + shift) % 4;
}
export function gateIsOpen(gate, steps, shift) {
  return gearPhase(steps, shift) !== gate.closedPhase;
}
export function stepsUntilRotation(steps) {
  return GEAR_PERIOD_STEPS - (steps % GEAR_PERIOD_STEPS);
}

function carveHedges(random, size) {
  const walls = new Set();
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    if (x + 1 < size) walls.add(edgeKey(x, y, x + 1, y));
    if (y + 1 < size) walls.add(edgeKey(x, y, x, y + 1));
  }
  const seen = new Set([cellKey(0, size - 1)]);
  const stack = [{ x: 0, y: size - 1 }];
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = shuffled(random, DIRECTIONS)
      .map((d) => ({ x: here.x + d.dx, y: here.y + d.dy }))
      .filter((c) => c.x >= 0 && c.y >= 0 && c.x < size && c.y < size && !seen.has(cellKey(c.x, c.y)));
    if (!options.length) { stack.pop(); continue; }
    const next = options[0];
    walls.delete(edgeKey(here.x, here.y, next.x, next.y));
    seen.add(cellKey(next.x, next.y));
    stack.push(next);
  }
  return walls;
}

function openEdges(size, walls) {
  const edges = [];
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    if (x + 1 < size && !walls.has(edgeKey(x, y, x + 1, y))) edges.push({ ax: x, ay: y, bx: x + 1, by: y });
    if (y + 1 < size && !walls.has(edgeKey(x, y, x, y + 1))) edges.push({ ax: x, ay: y, bx: x, by: y + 1 });
  }
  return edges;
}

function plainDistances(maze, from) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift();
    for (const d of DIRECTIONS) {
      const nx = here.x + d.dx; const ny = here.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.size || ny >= maze.size) continue;
      if (maze.walls.has(edgeKey(here.x, here.y, nx, ny))) continue;
      if (!dist.has(cellKey(nx, ny))) { dist.set(cellKey(nx, ny), dist.get(cellKey(here.x, here.y)) + 1); queue.push({ x: nx, y: ny }); }
    }
  }
  return dist;
}

function plainPath(maze, from, to) {
  const prev = new Map(); const queue = [from]; const seen = new Set([cellKey(from.x, from.y)]);
  while (queue.length) {
    const here = queue.shift();
    if (here.x === to.x && here.y === to.y) break;
    for (const d of DIRECTIONS) {
      const nx = here.x + d.dx; const ny = here.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= maze.size || ny >= maze.size) continue;
      if (maze.walls.has(edgeKey(here.x, here.y, nx, ny)) || seen.has(cellKey(nx, ny))) continue;
      seen.add(cellKey(nx, ny)); prev.set(cellKey(nx, ny), here); queue.push({ x: nx, y: ny });
    }
  }
  const path = [to]; let here = to;
  while (!(here.x === from.x && here.y === from.y)) { here = prev.get(cellKey(here.x, here.y)); if (!here) return []; path.unshift(here); }
  return path;
}

function farCells(random, maze, count, taken) {
  const fromStart = plainDistances(maze, maze.start);
  const fromExit = plainDistances(maze, maze.exit);
  const cells = [];
  for (let y = 0; y < maze.size; y += 1) for (let x = 0; x < maze.size; x += 1) {
    if (taken.has(cellKey(x, y))) continue;
    const score = Math.min(fromStart.get(cellKey(x, y)) || 0, fromExit.get(cellKey(x, y)) || 0);
    cells.push({ x, y, score: score + random() * 4 });
  }
  cells.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const cell of cells) {
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= 4)) chosen.push(cell);
    if (chosen.length >= count) break;
  }
  return chosen;
}

/** A key cell off the direct route: a real detour, never a marathon. */
function keyCell(random, maze) {
  const fromStart = plainDistances(maze, maze.start);
  const fromExit = plainDistances(maze, maze.exit);
  const direct = fromStart.get(cellKey(maze.exit.x, maze.exit.y));
  let best = null; let bestScore = -Infinity;
  for (let y = 0; y < maze.size; y += 1) for (let x = 0; x < maze.size; x += 1) {
    if ((x === maze.start.x && y === maze.start.y) || (x === maze.exit.x && y === maze.exit.y)) continue;
    const ds = fromStart.get(cellKey(x, y)); const de = fromExit.get(cellKey(x, y));
    const detour = ds + de - direct;
    const target = maze.size * 0.55;
    const score = -Math.abs(detour - target) * 2 + Math.min(ds, de) * 0.35 + random() * 3;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}
export function growMaze(levelIndex, seed) {
  const spec = LEVELS[levelIndex];
  let best = null;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const random = makeRandom(seed * 7919 + levelIndex * 104729 + attempt * 1299709 + 17);
    const size = spec.size;
    const walls = carveHedges(random, size);
    const wallList = shuffled(random, [...walls]);
    for (let i = 0; i < spec.loops && i < wallList.length; i += 1) walls.delete(wallList[i]);
    const maze = {
      levelIndex, spec, size, walls,
      start: { x: 0, y: size - 1 }, exit: { x: size - 1, y: 0 },
      gates: new Map(), oneWay: new Map(), key: null, stars: [], levers: [],
    };
    const taken = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
    maze.key = keyCell(random, maze);
    taken.add(cellKey(maze.key.x, maze.key.y));
    maze.stars = farCells(random, maze, spec.stars, taken);
    maze.stars.forEach((s) => taken.add(cellKey(s.x, s.y)));
    maze.levers = farCells(random, maze, spec.levers, taken);
    // Gear gates: half guard the true route (key run, then exit run) so timing is
    // mandatory, half guard loop shortcuts so timing is also a choice.
    const route = [...plainPath(maze, maze.start, maze.key), ...plainPath(maze, maze.key, maze.exit).slice(1)];
    const routeEdges = [];
    for (let i = 0; i + 1 < route.length; i += 1) {
      routeEdges.push({ ax: route[i].x, ay: route[i].y, bx: route[i + 1].x, by: route[i + 1].y });
    }
    const routeKeys = new Set(routeEdges.map((e) => edgeKey(e.ax, e.ay, e.bx, e.by)));
    const shortcutEdges = openEdges(size, walls).filter((e) => !routeKeys.has(edgeKey(e.ax, e.ay, e.bx, e.by)));
    const guardCount = Math.ceil(spec.gates / 2);
    const chosen = [
      ...shuffled(random, routeEdges.slice(2, -2)).slice(0, guardCount),
      ...shuffled(random, shortcutEdges).slice(0, spec.gates - guardCount),
    ];
    chosen.forEach((edge, i) => {
      maze.gates.set(edgeKey(edge.ax, edge.ay, edge.bx, edge.by),
        { ...edge, closedPhase: (i + randomInt(random, 4)) % 4 });
    });
    const vineEdges = shuffled(random, shortcutEdges.filter((e) => !maze.gates.has(edgeKey(e.ax, e.ay, e.bx, e.by))));
    vineEdges.slice(0, spec.oneWay).forEach((edge) => {
      const forward = random() < 0.5;
      maze.oneWay.set(edgeKey(edge.ax, edge.ay, edge.bx, edge.by),
        forward ? { from: { x: edge.ax, y: edge.ay }, to: { x: edge.bx, y: edge.by } }
          : { from: { x: edge.bx, y: edge.by }, to: { x: edge.ax, y: edge.ay } });
    });
    const solution = solveMaze(maze);
    if (solution) {
      maze.par = solution.length; maze.solution = solution;
      if (!best || maze.par < best.par) best = maze;
      const timed = solution.some((a) => a === 'wait' || a === 'lever');
      if (maze.par <= size * 4.2 && timed) return maze; // brisk, and the gears truly matter
    }
  }
  if (best) return best;
  throw new Error(`could not grow a solvable garden for level ${levelIndex + 1}`);
}

export function canCross(maze, from, to, steps, shift, hasKey) {
  if (to.x < 0 || to.y < 0 || to.x >= maze.size || to.y >= maze.size) return 'hedge';
  const key = edgeKey(from.x, from.y, to.x, to.y);
  if (maze.walls.has(key)) return 'hedge';
  const vine = maze.oneWay.get(key);
  if (vine && !(vine.from.x === from.x && vine.from.y === from.y)) return 'oneway';
  const gate = maze.gates.get(key);
  if (gate && !gateIsOpen(gate, steps, shift)) return 'gate';
  if (to.x === maze.exit.x && to.y === maze.exit.y && !hasKey) return 'locked';
  return 'open';
}

/** Shortest winning action list ('north'|'east'|'south'|'west'|'wait'|'lever'), or null. */
export function solveMaze(maze) {
  const leverCells = new Set(maze.levers.map((c) => cellKey(c.x, c.y)));
  const start = { x: maze.start.x, y: maze.start.y, key: false, tick: 0, shift: 0, path: [] };
  const seen = new Set([`${start.x},${start.y},0,0,0`]);
  const queue = [start];
  while (queue.length) {
    const here = queue.shift();
    const steps = here.path.length;
    const actions = [...DIRECTIONS.map((d) => d.name), 'wait'];
    if (leverCells.has(cellKey(here.x, here.y))) actions.push('lever');
    for (const action of actions) {
      let { x, y, shift } = here;
      if (action === 'lever') shift = (shift + 1) % 4;
      else if (action !== 'wait') {
        const d = DIRECTIONS.find((dir) => dir.name === action);
        const to = { x: x + d.dx, y: y + d.dy };
        if (canCross(maze, here, to, steps, here.shift, here.key) !== 'open') continue;
        x = to.x; y = to.y;
      }
      const key = here.key || (x === maze.key.x && y === maze.key.y);
      const path = [...here.path, action];
      if (x === maze.exit.x && y === maze.exit.y && key) return path;
      const tick = path.length % (GEAR_PERIOD_STEPS * 4);
      const id = `${x},${y},${key ? 1 : 0},${tick},${shift}`;
      if (!seen.has(id)) { seen.add(id); queue.push({ x, y, key, tick, shift, path }); }
    }
  }
  return null;
}
export { pick };
