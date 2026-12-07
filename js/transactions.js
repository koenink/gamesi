function startLiveTradeInVote(visitor) {
  const sellerName = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const phones = catalogData.phones;
  const affordable = phones.filter((p) => p.usedBuy <= Math.max(1600000, gameState.balance * 0.85));
  const pool = affordable.length > 0 ? affordable : [phones[2] || phones[0]];
  const phone = pool[Math.floor(Math.random() * pool.length)];
  const cond = catalogData.usedConditions[Math.floor(Math.random() * catalogData.usedConditions.length)];

  const variance = (Math.floor(Math.random() * 3) - 1) * 50000;
  const offerPrice = Math.max(800000, phone.usedBuy + variance);
  const resellPrice = phone.usedSell + (cond.bonusSell || 0);

  activeTradeIn = {
    visitor,
    sellerName,
    phone,
    cond,
    offerPrice,
    resellPrice,
    acceptVotes: 1,
    rejectVotes: 1
  };

  document.getElementById('tradein-seller').textContent = sellerName;
  document.getElementById('tradein-phone-name').textContent = phone.name;
  document.getElementById('tradein-condition').textContent = cond.label;
  document.getElementById('tradein-offer').textContent = formatRupiah(offerPrice);
  document.getElementById('tradein-resell').textContent = formatRupiah(resellPrice);

  syncTradeInVoteUI();
  document.getElementById('service-tx-panel').classList.add('hidden');
  document.getElementById('tradein-panel').classList.remove('hidden');
  playTone(620, 0.16, 'triangle', 0.07);
  addLiveFeedMessage('Rudi_LIVE', `⏸ ${sellerName} mau jual ${phone.name} (${formatShortRp(offerPrice)}). Game pause — vote !terima / !tolak!`, 'gift');
  syncHUD();
  focusCameraOnTransaction();
}

function castTradeInVote(choice, voterName = null) {
  if (!activeTradeIn) return;
  if (choice === 'accept') {
    activeTradeIn.acceptVotes += 1;
    if (voterName) addLiveFeedMessage(voterName, '!terima 👍', 'sale');
  } else {
    activeTradeIn.rejectVotes += 1;
    if (voterName) addLiveFeedMessage(voterName, '!tolak 👎', 'chat');
  }
  syncTradeInVoteUI();
}

function syncTradeInVoteUI() {
  if (!activeTradeIn) return;
  const a = activeTradeIn.acceptVotes;
  const r = activeTradeIn.rejectVotes;
  const total = Math.max(1, a + r);
  const pct = Math.round((a / total) * 100);
  document.getElementById('vote-accept-count').textContent = a;
  document.getElementById('vote-reject-count').textContent = r;
  document.getElementById('vote-accept-bar').style.width = `${pct}%`;
}

function finalizeTradeInDecision(forceDecision = null) {
  if (!activeTradeIn) return;
  const ti = activeTradeIn;
  const accepted = forceDecision !== null ? forceDecision : (ti.acceptVotes >= ti.rejectVotes);
  const popPos = ti.visitor.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));

  if (accepted) {
    if (gameState.balance < ti.offerPrice) {
      showToast(`💸 Kas kurang! Gagal beli ${ti.phone.name}.`);
      addLiveFeedMessage('Rudi', `Maaf ${ti.sellerName}, kas toko belum cukup buat ambil ${ti.phone.name}.`, 'chat');
    } else {
      gameState.balance -= ti.offerPrice;
      gameState.totalExpense += ti.offerPrice;
      workAnimTimer = 0.7;

      if (ti.cond.hiddenDefect) {
        gameState.serviceQueue.push({
          customer: 'Stok Bekas Toko',
          phone: ti.phone.name,
          desc: 'Perbaikan Baterai/IC Bekas',
          fee: 0,
          partCost: ti.cond.repairCost,
          progress: 0,
          isInternalUsedPhone: true,
          resellPrice: ti.resellPrice,
          buyPrice: ti.offerPrice
        });
        playTone(420, 0.18, 'sawtooth', 0.06);
        spawnFloatingPopup(`Beli Bekas -${formatShortRp(ti.offerPrice)} (Servis)`, popPos, '#f59e0b');
        addLiveFeedMessage('Rudi', `⚠️ ${ti.phone.name} diterima, tapi baterai drop! Masuk antrean Meja Servis.`, 'chat');
      } else {
        gameState.usedPhones.push({
          id: `used-${Date.now()}`,
          name: ti.phone.name,
          buyPrice: ti.offerPrice,
          sellPrice: ti.resellPrice,
          condition: ti.cond.label
        });
        playTone(680, 0.15, 'sine', 0.06);
        spawnFloatingPopup(`Terima HP -${formatShortRp(ti.offerPrice)}`, popPos, '#8b5cf6');
        addLiveFeedMessage('LIVE_Result', `✅ DITERIMA! ${ti.phone.name} masuk etalase bekas.`, 'sale');
      }
    }
  } else {
    playTone(360, 0.14, 'triangle', 0.05);
    spawnFloatingPopup('Ditolak LIVE ❌', popPos, '#f43f5e');
    addLiveFeedMessage('LIVE_Result', `❌ DITOLAK! Rudi tidak jadi ambil ${ti.phone.name}.`, 'chat');
  }

  if (ti.visitor) {
    ti.visitor.state = 'WALKING';
    ti.visitor.targetPos.set(ti.visitor.dir === 1 ? 20 : -20, 0, ti.visitor.laneZ);
    if (ti.visitor.forcePurpose) {
      scene.remove(ti.visitor.mesh);
      ti.visitor.removeMe = true;
    }
  }

  activeTradeIn = null;
  document.getElementById('tradein-panel').classList.add('hidden');
  releaseCameraFromTransaction();
  saveGame();
  syncHUD();
}

