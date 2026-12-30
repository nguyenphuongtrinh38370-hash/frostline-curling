// Frostline Curling — tuning and constants. One file, no magic numbers elsewhere.
export const W = 1280;
export const H = 800;

// Sheet geometry (top-down, hack at the bottom, house at the top).
export const SHEET = { x0: 330, x1: 950, y0: 40, y1: 760 };
export const HOUSE = { x: 640, y: 185, r12: 100, r8: 74, r4: 48, button: 16 };
export const BACK_LINE_Y = 70;
export const HOG_LINE_Y = 520;
export const TEE_LINE_Y = 185;
export const HACK = { x: 640, y: 700 };
export const STONE_R = 13;

// Physics (pixels, seconds).
export const FRICTION = 60;          // px/s^2 deceleration on plain ice
export const SWEEP_FRICTION = 0.5;   // sweeping multiplies friction by this
export const CURL_ACCEL = 7;         // px/s^2 sideways while sliding (handle turn)
export const MIN_POWER = 200;        // px/s at release
export const MAX_POWER = 560;        // px/s at release
export const MAX_AIM_DEG = 14;       // degrees off straight up the sheet
export const STOP_SPEED = 4;         // below this the stone is at rest
export const RESTITUTION = 0.92;     // stone-on-stone bounce

// Match.
export const ENDS = 4;
export const STONES_PER_TEAM_PER_END = 4;

export const TEAMS = {
  RUBY: { name: 'RUBY', color: '#e5484d', dark: '#a92c30', light: '#ff8a8a', emoji: '🔴' },
  AZURE: { name: 'AZURE', color: '#2f7fe0', dark: '#1c4f92', light: '#7db8ff', emoji: '🔵' },
};

// How far the AI's aim can miss (pixels at the target), and its power error.
export const AI = {
  aimSigma: 16,
  powerSigma: 0.07,
  takeoutChance: 0.55,
  thinkMs: 1100,
};
