let lastTime = performance.now();
let clockAcc = 0;

// --- FPS meter (toggle lewat tombol 📊 di HUD) ---
// OPTIMASI TABLET: membantu streamer melihat dampak optimasi langsung di tablet
// tanpa perlu sambungkan ke laptop/DevTools. Hijau ≥50, kuning ≥30, merah <30.
let fpsFrames = 0;
let fpsAcc = 0;
let fpsVisible = false;

function updateFPS(delta) {
  fpsFrames++;
  fpsAcc += delta;
  if (fpsAcc >= 0.5) {
    const v = Math.round(fpsFrames / fpsAcc);
    fpsFrames = 0;
    fpsAcc = 0;
    const el = document.getElementById('fps-badge');
    if (el) {
      el.textContent = v + ' fps';
      el.style.color = v >= 50 ? '#34d399' : (v >= 30 ? '#fbbf24' : '#f87171');
    }
  }
}

function toggleFPS() {
  fpsVisible = !fpsVisible;
  const el = document.getElementById('fps-badge');
  if (el) el.style.display = fpsVisible ? 'block' : 'none';
}

// OPTIMASI TABLET: saat tab/app tidak terlihat (streamer pindah app, notifikasi
// masuk saat live), hentikan semua update berat — hemat baterai & panas tablet.
// requestAnimationFrame memang di-throttle browser, tapi kita pastikan tidak ada
// pekerjaan logika/render yang jalan saat hidden. Progress juga disimpan otomatis.
let tabHidden = false;
document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
  if (document.hidden) {
    try { saveGame(); } catch (_) {}
  } else {
    // Cegah delta melompat besar saat kembali (visitor bisa "teleport").
    lastTime = performance.now();
  }
});

function animate(now) {
  requestAnimationFrame(animate);

  // Context WebGL hilang (tablet ganti app berat) — diam saja sampai pulih.
  if (window.__webglContextLost) { lastTime = now; return; }

  const delta = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  updateFPS(delta);

  // Saat tab hidden, lewati semua update berat.
  if (tabHidden) return;

  // FITUR: kecepatan waktu (Lambat/Normal/Cepat). timeScale mengalikan delta untuk
  // clock mal, timer promo, gerak visitor & Rudi. Kamera & FPS tetap real-time.
  // Saat pause transaksi world dibekukan, jadi timeScale tak berdampak.
  const paused = isGamePausedForTransaction();
  const ts = gameState.timeScale || 1;
  const sDelta = delta * ts;

  if (!paused) {
    clockAcc += sDelta;
    if (clockAcc >= 1) {
      gameState.mallMinutes += Math.round(2 * ts);
      if (gameState.mallMinutes >= 22 * 60) gameState.mallMinutes = 10 * 60;
      const hh = String(Math.floor(gameState.mallMinutes / 60)).padStart(2, '0');
      const mm = String(gameState.mallMinutes % 60).padStart(2, '0');
      document.getElementById('hud-clock').textContent = `${hh}:${mm} WIB`;
      clockAcc = 0;
    }

    if (gameState.promoTimer > 0) {
      gameState.promoTimer = Math.max(0, gameState.promoTimer - sDelta);
    }
  }

  // FITUR UPGRADE: Asisten Servis — auto-selesai 1 job servis tiap interval
  // (asistenLevel 1/2/3 = 15/10/6 dtk). Mode auto: tak gerakkan Rudi, tak pakai energy.
  if (!paused && gameState.upgrades && gameState.upgrades.asistenLevel > 0) {
    gameState.asistenTimer = (gameState.asistenTimer || 0) + sDelta;
    const interval = [15, 10, 6][gameState.upgrades.asistenLevel - 1];
    if (gameState.asistenTimer >= interval) {
      gameState.asistenTimer = 0;
      completeOneServiceJob(true);
    }
  }

  for (let i = visitors.length - 1; i >= 0; i--) {
    visitors[i].update(sDelta, visitors);
    if (visitors[i].removeMe) visitors.splice(i, 1);
  }

  updateRudi(sDelta);
  renderScene3D(delta);
}

window.onload = async function () {
  loadGame();
  await loadCatalogJSON();
  initScene3D(containerEl, catalogData.phones, gameState.maxStock);
  spawnVisitors(14);
  bindEvents();
  setTenantStatus(gameState.status);
  syncHUD();
  syncTimeSpeedUI();

  // FITUR: jika ada pesanan kulakan yang sudah dibayar tapi kurir belum sampai
  // saat halaman di-refresh, spawn ulang kurir supaya kiriman tetap sampai.
  if (gameState.pendingDelivery) {
    setTimeout(() => { if (gameState.pendingDelivery) spawnCourier(); }, 1500);
  }

  // Buka context audio setelah interaksi pertama (autoplay policy browser).
  const unlockAudio = () => {
    try { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (_) {}
    window.removeEventListener('pointerdown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);

  // Simpan progress saat streamer menutup/refresh halaman.
  window.addEventListener('pagehide', () => { try { saveGame(); } catch (_) {} });

  // Pasang jembatan toast untuk handler context-lost di scene3d.js.
  window.__showToastSafe = showToast;

  // FITUR: update renderer 3D saat ukuran canvas berubah (toggle 9:16, rotate,
  // resize window) — sebelumnya renderer cuma di-size sekali saat init.
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { try { resizeScene3D(containerEl); } catch (_) {} });
    ro.observe(containerEl);
  } else {
    window.addEventListener('resize', () => { try { resizeScene3D(containerEl); } catch (_) {} });
  }

  addLiveFeedMessage('Kisah_Rudi', 'Optimasi tablet aktif! Game pause otomatis saat jual bekas atau servis.', 'chat');
  animate(performance.now());
};
