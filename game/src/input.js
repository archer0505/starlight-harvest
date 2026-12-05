// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (scan, land, pause, confirm) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Pointer
// clicks are reported with canvas coordinates for the caller to interpret:
// clicking a planet sets a course, clicking a button presses it.
import { ACT_LAND, ACT_SCAN } from './world.js';

export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_ROUTE_DIRECT = 16;
export const ACTION_ROUTE_SLINGSHOT = 32;
export const ACTION_ROUTE_CANCEL = 64;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SCAN_KEYS = new Set(['Space']);
const LAND_KEYS = new Set(['KeyE']);
const CONFIRM_KEYS = new Set(['Enter']);
const PAUSE_KEYS = new Set(['KeyP']);
const ROUTE_DIRECT_KEYS = new Set(['Digit1', 'Numpad1']);
const ROUTE_SLINGSHOT_KEYS = new Set(['Digit2', 'Numpad2']);
const ROUTE_CANCEL_KEYS = new Set(['Escape']);

export function createInput(target) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      keys.add(event.code);
    } else if (SCAN_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACT_SCAN;
    } else if (LAND_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACT_LAND;
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (ROUTE_DIRECT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ROUTE_DIRECT;
    } else if (ROUTE_SLINGSHOT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ROUTE_SLINGSHOT;
    } else if (ROUTE_CANCEL_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ROUTE_CANCEL;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => keys.clear());
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  });

  function thrustVector() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      if (UP.has(code)) y -= 1;
      else if (DOWN.has(code)) y += 1;
      else if (LEFT.has(code)) x -= 1;
      else if (RIGHT.has(code)) x += 1;
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  return {
    thrustVector,
    /** The one-shot presses since the last call, as ACTION_* / ACT_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click in logical 1280x720 coordinates, or null; consumed on read. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
