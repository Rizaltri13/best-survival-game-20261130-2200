// Keyboard dan mouse: WASD/panah bergerak, E mengumpulkan, F makan buah,
// 1-4 membuat kerajinan, T memasang perangkap (bila punya), klik slot
// Perangkap di inventaris juga memasang, klik untuk berjalan ke titik itu
// atau memakai stasiun, Enter memulai, P jeda, M bisu, R mengulang.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_INTERACT = 16;
export const ACTION_EAT = 32;
export const ACTION_CRAFT_AXE = 64;
export const ACTION_CRAFT_TRAP = 128;
export const ACTION_CRAFT_FIRE = 256;
export const ACTION_CRAFT_HUT = 512;
export const ACTION_PLACE_TRAP = 1024;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  e: ACTION_INTERACT,
  E: ACTION_INTERACT,
  f: ACTION_EAT,
  F: ACTION_EAT,
  1: ACTION_CRAFT_AXE,
  2: ACTION_CRAFT_TRAP,
  3: ACTION_CRAFT_FIRE,
  4: ACTION_CRAFT_HUT,
  t: ACTION_PLACE_TRAP,
  T: ACTION_PLACE_TRAP,
};

const KEY_DIRECTIONS = {
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let clicks = [];
  const mouse = { x: 0, y: 0, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  function onKeyDown(event) {
    const key = event.key;
    if (KEY_DIRECTIONS[key]) {
      held.add(key);
      event.preventDefault();
      return;
    }
    if (KEY_ACTIONS[key] !== undefined) {
      queued |= KEY_ACTIONS[key];
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.key);
  }

  function onMouseMove(event) {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    clicks.push(p);
    event.preventDefault();
  }

  function onMouseLeave() {
    mouse.inside = false;
  }

  // Keyboard di window (bukan kanvas saja) supaya Enter/WASD langsung jalan
  // tanpa harus klik kanvas dulu; mouse tetap di kanvas.
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.setAttribute('tabindex', '0');

  /** Arah gerak dari tombol yang ditahan, dinormalisasi. */
  function direction() {
    let dx = 0;
    let dy = 0;
    for (const key of held) {
      const d = KEY_DIRECTIONS[key];
      if (!d) continue;
      dx += d[0];
      dy += d[1];
    }
    const len = Math.hypot(dx, dy);
    if (len < 0.01) return { dx: 0, dy: 0 };
    return { dx: dx / len, dy: dy / len };
  }

  /** Aksi sekali-tekan sejak panggilan terakhir. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /** Klik yang belum diproses, dalam koordinat logis kanvas. */
  function takeClicks() {
    const out = clicks;
    clicks = [];
    return out;
  }

  function hasKeys() {
    return held.size > 0;
  }

  return { direction, takeActions, takeClicks, hasKeys, mouse };
}
