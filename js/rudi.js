function hasFrontCustomerActivity() {
  if (isGamePausedForTransaction()) return true;
  for (let i = 0; i < visitors.length; i++) {
    const v = visitors[i];
    if (!v.removeMe && v.purpose !== 'NEIGHBOR' && (v.state === 'APPROACHING' || v.state === 'INTERACTING')) {
      return true;
    }
  }
  return false;
}

function updateRudi(delta) {
  if (!rudiGroup) return;

  const paused = isGamePausedForTransaction();

  // FITUR: Rudi tidak lagi auto-jalan ke meja servis. Saat BUKA ia jaga etalase,
  // saat ISTIRAHAT ia ke bangku. Pengerjaan servis sekarang manual lewat tombol
  // "Meja Servis" (completeOneServiceJob).
  let target = POSITIONS.counterWork;
  let activityText = paused ? 'Sedang Transaksi (Pause)' : 'Jaga Etalase HP';

  if (gameState.status === 'ISTIRAHAT' && !paused) {
    target = POSITIONS.loungeBench;
    activityText = 'Istirahat di Bangku';
  } else if (!paused && gameState.status === 'BUKA') {
    const pending = gameState.serviceQueue.filter((j) => j.progress < 1).length;
    if (pending > 0) {
      activityText = `Jaga Etalase • ${pending} servis menunggu (tekan Kamera Servis)`;
    }
  }

  document.getElementById('hud-rudi-activity').textContent = activityText;

  const dx = target.x - rudiGroup.position.x;
  const dz = target.z - rudiGroup.position.z;
  const dist = Math.hypot(dx, dz);
  const { leftLeg, rightLeg, rightArm } = rudiGroup.userData;

  if (!paused && dist > 0.14) {
    const spd = 3.1;
    rudiGroup.position.x += (dx / dist) * spd * delta;
    rudiGroup.position.z += (dz / dist) * spd * delta;
    rudiGroup.rotation.y = Math.atan2(dx, dz);
    rudiGroup.userData.walkPhase += delta * spd * 7.2;
    const s = Math.sin(rudiGroup.userData.walkPhase) * 0.45;
    leftLeg.rotation.x = s;
    rightLeg.rotation.x = -s;
    rightArm.rotation.x = -s * 0.6;
    rudiGroup.position.y = 0;
  } else {
    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
    rudiGroup.rotation.y = 0;

    if (!paused && gameState.status === 'ISTIRAHAT') {
      rudiGroup.position.y = -0.18;
      rightArm.rotation.x = 0;
      if (gameState.energy < gameState.maxEnergy) {
        gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + delta * 8);
      }
    } else {
      rudiGroup.position.y = 0;
      setServicePhoneVisible(gameState.serviceQueue.length > 0);
      // Animasi tangan kerja singkat setelah completeOneServiceJob dipanggil.
      if (!paused && workAnimTimer > 0) {
        workAnimTimer -= delta;
        rightArm.rotation.x = -0.9 + Math.sin(workAnimTimer * 18) * 0.35;
      } else {
        rightArm.rotation.x = 0;
      }
    }
  }
}

// FITUR: kerjakan 1 job servis secara manual (dipanggil saat tekan tombol
// "Meja Servis"). Tidak ada auto-jalan ke meja servis — streamer yang memutuskan
// kapan memproses antrean. 5 antrean → tekan 5×. Return true jika ada job dikerjakan.
function completeOneServiceJob(auto = false) {
  const job = gameState.serviceQueue.find((j) => j.progress < 1);
  if (!job) return false;
  job.progress = 1;
  if (!auto) gameState.energy = Math.max(0, gameState.energy - 3);

  // Pindahkan Rudi ke meja servis & mainkan animasi kerja singkat (workAnimTimer).
  // Mode auto (Asisten Servis) tak menggerakkan Rudi — dikerjakan "di belakang".
  if (!auto && rudiGroup) {
    rudiGroup.position.set(POSITIONS.serviceDesk.x, 0, POSITIONS.serviceDesk.z + 0.6);
    rudiGroup.rotation.y = Math.PI; // hadap meja servis
  }
  if (!auto) workAnimTimer = 0.7;
  setServicePhoneVisible(true);

  const popPos = new THREE.Vector3(2.05, 2.2, -2.1);
  if (job.isInternalUsedPhone) {
    const idx = gameState.serviceQueue.indexOf(job);
    if (idx !== -1) gameState.serviceQueue.splice(idx, 1);
    gameState.totalExpense += job.partCost;
    gameState.usedPhones.push({
      id: `used-${Date.now()}`,
      name: job.phone,
      buyPrice: job.buyPrice + job.partCost,
      sellPrice: job.resellPrice,
      condition: 'Refurbished Normal 96%'
    });
    playTone(760, 0.16, 'sine', 0.06);
    spawnFloatingPopup('Servis Bekas Beres!', popPos, '#a855f7');
    addLiveFeedMessage('Rudi_Servis', `🛠️ ${job.phone} selesai diperbaiki & masuk Etalase Bekas!`, 'sale');
  } else {
    playTone(760, 0.16, 'sine', 0.06);
    spawnFloatingPopup('Siap Diambil!', popPos, '#06b6d4');
    addLiveFeedMessage('Rudi_Servis', `✅ Servis ${job.phone} (${job.desc}) selesai & siap diambil ${job.customer}!`, 'sale');
  }
  checkStoryProgression();
  saveGame();
  syncHUD();
  return true;
}