function startServiceTransactionPause(visitor) {
  const readyIdx = gameState.serviceQueue.findIndex((j) => !j.isInternalUsedPhone && j.progress >= 1);
  const popPos = visitor.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));

  if (readyIdx !== -1) {
    const job = gameState.serviceQueue[readyIdx];
    activeServiceTx = { mode: 'PICKUP', jobIndex: readyIdx, job, visitor, popPos };

    document.getElementById('service-tx-badge').textContent = 'PAUSE • AMBIL HP SERVIS';
    document.getElementById('service-tx-mode-tag').textContent = 'Ambil Unit Selesai';
    document.getElementById('service-tx-mode-tag').className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300';
    document.getElementById('service-tx-customer').textContent = job.customer;
    document.getElementById('service-tx-phone').textContent = job.phone;
    document.getElementById('service-tx-desc').textContent = `Selesai: ${job.desc}`;
    document.getElementById('service-tx-fee-label').innerHTML = `Pembayaran Ambil: <strong id="service-tx-fee" class="text-emerald-300">${formatRupiah(job.fee)}</strong>`;
    document.getElementById('service-tx-part').textContent = formatRupiah(job.partCost);
    document.getElementById('btn-service-tx-confirm-label').textContent = '📦 Serahkan & Terima Bayaran';
    addLiveFeedMessage('Rudi_Servis', `⏸ ${job.customer} datang ambil ${job.phone} (${job.desc}). Game pause!`, 'chat');
  } else {
    if (gameState.spareparts <= 0) {
      showToast('🛠️ Sparepart habis! Kulakan sparepart di menu Stok & LIVE.');
      visitor.state = 'WALKING';
      visitor.targetPos.set(visitor.dir === 1 ? 20 : -20, 0, visitor.laneZ);
      return;
    }
    const customerName = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
    const jobSpec = catalogData.services[Math.floor(Math.random() * catalogData.services.length)];
    const phoneModel = catalogData.phones[Math.floor(Math.random() * catalogData.phones.length)].name.split(' (')[0];

    activeServiceTx = { mode: 'DROP_OFF', customerName, phoneModel, jobSpec, visitor, popPos };

    document.getElementById('service-tx-badge').textContent = 'PAUSE • TERIMA SERVIS MASUK';
    document.getElementById('service-tx-mode-tag').textContent = 'Titip Servis Baru';
    document.getElementById('service-tx-mode-tag').className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300';
    document.getElementById('service-tx-customer').textContent = customerName;
    document.getElementById('service-tx-phone').textContent = phoneModel;
    document.getElementById('service-tx-desc').textContent = `Kerusakan: ${jobSpec.desc}`;
    document.getElementById('service-tx-fee-label').innerHTML = `Estimasi Jasa: <strong id="service-tx-fee" class="text-emerald-300">${formatRupiah(jobSpec.fee)}</strong>`;
    document.getElementById('service-tx-part').textContent = formatRupiah(jobSpec.partCost);
    document.getElementById('btn-service-tx-confirm-label').textContent = '🔧 Terima Servis (-1 Part)';
    addLiveFeedMessage('Rudi_Servis', `⏸ ${customerName} mau servis ${phoneModel} (${jobSpec.desc}). Game pause!`, 'chat');
  }

  document.getElementById('tradein-panel').classList.add('hidden');
  document.getElementById('service-tx-panel').classList.remove('hidden');
  playTone(580, 0.14, 'triangle', 0.06);
  syncHUD();
  focusCameraOnTransaction();
}

