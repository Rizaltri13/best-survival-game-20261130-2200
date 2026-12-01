// Adegan tangkapan layar di balik ?shot=title|play|night|win. Tiap adegan
// memainkan aturan sungguhan dari dunia baru, dikemudikan autopilot
// sederhana (mendekati sumber daya, membuat kapak dan api, berlindung di
// dekat api saat malam), jadi framenya adalah seperti apa permainan singkat
// yang sebenarnya dan seed yang sama selalu memberi frame yang sama.

import { DAY, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 22;
const NIGHT_LIMIT_SECONDS = 120;
const WIN_LIMIT_SECONDS = 420;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Target kumpul terdekat menurut kebutuhan inventaris saat ini. Bila `near`
 * diberikan, hanya target dalam radius itu dari titik tersebut (dipakai adegan
 * siang supaya pemain tetap di dekat apinya dan api terlihat di frame). */
function nearestTarget(state, near) {
  const p = state.player;
  const inv = state.inventory;
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, kind, ok) => {
    if (!ok) return;
    if (near && dist(x, y, near.x, near.y) > near.radius) return;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = { x, y, kind }; }
  };
  for (const t of state.trees) consider(t.x, t.y, 'tree', !t.felled);
  for (const b of state.bushes) consider(b.x, b.y, 'bush', b.fruit > 0 && inv.fruit < 5);
  for (const r of state.rocks) consider(r.x, r.y, 'rock', !r.depleted && inv.stone < 8);
  return best;
}

/**
 * Kebijakan autopilot untuk satu langkah: mengembalikan input yang sama
 * bentuknya dengan yang diberikan pemain sungguhan. `stayNearFire` menahan
 * pemain di dekat apinya (untuk adegan siang).
 */
function autopilot(state, world, stayNearFire) {
  const p = state.player;
  const inv = state.inventory;
  const night = world.isNight();
  const idle = { dx: 0, dy: 0, interact: false, eat: false, craft: null, placeTrap: false };
  const near = stayNearFire && state.fires.length > 0
    ? { x: state.fires[0].x, y: state.fires[0].y, radius: 380 }
    : null;

  if (state.hunger < 55 && inv.fruit > 0) return { ...idle, eat: true };

  if (night) {
    // Malam: ke api dulu. Tanpa api, buat satu bila bahannya cukup.
    if (state.fires.length === 0) {
      if (world.canCraft('fire')) return { ...idle, craft: 'fire' };
      const target = nearestTarget(state, near);
      if (target) return moveTo(state, target);
      return idle;
    }
    const fire = state.fires[0];
    const dFire = dist(p.x, p.y, fire.x, fire.y);
    if (dFire > 110) return moveTo(state, { x: fire.x, y: fire.y });
    // Harimau dekat dan ada perangkap: pasang di jalannya.
    const tiger = state.tigers[0];
    if (tiger && inv.trap > 0 && dist(tiger.x, tiger.y, p.x, p.y) < 320) {
      return { ...idle, placeTrap: true };
    }
    // Sambil menunggu, petik buah di dekat api bila ada.
    const target = nearestTarget(state, near);
    if (target && dist(target.x, target.y, fire.x, fire.y) < 160) return moveTo(state, target);
    return idle;
  }

  // Siang: kapak dulu, lalu api sebelum malam, lalu kumpulkan.
  if (inv.axe === 0 && world.canCraft('axe')) return { ...idle, craft: 'axe' };
  if (inv.trap === 0 && world.canCraft('trap') && inv.wood >= 9) return { ...idle, craft: 'trap' };
  if (state.fires.length === 0 && state.timeInDay > 18 && world.canCraft('fire')) {
    return { ...idle, craft: 'fire' };
  }
  const target = nearestTarget(state, near);
  if (target) return moveTo(state, target);
  return idle;
}

/** Jalan ke `target`; kumpulkan bila sudah dalam jangkauan. */
function moveTo(state, target) {
  const p = state.player;
  const d = dist(p.x, p.y, target.x, target.y);
  if (d < PLAYER.gatherRange - 12) return { dx: 0, dy: 0, interact: true, eat: false, craft: null, placeTrap: false };
  return { dx: (target.x - p.x) / d, dy: (target.y - p.y) / d, interact: false, eat: false, craft: null, placeTrap: false };
}

/**
 * Atur `world` ke adegan bernama (title, play, night, win) dan kembalikan
 * layar yang digambar di atasnya serta skor terbaik yang ditampilkan.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'win') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { dx: 0, dy: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (state.over) break;
      world.step(STEP, autopilot(state, world, true), false);
    }
    // Final menebang: arahkan pemain ke pohon hidup terdekat, lalu tebang
    // sampai satu tebasan mendarat (chopAnim > 0 + floater "+1 kayu"
    // terbaru), lalu berhenti seketika supaya ayunan kapak, partikel daun,
    // dan floaternya membeku di frame jepretan. Batas 8 detik supaya adegan
    // tetap siang (jam game 30 + 8 < 40); bila tidak ketemu, pakai frame
    // terakhir apa adanya.
    let chopTree = null;
    let chopD = Infinity;
    for (const t of state.trees) {
      if (t.felled) continue;
      const d = dist(state.player.x, state.player.y, t.x, t.y);
      if (d < chopD) { chopD = d; chopTree = t; }
    }
    if (chopTree) {
      for (let i = 0; i < 8 / STEP; i += 1) {
        if (state.over) break;
        world.step(STEP, moveTo(state, { x: chopTree.x, y: chopTree.y }), false);
        const lastFloater = state.floaters[state.floaters.length - 1];
        if (state.player.chopAnim > 0 && lastFloater && lastFloater.text.includes('kayu')) break;
      }
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'night') {
    for (let i = 0; i < NIGHT_LIMIT_SECONDS / STEP; i += 1) {
      if (state.over) break;
      world.step(STEP, autopilot(state, world), false);
      const night = world.isNight();
      const tiger = state.tigers[0];
      if (night && tiger && state.fires.length > 0 && dist(tiger.x, tiger.y, state.player.x, state.player.y) < 300) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  for (let i = 0; i < WIN_LIMIT_SECONDS / STEP; i += 1) {
    if (state.over) break;
    world.step(STEP, autopilot(state, world), false);
  }
  return { screen: SCREEN_OVER, best: state.score };
}
