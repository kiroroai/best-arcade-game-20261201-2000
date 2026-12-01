// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The game is orbital: the skiff circles a collapsing star, gravity pulls it in, its own
// motion flings it out, and the pilot steers between the two.

export const FIELD = { width: 1280, height: 720 };
export const CENTRE = { x: 640, y: 360 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The black hole at the middle. Inside HORIZON_R the skiff is pulled in and lost. */
export const VOID = {
  blackRadius: 64,
  horizonRadius: 78,
  accretionInner: 70,
  accretionOuter: 112,
  /** Gravity constant: pull = MU / r^2, fling = omega^2 * r. They balance near r = 200. */
  mu: 3000000,
};

/** The annulus the skiff may fly in; beyond it the solar wind pushes it back. */
export const ORBIT = { min: 118, max: 336, windPush: 900 };

export const SHIP = {
  /** Collision radius; the drawn ship is larger, so near misses read as near misses. */
  radius: 11,
  radialThrust: 430,
  tangentialAccel: 0.55,
  /** How fast the ship settles back to its natural orbit speed when the pilot lets go. */
  omegaSettle: 0.12,
  invulnerableSeconds: 2.5,
};

export const LIVES = 3;

/** Stardust motes, paid by band: the closer to the Void, the richer the dust. */
export const MOTE = {
  targetCount: 18,
  pickupRadius: 26,
  innerBand: 190,
  midBand: 260,
  innerPoints: 30,
  midPoints: 20,
  outerPoints: 10,
  respawnSeconds: 0.5,
};

/** Combo: each pickup within COMBO_WINDOW_S of the last raises the multiplier by one step. */
export const COMBO = { windowSeconds: 4, stepEvery: 3, max: 5 };

export const ASTEROID = {
  baseCount: 3,
  perWave: 2,
  maxCount: 12,
  minRadius: 14,
  maxRadius: 28,
  minOmega: 0.1,
  maxOmega: 0.32,
};

/** Motes collected per wave; each wave thickens the asteroid belt. */
export const WAVE = { motesPerWave: 12, max: 12 };

export const PALETTE = {
  spaceTop: '#0b0f22',
  spaceBottom: '#141a33',
  voidBlack: '#02030a',
  amber: '#ffb020',
  amberDim: '#b97e14',
  gold: '#ffd76a',
  slate: '#8a93a6',
  slateDark: '#565e73',
  ember: '#ff6b35',
  ship: '#f2f5ff',
  trail: '#ffb020',
  text: '#eef1f5',
  muted: '#9aa3b5',
  danger: '#ff5a4e',
  panel: '#171d33',
  /** Warm taupe rock, light enough to read as the threat against the dark field. */
  rock: '#9a8a76',
  rockCrater: 'rgba(70, 60, 48, 0.55)',
  /** Inner dust burns hot, outer dust pale: the band, and its pay, reads at a glance. */
  moteHot: '#ff8c2e',
  motePale: '#ffd97a',
};

/** Two core colours + one accent (amber); white is the text/ship neutral, slate the rock neutral. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-anchor.best';
