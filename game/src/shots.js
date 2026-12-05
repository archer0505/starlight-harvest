// The screenshot scenes behind ?shot=start|survey|relic|victory. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by an
// autopilot (aim for the next cache, brake as it closes in, land, collect, repeat),
// so the frame is what a real game looks like and the same seed always gives the
// same frame. The steering helper is shared with the interactive game, where a
// clicked planet sets the same kind of course.
import { DOCK, LAND, SHIP, STATION, STEP } from './config.js';
import { ACT_LAND, ACT_SCAN, applyRoute, routeOptions } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const SURVEY_SECONDS = 45;
const RELIC_SECONDS = 120;
const VICTORY_SECONDS = 300;

/** Thrust that steers the ship toward `target`: match a closing speed, brake late. */
export function computeSteering(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x: 0, y: 0 };
  const want = Math.min(240, dist * 1.1);
  const desiredX = (dx / dist) * want;
  const desiredY = (dy / dist) * want;
  const deltaX = desiredX - ship.vx;
  const deltaY = desiredY - ship.vy;
  const delta = Math.hypot(deltaX, deltaY);
  if (delta < 15) return { x: 0, y: 0 };
  const strength = Math.min(1, delta / 100);
  return { x: (deltaX / delta) * strength, y: (deltaY / delta) * strength };
}

function nearestUncollected(state, relicOnly) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.collected) continue;
    if (relicOnly && !planet.relic) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/**
 * If the straight line from the ship to `target` crosses an asteroid field,
 * return a waypoint just outside the rocks on the near side of the field;
 * otherwise null. The autopilot steers through it first, so the ship goes
 * around the field instead of ploughing through it.
 */
