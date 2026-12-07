# Rudi Cell 3D — Game Simulasi Konter HP & Servis (TikTok Live-ready)

Game simulasi 3D mengelola kios "Rudi Cell" di koridor mal: jual HP baru & bekas,
terima servis, kulakan stok, dan ambil keputusan jual-beli HP bekas bersama
penonton LIVE lewat vote `!terima` / `!tolak`. Dibuat dengan HTML + JavaScript
(Three.js r128) + Tailwind CSS — tanpa framework game, tanpa build step wajib
(CSS Tailwind sudah di-prebuild ke `css/tailwind.css`).

## Menjalankan
- Buka `index.html` lewat GitHub Pages (HTTPS) atau hosting statis lain.
- **Mode simulasi (tanpa server):** tombol "Stok & LIVE" memunculkan tombol
  simulasi chat (`!terima`/`!tolak`/`!promo`/`!buka`/`!istirahat`) dan gift
  (Kopi / Sultan / Tes Jual Bekas) — tiruan interaksi penonton TikTok.
- **Integrasi TikTok Live sungguhan** butuh backend terpisah (lihat "Roadmap").

## Struktur proyek
```
index.html              markup + HUD + panel pause transaksi
css/tailwind.css        Tailwind statis (hasil build — lihat "Rebuild Tailwind")
css/style.css           CSS kustom (font, layout viewport, animasi popup)
js/audio.js             efek suara (WebAudio)
js/state.js             state global, katalog, save/load localStorage
js/scene3d.js           scene Three.js (mall, kios, karakter, kamera, material cache)
js/visitors.js          logika visitor berjalan + spawn VIP / trade-in
js/transactions.js      transaksi jual bekas (vote) & servis (pause)
js/rudi.js              gerak & aktivitas Rudi, restock, boost energy
js/ui.js                sinkronisasi HUD, toast, live feed, binding tombol
js/main.js              game loop, FPS meter, visibility/context-lost handling
data/catalog.json       daftar HP, aksesori, servis, kondisi bekas
tailwind.config.js      config Tailwind (untuk rebuild CSS)
tailwind.input.css      sumber @tailwind directives (untuk rebuild CSS)
```

## Optimasi tablet (sudah diterapkan)
Tujuan: kurangi panas & baterai saat live 2–3 jam di tablet.

- **Shadow map** 1024 → 512; type `PCFSoftShadowMap` → `PCFShadowMap` (lebih ringan).
- **Visitor tidak `castShadow`** — hanya Rudi. Ini pengurangan beban shadow terbesar
  karena visitor banyak & terus bergerak (shadow map digambar ulang tiap frame).
- **Material & geometri karakter di-cache** — sebelumnya setiap visitor membuat
  material/geometri baru (puluhan duplikat); sekarang ~14 material + 7 geometri total.
- **Pixel ratio dicapai 1.5** (sebelumnya 2); **antialias dimatikan** pada layar
  high-DPR (sudah halus secara alami).
- **`MAX_VISITORS = 24`** — cegah lag mendadak saat tap penonton membanjiri koridor.
- **`requestAnimationFrame` dijeda saat tab hidden**; auto-save pada
  `visibilitychange` & `pagehide` (progress tidak hilang saat streamer ganti app).
- **Handler `webglcontextlost`** — tablet tidak blank permanen saat ganti app berat.
- **Tailwind CDN (~3MB JIT di-browser) diganti CSS statis** hasil build.
- **FPS meter** (tombol 📊 di HUD) untuk cek performa langsung di tablet tanpa
  sambungkan ke laptop. Hijau ≥50, kuning ≥30, merah <30.

## Fitur gameplay
- **Kamera zoom ke tangan/HP saat transaksi pause.** Saat ada pelanggan jual HP
  bekas atau transaksi servis (titip/ambil), kamera otomatis smooth-zoom ke titik
  hand-off visitor — jadi saat game pause terasa fokus ke aksi, bukan "dunia beku".
  Saat transaksi selesai, kamera kembali ke preset sebelumnya.
- **Kecepatan waktu (Lambat / Normal / Cepat).** Tombol di HUD atas. Lambat 0.5×,
  Normal 1×, Cepat 2× — mengatur clock mal, timer promo, gerak visitor & Rudi.
  Kamera & FPS tetap real-time. Saat pause transaksi world dibekukan, jadi kecepatan
  waktu tak berdampak. Pilihan tersimpan di localStorage.
- **Servis manual via tombol "Meja Servis ▶".** Rudi tidak lagi auto-jalan ke meja
  servis. Setiap tekan tombol Meja Servis = kerjakan 1 job antrean servis (kamera
  sekalian zoom ke meja servis, Rudi mainkan animasi kerja). 5 antrean = tekan 5×.
  Kalau tidak ada antrean, muncul toast "Tidak ada antrean".