function confirmServiceTransaction(accept) {
  if (!activeServiceTx) return;
  const tx = activeServiceTx;

  if (accept) {
    if (tx.mode === 'PICKUP') {
      const idx = gameState.serviceQueue.indexOf(tx.job);
      if (idx !== -1) gameState.serviceQueue.splice(idx, 1);
      gameState.balance += tx.job.fee;
      gameState.totalRevenue += tx.job.fee;
      gameState.totalExpense += tx.job.partCost;
      gameState.serviceDone += 1;
      workAnimTimer = 0.7;
      playTone(760, 0.16, 'sine', 0.06);
      spawnFloatingPopup(`Ambil Servis +${formatShortRp(tx.job.fee)}`, tx.popPos, '#10b981');
      addLiveFeedMessage('Rudi_Servis', `📦 ${tx.job.customer} mengambil ${tx.job.phone} (+${formatRupiah(tx.job.fee)}). Game lanjut!`, 'sale');
    } else if (tx.mode === 'DROP_OFF' && gameState.spareparts > 0) {
      gameState.spareparts -= 1;
      gameState.serviceQueue.push({
        customer: tx.customerName,
        phone: tx.phoneModel,
        desc: tx.jobSpec.desc,
        fee: tx.jobSpec.fee,
        partCost: tx.jobSpec.partCost,
        progress: 0
      });
      workAnimTimer = 0.6;
      playTone(620, 0.14, 'triangle', 0.06);
      spawnFloatingPopup(`Servis Masuk: ${tx.jobSpec.desc}`, tx.popPos, '#06b6d4');
      addLiveFeedMessage('Rudi_Servis', `🔧 Servis ${tx.phoneModel} (${tx.jobSpec.desc}) diterima. Game lanjut!`, 'chat');
    }
  } else {
    addLiveFeedMessage('Rudi_Servis', '⏭️ Transaksi dilewati. Game dilanjutkan!', 'chat');
  }

  if (tx.visitor) {
    tx.visitor.state = 'WALKING';
    tx.visitor.targetPos.set(tx.visitor.dir === 1 ? 20 : -20, 0, tx.visitor.laneZ);
  }

  activeServiceTx = null;
  document.getElementById('service-tx-panel').classList.add('hidden');
  releaseCameraFromTransaction();
  checkStoryProgression();
  saveGame();
  syncHUD();
}

// FITUR: kurir tiba di etalase → serahkan kiriman pesanan kulakan. Inventaris
// (etalase HP/Aks & sparepart) bertambah sesuai pesanan yang dibayar di aplikasi.
// Dipanggil dari Visitor.update saat purpose COURIER selesai INTERACTING.
function receiveDelivery(courier) {
  const d = gameState.pendingDelivery;
  if (!d) {
    addLiveFeedMessage('Kurir', '🛵 Kiriman kosong / sudah diterima.', 'chat');
    return;
  }
  const wantUnits = (d.hpQty || 0) + (d.accQty || 0);
  const room = Math.max(0, gameState.maxStock - gameState.stock);
  const addUnits = Math.min(wantUnits, room);
  gameState.stock += addUnits;
  gameState.spareparts += (d.partsQty || 0);
  const overflow = wantUnits - addUnits;

  playTone(720, 0.18, 'sine', 0.07);
  spawnFloatingPopup(
    `📦 +${d.hpQty || 0}HP +${d.accQty || 0}Aks +${d.partsQty || 0}Part`,
    new THREE.Vector3(-0.75, 2.4, -2.2),
    '#10b981'
  );
  addLiveFeedMessage('Kurir', `🛵 Kiriman diterima: +${d.hpQty || 0} HP, +${d.accQty || 0} Aksesoris, +${d.partsQty || 0} Sparepart. Etalase terisi!`, 'sale');
  if (overflow > 0) {
    showToast(`📦 ${overflow} unit tidak muat (etalase penuh) — terbuang.`);
  }
  gameState.pendingDelivery = null;
  saveGame();
  syncHUD();
}