function fieldDetour(state, target) {
  const ship = state.ship;
  const fields = new Map();
  for (const rock of state.asteroids) fields.set(`${rock.fieldX},${rock.fieldY}`, rock.fieldRadius);
  for (const [key, radius] of fields) {
    const [fieldX, fieldY] = key.split(',').map(Number);
    const clearance = radius + 70;
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((fieldX - ship.x) * dx + (fieldY - ship.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const closestX = ship.x + dx * t;
    const closestY = ship.y + dy * t;
    const offX = closestX - fieldX;
    const offY = closestY - fieldY;
    const offDist = Math.hypot(offX, offY);
    if (offDist < clearance) {
      const nx = offDist > 0 ? offX / offDist : 1;
      const ny = offDist > 0 ? offY / offDist : 0;
      return { x: fieldX + nx * clearance, y: fieldY + ny * clearance };
    }
  }
  return null;
}

/** The autopilot's next move: where to fly, and whether to scan or land now. */
export function autopilot(state, preferRelics, scanned) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  let target = null;
  let targetKind = 'planet';
  if (state.relics >= 3 || ship.fuel < 30) {
    target = STATION;
    targetKind = 'station';
  } else {
    target = nearestUncollected(state, preferRelics) ?? nearestUncollected(state, false);
  }
  if (target === null) return { thrust: { x: 0, y: 0 }, action: 0 };
  // A new target means a new route: charge the direct burn and set the course.
  // If the tanks cannot pay for it, fall back to the slingshot, then head home.
  if (state.course === null || state.course.name !== target.name) {
    if (targetKind === 'station') {
      state.course = { x: target.x, y: target.y, name: target.name, mode: 'direct', waypoint: null };
    } else if (!applyRoute(state, target, 'direct') && !applyRoute(state, target, 'slingshot')) {
      state.course = { x: STATION.x, y: STATION.y, name: STATION.name, mode: 'direct', waypoint: null };
      target = STATION;
      targetKind = 'station';
    }
    // If the straight line to the target crosses an asteroid field, the course
    // gets a detour waypoint just outside the rocks, so the ship goes around
    // instead of through them.
    if (state.course !== null) {
      state.course.waypoint = fieldDetour(state, target);
    }
  }
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const reach = targetKind === 'station' ? DOCK.range + STATION.radius : target.radius + LAND.margin;
  if (dist < reach && speed < 70) return { thrust: { x: 0, y: 0 }, action: ACT_LAND };
  if (targetKind === 'planet' && !target.revealed && !scanned.has(target.name) && dist < 280) {
    scanned.add(target.name);
    return { thrust: computeSteering(state, target), action: ACT_SCAN };
  }
  let thrust = computeSteering(state, target);
  // A detour waypoint is steered through first, then the target itself.
  if (state.course !== null && state.course.waypoint) {
    const wd = Math.hypot(state.course.waypoint.x - ship.x, state.course.waypoint.y - ship.y);
    if (wd > 45) thrust = computeSteering(state, state.course.waypoint);
    else state.course.waypoint = null;
  }
  // Skirt the asteroid fields instead of ploughing through them: inside a field's
  // guard ring, slide around its edge — tangentially toward the target, and outward
  // — instead of steering straight at the target through the rocks.
  const fields = new Map();
  for (const rock of state.asteroids) fields.set(`${rock.fieldX},${rock.fieldY}`, rock.fieldRadius);
  for (const [key, radius] of fields) {
    const [fieldX, fieldY] = key.split(',').map(Number);
    const dx = ship.x - fieldX;
    const dy = ship.y - fieldY;
    const d = Math.hypot(dx, dy);
    const edge = radius + 60;
    if (d > 0 && d < edge) {
      const dirX = (target.x - ship.x) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
      const dirY = (target.y - ship.y) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
      let tangentX = -dy / d;
      let tangentY = dx / d;
      if (tangentX * dirX + tangentY * dirY < 0) {
        tangentX = -tangentX;
        tangentY = -tangentY;
      }
      const outX = dx / d;
      const outY = dy / d;
      const combinedX = tangentX * 0.9 + outX * 0.7;
      const combinedY = tangentY * 0.9 + outY * 0.7;
      const combined = Math.hypot(combinedX, combinedY) || 1;
      thrust = { x: combinedX / combined, y: combinedY / combined };
      break;
    }
  }
  return { thrust, action: 0 };
}

/**
 * Set `world` to the named scene (start, survey, relic or victory; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'survey' && name !== 'relic' && name !== 'victory') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, 0, true);
    return { screen: SCREEN_TITLE };
  }
  const preferRelics = name === 'relic' || name === 'victory';
  const limit = name === 'victory' ? VICTORY_SECONDS : name === 'relic' ? RELIC_SECONDS : SURVEY_SECONDS;
  const scanned = new Set();
  const collectedAtStart = state.planets.filter((p) => p.collected).length;
  // The survey scene keeps flying for a few seconds after its first find, so the
  // frame catches the ship mid-route with its course line, not parked on a planet.
  // It waits until two worlds are scanned, so the discovery log is full.
  let surveyExtra = -1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(state, preferRelics, scanned);
    world.step(STEP, move.thrust, move.action, false);
    if (state.status === 'won' || state.status === 'lost') break;
    if (name === 'survey' && surveyExtra < 0 && state.planets.filter((p) => p.collected).length > collectedAtStart && scanned.size >= 2) {
      surveyExtra = Math.round(4 / STEP);
    }
    if (surveyExtra > 0) {
      surveyExtra -= 1;
      if (surveyExtra === 0) break;
    }
    if (name === 'relic' && state.relics >= 1) break;
  }
  if (name === 'survey' && state.status === 'playing') {
    // End the frame with the route card open for the next leg: the ship is
    // mid-flight, the log is full, and the choice is on screen.
    const next = nearestUncollected(state, false);
    if (next !== null) {
      const options = routeOptions(state, next);
      state.course = null;
      state.route = {
        planet: next.name, x: next.x, y: next.y,
        direct: options.direct, slingshot: options.slingshot, distance: options.distance,
      };
    }
  }
  return { screen: state.status === 'won' || state.status === 'lost' ? SCREEN_OVER : SCREEN_PLAY };
}