// FITUR: kecepatan waktu (Lambat/Normal/Cepat). Dipanggil dari tombol speed-btn.
function setTimeSpeed(key) {
  const v = TIME_SPEEDS[key];
  if (v === undefined) return;
  gameState.timeScale = v;
  saveGame();
  syncTimeSpeedUI();
  const label = key === 'slow' ? 'Lambat (0.5×)' : key === 'fast' ? 'Cepat (2×)' : 'Normal (1×)';
  showToast(`⏱️ Kecepatan waktu: ${label}`);
}

// Sinkronkan tombol speed-btn agar aktif sesuai gameState.timeScale (dipanggil
// juga saat load, supaya reload mempertahankan tampilan tombol yang aktif).
function syncTimeSpeedUI() {
  const cur = gameState.timeScale || 1;
  const key = cur === 0.5 ? 'slow' : cur === 2 ? 'fast' : 'normal';
  document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.className = btn.dataset.speed === key
      ? 'speed-btn active bg-indigo-600 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow transition shrink-0'
      : 'speed-btn bg-white/85 hover:bg-white text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-xl shadow transition shrink-0';
  });
}

function setTenantStatus(st, msg = '') {
  gameState.status = st;
  updateStatusSign(st);
  saveGame();
  syncHUD();
  if (msg) showToast(msg);
}

function restockItem(type, isFree = false) {
  if (type === 'acc') {
    if (gameState.stock >= gameState.maxStock) { showToast('📦 Etalase sudah penuh!'); return; }
    const cost = 120000;
    if (!isFree && gameState.balance < cost) { showToast('❌ Kas Rudi belum cukup!'); return; }
    if (!isFree) { gameState.balance -= cost; gameState.totalExpense += cost; }
    const add = Math.min(6, gameState.maxStock - gameState.stock);
    gameState.stock += add;
    spawnFloatingPopup(`+${add} Aksesori`, new THREE.Vector3(-0.75, 2.3, -2.2), '#f59e0b');
    showToast(`🔌 Kulakan +${add} paket aksesori HP!`);
  } else if (type === 'hp') {
    if (gameState.stock >= gameState.maxStock) { showToast('📦 Etalase sudah penuh!'); return; }
    const cost = 2200000;
    if (!isFree && gameState.balance < cost) { showToast('❌ Kas Rudi belum cukup untuk kulakan 2 unit HP!'); return; }
    if (!isFree) { gameState.balance -= cost; gameState.totalExpense += cost; }
    const add = Math.min(2, gameState.maxStock - gameState.stock);
    gameState.stock += add;
    spawnFloatingPopup(`+${add} Unit HP Baru`, new THREE.Vector3(-0.75, 2.3, -2.2), '#3b82f6');
    showToast(`📱 Kulakan +${add} unit HP baru ke etalase!`);
  } else if (type === 'parts') {
    const cost = 160000;
    if (!isFree && gameState.balance < cost) { showToast('❌ Kas Rudi belum cukup untuk sparepart!'); return; }
    if (!isFree) { gameState.balance -= cost; gameState.totalExpense += cost; }
    gameState.spareparts += 4;
    spawnFloatingPopup('+4 Sparepart', new THREE.Vector3(2.05, 2.3, -2.2), '#06b6d4');
    showToast('🛠️ Stok sparepart Meja Servis bertambah +4!');
  }
  playTone(580, 0.13, 'triangle', 0.06);
  saveGame();
  syncHUD();
}

