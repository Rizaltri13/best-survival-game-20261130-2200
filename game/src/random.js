// Pengacak deterministik (mulberry32): seed yang sama selalu memberi
// urutan yang sama, jadi dunia, hujan, dan tangkapan layar bisa diulang.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bilangan bulat acak dalam [min, max). */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** Satu dari beberapa pilihan, acak. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
