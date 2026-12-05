// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and over.
// Clicking a planet sets an autopilot course to it; clicking the station sets a
// course home. The ship still answers the keys at any time.
//
// ?seed=N fixes the star map. ?shot=start|survey|relic|victory (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createWorld, ACT_LAND, ACT_SCAN, EVENT_HIT, EVENT_LOSE, EVENT_RELIC, EVENT_WIN, applyRoute, routeOptions } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_ROUTE_CANCEL, ACTION_ROUTE_DIRECT, ACTION_ROUTE_SLINGSHOT, createInput } from './input.js';
import { OVER_BUTTON, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, TITLE_BUTTON, createRenderer, routeOptionAt } from './render.js';
import { computeSteering, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas, seed);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.flarePhase());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      document.title = JSON.stringify({
        shot: name, screen: scene.screen, status: world.state.status,
        relics: world.state.relics, score: world.state.score,
        fuel: Math.round(world.state.ship.fuel), hull: Math.round(world.state.ship.hull),
        log: world.state.log,
      });
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Recover 3 Star Relics, then return to Helix Station.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(world.state.status === 'won'
      ? `Mission complete. Score ${world.state.score}.`
      : `Mission failed. Score ${world.state.score}.`);
  }

  function pickTarget(click) {
    const state = world.state;
    for (const planet of state.planets) {
      if (Math.hypot(click.x - planet.x, click.y - planet.y) < planet.radius + 24) {
        // Clicking a planet opens the route card; the course is only set once
        // the player picks DIRECT BURN or SLINGSHOT on it.
        const options = routeOptions(state, planet);
        state.route = {
          planet: planet.name, x: planet.x, y: planet.y,
          direct: options.direct, slingshot: options.slingshot, distance: options.distance,
        };
        announce(`Plot a course to ${planet.name} — direct burn or slingshot?`);
        return;
      }
    }
    if (Math.hypot(click.x - 130, click.y - 360) < 50) {
      state.course = { x: 130, y: 360, name: 'HELIX STATION', mode: 'direct', waypoint: null };
      announce('Course set for Helix Station.');
      return;
    }
    state.course = null;
    state.route = null;
  }

  function chooseRoute(mode) {
    const state = world.state;
    const route = state.route;
    if (route === null) return;
    const planet = state.planets.find((p) => p.name === route.planet);
    if (planet === undefined) {
      state.route = null;
      return;
    }
    if (applyRoute(state, planet, mode)) {
      state.route = null;
      announce(`Course set: ${mode === 'slingshot' ? 'slingshot' : 'direct burn'} to ${planet.name}.`);
    } else {
      announce(`Not enough fuel for that route to ${planet.name}.`);
    }
  }

  function inButton(click, button) {
    return click !== null && click.x >= button.x && click.x <= button.x + button.w
      && click.y >= button.y && click.y <= button.y + button.h;
  }

  function handleInput(actions, click) {
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM || inButton(click, TITLE_BUTTON)) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || inButton(click, OVER_BUTTON)) startGame();
      return;
    }
    // The route card is modal: while it is open the ship holds position and
    // only the card answers input — 1/2 or a click picks a route, Esc cancels.
    if (screen === SCREEN_PLAY && world.state.route !== null) {
      if (actions & ACTION_ROUTE_DIRECT) chooseRoute('direct');
      else if (actions & ACTION_ROUTE_SLINGSHOT) chooseRoute('slingshot');
      else if (actions & ACTION_ROUTE_CANCEL) {
        world.state.route = null;
        announce('Course cancelled.');
      } else if (click !== null) {
        const option = routeOptionAt(click.x, click.y);
        if (option !== null) chooseRoute(option);
        else {
          world.state.route = null;
          announce('Course cancelled.');
        }
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (click !== null) screen = SCREEN_PLAY;
      return;
    }
    if (click !== null) pickTarget(click);
  }

  function step(worldActions) {
    const state = world.state;
    // The ship holds position while the route card is open.
    if (state.route !== null) return;
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, 0, true);
      return;
    }
    const keys = input.thrustVector();
    let thrust = keys;
    if ((keys.x === 0 && keys.y === 0) && state.course !== null) {
      // A slingshot course steers through its waypoint first, then at the target.
      const course = state.course;
      if (course.mode === 'slingshot' && course.waypoint) {
        const waypointDist = Math.hypot(course.waypoint.x - state.ship.x, course.waypoint.y - state.ship.y);
        if (waypointDist > 45) thrust = computeSteering(state, course.waypoint);
        else {
          course.waypoint = null;
          thrust = computeSteering(state, course);
        }
      } else {
        thrust = computeSteering(state, course);
      }
    }
    const events = world.step(STEP, thrust, worldActions, false);
    if (events & EVENT_WIN) endGame();
    else if (events & EVENT_LOSE) endGame();
    else if (events & EVENT_RELIC) announce(`Star Relic recovered. ${state.relics} of 3.`);
    else if (events & EVENT_HIT) announce(`Hull hit. Hull ${Math.ceil(state.ship.hull)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const state = world.state;
    // One-shot presses are taken once per frame: the first fixed step of the
    // frame carries them, later steps in the same frame carry none.
    const actions = input.takeActions();
    const click = input.takeClick();
    handleInput(actions, click);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      // Fixed-step catch-up, capped so a stall never replays a backlog.
      if (frame.last === 0) frame.last = now;
      let accumulator = Math.min((now - frame.last) / 1000, MAX_FRAME);
      frame.last = now;
      let worldActions = actions & (ACT_SCAN | ACT_LAND);
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(worldActions);
        worldActions = 0;
        accumulator -= STEP;
      }
    } else {
      frame.last = now;
    }
    renderer.draw(state, screen, world.flarePhase());
  }
  frame.last = 0;

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Harvest. Press Space or click Launch Mission to start.');
  // Debug handle for play-testing (the shot scenes use window.__shotReady).
  window.__game = world;
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
