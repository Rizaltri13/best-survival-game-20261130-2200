# RIMBA — Bertahan di Hutan Kalimantan

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Rizaltri13/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Rizaltri13/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Game survival 2D untuk kompetisi [make.fun — Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) (best-survival-game-20261130-2200).

Tersesat di rimba Kalimantan. Kumpulkan kayu, batu, dan buah hutan; buat kapak, perangkap, api unggun, dan pondok; dan bertahanlah 3 hari hingga tim penyelamat tiba — karena saat malam turun, harimau keluar berburu.

## Cara main

Buka `game/index.html` di desktop Chrome (atau `node serve.ts` lalu buka http://localhost:8080).

- **WASD / panah / klik** — berjalan (klik sumber daya untuk mendekat lalu mengumpulkan)
- **E** — mengumpulkan kayu / batu / buah di dekatmu
- **F** — makan buah (mengisi lapar)
- **1–4** — membuat Kapak, Perangkap, Api Unggun, Pondok (atau klik tombolnya)
- **T** — memasang perangkap di depanmu (bila punya perangkap; atau klik slot Perangkap di inventaris)
- **P** — jeda, **M** — bisu, **R** — main lagi, **Enter** — mulai

## Aturan

- Satu hari 60 detik: 40 detik siang, 20 detik malam. Menang bila bertahan sampai akhir hari ke-3.
- **Lapar** terkuras terus; makan buah untuk mengisinya. Lapar habis menggerogoti nyawa.
- **Malam dingin**: tanpa api unggun atau pondok, nyawa berkurang. Api juga mengusir harimau.
- **Harimau** muncul tiap malam dan mengintaimu. Lari, berlindung di dekat api, atau pasang perangkap di jalannya — buat perangkap dengan tombol 2, lalu pasang dengan **T** atau klik slot Perangkap di inventaris; harimau yang menginjaknya kabur (+50).
- **Pondok** memulihkan nyawa saat kau berlindung di dalamnya pada malam hari.
- Skor: mengumpulkan +5, menumbangkan pohon +10, membuat kerajinan +25, mengusir harimau +50, bertahan sehari +100. Bintang 2 di 500, bintang 3 di 900.

## Entri make.fun

- `main.ts` (Node 22) di root menyerahkan entri: menyalin `game/`, me-render `screenshots/` langsung dari kode game lewat headless Chromium, dan menulis `dossier.json` dengan `vendor/makefun-game.ts`:
  - `MAKEFUN_OUTPUT_DIR=out node main.ts`
- `game/` — game statis (HTML + ES modules, tanpa jaringan, tanpa aset luar)
- `screenshots/` — 4 tangkapan layar asli dari kode game: judul, siang (mengumpulkan), malam (harimau di dekat api), dan layar menang
- `shots.json` — adegan di balik tiap tangkapan layar (`?shot=title|play|night|win&seed=1`)

Dibangun sebagai entri orisinal untuk make.fun — ide, seni, bunyi, dan nama milik sendiri.
