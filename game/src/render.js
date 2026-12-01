// Semua gambar RIMBA: hutan Kalimantan, sungai, pemain, harimau, api,
// pondok, HUD (nyawa, lapar, hari, inventaris, kerajinan), dan layar
// judul/jeda/menang/kalah. Canvas 2D saja, tanpa aset, tanpa jaringan.
// Viewport logis 1280x720; kamera mengikuti pemain.

import { DAY, FIRE, FONT, HUT, PALETTE, PLAYER, RECIPES, RIVER, SCORE, TIGER, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** Hash posisi -> [0,1) yang stabil, untuk corak tanah dan bentuk batu. */
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * frac), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = VIEW.width;
  nightCanvas.height = VIEW.height;
  const nctx = nightCanvas.getContext('2d');
  let lastButtons = [];
  let lastInventorySlots = [];
  let lastEatButton = null;

  function camera(state) {
    const p = state.player;
    const x = Math.min(Math.max(p.x - VIEW.width / 2, 0), WORLD.width - VIEW.width);
    const y = Math.min(Math.max(p.y - VIEW.height / 2, 0), WORLD.height - VIEW.height);
    return { x, y };
  }

  function drawGround(cam, elapsed) {
    ctx.fillStyle = PALETTE.groundA;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const tile = 170;
    const x0 = Math.floor(cam.x / tile) * tile;
    const y0 = Math.floor(cam.y / tile) * tile;
    for (let ty = y0; ty < cam.y + VIEW.height + tile; ty += tile) {
      for (let tx = x0; tx < cam.x + VIEW.width + tile; tx += tile) {
        const h = hash2(tx, ty);
        if (h < 0.45) {
          ctx.fillStyle = h < 0.22 ? PALETTE.groundB : PALETTE.groundDry;
          ctx.beginPath();
          ctx.ellipse(tx - cam.x + tile * (0.25 + h), ty - cam.y + tile * (0.3 + hash2(ty, tx) * 0.4), 70 + h * 60, 46 + h * 36, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Rumpun rumput.
        for (let g = 0; g < 3; g += 1) {
          const gx = tx + hash2(tx + g * 31, ty) * tile;
          const gy = ty + hash2(tx, ty + g * 47) * tile;
          if (gy > RIVER.y - 20 && gy < RIVER.y + RIVER.height + 20) continue;
          ctx.strokeStyle = 'rgba(20, 60, 22, 0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gx - cam.x, gy - cam.y);
          ctx.lineTo(gx - cam.x - 3, gy - cam.y - 9);
          ctx.moveTo(gx - cam.x + 4, gy - cam.y);
          ctx.lineTo(gx - cam.x + 5, gy - cam.y - 10);
          ctx.stroke();
        }
        // Bunga hutan kecil.
        for (let f = 0; f < 2; f += 1) {
          const fx = tx + hash2(tx + f * 53, ty + 11) * tile;
          const fy = ty + hash2(tx + 7, ty + f * 29) * tile;
          if (fy > RIVER.y - 20 && fy < RIVER.y + RIVER.height + 20) continue;
          ctx.fillStyle = hash2(fx, fy) < 0.5 ? '#e8b4d0' : '#f2d06b';
          ctx.beginPath();
          ctx.arc(fx - cam.x, fy - cam.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Sungai.
    const ry = RIVER.y - cam.y;
    ctx.fillStyle = PALETTE.riverDeep;
    ctx.fillRect(0, ry, VIEW.width, RIVER.height);
    ctx.fillStyle = PALETTE.river;
    ctx.fillRect(0, ry + 12, VIEW.width, RIVER.height - 24);
    ctx.strokeStyle = PALETTE.riverSpark;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 14; i += 1) {
      const sx = ((hash2(i, 7) * VIEW.width + elapsed * (18 + i * 3)) % (VIEW.width + 120)) - 60;
      const sy = ry + 18 + hash2(i, 13) * (RIVER.height - 36);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 26 + hash2(i, 3) * 20, sy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, ry - 6, VIEW.width, 6);
    ctx.fillRect(0, ry + RIVER.height, VIEW.width, 6);
  }

  function drawTreeTrunk(ctx2, t, cam) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -80 || x > VIEW.width + 80 || y < -120 || y > VIEW.height + 80) return;
    if (t.felled) {
      ctx2.fillStyle = '#6b4a2c';
      ctx2.beginPath();
      ctx2.ellipse(x, y, 16 * t.size, 7 * t.size, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = '#a8814f';
      ctx2.beginPath();
      ctx2.ellipse(x, y, 11 * t.size, 5 * t.size, 0, 0, Math.PI * 2);
      ctx2.fill();
      return;
    }
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 4, 20 * t.size, 7 * t.size, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.trunk;
    ctx2.fillRect(x - 5 * t.size, y - 34 * t.size, 10 * t.size, 38 * t.size);
  }

  // Kanopi digambar belakangan (di atas pemain): dedaunan menggantung di
  // atas kepala, jadi pemain yang menebang dari sisi utara tetap terlihat.
  function drawTreeCanopy(ctx2, t, cam, elapsed) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (t.felled) return;
    if (x < -80 || x > VIEW.width + 80 || y < -120 || y > VIEW.height + 80) return;
    const sway = Math.sin(elapsed * 0.9 + t.sway) * 3;
    const shake = t.shake > 0 ? Math.sin(elapsed * 42) * t.shake * 14 : 0;
    const cx = x + sway + shake;
    ctx2.fillStyle = PALETTE.canopyDark;
    ctx2.beginPath();
    ctx2.arc(cx - 16 * t.size, y - 44 * t.size, 24 * t.size, 0, Math.PI * 2);
    ctx2.arc(cx + 16 * t.size, y - 44 * t.size, 24 * t.size, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.canopy;
    ctx2.beginPath();
    ctx2.arc(cx, y - 58 * t.size, 30 * t.size, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.canopyLight;
    ctx2.beginPath();
    ctx2.arc(cx - 8 * t.size, y - 66 * t.size, 16 * t.size, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawBush(ctx2, b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx2.fillStyle = 'rgba(0,0,0,0.22)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 8, 26 * b.size, 8 * b.size, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.bush;
    ctx2.beginPath();
    ctx2.arc(x - 12 * b.size, y - 4, 15 * b.size, 0, Math.PI * 2);
    ctx2.arc(x + 12 * b.size, y - 4, 15 * b.size, 0, Math.PI * 2);
    ctx2.arc(x, y - 12, 17 * b.size, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fruit;
    for (let i = 0; i < b.fruit; i += 1) {
      const ang = -0.5 - i * 0.7;
      ctx2.beginPath();
      ctx2.arc(x + Math.cos(ang) * 16 * b.size, y - 10 + Math.sin(ang) * 10 * b.size, 4.5, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawRock(ctx2, r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    if (r.depleted) {
      ctx2.fillStyle = PALETTE.rockDark;
      ctx2.beginPath();
      ctx2.ellipse(x, y, 14 * r.size, 6 * r.size, 0, 0, Math.PI * 2);
      ctx2.fill();
      return;
    }
    ctx2.fillStyle = 'rgba(0,0,0,0.22)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 6, 22 * r.size, 7 * r.size, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.rock;
    ctx2.beginPath();
    ctx2.moveTo(x - 20 * r.size, y + 6);
    ctx2.lineTo(x - 12 * r.size, y - 14 * r.size);
    ctx2.lineTo(x + 8 * r.size, y - 18 * r.size);
    ctx2.lineTo(x + 20 * r.size, y + 4);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.rockDark;
    ctx2.beginPath();
    ctx2.moveTo(x + 8 * r.size, y - 18 * r.size);
    ctx2.lineTo(x + 20 * r.size, y + 4);
    ctx2.lineTo(x - 2 * r.size, y + 6);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawFire(ctx2, f, cam, elapsed) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -260 || x > VIEW.width + 260 || y < -260 || y > VIEW.height + 260) return;
    const glow = ctx2.createRadialGradient(x, y - 10, 10, x, y - 10, 150);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx2.fillStyle = glow;
    ctx2.fillRect(x - 150, y - 160, 300, 300);
    ctx2.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx2.beginPath();
      ctx2.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.strokeStyle = '#4a2f18';
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(x - 14, y + 2);
    ctx2.lineTo(x + 14, y - 4);
    ctx2.moveTo(x + 14, y + 2);
    ctx2.lineTo(x - 14, y - 4);
    ctx2.stroke();
    const flick = Math.sin(elapsed * 11 + f.born) * 0.5 + Math.sin(elapsed * 23) * 0.5;
    const h = 34 + flick * 5;
    ctx2.fillStyle = PALETTE.fireOuter;
    ctx2.beginPath();
    ctx2.moveTo(x - 13, y);
    ctx2.quadraticCurveTo(x - 16, y - h * 0.7, x, y - h);
    ctx2.quadraticCurveTo(x + 16, y - h * 0.7, x + 13, y);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fireMid;
    ctx2.beginPath();
    ctx2.moveTo(x - 8, y);
    ctx2.quadraticCurveTo(x - 10, y - h * 0.5, x, y - h * 0.68);
    ctx2.quadraticCurveTo(x + 10, y - h * 0.5, x + 8, y);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = PALETTE.fireCore;
    ctx2.beginPath();
    ctx2.moveTo(x - 4.5, y);
    ctx2.quadraticCurveTo(x - 5, y - h * 0.32, x, y - h * 0.42);
    ctx2.quadraticCurveTo(x + 5, y - h * 0.32, x + 4.5, y);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawHut(ctx2, h, cam) {
    const x = h.x - cam.x;
    const y = h.y - cam.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 26, 52, 12, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.hutWood;
    ctx2.fillRect(x - 40, y - 28, 80, 54);
    ctx2.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx2.lineWidth = 2;
    for (let i = 1; i < 4; i += 1) {
      ctx2.beginPath();
      ctx2.moveTo(x - 40, y - 28 + i * 13);
      ctx2.lineTo(x + 40, y - 28 + i * 13);
      ctx2.stroke();
    }
    ctx2.fillStyle = PALETTE.hutRoof;
    ctx2.beginPath();
    ctx2.moveTo(x - 52, y - 26);
    ctx2.lineTo(x, y - 66);
    ctx2.lineTo(x + 52, y - 26);
    ctx2.closePath();
    ctx2.fill();
    ctx2.strokeStyle = '#2c4d22';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(x - 26, y - 46);
    ctx2.lineTo(x + 26, y - 46);
    ctx2.stroke();
    ctx2.fillStyle = '#1c1208';
    ctx2.fillRect(x - 11, y - 2, 22, 28);
    ctx2.fillStyle = '#ffd23e';
    ctx2.font = 'bold 13px ' + FONT;
    ctx2.textAlign = 'center';
    ctx2.fillText('PONDOK', x, y - 72);
  }

  function drawTrap(ctx2, t, cam) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    ctx2.strokeStyle = '#8a6d3b';
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.arc(x, y, 13, 0, Math.PI * 2);
    ctx2.stroke();
    ctx2.strokeStyle = '#c9b078';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(x - 13, y);
    ctx2.lineTo(x + 13, y);
    ctx2.moveTo(x, y - 13);
    ctx2.lineTo(x, y + 13);
    ctx2.stroke();
    ctx2.fillStyle = '#e8d9a8';
    ctx2.font = 'bold 11px ' + FONT;
    ctx2.textAlign = 'center';
    ctx2.fillText('PERANGKAP', x, y - 20);
  }

  function drawTiger(ctx2, t, cam, elapsed, night, player) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -90 || x > VIEW.width + 90 || y < -90 || y > VIEW.height + 90) return;
    const d = Math.hypot(t.x - player.x, t.y - player.y);
    const facing = t.x < player.x ? 1 : -1;
    const bob = Math.sin(t.stepPhase) * 3;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 12, 30, 8, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Ekor.
    ctx2.strokeStyle = PALETTE.tiger;
    ctx2.lineWidth = 6;
    ctx2.beginPath();
    ctx2.moveTo(x - facing * 26, y - 2 + bob * 0.4);
    ctx2.quadraticCurveTo(x - facing * 44, y - 12 + Math.sin(elapsed * 5) * 6, x - facing * 38, y - 24 + Math.sin(elapsed * 5) * 6);
    ctx2.stroke();
    // Badan + belang.
    ctx2.fillStyle = PALETTE.tiger;
    ctx2.beginPath();
    ctx2.ellipse(x, y + bob * 0.3, 30, 15, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = PALETTE.tigerStripe;
    ctx2.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx2.beginPath();
      ctx2.moveTo(x + i * 10, y - 12 + bob * 0.3);
      ctx2.lineTo(x + i * 10 - 3, y + 2 + bob * 0.3);
      ctx2.stroke();
    }
    // Kepala + telinga.
    const hx = x + facing * 30;
    ctx2.fillStyle = PALETTE.tiger;
    ctx2.beginPath();
    ctx2.arc(hx - 5 * facing, y - 8 + bob * 0.3, 5, 0, Math.PI * 2);
    ctx2.arc(hx + 5 * facing, y - 8 + bob * 0.3, 5, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.arc(hx, y - 2 + bob * 0.3, 14, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.tigerBelly;
    ctx2.beginPath();
    ctx2.arc(hx + facing * 6, y + 4 + bob * 0.3, 7, 0, Math.PI * 2);
    ctx2.fill();
    // Mata: menyala di malam hari.
    ctx2.fillStyle = night ? '#ffe94d' : '#1c1208';
    ctx2.beginPath();
    ctx2.arc(hx + facing * 4, y - 5 + bob * 0.3, 2.6, 0, Math.PI * 2);
    ctx2.arc(hx + facing * 10, y - 5 + bob * 0.3, 2.6, 0, Math.PI * 2);
    ctx2.fill();
    // Tanda seru saat mengintai dekat.
    if (night && d < 420) {
      const pulse = 0.7 + Math.sin(elapsed * 6) * 0.3;
      ctx2.globalAlpha = pulse;
      ctx2.fillStyle = '#ff3b30';
      ctx2.beginPath();
      ctx2.arc(x, y - 44, 13, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = '#fff';
      ctx2.font = 'bold 18px ' + FONT;
      ctx2.textAlign = 'center';
      ctx2.textBaseline = 'middle';
      ctx2.fillText('!', x, y - 43);
      ctx2.globalAlpha = 1;
      ctx2.textBaseline = 'alphabetic';
    }
    ctx2.fillStyle = '#fff';
    ctx2.font = 'bold 12px ' + FONT;
    ctx2.textAlign = 'center';
    ctx2.fillText('HARIMAU', x, y - 62);
  }

  function drawPlayer(ctx2, state, cam, elapsed) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const stepSwing = p.moving ? Math.sin(elapsed * 12) * 5 : 0;
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 14, 16, 5, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Kaki.
    ctx2.fillStyle = PALETTE.playerPants;
    ctx2.fillRect(x - 8, y + 2 + stepSwing * 0.4, 6, 12);
    ctx2.fillRect(x + 2, y + 2 - stepSwing * 0.4, 6, 12);
    // Badan + ransel.
    ctx2.fillStyle = '#5a3d24';
    ctx2.fillRect(x - 12 * p.facing - (p.facing < 0 ? 8 : 0), y - 8, 8, 14);
    ctx2.fillStyle = PALETTE.playerShirt;
    roundRect(ctx2, x - 11, y - 12, 22, 18, 6);
    ctx2.fill();
    // Lengan + kapak saat menebang.
    ctx2.strokeStyle = PALETTE.playerSkin;
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    if (p.chopAnim > 0) {
      const swing = Math.sin((0.3 - p.chopAnim) / 0.3 * Math.PI) * 26;
      ctx2.moveTo(x + p.facing * 8, y - 6);
      ctx2.lineTo(x + p.facing * 20, y - 14 - swing);
      ctx2.stroke();
      if (state.inventory.axe > 0) {
        ctx2.strokeStyle = '#8a6d3b';
        ctx2.lineWidth = 3;
        ctx2.beginPath();
        ctx2.moveTo(x + p.facing * 20, y - 14 - swing);
        ctx2.lineTo(x + p.facing * 28, y - 26 - swing);
        ctx2.stroke();
        ctx2.fillStyle = '#cfd4da';
        ctx2.beginPath();
        ctx2.arc(x + p.facing * 30, y - 28 - swing, 6, 0, Math.PI * 2);
        ctx2.fill();
      }
    } else {
      ctx2.moveTo(x + p.facing * 8, y - 6);
      ctx2.lineTo(x + p.facing * 14, y + 4 + stepSwing * 0.5);
      ctx2.stroke();
    }
    // Kepala + topi rimba.
    ctx2.fillStyle = PALETTE.playerSkin;
    ctx2.beginPath();
    ctx2.arc(x, y - 20, 10, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = PALETTE.playerHat;
    ctx2.beginPath();
    ctx2.ellipse(x, y - 26, 14, 4.5, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.arc(x, y - 28, 8, Math.PI, 0);
    ctx2.fill();
    // Nama pemain.
    ctx2.fillStyle = '#fff';
    ctx2.font = 'bold 12px ' + FONT;
    ctx2.textAlign = 'center';
    ctx2.fillText('RIMBAWAN', x, y - 38);
    if (p.hurtFlash > 0) {
      ctx2.globalAlpha = Math.min(0.6, p.hurtFlash);
      ctx2.fillStyle = '#ff3b30';
      ctx2.beginPath();
      ctx2.arc(x, y - 6, 24, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.globalAlpha = 1;
    }
  }

  function drawParticles(ctx2, state, cam) {
    for (const pt of state.particles) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      if (pt.kind === 'leaf') ctx2.fillStyle = 'rgba(90, 160, 70, 0.9)';
      else if (pt.kind === 'ember') ctx2.fillStyle = 'rgba(255, 150, 40, 0.95)';
      else ctx2.fillStyle = 'rgba(200, 200, 200, 0.35)';
      ctx2.beginPath();
      ctx2.arc(x, y, pt.size * Math.max(0.2, pt.ttl), 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawFloaters(ctx2, state, cam) {
    ctx2.font = 'bold 15px ' + FONT;
    ctx2.textAlign = 'center';
    for (const f of state.floaters) {
      ctx2.globalAlpha = Math.min(1, f.ttl / 0.6);
      ctx2.fillStyle = f.color;
      ctx2.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx2.lineWidth = 3;
      ctx2.strokeText(f.text, f.x - cam.x, f.y - cam.y);
      ctx2.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx2.globalAlpha = 1;
  }

  function drawNight(state, cam) {
    const night = state.timeInDay >= DAY.daySeconds;
    if (!night) return;
    const t = (state.timeInDay - DAY.daySeconds) / DAY.nightSeconds;
    const alpha = 0.45 + Math.min(0.25, t * 0.5);
    nctx.clearRect(0, 0, VIEW.width, VIEW.height);
    nctx.fillStyle = `rgba(5, 9, 34, ${alpha})`;
    nctx.fillRect(0, 0, VIEW.width, VIEW.height);
    nctx.globalCompositeOperation = 'destination-out';
    const p = state.player;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    let g = nctx.createRadialGradient(px, py, 30, px, py, 190);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(px - 190, py - 190, 380, 380);
    for (const f of state.fires) {
      const fx = f.x - cam.x;
      const fy = f.y - cam.y;
      g = nctx.createRadialGradient(fx, fy, 20, fx, fy, FIRE.lightRadius);
      g.addColorStop(0, 'rgba(0,0,0,0.98)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.fillRect(fx - FIRE.lightRadius, fy - FIRE.lightRadius, FIRE.lightRadius * 2, FIRE.lightRadius * 2);
    }
    nctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0);
  }

  // ---- Ikon kecil untuk inventaris (digambar, bukan emoji) ----
  function drawIcon(kind, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 24, s / 24);
    if (kind === 'wood') {
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.arc(6, 12, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.arc(6, 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2c';
      ctx.fillRect(12, 8, 10, 8);
    } else if (kind === 'stone') {
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.moveTo(4, 18);
      ctx.lineTo(8, 6);
      ctx.lineTo(17, 5);
      ctx.lineTo(21, 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b7076';
      ctx.beginPath();
      ctx.moveTo(17, 5);
      ctx.lineTo(21, 17);
      ctx.lineTo(12, 18);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'fruit') {
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(12, 14, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a5d2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 7);
      ctx.quadraticCurveTo(14, 2, 18, 3);
      ctx.stroke();
    } else if (kind === 'axe') {
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(7, 20);
      ctx.lineTo(16, 6);
      ctx.stroke();
      ctx.fillStyle = '#cfd4da';
      ctx.beginPath();
      ctx.arc(18, 6, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'trap') {
      ctx.strokeStyle = '#c9b078';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(12, 12, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, 12);
      ctx.lineTo(20, 12);
      ctx.moveTo(12, 4);
      ctx.lineTo(12, 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(state, screen, best) {
    const inv = state.inventory;
    // Panel nyawa + lapar.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 14, 12, 296, 84, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 14, 12, 296, 84, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('NYAWA', 28, 36);
    bar(ctx, 96, 22, 196, 16, state.health / PLAYER.maxHealth, state.health > 30 ? '#e5484d' : '#ff2d20', 'rgba(255,255,255,0.14)');
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText(`${Math.ceil(state.health)}`, 298, 36);
    ctx.fillStyle = '#ffb347';
    ctx.fillText('LAPAR', 28, 68);
    bar(ctx, 96, 54, 196, 16, state.hunger / PLAYER.maxHunger, '#ff9f1c', 'rgba(255,255,255,0.14)');
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${Math.ceil(state.hunger)}`, 298, 68);

    // Panel hari + jam.
    const night = state.timeInDay >= DAY.daySeconds;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 470, 12, 340, 62, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(ctx, 470, 12, 340, 62, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = night ? '#bcd0ff' : PALETTE.gold;
    ctx.fillText(`HARI ${Math.min(state.day, DAY.winDay)}  •  ${night ? 'MALAM' : 'SIANG'}`, 640, 38);
    // Busur matahari/bulan.
    const frac = state.timeInDay / DAY.seconds;
    const ax = 500 + frac * 280;
    const ay = 66 - Math.sin(frac * Math.PI) * 22;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(500, 66);
    ctx.quadraticCurveTo(640, 30, 780, 66);
    ctx.stroke();
    ctx.fillStyle = night ? '#dfe8ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, Math.PI * 2);
    ctx.fill();
    if (night) {
      ctx.fillStyle = '#5a6a9a';
      ctx.beginPath();
      ctx.arc(ax + 4, ay - 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Panel skor.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 970, 12, 296, 62, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(ctx, 970, 12, 296, 62, 10);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`SKOR ${state.score}`, 1252, 38);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`TERBAIK ${Math.max(best, state.score)}`, 1252, 60);

    // Tujuan.
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = 'rgba(242, 234, 216, 0.92)';
    ctx.fillText('Bertahan 3 hari — kumpulkan kayu & buah, bangun api sebelum malam!', 640, 96);

    // Peringatan harimau.
    if (night && state.tigers.length > 0) {
      const d = Math.min(...state.tigers.map((t) => Math.hypot(t.x - state.player.x, t.y - state.player.y)));
      if (d < 460) {
        const pulse = 0.75 + Math.sin(state.elapsed * 6) * 0.25;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#a31621';
        roundRect(ctx, 490, 106, 300, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px ' + FONT;
        ctx.fillText('!  HARIMAU MENDEKAT  !', 640, 127);
        ctx.globalAlpha = 1;
      }
    }

    // Toast.
    let ty = 150;
    ctx.font = 'bold 15px ' + FONT;
    for (const t of state.toasts) {
      ctx.globalAlpha = Math.min(1, t.ttl);
      ctx.fillStyle = 'rgba(12, 20, 12, 0.85)';
      const w = ctx.measureText(t.text).width + 28;
      roundRect(ctx, 640 - w / 2, ty, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(t.text, 640, ty + 20);
      ty += 36;
    }
    ctx.globalAlpha = 1;

    // Inventaris bawah-kiri.
    const slots = [
      ['wood', 'KAYU', inv.wood],
      ['stone', 'BATU', inv.stone],
      ['fruit', 'BUAH', inv.fruit],
      ['axe', 'KAPAK', inv.axe],
      ['trap', 'PERANGKAP', inv.trap],
    ];
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 14, 636, 330, 70, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    roundRect(ctx, 14, 636, 330, 70, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('INVENTARIS', 26, 654);
    lastInventorySlots = [];
    slots.forEach(([kind, label, count], i) => {
      const sx = 26 + i * 64;
      lastInventorySlots.push({ kind, x: sx, y: 658, w: 62, h: 48 });
      drawIcon(kind, sx + 8, 664, 26);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 15px ' + FONT;
      ctx.fillText(String(count), sx + 36, 684);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '9px ' + FONT;
      ctx.fillText(label, sx + 2, 700);
    });

    // Tombol kerajinan bawah-kanan.
    const defs = [
      ['axe', '1', 'Kapak'],
      ['trap', '2', 'Perangkap'],
      ['fire', '3', 'Api Unggun'],
      ['hut', '4', 'Pondok'],
    ];
    lastButtons = [];
    defs.forEach(([kind, key, name], i) => {
      const r = RECIPES[kind];
      const afford = state.inventory.wood >= r.wood && state.inventory.stone >= r.stone && !(kind === 'axe' && state.inventory.axe > 0);
      const bx = 862 + i * 102;
      const by = 636;
      ctx.fillStyle = afford ? 'rgba(60, 90, 40, 0.92)' : 'rgba(30, 30, 26, 0.88)';
      roundRect(ctx, bx, by, 96, 70, 10);
      ctx.fill();
      ctx.strokeStyle = afford ? '#7fae4d' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, bx, by, 96, 70, 10);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = afford ? '#fff' : '#9a9a8a';
      ctx.font = 'bold 13px ' + FONT;
      ctx.fillText(`${name} [${key}]`, bx + 48, by + 22);
      ctx.font = '12px ' + FONT;
      ctx.fillStyle = afford ? '#ffd23e' : '#8a8a7a';
      ctx.fillText(`${r.wood} kayu + ${r.stone} batu`, bx + 48, by + 42);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '10px ' + FONT;
      ctx.fillText(kind === 'axe' ? 'tebang 2x cepat' : kind === 'trap' ? 'pasang [T]' : kind === 'fire' ? 'lawan malam' : 'pulih di malam', bx + 48, by + 60);
      lastButtons.push({ kind, x: bx, y: by, w: 96, h: 70 });
    });

    // Petunjuk bawah-tengah.
    ctx.textAlign = 'center';
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
    ctx.fillText('WASD/klik: jalan   •   E: kumpul   •   F: makan   •   T: perangkap   •   P: jeda   •   M: bisu', 600, 700);
    lastEatButton = { x: 560, y: 676, w: 80, h: 0 };
  }

  function panel(ctx2, x, y, w, h) {
    // Panel tembus pandang: hutan tetap terlihat di baliknya, teks tetap
    // terbaca karena panel gelap + garis tepi emas.
    ctx2.fillStyle = 'rgba(10, 18, 10, 0.82)';
    roundRect(ctx2, x, y, w, h, 16);
    ctx2.fill();
    ctx2.strokeStyle = PALETTE.panelBorder;
    ctx2.lineWidth = 2;
    roundRect(ctx2, x, y, w, h, 16);
    ctx2.stroke();
  }

  function drawStars(n, cx, y) {
    for (let i = 0; i < 3; i += 1) {
      const x = cx + (i - 1) * 52;
      const lit = i < n;
      ctx.fillStyle = lit ? PALETTE.gold : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      for (let k = 0; k < 10; k += 1) {
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        const rad = k % 2 === 0 ? 22 : 9;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTitle(state, best) {
    // Redup tipis saja supaya hutan di balik panel judul tetap terlihat.
    ctx.fillStyle = 'rgba(6, 12, 8, 0.38)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 320, 110, 640, 480);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 72px ' + FONT;
    ctx.fillText('RIMBA', 640, 200);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Bertahan di Hutan Kalimantan', 640, 238);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '16px ' + FONT;
    ctx.fillText('Tersesat di rimba. Kumpulkan kayu, batu, dan buah.', 640, 276);
    ctx.fillText('Bangun api unggun sebelum malam — harimau mengintai.', 640, 300);
    ctx.fillText('Bertahanlah 3 hari hingga tim penyelamat tiba.', 640, 324);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px ' + FONT;
    ctx.fillText('WASD / klik — berjalan      E — mengumpulkan      F — makan buah      P — jeda', 640, 372);
    ctx.fillText('1-4 — membuat kapak, perangkap, api, pondok      T — pasang perangkap', 640, 396);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px ' + FONT;
    const blink = 0.85 + Math.sin(state.elapsed * 4) * 0.15;
    ctx.globalAlpha = blink;
    ctx.fillText('Tekan ENTER atau klik untuk mulai', 640, 452);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px ' + FONT;
      ctx.fillText(`Skor terbaik: ${best}`, 640, 490);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText('Game survival 2D • Tanpa jaringan • Suara sintetis', 640, 540);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 12, 8, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 440, 260, 400, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px ' + FONT;
    ctx.fillText('JEDA', 640, 330);
    ctx.font = '16px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Tekan P atau klik untuk lanjut', 640, 372);
    ctx.fillText('Harimau menunggu di kegelapan…', 640, 398);
  }

  function drawOver(state, best) {
    const win = state.over === 'win';
    // Redup tipis supaya hutan di balik panel akhir tetap terlihat.
    ctx.fillStyle = win ? 'rgba(8, 24, 10, 0.45)' : 'rgba(24, 6, 6, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(ctx, 320, 120, 640, 470);
    ctx.textAlign = 'center';
    if (win) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 44px ' + FONT;
      ctx.fillText('SELAMAT!', 640, 196);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText('Kamu bertahan 3 hari di hutan Kalimantan.', 640, 232);
      ctx.fillText('Tim penyelamat menemukan asap apimu.', 640, 264);
      const stars = state.score >= SCORE.star3 ? 3 : state.score >= SCORE.star2 ? 2 : 1;
      drawStars(stars, 640, 320);
    } else {
      ctx.fillStyle = '#ff6a5e';
      ctx.font = 'bold 40px ' + FONT;
      ctx.fillText('PERJALANAN BERAKHIR', 640, 196);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 20px ' + FONT;
      const cause = state.deathCause === 'tiger' ? 'Harimau menerkammu di kegelapan malam.'
        : state.deathCause === 'cold' ? 'Dingin malam hutan mengalahkanmu.'
        : 'Perut kosong mengalahkanmu di tengah rimba.';
      ctx.fillText(cause, 640, 234);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '16px ' + FONT;
      ctx.fillText('Bangun api unggun sebelum malam, dan jangan lupa makan.', 640, 264);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`SKOR ${state.score}`, 640, 386);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px ' + FONT;
    ctx.fillText(`Hari dicapai: ${Math.min(state.day, DAY.winDay)}  •  Terkumpul: ${state.stats.gathered}  •  Dibuat: ${state.stats.crafted}  •  Harimau diusir: ${state.stats.tigersRepelled}`, 640, 424);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Skor terbaik: ${Math.max(best, state.score)}`, 640, 452);
    const blink = 0.85 + Math.sin(state.elapsed * 4) * 0.15;
    ctx.globalAlpha = blink;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('Tekan R atau klik untuk main lagi', 640, 516);
    ctx.globalAlpha = 1;
  }

  /** Gambar satu frame. Mengembalikan rect tombol kerajinan terakhir. */
  function draw(state, screen, best) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    const cam = camera(state);
    const night = state.timeInDay >= DAY.daySeconds;
    drawGround(cam, state.elapsed);

    // Urutkan semua yang berdiri di tanah menurut sumbu y.
    const drawables = [];
    for (const t of state.trees) drawables.push({ y: t.y, fn: () => drawTreeTrunk(ctx, t, cam) });
    for (const b of state.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam) });
    for (const r of state.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
    for (const h of state.huts) drawables.push({ y: h.y, fn: () => drawHut(ctx, h, cam) });
    for (const tr of state.traps) drawables.push({ y: tr.y, fn: () => drawTrap(ctx, tr, cam) });
    for (const f of state.fires) drawables.push({ y: f.y, fn: () => drawFire(ctx, f, cam, state.elapsed) });
    for (const t of state.tigers) drawables.push({ y: t.y, fn: () => drawTiger(ctx, t, cam, state.elapsed, night, state.player) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state, cam, state.elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    for (const t of [...state.trees].sort((a, b) => a.y - b.y)) drawTreeCanopy(ctx, t, cam, state.elapsed);

    drawParticles(ctx, state, cam);
    drawFloaters(ctx, state, cam);
    drawNight(state, cam);

    // Vignette merah saat terluka.
    if (state.player.hurtFlash > 0) {
      const g = ctx.createRadialGradient(640, 360, 240, 640, 360, 620);
      g.addColorStop(0, 'rgba(255, 40, 30, 0)');
      g.addColorStop(1, `rgba(255, 40, 30, ${Math.min(0.55, state.player.hurtFlash)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    return { buttons: lastButtons, eatButton: lastEatButton, inventorySlots: lastInventorySlots };
  }

  return { draw };
}