// ===== APLIKASI BELANJA KULAKAN (mini-game) =====
// Alur: tombol 🛒 Kulakan → buka aplikasi di HP → pilih produk → bayar →
// kurir berangkat (spawnCourier) → sampai etalase → receiveDelivery → stok naik.
// Etalase HP & aksesoris share gameState.stock (model jualan existing), jadi
// beli HP maupun aksesoris sama-sama mengisi etalase (cap maxStock).
let shopCart = { hp: {}, acc: {}, parts: 0 };

function openShopApp() {
  if (gameState.pendingDelivery) {
    showToast('🛵 Kurir masih dalam perjalanan. Tunggu kiriman dulu!');
    return;
  }
  shopCart = { hp: {}, acc: {}, parts: 0 };
  renderShopApp();
  document.getElementById('shop-app-modal').classList.remove('hidden');
  playTone(620, 0.12, 'triangle', 0.05);
}

function shopProductCard(type, idx, name, price, icon, color, disabled, sublabel) {
  const disAttr = disabled ? 'disabled' : '';
  const disClass = disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-emerald-500';
  const bg = '#' + String(color || '0x888888').replace(/^0x/, '');
  return `<div class="flex items-center gap-2 bg-slate-800/70 rounded-xl p-2">
    <div class="w-9 h-9 rounded-lg flex items-center justify-center text-base shrink-0" style="background:${bg}22">${icon}</div>
    <div class="flex-1 min-w-0">
      <div class="text-[11px] font-bold text-white truncate">${name}</div>
      <div class="text-[10px] text-slate-400 truncate">${sublabel}</div>
    </div>
    <div class="text-right shrink-0">
      <div class="text-[11px] font-bold text-emerald-300">${formatRupiah(price)}</div>
      <button class="shop-add-btn mt-0.5 bg-emerald-600 ${disClass} text-white text-[10px] font-bold px-2 py-0.5 rounded-lg transition" data-type="${type}" data-idx="${idx}" data-price="${price}" ${disAttr}>+ Tambah</button>
    </div>
  </div>`;
}

function renderShopApp() {
  document.getElementById('shop-balance').textContent = formatRupiah(gameState.balance);
  const etalaseFull = gameState.stock >= gameState.maxStock;
  const parts = [];
  parts.push('<div class="text-[10px] font-bold uppercase tracking-wider text-indigo-300 px-1 pt-1">HP Baru → Etalase</div>');
  catalogData.phones.forEach((p, i) => {
    parts.push(shopProductCard('hp', i, p.name, p.newCost, '📱', p.color, etalaseFull, '+1 unit etalase'));
  });
  parts.push('<div class="text-[10px] font-bold uppercase tracking-wider text-amber-300 px-1 pt-2">Aksesoris → Etalase</div>');
  catalogData.accessories.forEach((a, i) => {
    parts.push(shopProductCard('acc', i, a.name, a.cost, '🔌', '0xf59e0b', etalaseFull, '+1 unit etalase'));
  });
  parts.push('<div class="text-[10px] font-bold uppercase tracking-wider text-cyan-300 px-1 pt-2">Sparepart Servis</div>');
  parts.push(shopProductCard('parts', 0, 'Paket Sparepart Servis', 40000, '🛠️', '0x06b6d4', false, '+1 sparepart meja servis'));
  const list = document.getElementById('shop-product-list');
  list.innerHTML = parts.join('');
  list.querySelectorAll('.shop-add-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      addToCart(btn.dataset.type, parseInt(btn.dataset.idx, 10), parseInt(btn.dataset.price, 10));
    });
  });
  updateCartUI();
}

function addToCart(type, idx) {
  if (type === 'parts') {
    shopCart.parts += 1;
  } else {
    if (gameState.stock >= gameState.maxStock) {
      showToast('📦 Etalase penuh! Tidak bisa beli HP/Aksesoris lagi.');
      return;
    }
    shopCart[type][idx] = (shopCart[type][idx] || 0) + 1;
  }
  playTone(660, 0.08, 'square', 0.04);
  updateCartUI();
}

