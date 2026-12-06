# Arena TKA

Game simulasi skor TKA SMP. Satu berkas `index.html`, tanpa server, tanpa akun.
Skor di dalam game adalah perkiraan latihan, bukan skor resmi TKA.

## Cara memasang (dari HP atau laptop, tanpa terminal)

1. Ekstrak zip ini.
2. Di github.com buat repositori baru (Public), mis. `arena-tka`.
3. Klik **Add file > Upload files**, lalu seret **semua isi** folder hasil ekstrak,
   termasuk folder `icons` dan `.github`. Klik **Commit changes** ke cabang `main`.
   - Jika folder `.github` tidak ikut terunggah, pilih **Add file > Create new file**,
     ketik nama `.github/workflows/build.yml`, lalu tempel isi berkas `build.yml`.
4. Buka **Settings > Pages**, di bagian **Source** pilih **GitHub Actions**.
5. Buka tab **Actions**. Jika belum jalan, pilih workflow lalu **Run workflow**.

## Hasilnya

- **Situs / PWA:** `https://NAMA-GITHUB-KAMU.github.io/arena-tka/`
  Buka di Chrome, lalu menu titik tiga > **Instal aplikasi**. Ikon masuk layar utama,
  berjalan tanpa bilah browser dan tetap bisa dibuka tanpa internet.
- **APK Android:** tab **Actions** > buka run terbaru > bagian **Artifacts** > unduh
  `arena-tka-apk` > ekstrak > pasang `app-debug.apk` (izinkan "pasang dari sumber tidak dikenal").

## Mengubah isi

Edit `index.html`, lalu ganti angka `VERSI` di `sw.js` (mis. `arena-tka-v2`) supaya
pengguna lama mendapat pembaruan.

## Catatan

- Data (bintang, poin, lencana) tersimpan di perangkat masing-masing pemain.
- APK ini versi debug untuk dibagikan langsung. Untuk Google Play dibutuhkan APK/AAB
  bertanda tangan rilis dan akun pengembang (biaya sekali bayar).
