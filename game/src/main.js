// Boot dan satu loop RIMBA: input dibaca tiap frame, dunia maju dalam
// langkah tetap 1/60 detik, dan renderer melukis apa yang ada. Game berpindah
// antar layar: judul, main, jeda, dan selesai (menang/kalah).
//
// ?seed=N menetapkan pola hutan. ?shot=title|play|night|win (dengan &seed=N)
// menggelar adegan itu, melukisnya dua kali, lalu menandai
// window.__shotReady untuk tangkapan layar.

import { BEST_KEY, PLAYER, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_GATHER, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_TIGER, EVENT_TRAP, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT_AXE, ACTION_CRAFT_FIRE, ACTION_CRAFT_HUT, ACTION_CRAFT_TRAP, ACTION_EAT, ACTION_INTERACT, ACTION_MUTE, ACTION_PAUSE, ACTION_PLACE_TRAP, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
// Backing store tetap 1280x720 (area logis); CSS merentangkannya ke jendela.
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Penyimpanan bisa mati (jendela privat): skor terbaik hanya bertahan kunjungan ini.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let moveTarget = null;
  let ui = { buttons: [] };
  let pendingGameActions = 0;

  // Handle baca-saja untuk play-test otomatis (tidak memengaruhi permainan).
  window.__rimba = {
    get state() { return world.state; },
    get screen() { return screen; },
    get best() { return best; },
  };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    moveTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Bermain. Bertahan 3 hari di hutan Kalimantan.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.over === 'win') audio.win();
    else audio.lose();
    announce(world.state.over === 'win'
      ? `Menang! Skor ${world.state.score}.`
      : `Kalah. Skor ${world.state.score}.`);
  }

  function react(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_TIGER) audio.growl();
    if (events & EVENT_NIGHT) audio.night();
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_TRAP) audio.trap();
    if (events & EVENT_WIN) endGame();
    else if (events & EVENT_OVER) endGame();
  }

  /** Klik di layar: slot Perangkap di inventaris dulu, lalu tombol
   * kerajinan, lalu jalan/kumpul di dunia. */
  function handleClicks(cam) {
    for (const click of input.takeClicks()) {
      audio.unlock();
      let used = false;
      // Klik slot Perangkap di inventaris = pasang perangkap di depan pemain.
      for (const slot of ui.inventorySlots ?? []) {
        if (slot.kind === 'trap' && click.x >= slot.x && click.x <= slot.x + slot.w && click.y >= slot.y && click.y <= slot.y + slot.h) {
          if (screen === SCREEN_PLAY) {
            if (world.state.inventory.trap > 0) {
              world.placeTrap();
              audio.trap();
            } else {
              audio.click();
              announce('Belum punya perangkap. Buat dulu dengan tombol 2 (4 kayu + 1 batu).');
            }
          }
          used = true;
          break;
        }
      }
      if (used) continue;
      for (const b of ui.buttons) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          if (screen === SCREEN_PLAY) {
            const before = world.state.score;
            world.craft(b.kind);
            if (world.state.score !== before) audio.craft();
            else audio.click();
          }
          used = true;
          break;
        }
      }
      if (used) continue;
      if (screen === SCREEN_TITLE) { startGame(); continue; }
      if (screen === SCREEN_OVER) { startGame(); continue; }
      if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Bermain.'); continue; }
      if (screen !== SCREEN_PLAY) continue;
      moveTarget = { x: click.x + cam.x, y: click.y + cam.y };
    }
  }

  function camera() {
    const p = world.state.player;
    return {
      x: Math.min(Math.max(p.x - 640, 0), 2000 - 1280),
      y: Math.min(Math.max(p.y - 360, 0), 1400 - 720),
    };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Bermain.');
    }
    // Hanya aksi permainan (kumpul/makan/kerajinan/pasang perangkap) yang
    // dikembalikan; aksi layar (mulai/jeda/bisu) sudah ditangani di atas.
    return actions & (ACTION_INTERACT | ACTION_EAT | ACTION_CRAFT_AXE | ACTION_CRAFT_TRAP | ACTION_CRAFT_FIRE | ACTION_CRAFT_HUT | ACTION_PLACE_TRAP);
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dx: 0, dy: 0 }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const dir = input.direction();
    let dx = dir.dx;
    let dy = dir.dy;
    if ((dx !== 0 || dy !== 0)) {
      moveTarget = null;
    } else if (moveTarget) {
      const p = world.state.player;
      const d = Math.hypot(moveTarget.x - p.x, moveTarget.y - p.y);
      if (d < 14) moveTarget = null;
      else {
        dx = (moveTarget.x - p.x) / d;
        dy = (moveTarget.y - p.y) / d;
      }
    }
    const inputState = {
      dx, dy,
      interact: Boolean(actions & ACTION_INTERACT),
      eat: Boolean(actions & ACTION_EAT),
      craft: actions & ACTION_CRAFT_AXE ? 'axe'
        : actions & ACTION_CRAFT_TRAP ? 'trap'
        : actions & ACTION_CRAFT_FIRE ? 'fire'
        : actions & ACTION_CRAFT_HUT ? 'hut' : null,
      placeTrap: Boolean(actions & ACTION_PLACE_TRAP),
    };
    // Klik di dekat sumber daya = berjalan ke sana lalu mengumpulkan.
    if (moveTarget && !inputState.interact) {
      const p = world.state.player;
      const d = Math.hypot(moveTarget.x - p.x, moveTarget.y - p.y);
      if (d < PLAYER.gatherRange) {
        inputState.interact = true;
        moveTarget = null;
      }
    }
    const events = world.step(STEP, inputState, false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Aksi sekali-tekan ditahan sampai langkah simulasi pertama frame ini:
    // frame yang tidak menjalankan langkah (delta kecil) tidak boleh
    // menelan tombol yang baru ditekan.
    pendingGameActions |= handleActions();
    handleClicks(camera());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? pendingGameActions : 0);
        if (first) pendingGameActions = 0;
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      pendingGameActions = 0;
    }
    ui = renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('RIMBA — Bertahan di Hutan Kalimantan. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