function resolveCustomerTransaction(visitor) {
  if (gameState.status !== 'BUKA') return;
  const name = visitor.isVip ? '👑 Sultan VIP' : CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const popPos = visitor.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));

  if (visitor.purpose === 'BUY_HP') {
    if (!visitor.isVip && gameState.usedPhones.length > 0 && Math.random() < 0.42) {
      const idx = Math.floor(Math.random() * gameState.usedPhones.length);
      const usedUnit = gameState.usedPhones.splice(idx, 1)[0];
      gameState.balance += usedUnit.sellPrice;
      gameState.totalRevenue += usedUnit.sellPrice;
      gameState.energy = Math.max(0, gameState.energy - 3);
      workAnimTimer = 0.7;
      playTone(720, 0.14, 'sine', 0.06);
      spawnFloatingPopup(`Laku Bekas +${formatShortRp(usedUnit.sellPrice)}`, popPos, '#a855f7');
      addLiveFeedMessage(name, `Beli HP bekas ${usedUnit.name} (${formatRupiah(usedUnit.sellPrice)})`, 'sale');
    } else {
      if (gameState.stock <= 0) {
        showToast('⚠️ Stok etalase HP habis! Kulakan dulu ya Rudi.');
        return;
      }
      const phones = catalogData.phones;
      const phone = visitor.isVip
        ? phones[Math.min(phones.length - 1, 4 + Math.floor(Math.random() * 3))]
        : phones[Math.floor(Math.random() * Math.min(phones.length, 4))];

      gameState.stock -= 1;
      gameState.balance += phone.newPrice;
      gameState.totalRevenue += phone.newPrice;
      gameState.totalExpense += phone.newCost;
      gameState.energy = Math.max(0, gameState.energy - 3.5);
      workAnimTimer = 0.7;
      playTone(680, 0.12, 'sine', 0.06);
      spawnFloatingPopup(`Laku ${phone.name.split(' ')[0]} +${formatShortRp(phone.newPrice)}`, popPos, '#10b981');
      addLiveFeedMessage(name, `Beli ${phone.name} (${formatRupiah(phone.newPrice)})`, 'sale');
    }
  } else if (visitor.purpose === 'ACCESSORY') {
    if (gameState.stock <= 0) {
      showToast('⚠️ Stok aksesori habis! Klik Kulakan Aks.');
      return;
    }
    const acc = catalogData.accessories[Math.floor(Math.random() * catalogData.accessories.length)];
    gameState.stock -= 1;
    gameState.balance += acc.price;
    gameState.totalRevenue += acc.price;
    gameState.totalExpense += acc.cost;
    gameState.energy = Math.max(0, gameState.energy - 1.5);
    workAnimTimer = 0.5;
    playTone(600, 0.1, 'sine', 0.05);
    spawnFloatingPopup(`${acc.name.split(' ')[0]} +${formatShortRp(acc.price)}`, popPos, '#f59e0b');
    addLiveFeedMessage(name, `Beli ${acc.name} (${formatRupiah(acc.price)})`, 'sale');
  }

  checkStoryProgression();
  saveGame();
  syncHUD();
}

function sellUsedPhoneById(id) {
  const idx = gameState.usedPhones.findIndex((u) => u.id === id);
  if (idx === -1) return;
  const unit = gameState.usedPhones.splice(idx, 1)[0];
  gameState.balance += unit.sellPrice;
  gameState.totalRevenue += unit.sellPrice;
  playTone(720, 0.14, 'sine', 0.06);
  spawnFloatingPopup(`Jual ${unit.name.split(' ')[0]} +${formatShortRp(unit.sellPrice)}`, new THREE.Vector3(-0.75, 2.2, -1.8), '#a855f7');
  addLiveFeedMessage('Rudi', `Menjual HP bekas ${unit.name} (${formatRupiah(unit.sellPrice)})`, 'sale');
  checkStoryProgression();
  saveGame();
  syncHUD();
}

function checkStoryProgression() {
  if (gameState.chapterUnlocked === 1 && gameState.balance >= 5000000) {
    gameState.chapterUnlocked = 2;
    gameState.maxStock += 4;
    rebuildDisplayAndShelf(catalogData.phones, gameState.maxStock);
    showToast('📖 Babak 2 Terbuka: Modal Tumbuh! Rak diperluas +4');
  } else if (gameState.chapterUnlocked === 2 && (gameState.balance >= 8500000 || gameState.serviceDone >= 5)) {
    gameState.chapterUnlocked = 3;
    gameState.maxStock += 4;
    rebuildDisplayAndShelf(catalogData.phones, gameState.maxStock);
    showToast('🏆 Babak 3 Terbuka: Rudi Cell jadi Juragan HP & Servis Mal!');
  }
}