function updateCartUI() {
  let total = 0, count = 0, hpQty = 0, accQty = 0;
  const labels = [];
  Object.keys(shopCart.hp).forEach((i) => {
    const q = shopCart.hp[i];
    if (q) { total += q * catalogData.phones[i].newCost; count += q; hpQty += q; }
  });
  Object.keys(shopCart.acc).forEach((i) => {
    const q = shopCart.acc[i];
    if (q) { total += q * catalogData.accessories[i].cost; count += q; accQty += q; }
  });
  if (shopCart.parts) { total += shopCart.parts * 40000; count += shopCart.parts; }
  if (hpQty) labels.push(`${hpQty} HP`);
  if (accQty) labels.push(`${accQty} Aks`);
  if (shopCart.parts) labels.push(`${shopCart.parts} Part`);
  document.getElementById('shop-cart-total').textContent = formatRupiah(total);
  document.getElementById('shop-cart-summary').textContent = count ? labels.join(' • ') : 'Belum ada item';
  const btn = document.getElementById('btn-shop-checkout');
  if (count === 0) {
    btn.disabled = true;
    btn.className = 'bg-slate-600 text-slate-300 text-xs font-extrabold px-4 py-2 rounded-xl shrink-0';
    btn.textContent = 'Bayar';
  } else {
    btn.disabled = false;
    btn.className = 'bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow transition shrink-0';
    btn.textContent = `Bayar ${formatShortRp(total)}`;
  }
}

function checkoutShop() {
  let hpQty = 0, accQty = 0, partsQty = shopCart.parts, total = 0;
  Object.keys(shopCart.hp).forEach((i) => { hpQty += shopCart.hp[i]; total += shopCart.hp[i] * catalogData.phones[i].newCost; });
  Object.keys(shopCart.acc).forEach((i) => { accQty += shopCart.acc[i]; total += shopCart.acc[i] * catalogData.accessories[i].cost; });
  total += partsQty * 40000;
  if (hpQty + accQty + partsQty === 0) { showToast('🛒 Keranjang masih kosong!'); return; }
  const room = Math.max(0, gameState.maxStock - gameState.stock);
  if (hpQty + accQty > room) {
    showToast(`📦 Etalase cuma muat ${room} unit lagi. Kurangi pesanan HP/Aksesoris.`);
    return;
  }
  if (gameState.balance < total) {
    showToast(`❌ Kas kurang! Butuh ${formatRupiah(total)}, saldo ${formatRupiah(gameState.balance)}.`);
    return;
  }
  gameState.balance -= total;
  gameState.totalExpense += total;
  gameState.pendingDelivery = { hpQty, accQty, partsQty, paid: total };
  saveGame();
  syncHUD();
  document.getElementById('shop-app-modal').classList.add('hidden');
  spawnCourier();
  showToast(`🛵 Pesanan dibayar ${formatShortRp(total)}. Kurir berangkat!`);
  addLiveFeedMessage('Rudi', `🛒 Pesanan kulakan dibayar ${formatRupiah(total)} via aplikasi. Kurir berangkat!`, 'chat');
}

// ===== UPGRADE / EKSPANSI KIOS =====
// 4 upgrade permanen (tersimpan): Perluas Etalase (maxStock+4/level), Asisten
// Servis (auto-selesai 1 job tiap interval), Daya Tarik (+stopProb & +VIP),
// Kurir Kilat (delivery 1.5× cepat). Efek dibaca di visitors.js & main.js.
const UPGRADE_DEFS = {
  etalaseLevel: {
    name: 'Perluas Etalase', icon: '📦', max: 4,
    costs: [500000, 1000000, 2000000, 3500000],
    desc: (lv) => `+4 slot etalase (max ${16 + (lv + 1) * 4} unit).`
  },
  asistenLevel: {
    name: 'Asisten Servis', icon: '🤖', max: 3,
    costs: [1500000, 3000000, 6000000],
    desc: (lv) => `Auto-selesai 1 job servis tiap ${[15, 10, 6][lv]} dtk (tanpa Rudi).`
  },
  dayaTarikLevel: {
    name: 'Daya Tarik Kios', icon: '📣', max: 3,
    costs: [800000, 1800000, 3500000],
    desc: () => `+8% pelanggan berhenti beli & +3% pelanggan VIP per level.`
  },
  kurirKilat: {
    name: 'Kurir Kilat', icon: '🛵', max: 1,
    costs: [600000],
    desc: () => `Kurir kulakan 1.5× lebih cepat sampai etalase.`
  }
};

