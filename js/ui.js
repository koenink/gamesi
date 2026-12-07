const containerEl = document.getElementById('canvas-container');
const floatingLayerEl = document.getElementById('floating-layer');

function syncHUD() {
  updateStockVisuals(
    Math.min(10, gameState.stock + gameState.usedPhones.length),
    gameState.stock
  );

  document.getElementById('pause-badge').classList.toggle('hidden', !isGamePausedForTransaction());

  document.getElementById('hud-balance').textContent = formatRupiah(gameState.balance);
  const netProfit = gameState.totalRevenue - gameState.totalExpense;
  const profitEl = document.getElementById('hud-profit-badge');
  profitEl.textContent = `${netProfit >= 0 ? 'Laba +' : 'Rugi '}${formatShortRp(Math.abs(netProfit))}`;
  profitEl.className = `text-[10px] font-bold ${netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'}`;

  document.getElementById('hud-stock-num').textContent = `${gameState.stock}/${gameState.maxStock}`;
  document.getElementById('hud-used-stock').textContent = `${gameState.usedPhones.length}`;
  const readyCount = gameState.serviceQueue.filter((j) => !j.isInternalUsedPhone && j.progress >= 1).length;
  document.getElementById('hud-service-queue').textContent = `${gameState.serviceQueue.length} (siap:${readyCount})`;

  const ePct = Math.round(gameState.energy);
  document.getElementById('hud-energy-num').textContent = `${ePct}%`;
  document.getElementById('hud-energy-bar').style.width = `${ePct}%`;
  renderInventoryPanel();

  const chEl = document.getElementById('hud-chapter');
  const narEl = document.getElementById('story-narrative');

  if (gameState.chapterUnlocked === 1) {
    chEl.textContent = 'Babak 1: Jaga Kas';
    narEl.textContent = 'Saat ada pelanggan jual HP bekas atau transaksi servis (mau servis maupun ambil unit selesai), game otomatis pause sejenak sampai transaksi diselesaikan.';
  } else if (gameState.chapterUnlocked === 2) {
    chEl.textContent = 'Babak 2: Putar Modal';
    narEl.textContent = 'Modal Rudi Cell menembus Rp 5 Juta! Kini Rudi lebih leluasa menyerap HP bekas seri menengah hingga flagship sekaligus menjaga aliran kas dari meja servis.';
  } else {
    chEl.textContent = 'Babak 3: Juragan Konter';
    narEl.textContent = 'Rudi Cell sukses menjadi konter HP dan pusat servis andalan di koridor mal berkat keputusan jual-beli HP bekas yang cermat bersama penonton LIVE.';
  }

  document.getElementById('stat-revenue').textContent = formatRupiah(gameState.totalRevenue);
  document.getElementById('stat-expense').textContent = formatRupiah(gameState.totalExpense);
  document.getElementById('stat-service-done').textContent = `${gameState.serviceDone} Unit`;

  const usedListEl = document.getElementById('used-phones-list');
  usedListEl.innerHTML = '';
  if (gameState.usedPhones.length === 0) {
    usedListEl.innerHTML = '<div class="text-[11px] text-slate-400 bg-slate-800/60 p-2.5 rounded-xl">Belum ada stok HP bekas di etalase.</div>';
  } else {
    gameState.usedPhones.forEach((u) => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-2 bg-slate-800/90 p-2 rounded-xl border border-white/10';
      row.innerHTML = `
        <div class="min-w-0">
          <div class="text-xs font-bold text-white truncate">${u.name}</div>
          <div class="text-[10px] text-slate-400">${u.condition} • Modal: ${formatShortRp(u.buyPrice)}</div>
        </div>
        <button data-sell-id="${u.id}" class="sell-used-item-btn shrink-0 bg-purple-600 hover:bg-purple-500 active:scale-95 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">
          Jual ${formatShortRp(u.sellPrice)}
        </button>
      `;
      usedListEl.appendChild(row);
    });
    usedListEl.querySelectorAll('.sell-used-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => sellUsedPhoneById(btn.dataset.sellId));
    });
  }

  const badge = document.getElementById('status-badge');
  const dot = document.getElementById('status-dot');
  const openBtn = document.getElementById('btn-toggle-open');
  const openLabel = document.getElementById('label-open-btn');

  if (gameState.status === 'BUKA') {
    badge.textContent = 'BUKA';
    badge.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-400/30';
    dot.className = 'w-3 h-3 rounded-full bg-emerald-400 animate-pulse shrink-0';
    openBtn.className = 'bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold py-2.5 px-2 rounded-xl shadow transition flex flex-col items-center justify-center';
    openLabel.textContent = 'Tutup Kios';
  } else if (gameState.status === 'ISTIRAHAT') {
    badge.textContent = 'SANTAI';
    badge.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-sky-500/25 text-sky-300 border border-sky-400/30';
    dot.className = 'w-3 h-3 rounded-full bg-sky-400 shrink-0';
    openBtn.className = 'bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold py-2.5 px-2 rounded-xl shadow transition flex flex-col items-center justify-center';
    openLabel.textContent = 'Buka Kios';
  } else {
    badge.textContent = 'TUTUP';
    badge.className = 'text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/30';
    dot.className = 'w-3 h-3 rounded-full bg-rose-400 shrink-0';
    openBtn.className = 'bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold py-2.5 px-2 rounded-xl shadow transition flex flex-col items-center justify-center';
    openLabel.textContent = 'Buka Kios';
  }
}

