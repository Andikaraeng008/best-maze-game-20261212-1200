# Clockwork Garden

[![Make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/Andikaraeng008/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/Andikaraeng008/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game wound by brass gears. Seven hedge gardens (11×11 to 23×23) where gear
gates rotate every 4 counted steps — half of them guard the true route, so timing
is mandatory, not decoration. Find the brass key, then reach the glowing EXIT arch.

- **Wait** (Space) for a gate to turn, or stand on a brass **lever** and press E to
  turn every gear one phase early.
- Purple **one-way vines** (gardens 4–7) punish the wrong approach.
- **Star seeds** reward brave detours; par is set by a breadth-first solver that
  proves every garden finishable, and your rating (★–★★★) is measured against it.
- The **map fills as you walk**; time and steps are always counted in the HUD.
- WASD/arrows or click a neighbouring cell; R retry, P pause, M sound, 1–7 gardens.
- Synthesized Web Audio sounds, no assets, no network: open `game/index.html` in a
  desktop browser, or run `node serve.ts` and visit http://localhost:8080.
- `?seed=N` grows a different set of gardens (same seed, same gardens, every time).

Source is split one job per file under `game/src/`: `config.js` tuning, `random.js`
seeded RNG, `maze.js` growing + solver, `rules.js` run rules, `render.js` canvas,
`input.js`, `audio.js`, `shots.js` screenshot scenes, `main.js` wiring.
