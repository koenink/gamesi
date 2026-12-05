# Pak RT Live Simulator (APK via GitHub Actions)

Game simulasi manajemen 1 RT dengan nuansa ala *Warung*, dirancang khusus untuk **Live TikTok (9:16)** dengan integrasi otomatis **Chat Voting (`1` / `2` / `3`)**, **Keyword Chat**, dan **Like Meter ("Semangat Warga")**.

## Cara Unggah & Build APK
1. Unggah file `.zip` ini menggunakan **GitHub Uploader** (biarkan opsi *Ekstrak isi .zip otomatis* aktif).
2. Jika ZIP memiliki 1 folder pembungkus, pilih **Naik 1 tingkat (buang 1 folder pembungkus)** agar `package.json` dan `.github/` berada di root repo.
3. Commit ke GitHub.
4. Buka tab **Actions** pada repo GitHub Anda, tunggu proses **Build Android APK** selesai, lalu unduh `pak-rt-live-sim-debug-apk`.

## Integrasi Live TikTok (WebSocket / Bridge)
Game mendukung koneksi WebSocket lokal maupun jaringan (misalnya dari TikTok Live Connector / bridge di Termux atau perangkat lain) melalui panel **Live Bridge** di kanan atas layar.

Format JSON event yang diterima via WebSocket:
- Komentar / Voting:
  `{"type": "chat", "user": "warga01", "comment": "1"}`
- Like:
  `{"type": "like", "user": "warga01", "count": 15}`

Tersedia juga tombol **Simulasi Live (Test Chat & Like)** langsung di layar untuk pengujian tanpa koneksi live.