function spawnFloatingPopup(text, worldPos3D, bgColor = '#10b981') {
  if (!camera || !renderer) return;
  const v = worldPos3D.clone().project(camera);
  const x = (v.x * 0.5 + 0.5) * containerEl.clientWidth;
  const y = (-(v.y * 0.5) + 0.5) * containerEl.clientHeight;
  const el = document.createElement('div');
  el.className = 'floating-popup text-white';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.backgroundColor = bgColor;
  el.textContent = text;
  floatingLayerEl.appendChild(el);
  setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 1650);
}

let toastTimeout;
function showToast(msg) {
  const b = document.getElementById('toast-banner');
  document.getElementById('toast-text').textContent = msg;
  b.style.opacity = '1';
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { b.style.opacity = '0'; }, 2600);
}

function addLiveFeedMessage(user, text, type = 'chat') {
  const feed = document.getElementById('live-feed');
  const item = document.createElement('div');
  if (type === 'gift') item.className = 'bg-gradient-to-r from-pink-600/90 to-amber-500/90 backdrop-blur text-white text-[11px] px-2.5 py-1 rounded-xl shadow border border-white/25';
  else if (type === 'sale') item.className = 'bg-emerald-950/85 backdrop-blur text-emerald-200 text-[11px] px-2.5 py-1 rounded-xl border border-emerald-500/25';
  else item.className = 'bg-slate-900/78 backdrop-blur text-slate-200 text-[11px] px-2.5 py-1 rounded-xl border border-white/10';
  item.innerHTML = `<span class="font-bold text-white">${user}:</span> ${text}`;
  feed.appendChild(item);
  while (feed.children.length > 4) feed.removeChild(feed.firstChild);
}

