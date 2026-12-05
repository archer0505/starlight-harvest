// STARLIGHT HARVEST — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Ship handling: thrust acceleration, drag, top speed and the fuel it burns. */
export const SHIP = {
  radius: 14,
  thrust: 260,
  drag: 0.9,
  maxSpeed: 300,
  fuelMax: 120,
  fuelDrain: 2.0,
  hullMax: 100,
  invulnerable: 1.2,
};

/** What a scan costs, how far it reaches and how long its pulse is shown. */
export const SCAN = { cost: 2, range: 300, pulseSeconds: 1.2 };

/** Landing needs the ship slow and close; docking at the station needs the same. */
export const LAND = { speed: 80, margin: 48 };
export const DOCK = { range: 58, speed: 80 };

/** Points for each unit of cargo, and for each relic. */
export const SCORE = { helium: 5, crystal: 8, data: 12, relic: 150 };

/** Route choice: two ways to fly to a planet. DIRECT BURN is fast and thirsty;
 * SLINGSHOT swings wide around the belt, sipping fuel but costing days. */
export const ROUTE = {
  directFuelPerPx: 1 / 25,
  slingFuelPerPx: 1 / 60,
  directDays: 1,
  slingDays: 3,
  /** How far the slingshot waypoint swings off the straight line. */
  swing: 110,
};

/** Home station: refuel to full and repair some hull on every dock. */
export const STATION = { x: 130, y: 360, radius: 26, name: 'HELIX STATION', hullRepair: 30 };

/** The sun and its flare cycle: calm, warning, then burning. */
export const SUN = { x: 950, y: 80, radius: 46, flareRadius: 150, cycle: 24, warnAt: 16, flareAt: 19, flareDamage: 8 };

/** Asteroid hits and the flare are the two ways to lose hull. */
export const ASTEROID_HIT = 12;

/**
 * The six planets. Each holds one cache; the three marked relic carry a Star
 * Relic. NEREID is the system's ringed gas giant and the map's hero planet:
 * its disc is roughly a third of the screen wide, so it anchors the whole
 * composition. Every world has its own biome and its own look.
 */
export const PLANETS = [
  { name: 'VELMORA', kind: 'desert', x: 330, y: 185, radius: 28, resource: 'helium', amount: 12, relic: false, colour: '#d99a4e', dark: '#8a5a24' },
  { name: 'KESTREL-9', kind: 'ice', x: 565, y: 160, radius: 26, resource: 'data', amount: 8, relic: false, colour: '#a8d8e8', dark: '#4f7d92' },
  { name: 'THALASSA', kind: 'ocean', x: 770, y: 195, radius: 32, resource: 'helium', amount: 14, relic: true, colour: '#3f8fd2', dark: '#1d4e7d' },
  { name: 'NEREID', kind: 'ringed', x: 830, y: 400, radius: 95, resource: 'data', amount: 10, relic: false, colour: '#7fc2a8', dark: '#2e5d49' },
  { name: 'PYRE', kind: 'volcanic', x: 930, y: 540, radius: 30, resource: 'crystal', amount: 10, relic: true, colour: '#e05a33', dark: '#7d2c14' },
  { name: 'LUMEN', kind: 'crystal', x: 560, y: 570, radius: 28, resource: 'crystal', amount: 12, relic: true, colour: '#b07fe8', dark: '#5d3a92' },
];

/** What a scan says about each biome: the narrative line the log prints. */
export const SCAN_FLAVOR = {
  desert: 'dunes hide',
  ice: 'frozen crevasses hide',
  ocean: 'deep currents carry',
  volcanic: 'lava fields guard',
  crystal: 'crystal spires hold',
  ringed: 'the ring shepherds guard',
};

/** The word a landing line uses for the ground under the ship. */
export const KIND_GROUND = {
  desert: 'dunes',
  ice: 'ice fields',
  ocean: 'shallows',
  volcanic: 'lava flats',
  crystal: 'crystal beds',
  ringed: 'ring debris',
};

/** Drifting asteroid fields: a centre, a radius and how many rocks each holds. */
export const ASTEROID_FIELDS = [
  { x: 470, y: 330, radius: 120, count: 8 },
  { x: 350, y: 520, radius: 95, count: 7 },
];

/** How many log entries the panel keeps, and how long a pickup banner shows. */
export const LOG_MAX = 6;
export const BANNER_SECONDS = 2.4;

export const PALETTE = {
  backdrop: '#070a18',
  panel: 'rgba(10, 16, 34, 0.78)',
  panelEdge: '#2c3a5e',
  text: '#eef2fb',
  muted: '#93a1c0',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee081',
  danger: '#e5534b',
  relic: '#ffd76a',
  course: '#8fd0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';
