// Clockwork Garden tuning: seven gardens, gear timing, scoring, and the palette.
export const VIEW = { width: 1280, height: 800 };
export const GEAR_PERIOD_STEPS = 4; // every gate rotates after this many counted steps
export const LEVELS = [
  { name: 'First Furrow', size: 11, gates: 3, stars: 3, oneWay: 0, levers: 1, loops: 8 },
  { name: 'Brass Beds', size: 13, gates: 4, stars: 3, oneWay: 0, levers: 1, loops: 10 },
  { name: 'The Turning Walk', size: 15, gates: 5, stars: 4, oneWay: 0, levers: 2, loops: 12 },
  { name: 'One-Way Vines', size: 17, gates: 6, stars: 4, oneWay: 3, levers: 2, loops: 14 },
  { name: 'Dusk Conservatory', size: 19, gates: 7, stars: 5, oneWay: 4, levers: 2, loops: 16 },
  { name: 'The Great Escapement', size: 21, gates: 8, stars: 5, oneWay: 5, levers: 3, loops: 18 },
  { name: 'Midnight Orrery', size: 23, gates: 9, stars: 6, oneWay: 6, levers: 3, loops: 20 },
];
export const PHASE_NAMES = ['Morning', 'Noon', 'Dusk', 'Midnight'];
export const COLORS = {
  night: '#0d2422', panel: '#12302c', panelEdge: '#2e5a4e', ink: '#f4ecd8',
  muted: '#b9c9b4', brass: '#e8b34b', brassDark: '#9a6b1f', hedge: '#1f6b46',
  hedgeLight: '#2f925f', hedgeDark: '#123f2a', path: '#e7d9b4', pathAlt: '#dcc998',
  trail: '#f2c14e', exit: '#57e6a9', danger: '#ff7a66', sky: '#9fd8c9',
};
export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
export function starRating(steps, par) {
  if (steps <= par) return 3;
  if (steps <= Math.ceil(par * 1.35)) return 2;
  return 1;
}
