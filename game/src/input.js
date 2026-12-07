// input.js — one job: turn keyboard and mouse into game input. Arrows or
// WASD move, X passes, Z or Space shoots, Shift sprints (and drains
// stamina), and the mouse passes to a clicked teammate or shoots at a
// clicked spot in the goal. Edge-triggered actions are consumed once.

/** A fresh input state. */
export function createInput() {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    pass: false,
    through: false,
    shoot: false,
    shootY: null,
    passTarget: null,
    keys: new Set(),
    click: null, // {x, y} in canvas pixels, consumed by the game loop
  };
}

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Recompute the move vector from the keys currently held down. */
function recomputeMove(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const v = MOVE_KEYS[code];
    if (v) { x += v[0]; y += v[1]; }
  }
  input.moveX = x;
  input.moveY = y;
}

/** Attach keyboard and mouse listeners to the canvas. Returns a detach fn. */
export function attachInput(canvas, input, onKey) {
  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = true;
    if (e.code === 'KeyX') { input.pass = true; input.through = false; }
    if (e.code === 'KeyC') { input.pass = true; input.through = true; }
    if (e.code === 'KeyZ' || e.code === 'Space') input.shoot = true;
    recomputeMove(input);
    if (onKey) onKey(e.code);
  }
  function onKeyUp(e) {
    input.keys.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = false;
    recomputeMove(input);
  }
  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.click = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousedown', onMouseDown);
  };
}

/** Clear one-shot actions after the game loop has consumed them. */
export function consumeActions(input) {
  input.pass = false;
  input.shoot = false;
  input.shootY = null;
  input.passTarget = null;
  input.click = null;
}