// FITUR: panel inventaris di drawer — tampilkan stok etalase, sparepart, HP
// bekas, dan status kurir. Badge "Habis"/"Hampir Habis" untuk stok menipis.
// Dipanggil dari syncHUD supaya selalu sync.
function renderInventoryPanel() {
  const el = document.getElementById('inventory-panel');
  if (!el) return;
  const stock = gameState.stock, max = gameState.maxStock;
  const sp = gameState.spareparts, used = gameState.usedPhones.length;
  const stockPct = Math.round((stock / max) * 100);
  const stockBadge = stock === 0 ? 'Habis' : stock <= 4 ? 'Hampir Habis' : '';
  const spBadge = sp === 0 ? 'Habis' : sp <= 2 ? 'Hampir Habis' : '';
  const badgeCls = (b) => b ? ` <span class="ml-1 px-1 rounded text-[9px] font-bold ${b === 'Habis' ? 'bg-rose-500/30 text-rose-300' : 'bg-amber-500/30 text-amber-200'}">${b}</span>` : '';
  const row = (label, val, pct, badge, barColor) => `
    <div class="bg-slate-800/60 rounded-lg px-2 py-1.5">
      <div class="flex items-center justify-between text-[10px]">
        <span class="text-slate-300 font-semibold">${label}</span>
        <span class="text-white font-bold">${val}${badgeCls(badge)}</span>
      </div>
      ${pct !== null ? `<div class="w-full h-1 bg-slate-700 rounded-full mt-1 overflow-hidden"><div class="h-full ${barColor} rounded-full" style="width:${pct}%"></div></div>` : ''}
    </div>`;
  const pd = gameState.pendingDelivery;
  el.innerHTML =
    row('Etalase HP & Aksesoris', `${stock}/${max}`, stockPct, stockBadge, stockBadge ? 'bg-amber-400' : 'bg-indigo-400') +
    row('Sparepart Servis', sp, null, spBadge, spBadge ? 'bg-amber-400' : 'bg-cyan-400') +
    row('HP Bekas (etalase)', `${used}`, null, '', 'bg-purple-400') +
    (pd ? `<div class="bg-emerald-500/15 border border-emerald-400/30 rounded-lg px-2 py-1.5 text-[10px] text-emerald-200 font-semibold">🛵 Kurir dalam perjalanan: +${pd.hpQty || 0} HP, +${pd.accQty || 0} Aks, +${pd.partsQty || 0} Sparepart</div>` : '');
}

