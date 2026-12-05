// The game's rules and state, with no drawing and no browser in it: the survey ship,
// its fuel and hull, the six planets and their caches, the three Star Relics, the
// asteroid fields, the solar flare cycle, the discovery log and the win/lose rules.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns, and the same seed always builds the same map.
import { ASTEROID_FIELDS, ASTEROID_HIT, BANNER_SECONDS, DOCK, FIELD, KIND_GROUND, LAND, LOG_MAX, PLANETS, ROUTE, SCAN, SCAN_FLAVOR, SCORE, SHIP, STATION, SUN } from './config.js';
import { createRandom } from './random.js';

export const ACT_SCAN = 1;
export const ACT_LAND = 2;

export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_RELIC = 4;
export const EVENT_HIT = 8;
export const EVENT_WIN = 16;
export const EVENT_LOSE = 32;
export const EVENT_ROUTE = 64;

export const RESOURCE_LABEL = { helium: 'HELIUM-3', crystal: 'CRYSTALS', data: 'DATA CORES' };
const RELIC_TOTAL = 3;

/**
 * The two ways to fly to a planet, priced from the distance: DIRECT BURN is
 * fast and thirsty, SLINGSHOT swings wide and sips fuel but costs days.
 * Returns { direct: {fuel, days}, slingshot: {fuel, days}, distance }.
 */
export function routeOptions(state, planet) {
  const dist = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
  return {
    direct: { fuel: Math.max(1, Math.ceil(dist * ROUTE.directFuelPerPx)), days: ROUTE.directDays },
    slingshot: { fuel: Math.max(1, Math.ceil(dist * ROUTE.slingFuelPerPx)), days: ROUTE.slingDays },
    distance: Math.round(dist),
  };
}

/** The slingshot's waypoint: the midpoint pushed sideways, away from the rocks. */
function slingshotWaypoint(state, planet) {
  const sx = state.ship.x;
  const sy = state.ship.y;
  const mx = (sx + planet.x) / 2;
  const my = (sy + planet.y) / 2;
  const dx = planet.x - sx;
  const dy = planet.y - sy;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  let best = null;
  let bestScore = -Infinity;
  for (const sign of [1, -1]) {
    const wx = mx + px * ROUTE.swing * sign;
    const wy = my + py * ROUTE.swing * sign;
    let score = 0;
    for (const rock of state.asteroids) score += Math.hypot(wx - rock.fieldX, wy - rock.fieldY);
    if (score > bestScore) {
      bestScore = score;
      best = { x: wx, y: wy };
    }
  }
  return best;
}

/**
 * Fly a route for real: charge its fuel, count its days, and set the course.
 * A slingshot course carries a waypoint the autopilot steers through first.
 * Returns false when the tanks cannot pay for that route.
 */
export function applyRoute(state, planet, mode) {
  const options = routeOptions(state, planet);
  const chosen = options[mode] ?? options.direct;
  if (state.ship.fuel < chosen.fuel) return false;
  state.ship.fuel -= chosen.fuel;
  state.days += chosen.days;
  state.course = {
    x: planet.x, y: planet.y, name: planet.name, mode,
    waypoint: mode === 'slingshot' ? slingshotWaypoint(state, planet) : null,
  };
  if (mode === 'slingshot') {
    addLogTo(state, `SLINGSHOT to ${planet.name} — ${chosen.fuel} fuel, ${chosen.days} days, swinging wide around the belt.`);
  } else {
    addLogTo(state, `DIRECT BURN to ${planet.name} — ${chosen.fuel} fuel, ${chosen.days} day, straight through the dark.`);
  }
  return true;
}