function upgradeLevel(key) {
  const u = gameState.upgrades || {};
  if (key === 'kurirKilat') return u.kurirKilat ? 1 : 0;
  return u[key] || 0;
}

function openUpgradeModal() {
  renderUpgradeModal();
  document.getElementById('upgrade-modal').classList.remove('hidden');
  playTone(620, 0.12, 'triangle', 0.05);
}

function renderUpgradeModal() {
  document.getElementById('upgrade-balance').textContent = formatRupiah(gameState.balance);
  const list = document.getElementById('upgrade-list');
  const cards = Object.keys(UPGRADE_DEFS).map((key) => {
    const def = UPGRADE_DEFS[key];
    const lv = upgradeLevel(key);
    const maxed = lv >= def.max;
    const cost = maxed ? 0 : def.costs[lv];
    const afford = gameState.balance >= cost;
    const btnDis = maxed || !afford;
    const btnCls = maxed ? 'bg-emerald-700 text-emerald-200' : (afford ? 'bg-sky-500 hover:bg-sky-400 text-white' : 'bg-slate-700 text-slate-400');
    const btnTxt = maxed ? '✅ Maks' : `Beli ${formatShortRp(cost)}`;
    const lvlTxt = key === 'kurirKilat' ? (lv ? 'Aktif' : 'Belum') : `Lv ${lv}/${def.max}`;
    return `<div class="bg-slate-800/70 rounded-xl p-2.5 flex items-center gap-2.5">
      <div class="w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0 bg-slate-700">${def.icon}</div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between">
          <span class="text-[12px] font-bold text-white truncate">${def.name}</span>
          <span class="text-[10px] font-bold text-sky-300 shrink-0 ml-1">${lvlTxt}</span>
        </div>
        <div class="text-[10px] text-slate-400 leading-snug mt-0.5">${def.desc(lv)}</div>
      </div>
      <button class="upgrade-buy-btn shrink-0 ${btnCls} text-[11px] font-extrabold px-3 py-2 rounded-lg transition ${btnDis ? 'cursor-not-allowed' : 'active:scale-95'}" data-key="${key}" ${btnDis ? 'disabled' : ''}>${btnTxt}</button>
    </div>`;
  });
  list.innerHTML = cards.join('');
  list.querySelectorAll('.upgrade-buy-btn').forEach((btn) => {
    btn.addEventListener('click', () => buyUpgrade(btn.dataset.key));
  });
}

function buyUpgrade(key) {
  const def = UPGRADE_DEFS[key];
  if (!def) return;
  const lv = upgradeLevel(key);
  if (lv >= def.max) { showToast('✅ Upgrade sudah maksimal!'); return; }
  const cost = def.costs[lv];
  if (gameState.balance < cost) { showToast(`❌ Kas kurang! Butuh ${formatRupiah(cost)}.`); return; }
  gameState.balance -= cost;
  gameState.totalExpense += cost;
  const u = gameState.upgrades || (gameState.upgrades = { etalaseLevel: 0, asistenLevel: 0, dayaTarikLevel: 0, kurirKilat: false });
  if (key === 'kurirKilat') {
    u.kurirKilat = true;
  } else {
    u[key] = lv + 1;
    if (key === 'etalaseLevel') gameState.maxStock = 16 + u.etalaseLevel * 4;
  }
  playTone(760, 0.18, 'triangle', 0.07);
  const newLv = upgradeLevel(key);
  showToast(`⬆️ ${def.name} ${key === 'kurirKilat' ? 'aktif!' : 'naik ke Lv ' + newLv + '!'} (-${formatShortRp(cost)})`);
  addLiveFeedMessage('Rudi', `⬆️ Upgrade: ${def.name} ${key === 'kurirKilat' ? 'aktif' : 'Lv ' + newLv} (-${formatShortRp(cost)})`, 'chat');
  saveGame();
  syncHUD();
  renderUpgradeModal();
}

function boostEnergy(amt = 30, msg = '☕ Mental Rudi pulih!') {
  gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + amt);
  playTone(720, 0.15, 'sine', 0.06);
  spawnFloatingPopup(`+${amt}% Mental`, rudiGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0)), '#38bdf8');
  showToast(msg);
  saveGame();
  syncHUD();
}