function bindEvents() {
  document.getElementById('btn-toggle-open').addEventListener('click', () => {
    setTenantStatus(gameState.status === 'BUKA' ? 'TUTUP' : 'BUKA',
      gameState.status === 'BUKA' ? '🔒 Rudi Cell ditutup sementara.' : '🟢 Rudi Cell dibuka!');
  });

  // FITUR: kulakan sekarang via aplikasi belanja (buka HP → pilih → bayar → kurir).
  const qRestock = document.getElementById('btn-quick-restock');
  if (qRestock) qRestock.addEventListener('click', () => openShopApp());
  const openShop = document.getElementById('btn-open-shop');
  if (openShop) openShop.addEventListener('click', () => openShopApp());
  document.getElementById('btn-shop-close').addEventListener('click', () => {
    document.getElementById('shop-app-modal').classList.add('hidden');
  });
  document.getElementById('btn-shop-checkout').addEventListener('click', () => checkoutShop());

  // FITUR UPGRADE: modal upgrade kios (etalase/asisten/daya tarik/kurir kilat).
  const openUpgrade = document.getElementById('btn-open-upgrade');
  if (openUpgrade) openUpgrade.addEventListener('click', () => openUpgradeModal());
  const upClose = document.getElementById('btn-upgrade-close');
  if (upClose) upClose.addEventListener('click', () => document.getElementById('upgrade-modal').classList.add('hidden'));
  const upClose2 = document.getElementById('btn-upgrade-close-2');
  if (upClose2) upClose2.addEventListener('click', () => document.getElementById('upgrade-modal').classList.add('hidden'));

  document.getElementById('btn-rest').addEventListener('click', () => {
    setTenantStatus(gameState.status === 'ISTIRAHAT' ? 'BUKA' : 'ISTIRAHAT',
      gameState.status === 'ISTIRAHAT' ? '🟢 Rudi kembali ke kios!' : '🛋️ Rudi santai sejenak memulihkan mental...');
  });

  const drawer = document.getElementById('live-drawer');
  document.getElementById('btn-open-drawer').addEventListener('click', () => drawer.classList.toggle('hidden'));
  document.getElementById('btn-close-drawer').addEventListener('click', () => drawer.classList.add('hidden'));

  const storyModal = document.getElementById('story-modal');
  document.getElementById('btn-story-modal').addEventListener('click', () => storyModal.classList.remove('hidden'));
  document.getElementById('btn-close-story').addEventListener('click', () => storyModal.classList.add('hidden'));
  document.getElementById('btn-reset-story').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  document.getElementById('btn-tradein-accept').addEventListener('click', () => finalizeTradeInDecision(true));
  document.getElementById('btn-tradein-reject').addEventListener('click', () => finalizeTradeInDecision(false));

  document.getElementById('btn-service-tx-confirm').addEventListener('click', () => confirmServiceTransaction(true));
  document.getElementById('btn-service-tx-cancel').addEventListener('click', () => confirmServiceTransaction(false));

  document.querySelectorAll('.sim-chat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd;
      const viewer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
      if (cmd === '!terima') {
        if (activeTradeIn) castTradeInVote('accept', viewer);
        else addLiveFeedMessage(viewer, '!terima (menunggu ada yang jual HP bekas)', 'chat');
      } else if (cmd === '!tolak') {
        if (activeTradeIn) castTradeInVote('reject', viewer);
        else addLiveFeedMessage(viewer, '!tolak (menunggu ada yang jual HP bekas)', 'chat');
      } else if (cmd === '!buka') {
        addLiveFeedMessage(viewer, cmd, 'chat');
        setTenantStatus('BUKA', `💬 ${viewer}: Buka lagi bang Rudi!`);
      } else if (cmd === '!istirahat') {
        addLiveFeedMessage(viewer, cmd, 'chat');
        setTenantStatus('ISTIRAHAT', `💬 ${viewer}: Rudi istirahat dulu.`);
      } else if (cmd === '!promo') {
        addLiveFeedMessage(viewer, cmd, 'chat');
        gameState.promoTimer = 20;
        if (gameState.status !== 'BUKA') setTenantStatus('BUKA');
        showToast('📣 Promo Rudi Cell aktif 20 detik!');
      }
    });
  });

  document.querySelectorAll('.sim-gift-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = btn.dataset.gift;
      const viewer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
      if (g === 'kopi') {
        addLiveFeedMessage(viewer, '☕ Gift Kopi untuk Rudi (+30% Mental)', 'gift');
        boostEnergy(30, `☕ ${viewer} traktir kopi Rudi!`);
      } else if (g === 'sultan') {
        spawnVipCustomer(viewer);
      } else if (g === 'tradein') {
        spawnTradeInCustomer(viewer);
      }
    });
  });

  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.cam;
      setCameraPreset(key);
      // FITUR: tombol "Meja Servis" juga memproses 1 job antrean servis secara
      // manual (Rudi tidak lagi auto-jalan ke meja servis). Tekan berulang untuk
      // menguras antrean — 5 antrean = tekan 5×.
      if (key === 'service' && !isGamePausedForTransaction()) {
        if (gameState.serviceQueue.some((j) => j.progress < 1)) {
          completeOneServiceJob();
        } else {
          showToast('📭 Tidak ada antrean servis. Terima titipan servis dari pelanggan dulu.');
        }
      }
    });
  });

  document.getElementById('btn-toggle-frame').addEventListener('click', () => {
    gameState.isPortraitPreview = !gameState.isPortraitPreview;
    document.getElementById('app-shell').classList.toggle('portrait-mode', gameState.isPortraitPreview);
    document.getElementById('label-frame-mode').textContent = gameState.isPortraitPreview ? 'Penuh' : '9:16';
    setTimeout(() => resizeScene3D(containerEl), 360);
  });

  document.getElementById('btn-toggle-sound').addEventListener('click', () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    document.getElementById('icon-sound').textContent = next ? '🔊' : '🔇';
  });

  // OPTIMASI TABLET: tombol 📊 menampilkan penghitung FPS (cek dampak optimasi
  // langsung di tablet). toggleFPS didefinisikan di main.js.
  const fpsBtn = document.getElementById('btn-toggle-fps');
  if (fpsBtn) fpsBtn.addEventListener('click', toggleFPS);

  // FITUR: kecepatan waktu (Lambat/Normal/Cepat). setTimeSpeed di rudi.js.
  document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTimeSpeed(btn.dataset.speed));
  });

  window.addEventListener('resize', () => resizeScene3D(containerEl));
}
