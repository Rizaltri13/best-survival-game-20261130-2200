// Aturan dan state RIMBA, tanpa gambar dan tanpa browser: pemain, hutan,
// sungai, harimau, api, pondok, dan siklus siang-malam. step() maju satu
// langkah tetap dan mengembalikan kejadian sebagai bit flag, supaya pemanggil
// bisa bereaksi (bunyi, pengumuman) tanpa dunia tahu soal layar atau suara.

import {
  BUSH, DAY, FIRE, HUT, PLAYER, RECIPES, RIVER, ROCK, SCORE,
  TIGER, TRAP, TREE, WORLD,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_EAT = 4;
export const EVENT_HURT = 8;
export const EVENT_TIGER = 16;
export const EVENT_NIGHT = 32;
export const EVENT_DAY = 64;
export const EVENT_TRAP = 128;
export const EVENT_WIN = 256;
export const EVENT_OVER = 512;
export const EVENT_FIRE = 1024;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random) {
  const state = {
    player: { x: WORLD.width / 2, y: WORLD.height / 2, facing: 1, moving: false, hurtFlash: 0, chopAnim: 0, chopCooldown: 0 },
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    score: 0,
    day: 1,
    timeInDay: 8,
    elapsed: 0,
    over: null,
    best: 0,
    inventory: { wood: 0, stone: 0, fruit: 0, axe: 0, trap: 0 },
    trees: [],
    bushes: [],
    rocks: [],
    tigers: [],
    fires: [],
    huts: [],
    traps: [],
    particles: [],
    floaters: [],
    toasts: [],
    stats: { gathered: 0, crafted: 0, tigersRepelled: 0, daysSurvived: 0 },
    nightSpawned: false,
    lastToast: '',
  };

  function scatter(count, margin, avoidRiver) {
    const points = [];
    let guard = 0;
    while (points.length < count && guard < count * 40) {
      guard += 1;
      const x = margin + random() * (WORLD.width - margin * 2);
      const y = margin + random() * (WORLD.height - margin * 2);
      if (avoidRiver && y > RIVER.y - 90 && y < RIVER.y + RIVER.height + 90) continue;
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 120) continue;
      let ok = true;
      for (const p of points) if (dist(x, y, p.x, p.y) < 70) { ok = false; break; }
      if (ok) points.push({ x, y });
    }
    return points;
  }

  function reset() {
    const p = state.player;
    p.x = WORLD.width / 2;
    p.y = WORLD.height / 2 - 120;
    p.facing = 1;
    p.moving = false;
    p.hurtFlash = 0;
    p.chopAnim = 0;
    p.chopCooldown = 0;
    state.health = PLAYER.maxHealth;
    state.hunger = PLAYER.maxHunger;
    state.score = 0;
    state.day = 1;
    state.timeInDay = 8;
    state.elapsed = 0;
    state.over = null;
    state.deathCause = null;
    state.inventory = { wood: 0, stone: 0, fruit: 0, axe: 0, trap: 0 };
    state.tigers = [];
    state.fires = [];
    state.huts = [];
    state.traps = [];
    state.particles = [];
    state.floaters = [];
    state.toasts = [];
    state.stats = { gathered: 0, crafted: 0, tigersRepelled: 0, daysSurvived: 0 };
    state.nightSpawned = false;
    state.lastToast = '';

    state.trees = scatter(TREE.count, 60, true).map((pt) => ({
      x: pt.x, y: pt.y, hits: TREE.hitsHands, felled: false,
      sway: random() * TAU, size: 0.85 + random() * 0.4, shake: 0,
    }));
    state.bushes = scatter(BUSH.count, 60, true).map((pt) => ({
      x: pt.x, y: pt.y, fruit: BUSH.fruitMax, regrow: 0, size: 0.9 + random() * 0.3,
    }));
    state.rocks = scatter(ROCK.count, 60, true).map((pt) => ({
      x: pt.x, y: pt.y, hits: ROCK.hits, depleted: false, size: 0.8 + random() * 0.5,
    }));
  }

  function toast(text) {
    if (state.lastToast === text && state.toasts.length > 0) return;
    state.lastToast = text;
    state.toasts.push({ text, ttl: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x: x + (random() - 0.5) * 36, y, text, color: color ?? '#ffd23e', ttl: 1.4 });
  }

  function isNight() {
    return state.timeInDay >= DAY.daySeconds;
  }

  function nearFire(x, y) {
    for (const f of state.fires) if (dist(x, y, f.x, f.y) < FIRE.safeRadius) return f;
    return null;
  }

  function inHut(x, y) {
    for (const h of state.huts) if (dist(x, y, h.x, h.y) < HUT.radius) return h;
    return null;
  }

  function inRiver(x, y) {
    return y > RIVER.y && y < RIVER.y + RIVER.height;
  }

  function collide(x, y) {
    for (const t of state.trees) {
      if (t.felled) continue;
      const d = dist(x, y, t.x, t.y);
      if (d < 16 + PLAYER.radius && d > 0.001) {
        const push = (16 + PLAYER.radius - d) / d;
        x += (x - t.x) * push;
        y += (y - t.y) * push;
      }
    }
    for (const r of state.rocks) {
      if (r.depleted) continue;
      const d = dist(x, y, r.x, r.y);
      if (d < 20 + PLAYER.radius && d > 0.001) {
        const push = (20 + PLAYER.radius - d) / d;
        x += (x - r.x) * push;
        y += (y - r.y) * push;
      }
    }
    return { x: clamp(x, 30, WORLD.width - 30), y: clamp(y, 30, WORLD.height - 30) };
  }

  /** Target kumpul terdekat dalam jangkauan, atau null. */
  function nearestGatherable() {
    const p = state.player;
    let best = null;
    let bestD = PLAYER.gatherRange;
    for (const t of state.trees) {
      if (t.felled) continue;
      const d = dist(p.x, p.y, t.x, t.y);
      if (d < bestD) { bestD = d; best = { kind: 'tree', ref: t }; }
    }
    for (const b of state.bushes) {
      if (b.fruit <= 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = { kind: 'bush', ref: b }; }
    }
    for (const r of state.rocks) {
      if (r.depleted) continue;
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < bestD) { bestD = d; best = { kind: 'rock', ref: r }; }
    }
    return best;
  }

  function gather() {
    const p = state.player;
    if (p.chopCooldown > 0) return 0;
    const target = nearestGatherable();
    if (!target) return 0;
    p.chopCooldown = 0.35;
    p.chopAnim = 0.3;
    const inv = state.inventory;
    if (target.kind === 'tree') {
      const t = target.ref;
      t.shake = 0.4;
      t.hits -= inv.axe > 0 ? 2 : 1;
      inv.wood += TREE.woodPerHit;
      state.score += SCORE.gather;
      state.stats.gathered += 1;
      floater(t.x, t.y - 34, '+1 kayu', '#c9a86a');
      for (let i = 0; i < 5; i += 1) {
        state.particles.push({ kind: 'leaf', x: t.x, y: t.y - 20, vx: (random() - 0.5) * 60, vy: 20 + random() * 40, ttl: 0.8, size: 3 + random() * 3 });
      }
      if (t.hits <= 0) {
        t.felled = true;
        inv.wood += TREE.woodOnFell;
        state.score += SCORE.fellTree;
        floater(t.x, t.y - 52, `+${TREE.woodOnFell} kayu! Pohon tumbang`, '#ffd23e');
      }
      return EVENT_GATHER;
    }
    if (target.kind === 'bush') {
      const b = target.ref;
      b.fruit -= 1;
      b.regrow = BUSH.regrowSeconds;
      inv.fruit += 1;
      state.score += SCORE.gather;
      state.stats.gathered += 1;
      floater(b.x, b.y - 26, '+1 buah hutan', '#ff8a7a');
      return EVENT_GATHER;
    }
    const r = target.ref;
    r.hits -= 1;
    inv.stone += ROCK.stonePerHit;
    state.score += SCORE.gather;
    state.stats.gathered += 1;
    floater(r.x, r.y - 26, '+1 batu', '#cfd4da');
    if (r.hits <= 0) {
      r.depleted = true;
      inv.stone += ROCK.stoneOnBreak;
      state.score += SCORE.breakRock;
      floater(r.x, r.y - 44, `+${ROCK.stoneOnBreak} batu! Batu pecah`, '#ffd23e');
    }
    return EVENT_GATHER;
  }

  function canCraft(kind) {
    const r = RECIPES[kind];
    const inv = state.inventory;
    if (kind === 'axe' && inv.axe > 0) return false;
    return inv.wood >= r.wood && inv.stone >= r.stone;
  }

  function craft(kind) {
    if (!canCraft(kind)) return 0;
    const r = RECIPES[kind];
    const inv = state.inventory;
    const p = state.player;
    inv.wood -= r.wood;
    inv.stone -= r.stone;
    state.score += r.score;
    state.stats.crafted += 1;
    if (kind === 'axe') {
      inv.axe = 1;
      toast('Kapak dibuat! Menebang jadi 2x lebih cepat.');
      floater(p.x, p.y - 30, 'Kapak dibuat!', '#ffd23e');
      return EVENT_CRAFT;
    }
    if (kind === 'trap') {
      inv.trap += 1;
      toast('Perangkap dibuat! Pasang dengan T atau klik slot Perangkap di inventaris.');
      return EVENT_CRAFT;
    }
    if (kind === 'fire') {
      const fx = p.x + p.facing * 44;
      const fy = p.y + 30;
      state.fires.push({ x: clamp(fx, 60, WORLD.width - 60), y: clamp(fy, 60, WORLD.height - 60), born: state.elapsed });
      toast('Api unggun menyala! Harimau takut mendekat, dingin pun kalah.');
      floater(p.x, p.y - 30, 'Api unggun menyala!', '#ff9a3d');
      return EVENT_CRAFT | EVENT_FIRE;
    }
    const hx = p.x + p.facing * 70;
    const hy = p.y + 46;
    state.huts.push({ x: clamp(hx, 90, WORLD.width - 90), y: clamp(hy, 90, WORLD.height - 90) });
    toast('Pondok berdiri! Berlindung di dalamnya saat malam: nyawa pulih.');
    floater(p.x, p.y - 30, 'Pondok berdiri!', '#ffd23e');
    return EVENT_CRAFT;
  }

  function placeTrap() {
    const inv = state.inventory;
    const p = state.player;
    if (inv.trap <= 0) return 0;
    inv.trap -= 1;
    state.traps.push({ x: p.x + p.facing * 40, y: p.y + 26, armed: true });
    toast('Perangkap dipasang. Harimau yang menginjaknya akan kabur!');
    return EVENT_CRAFT;
  }

  function eat() {
    const inv = state.inventory;
    if (inv.fruit <= 0) {
      if (state.hunger < 60) toast('Tidak ada buah. Petik buah dari semak merah!');
      return 0;
    }
    if (state.hunger >= PLAYER.maxHunger) return 0;
    inv.fruit -= 1;
    state.hunger = Math.min(PLAYER.maxHunger, state.hunger + PLAYER.fruitFood);
    floater(state.player.x, state.player.y - 30, `+${PLAYER.fruitFood} lapar terisi`, '#ff8a7a');
    return EVENT_EAT;
  }

  function spawnTiger() {
    const p = state.player;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const edge = Math.floor(random() * 4);
      if (edge === 0) { x = random() * WORLD.width; y = 60; }
      else if (edge === 1) { x = random() * WORLD.width; y = WORLD.height - 60; }
      else if (edge === 2) { x = 60; y = random() * WORLD.height; }
      else { x = WORLD.width - 60; y = random() * WORLD.height; }
      if (dist(x, y, p.x, p.y) > 520) break;
    }
    state.tigers.push({ x, y, state: 'stalk', attackCd: 0, fleeT: 0, growlCd: 0, stepPhase: random() * TAU });
  }

  function hurtPlayer(amount, fromX, fromY) {
    const p = state.player;
    state.health -= amount;
    p.hurtFlash = 0.5;
    const d = dist(p.x, p.y, fromX, fromY) || 1;
    const nx = (p.x - fromX) / d;
    const ny = (p.y - fromY) / d;
    const moved = collide(p.x + nx * TIGER.knockback * 0.16, p.y + ny * TIGER.knockback * 0.16);
    p.x = moved.x;
    p.y = moved.y;
    floater(p.x, p.y - 34, `-${amount} HP!`, '#ff5a4d');
    if (state.health <= 0) {
      state.health = 0;
      state.over = 'lose';
      state.deathCause = 'tiger';
      return EVENT_HURT | EVENT_OVER;
    }
    return EVENT_HURT;
  }

  /**
   * Satu langkah tetap. `input` = { dx, dy, interact, eat, craft, placeTrap }.
   * `harmless` = latar judul: dunia bergerak tapi tidak ada lapar, dingin,
   * atau harimau, dan tidak ada skor.
   */
  function step(dt, input, harmless) {
    let events = 0;
    const p = state.player;
    state.elapsed += dt;
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    if (p.chopAnim > 0) p.chopAnim = Math.max(0, p.chopAnim - dt);
    if (p.chopCooldown > 0) p.chopCooldown = Math.max(0, p.chopCooldown - dt);

    // Gerakan pemain.
    const len = Math.hypot(input.dx, input.dy);
    if (len > 0.01) {
      const nx = input.dx / len;
      const ny = input.dy / len;
      const inWater = inRiver(p.x, p.y);
      const speed = inWater ? PLAYER.riverSpeed : PLAYER.speed;
      const moved = collide(p.x + nx * speed * dt, p.y + ny * speed * dt);
      p.x = moved.x;
      p.y = moved.y;
      p.facing = nx < -0.2 ? -1 : nx > 0.2 ? 1 : p.facing;
      p.moving = true;
    } else {
      p.moving = false;
    }

    // Partikel & floater & toast menua.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.ttl -= dt;
      if (pt.ttl <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 26 * dt;
      f.ttl -= dt;
      if (f.ttl <= 0) state.floaters.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].ttl -= dt;
      if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
    }
    for (const t of state.trees) if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);

    if (harmless) return events;

    // Siklus siang-malam.
    const wasNight = isNight();
    state.timeInDay += dt;
    if (state.timeInDay >= DAY.seconds) {
      state.timeInDay -= DAY.seconds;
      state.day += 1;
      state.nightSpawned = false;
      state.stats.daysSurvived += 1;
      state.score += SCORE.daySurvived;
      if (state.day > DAY.winDay) {
        state.over = 'win';
        return events | EVENT_WIN;
      }
      events |= EVENT_DAY;
      toast(`Hari ke-${state.day} dimulai. Bertahanlah!`);
      for (const t of state.tigers) t.state = 'flee';
    }
    const night = isNight();
    if (night && !wasNight) {
      events |= EVENT_NIGHT;
      if (!state.nightSpawned) {
        state.nightSpawned = true;
        const count = Math.min(state.day, TIGER.maxPerNight);
        for (let i = 0; i < count; i += 1) spawnTiger();
        events |= EVENT_TIGER;
        toast('Malam tiba… Suara harimau terdengar dari kegelapan!');
      }
    }

    // Lapar, dingin, dan kelaparan.
    state.hunger = Math.max(0, state.hunger - PLAYER.hungerDrain * dt);
    if (state.hunger <= 0) {
      state.health -= PLAYER.starveDamage * dt;
      if (state.health <= 0) {
        state.health = 0;
        state.over = 'lose';
        state.deathCause = 'lapar';
        return events | EVENT_OVER;
      }
    }
    if (night) {
      const fire = nearFire(p.x, p.y);
      const hut = inHut(p.x, p.y);
      if (!fire && !hut) {
        state.health -= PLAYER.coldDamage * dt;
        if (state.health <= 0) {
          state.health = 0;
          state.over = 'lose';
          state.deathCause = 'dingin';
          return events | EVENT_OVER;
        }
      } else if (hut) {
        state.health = Math.min(PLAYER.maxHealth, state.health + HUT.regen * dt);
      }
    }

    // Aksi pemain.
    if (input.interact) events |= gather();
    if (input.eat) events |= eat();
    if (input.craft) events |= craft(input.craft);
    if (input.placeTrap) events |= placeTrap();

    // Semak berbuah lagi.
    for (const b of state.bushes) {
      if (b.fruit < BUSH.fruitMax) {
        b.regrow -= dt;
        if (b.regrow <= 0) {
          b.fruit += 1;
          b.regrow = BUSH.regrowSeconds;
        }
      }
    }

    // Harimau: mengintai, menyerang, atau kabur.
    for (let i = state.tigers.length - 1; i >= 0; i -= 1) {
      const t = state.tigers[i];
      t.stepPhase += dt * 6;
      if (t.attackCd > 0) t.attackCd -= dt;
      if (t.growlCd > 0) t.growlCd -= dt;
      if (t.state === 'flee') {
        t.fleeT += dt;
        const d = dist(t.x, t.y, p.x, p.y) || 1;
        t.x += ((t.x - p.x) / d) * TIGER.speed * 1.3 * dt;
        t.y += ((t.y - p.y) / d) * TIGER.speed * 1.3 * dt;
        if (t.fleeT > 2.5 || t.x < 0 || t.y < 0 || t.x > WORLD.width || t.y > WORLD.height) {
          state.tigers.splice(i, 1);
        }
        continue;
      }
      const d = dist(t.x, t.y, p.x, p.y);
      const fire = nearFire(p.x, p.y);
      if (fire && d < TIGER.fireKeepOut) {
        // Api mengusirnya: ia berputar di luar jangkauan cahaya.
        const ang = Math.atan2(t.y - p.y, t.x - p.x) + dt * 0.9;
        const want = TIGER.fireKeepOut + 18;
        t.x = p.x + Math.cos(ang) * want;
        t.y = p.y + Math.sin(ang) * want;
      } else {
        const nx = (p.x - t.x) / (d || 1);
        const ny = (p.y - t.y) / (d || 1);
        t.x += nx * TIGER.speed * dt;
        t.y += ny * TIGER.speed * dt;
      }
      // Perangkap: harimau menginjaknya.
      for (let j = state.traps.length - 1; j >= 0; j -= 1) {
        const trap = state.traps[j];
        if (trap.armed && dist(t.x, t.y, trap.x, trap.y) < TRAP.radius) {
          trap.armed = false;
          state.traps.splice(j, 1);
          t.state = 'flee';
          t.fleeT = 0;
          state.score += TRAP.score;
          state.stats.tigersRepelled += 1;
          events |= EVENT_TRAP;
          toast('Harimau kena perangkap — ia kabur ke dalam hutan!');
          floater(t.x, t.y - 30, `+${TRAP.score} Harimau kabur!`, '#ffd23e');
          break;
        }
      }
      if (t.state === 'stalk' && d < PLAYER.radius + TIGER.radius + 8 && t.attackCd <= 0 && !fire) {
        t.attackCd = TIGER.attackCooldown;
        events |= hurtPlayer(TIGER.damage, t.x, t.y);
        if (state.over) return events;
      }
    }

    // Api: bara dan asap.
    if (state.elapsed % 0.12 < dt) {
      for (const f of state.fires) {
        state.particles.push({ kind: 'ember', x: f.x + (random() - 0.5) * 22, y: f.y - 6, vx: (random() - 0.5) * 12, vy: -34 - random() * 26, ttl: 0.7 + random() * 0.5, size: 2 + random() * 2.5 });
        if (random() < 0.5) state.particles.push({ kind: 'smoke', x: f.x + (random() - 0.5) * 10, y: f.y - 26, vx: (random() - 0.5) * 8, vy: -22 - random() * 10, ttl: 1.6, size: 5 + random() * 4 });
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, isNight, nearFire, inHut, inRiver, canCraft, gather, craft, eat, placeTrap, toast };
}
