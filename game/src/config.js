// RIMBA — Bertahan di Hutan Kalimantan.
// Semua angka tuning dan warna di satu tempat. Dunia 2000x1400 piksel,
// kamera mengikuti pemain; viewport logis 1280x720 yang renderer skala
// ke jendela, jadi tidak ada aturan yang bergantung pada ukuran layar.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2000, height: 1400 };

/** Langkah simulasi tetap, dalam detik: 60 update per detik. */
export const STEP = 1 / 60;

/** Satu hari penuh 60 detik: 40 detik siang, 20 detik malam. Menang di akhir hari ke-3. */
export const DAY = { seconds: 60, daySeconds: 40, nightSeconds: 20, winDay: 3 };

export const PLAYER = {
  radius: 16,
  speed: 215,
  riverSpeed: 120,
  maxHealth: 100,
  maxHunger: 100,
  /** Lapar terkuras 100 -> 0 dalam ~180 detik. */
  hungerDrain: 100 / 180,
  /** Sebutir buah mengembalikan lapar sebanyak ini. */
  fruitFood: 34,
  /** Tanpa api/pondok di malam hari, dingin menggerogoti nyawa per detik. */
  coldDamage: 3,
  /** Lapar habis: nyawa berkurang per detik. */
  starveDamage: 2,
  gatherRange: 78,
};

export const TREE = { count: 64, hitsHands: 4, hitsAxe: 2, woodPerHit: 1, woodOnFell: 2 };
export const BUSH = { count: 15, fruitMax: 3, regrowSeconds: 22 };
export const ROCK = { count: 20, hits: 3, stonePerHit: 1, stoneOnBreak: 1 };

/** Sungai: pita horizontal yang melambatkan langkah. */
export const RIVER = { y: 1030, height: 110 };

/** Resep kerajinan: [kayu, batu] yang dibutuhkan. */
export const RECIPES = {
  axe: { name: 'Kapak', key: '1', wood: 3, stone: 2, score: 25 },
  trap: { name: 'Perangkap', key: '2', wood: 4, stone: 1, score: 25 },
  fire: { name: 'Api Unggun', key: '3', wood: 5, stone: 3, score: 25 },
  hut: { name: 'Pondok', key: '4', wood: 10, stone: 2, score: 25 },
};

export const FIRE = { lightRadius: 230, safeRadius: 200, buildRange: 0 };
export const HUT = { radius: 92, regen: 2.5 };
export const TRAP = { radius: 56, score: 50 };

export const TIGER = {
  radius: 20,
  speed: 148,
  damage: 18,
  attackCooldown: 2,
  knockback: 260,
  /** Seberapa dekat harimau berani mendekat ke api yang menyala. */
  fireKeepOut: 225,
  /** Jumlah harimau per malam = nomor hari, dibatasi ini. */
  maxPerNight: 2,
};

export const SCORE = {
  gather: 5,
  fellTree: 10,
  breakRock: 8,
  craft: 25,
  trapCatch: 50,
  daySurvived: 100,
  star2: 500,
  star3: 900,
};

export const PALETTE = {
  groundA: '#3d6b2f',
  groundB: '#33592a',
  groundDry: '#4a6b33',
  river: '#2e6f8e',
  riverDeep: '#245a75',
  riverSpark: '#7fc4dd',
  canopy: '#1e4d24',
  canopyLight: '#2f6b32',
  canopyDark: '#163d1c',
  trunk: '#5a3d24',
  bush: '#2a5d2e',
  fruit: '#e5484d',
  rock: '#8a8f96',
  rockDark: '#6b7076',
  sand: '#c9b078',
  playerShirt: '#c96a2b',
  playerSkin: '#d9a06b',
  playerHat: '#7a5a28',
  playerPants: '#3a4a6b',
  tiger: '#d97b29',
  tigerStripe: '#2b1c10',
  tigerBelly: '#f2d8a7',
  fireCore: '#ffd23e',
  fireMid: '#ff7a1a',
  fireOuter: '#e5484d',
  hutWood: '#7a5230',
  hutRoof: '#4a7a3a',
  panel: 'rgba(12, 20, 12, 0.82)',
  panelBorder: '#8a6d3b',
  text: '#f2ead8',
  muted: '#c9bd9a',
  danger: '#ff5a4d',
  gold: '#ffd23e',
  night: 'rgba(6, 10, 38, 0.62)',
  daySky: '#9fd4e8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Di mana skor terbaik disimpan antar kunjungan (browser ini saja). */
export const BEST_KEY = 'rimba-kalimantan.best';