/** The log keeps {time, text} entries so the panel can print a real journal. */
function addLogTo(state, text) {
  state.log.push({ time: formatTime(state.elapsed), text });
  while (state.log.length > LOG_MAX) state.log.shift();
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `T+${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0, thrusting: false };
  const planets = PLANETS.map((p) => ({ ...p, collected: false, revealed: false }));
  const asteroids = [];
  const cargo = { helium: 0, crystal: 0, data: 0 };
  const log = [];
  const state = {
    ship, planets, asteroids, cargo, log,
    relics: 0, score: 0, elapsed: 0, days: 0, status: 'playing', loseReason: '',
    banner: '', bannerTimer: 0, scanPulse: 0, scanX: 0, scanY: 0,
    flareLogged: false, course: null, route: null,
  };

  function buildAsteroids(random) {
    asteroids.length = 0;
    for (const field of ASTEROID_FIELDS) {
      for (let index = 0; index < field.count; index += 1) {
        const angle = random() * Math.PI * 2;
        const dist = random() * field.radius * 0.85;
        const heading = random() * Math.PI * 2;
        const speed = 6 + random() * 12;
        const verts = [];
        for (let v = 0; v < 7; v += 1) verts.push(0.75 + random() * 0.5);
        asteroids.push({
          fieldX: field.x, fieldY: field.y, fieldRadius: field.radius,
          x: field.x + Math.cos(angle) * dist, y: field.y + Math.sin(angle) * dist,
          vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
          radius: 8 + random() * 12, spin: (random() - 0.5) * 0.6, angle: random() * Math.PI * 2, verts,
        });
      }
    }
  }

  function addLog(text) {
    addLogTo(state, text);
  }

  function reset() {
    const random = createRandom(seed);
    ship.x = STATION.x + 64;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    ship.thrusting = false;
    for (const planet of planets) {
      planet.collected = false;
      planet.revealed = false;
    }
    buildAsteroids(random);
    cargo.helium = 0;
    cargo.crystal = 0;
    cargo.data = 0;
    log.length = 0;
    state.relics = 0;
    state.score = 0;
    state.elapsed = 0;
    state.days = 0;
    state.status = 'playing';
    state.loseReason = '';
    state.banner = '';
    state.bannerTimer = 0;
    state.scanPulse = 0;
    state.flareLogged = false;
    state.course = null;
    state.route = null;
    addLog('Mission: recover 3 Star Relics and bring them home to HELIX STATION.');
  }

  function flarePhase() {
    const phase = state.elapsed % SUN.cycle;
    if (phase >= SUN.flareAt) return 'flare';
    if (phase >= SUN.warnAt) return 'warning';
    return 'calm';
  }

  function nearestPlanet(maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const planet of planets) {
      const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < bestDist) {
        bestDist = d;
        best = planet;
      }
    }
    return best;
  }

  function doScan() {
    if (ship.fuel < SCAN.cost) return 0;
    ship.fuel -= SCAN.cost;
    state.scanPulse = SCAN.pulseSeconds;
    state.scanX = ship.x;
    state.scanY = ship.y;
    let target = null;
    let targetDist = SCAN.range;
    for (const planet of planets) {
      if (planet.revealed) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y);
      if (d < targetDist) {
        targetDist = d;
        target = planet;
      }
    }
    if (target === null) {
      addLog('Scan finds only static — no uncharted signal in range.');
    } else {
      target.revealed = true;
      const what = target.relic
        ? `${target.amount} ${RESOURCE_LABEL[target.resource]} — and a Star Relic sleeps in the old beacon vault below.`
        : `${target.amount} ${RESOURCE_LABEL[target.resource]}.`;
      addLog(`Scan of ${target.name}: ${SCAN_FLAVOR[target.kind]} ${what}`);
    }
    return EVENT_SCAN;
  }

  function doLand() {
    const speed = Math.hypot(ship.vx, ship.vy);
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    if (stationDist < DOCK.range + STATION.radius && speed < DOCK.speed) {
      if (state.relics >= RELIC_TOTAL) {
        state.status = 'won';
        addLog('Docked at HELIX STATION — all 3 relics home. Mission complete.');
        return EVENT_WIN;
      }
      ship.fuel = SHIP.fuelMax;
      ship.hull = Math.min(SHIP.hullMax, ship.hull + STATION.hullRepair);
      ship.vx = 0;
      ship.vy = 0;
      addLog(`Docked at HELIX STATION — tanks full, hull patched, crew rests. Relics ${state.relics}/3.`);
      return EVENT_LAND;
    }
    const planet = nearestPlanet(LAND.margin);
    if (planet === null) return 0;
    if (speed >= LAND.speed) {
      addLog(`Too fast to land on ${planet.name} — the pilot eases off the throttle.`);
      return 0;
    }
    if (planet.collected) {
      addLog(`${planet.name}'s cache is empty — nothing left but footprints.`);
      return 0;
    }
    planet.collected = true;
    planet.revealed = true;
    cargo[planet.resource] += planet.amount;
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 12);
    ship.vx = 0;
    ship.vy = 0;
    state.score += planet.amount * SCORE[planet.resource];
    addLog(`Landed on ${planet.name} — the crew scoops ${planet.amount} ${RESOURCE_LABEL[planet.resource]} from the ${KIND_GROUND[planet.kind]}. Tanks +12.`);
    let events = EVENT_LAND;
    if (planet.relic) {
      state.relics += 1;
      state.score += SCORE.relic;
      state.banner = `STAR RELIC RECOVERED — ${planet.name}  (${state.relics}/3)`;
      state.bannerTimer = BANNER_SECONDS;
      addLog(`★ A Star Relic rises from the beacon vault on ${planet.name} (${state.relics}/3).`);
      events |= EVENT_RELIC;
    }
    return events;
  }

  /**
   * One fixed step. `thrust` is {x, y} with magnitude 0..1. `actions` carries ACT_SCAN
   * and ACT_LAND. With `harmless` set (the title screen's backdrop) the ship idles, rocks
   * drift and nothing scores, breaks or ends.
   */
  function step(dt, thrust, actions, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.scanPulse > 0) state.scanPulse = Math.max(0, state.scanPulse - dt);

    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      const fromCentre = distance(rock.x, rock.y, rock.fieldX, rock.fieldY);
      if (fromCentre > rock.fieldRadius) {
        const nx = (rock.x - rock.fieldX) / fromCentre;
        const ny = (rock.y - rock.fieldY) / fromCentre;
        const dot = rock.vx * nx + rock.vy * ny;
        if (dot > 0) {
          rock.vx -= 2 * dot * nx;
          rock.vy -= 2 * dot * ny;
        }
      }
    }

    if (harmless || state.status !== 'playing') return events;

    const magnitude = Math.min(1, Math.hypot(thrust.x, thrust.y));
    ship.thrusting = magnitude > 0.05 && ship.fuel > 0;
    if (ship.thrusting) {
      ship.vx += (thrust.x / (magnitude || 1)) * magnitude * SHIP.thrust * dt;
      ship.vy += (thrust.y / (magnitude || 1)) * magnitude * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * magnitude * dt);
    }
    const damp = Math.exp(-SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    if (ship.fuel <= 0) {
      ship.fuel = 0;
      state.status = 'lost';
      state.loseReason = 'fuel';
      addLog('Out of fuel — the survey ship drifts dark. Mission failed.');
      return events | EVENT_LOSE;
    }

    const phase = flarePhase();
    const inFlareZone = distance(ship.x, ship.y, SUN.x, SUN.y) < SUN.flareRadius;
    if (phase === 'flare' && inFlareZone) {
      if (!state.flareLogged) {
        addLog('Solar flare! The Meridian dives clear of the burning sun.');
        state.flareLogged = true;
      }
      ship.hull = Math.max(0, ship.hull - SUN.flareDamage * dt);
    } else if (phase !== 'flare') {
      state.flareLogged = false;
    }

    for (const rock of asteroids) {
      if (ship.invulnerable > 0) break;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius) {
        ship.hull = Math.max(0, ship.hull - ASTEROID_HIT);
        ship.invulnerable = SHIP.invulnerable;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 160;
        ship.vy = ny * 160;
        addLog('Asteroid strike — hull plating buckles. Hull -12.');
        events |= EVENT_HIT;
        break;
      }
    }

    if (ship.hull <= 0) {
      ship.hull = 0;
      state.status = 'lost';
      state.loseReason = 'hull';
      addLog('Hull breach — the survey ship breaks apart. Mission failed.');
      return events | EVENT_LOSE;
    }

    if (actions & ACT_SCAN) events |= doScan();
    if (actions & ACT_LAND) events |= doLand();
    return events;
  }

  reset();
  return { state, reset, step, flarePhase };
}
