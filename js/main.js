let lastTime = performance.now();
let clockAcc = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  const paused = isGamePausedForTransaction();

  if (!paused) {
    clockAcc += delta;
    if (clockAcc >= 1) {
      gameState.mallMinutes += 2;
      if (gameState.mallMinutes >= 22 * 60) gameState.mallMinutes = 10 * 60;
      const hh = String(Math.floor(gameState.mallMinutes / 60)).padStart(2, '0');
      const mm = String(gameState.mallMinutes % 60).padStart(2, '0');
      document.getElementById('hud-clock').textContent = `${hh}:${mm} WIB`;
      clockAcc = 0;
    }

    if (gameState.promoTimer > 0) {
      gameState.promoTimer = Math.max(0, gameState.promoTimer - delta);
    }
  }

  for (let i = visitors.length - 1; i >= 0; i--) {
    visitors[i].update(delta, visitors);
    if (visitors[i].removeMe) visitors.splice(i, 1);
  }

  updateRudi(delta);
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
  addLiveFeedMessage('Kisah_Rudi', 'Kode terpecah rapi per modul! Game pause otomatis saat jual bekas atau servis.', 'chat');
  animate(performance.now());
};
