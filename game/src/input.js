// Keyboard and pointer input. Held keys give radial thrust and tangential boost; one-shot
// presses (start, restart, pause, mute) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The pointer steers too:
// holding the mouse button thrusts the skiff toward the pointer's orbit.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const INWARD = new Set(['ArrowDown', 'KeyS']);
const OUTWARD = new Set(['ArrowUp', 'KeyW']);
const BOOST_LEFT = new Set(['ArrowLeft', 'KeyA']);
const BOOST_RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let inward = false;
  let outward = false;
  let boostLeft = false;
  let boostRight = false;
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (INWARD.has(event.code)) inward = true;
    else if (OUTWARD.has(event.code)) outward = true;
    else if (BOOST_LEFT.has(event.code)) boostLeft = true;
    else if (BOOST_RIGHT.has(event.code)) boostRight = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (INWARD.has(event.code)) inward = false;
    else if (OUTWARD.has(event.code)) outward = false;
    else if (BOOST_LEFT.has(event.code)) boostLeft = false;
    else if (BOOST_RIGHT.has(event.code)) boostRight = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    inward = false;
    outward = false;
    boostLeft = false;
    boostRight = false;
    pointer = null;
  });
  target.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (pointer !== null) pointer = { x: event.clientX, y: event.clientY };
  });
  target.addEventListener('pointerup', () => {
    pointer = null;
  });

  return {
    /** -1 for inward thrust, 1 for outward thrust, 0 for neither or both. */
    radial() {
      return (outward ? 1 : 0) - (inward ? 1 : 0);
    },
    /** -1 to slow the orbit, 1 to speed it, 0 for neither or both. */
    tangential() {
      return (boostRight ? 1 : 0) - (boostLeft ? 1 : 0);
    },
    /** The pointer's position in CSS pixels, or null when the pointer is not held. */
    pointerPosition() {
      return pointer;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
