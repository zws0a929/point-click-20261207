// Keyboard and pointer input. Pointer moves report logical playfield coordinates (the
// renderer owns the scale), clicks are delivered the same way, and one-shot key presses
// (advance, pause, help, restart, mute, cycle, inventory slots) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost and never
// counted twice. Hover is reported on every move so the cursor can answer at once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HELP = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;
export const ACTION_CYCLE = 32;
export const ACTION_DESELECT = 64;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const HELP = new Set(['KeyH']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const CYCLE = new Set(['Tab']);
const DESELECT = new Set(['Escape']);
const SLOTS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);

/**
 * `hooks` is { toLogical(clientX, clientY), onMove(x, y), onClick(x, y), onRightClick(x, y) }.
 * The renderer supplies toLogical; the game supplies the rest.
 */
export function createInput(canvas, hooks) {
  let actions = 0;
  let slotPressed = 0;

  function logicalFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return hooks.toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (HELP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HELP;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CYCLE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CYCLE;
    } else if (SLOTS.has(event.code)) {
      if (!event.repeat) slotPressed = Number(event.code.slice(-1));
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held here needs it.
  window.addEventListener('blur', () => {
    actions = 0;
    slotPressed = 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = logicalFromEvent(event);
    hooks.onMove(point.x, point.y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = logicalFromEvent(event);
    if (event.button === 2) hooks.onRightClick(point.x, point.y);
    else hooks.onClick(point.x, point.y);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerleave', () => hooks.onMove(-1, -1));

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The inventory slot key (1-4) pressed since the last call, or 0. */
    takeSlot() {
      const taken = slotPressed;
      slotPressed = 0;
      return taken;
    },
  };
}