- **Kulakan via aplikasi belanja + kurir.** Kulakan bukan lagi sekadar tombol
  instan. Tekan "🛒 Kulakan" (di drawer Stok & LIVE atau footer) → buka aplikasi
  belanja di HP (modal TokoCell Grosir) → pilih HP/aksesori/sparepart, tambah ke
  keranjang, lihat total → **Bayar** (saldo kas dipotong). Lalu **kurir berangkat**
  (visitor bawa kotak coklat) berjalan ke etalase, sampai → inventaris bertambah
  sesuai pesanan + popup "📦 +X HP +Y Aks +Z Part". Kalau etalase penuh, tombol
  HP/Aksesoris disabled. Pesanan tersimpan: kalau halaman di-refresh saat kurir
  masih jalan, kurir di-spawn ulang otomatis dan kiriman tetap sampai.
- **Panel Inventaris** di drawer menampilkan stok real-time: Etalase HP & Aksesoris
  (X/16), Sparepart Servis, HP Bekas, plus badge **"Hampir Habis"** (amber) / **"Habis"**
  (rose) untuk stok menipis, dan status **"🛵 Kurir dalam perjalanan"** saat ada
  pesanan dalam transit. Bisa jadi reminder kapan harus kulakan lagi.
- **Layout TikTok LIVE 9:16 dengan area game 16:9.** Tombol "9:16/Penuh" di HUD.
  Mode 9:16: area game 3D jadi 16:9 landscape di tengah, **latar hitam** di atas/bawah
  untuk menu (HUD & footer) — boundary game vs menu jelas terlihat untuk streaming.
  Renderer 3D auto-resize via ResizeObserver (sebelumnya cuma di-size sekali, jadi
  toggle 9:16/rotate layar bikin distorsi).
- **Popup nota di atas menu.** Popup "+Rp … Laku HP" dll. (floating-layer) sebelumnya
  z-20 (terjebak di bawah HUD/footer z-30). Sekarang z-40 — muncul di atas menu &
  panel, di bawah modal. Jadi penonton LIVE baca hasil jualan dengan jelas.
- **Upgrade / Ekspansi Kios.** Tombol "⬆️ Upgrade" di drawer → modal 4 upgrade
  permanen (tersimpan): **Perluas Etalase** (+4 slot/max, maxStock 16→32), **Asisten
  Servis** (auto-selesai 1 job servis tiap 15/10/6 dtk tanpa Rudi), **Daya Tarik Kios**
  (+8% pelanggan berhenti beli & +3% VIP per level), **Kurir Kilat** (kurir 1.5× cepat).
  Beli pakai saldo kas; efek langsung aktif & bertahan saat reload.

## Rebuild Tailwind (jika mengubah class di HTML/JS)
Tidak bisa di tablet — gunakan laptop/PC dengan Node.js:
```
npm install -g tailwindcss@3        # sekali saja
npx tailwindcss -i ./tailwind.input.css -o ./css/tailwind.css --minify
```
`tailwind.config.js` & `tailwind.input.css` sudah disertakan di root repo.

## Deploy via gitUploader (dari tablet)
1. Siapkan ZIP berisi **seluruh isi folder ini** (atau pakai zip yang sudah
   disediakan). Folder pembungkus tidak masalah — gitUploader bisa membuangnya.
2. Buka `gitUploader.html`, isi token GitHub, pilih repo & branch (mis. `main`).
3. Drop ZIP ke kotak unggah. Set **"Naik 1 tingkat"** (buang folder pembungkus)
   supaya file langsung ke root repo. Tulis pesan commit, lalu **Commit**.
4. Buka `https://NAMA-GITHUB-KAMU.github.io/gamesi/` di tablet.

## Roadmap (belum dikerjakan)
- **Backend Node.js kecil + WebSocket** untuk event TikTok Live sungguhan
  (tap / like / comment / gift). Pakai library `tiktok-live-connector` (npm).
  Deploy di Railway / Render / Fly.io — GitHub Pages tidak bisa jalankan backend.
- Ganti tombol simulasi (`sim-chat-btn` / `sim-gift-btn`) dengan handler WebSocket
  yang memanggil fungsi yang sama (`castTradeInVote`, `spawnVipCustomer`,
  `spawnTradeInCustomer`, `boostEnergy`, dst.) — jembatan sudah siap.

## Catatan
- `js/game.js` (versi lama single-file 1034 baris) **sudah dihapus** — file yatim
  yang tidak di-load `index.html` dan hanya membebani repo.
- Data permainan (kas, stok, servis, babak) tersimpan di `localStorage` perangkat.
- Token GitHub di gitUploader hanya disimpan di browser perangkatmu (localStorage),
  tidak pernah dikirim ke server pihak ketiga.
