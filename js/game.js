const STORAGE_KEY = 'rudi_cell_3d_multifile_v1';

const FALLBACK_CATALOG = {
  phones: [
    { name: 'Redmin Note 13 (8/128GB)', newPrice: 2199000, newCost: 1920000, usedBuy: 1350000, usedSell: 1650000, color: 0x0ea5e9 },
    { name: 'Galaksi A15 (8/128GB)', newPrice: 2499000, newCost: 2180000, usedBuy: 1500000, usedSell: 1850000, color: 0x1e293b },
    { name: 'Realmi C67 (8/128GB)', newPrice: 1999000, newCost: 1740000, usedBuy: 1150000, usedSell: 1450000, color: 0x10b981 },
    { name: 'Infinik Note 40 (8/256GB)', newPrice: 2399000, newCost: 2080000, usedBuy: 1400000, usedSell: 1720000, color: 0xf59e0b },
    { name: 'Poko X6 Pro 5G (12/512GB)', newPrice: 4399000, newCost: 3920000, usedBuy: 2850000, usedSell: 3350000, color: 0xeab308 },
    { name: 'Galaksi A55 5G (8/256GB)', newPrice: 5299000, newCost: 4750000, usedBuy: 3450000, usedSell: 3950000, color: 0x6366f1 },
    { name: 'iPone 11 (128GB Resmi)', newPrice: 5999000, newCost: 5350000, usedBuy: 3600000, usedSell: 4250000, color: 0xf43f5e }
  ],
  accessories: [
    { name: 'Charger Fast 33W Ori', price: 135000, cost: 75000 },
    { name: 'TWS Bluetooth Earbuds', price: 165000, cost: 95000 },
    { name: 'Tempered Glass + Softcase', price: 65000, cost: 22000 },
    { name: 'Kabel Data Type-C Braided', price: 55000, cost: 20000 }
  ],
  services: [
    { desc: 'Ganti Baterai Ori', fee: 220000, partCost: 95000 },
    { desc: 'Ganti LCD Fullset', fee: 450000, partCost: 240000 },
    { desc: 'Servis Konektor Cas', fee: 135000, partCost: 35000 },
    { desc: 'Flash Software & Pola', fee: 90000, partCost: 10000 }
  ],
  usedConditions: [
    { label: 'Fullset Mulus 97%', hiddenDefect: false, bonusSell: 100000 },
    { label: 'Batangan Normal 92%', hiddenDefect: false, bonusSell: 0 },
    { label: 'Lecet Pemakaian (Normal)', hiddenDefect: false, bonusSell: 0 },
    { label: 'Mulus (Baterai Agak Drop)', hiddenDefect: true, repairCost: 180000 }
  ]
};

let catalogData = FALLBACK_CATALOG;

const gameState = {
  status: 'BUKA',
  balance: 3500000,
  totalRevenue: 0,
  totalExpense: 0,
  stock: 8,
  maxStock: 16,
  usedPhones: [
    {
      id: 'used-init-1',
      name: 'Redmin Note 13 (8/128GB)',
      buyPrice: 1350000,
      sellPrice: 1650000,
      condition: 'Fullset Mulus 97%'
    }
  ],
  spareparts: 4,
  serviceQueue: [
    { customer: 'Mas_Doni', phone: 'Galaksi A15', desc: 'Ganti Baterai Ori', fee: 220000, partCost: 95000, progress: 1.0 }
  ],
  serviceDone: 0,
  energy: 85,
  maxEnergy: 100,
  mallMinutes: 10 * 60,
  promoTimer: 0,
  chapterUnlocked: 1,
  isPortraitPreview: false
};

let activeTradeIn = null;
let activeServiceTx = null;
let visitors = [];
let workAnimTimer = 0;

const CUSTOMERS = [
  'Rina_Shop', 'BudiSantoso', 'Neng_Giska', 'Kang_Ujang', 'DinaMall',
  'Pak_RT', 'Sari_Wangi', 'Aldi_Gaming', 'Teh_Melati', 'Bang_Jek'
];

const containerEl = document.getElementById('canvas-container');
const floatingLayerEl = document.getElementById('floating-layer');

function isGamePausedForTransaction() {
  return Boolean(activeTradeIn || activeServiceTx);
}

function formatRupiah(num) {
  return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
}

function formatShortRp(num) {
  if (Math.abs(num) >= 1000000) {
    return `Rp ${(num / 1000000).toFixed(2).replace(/\.00$/, '')}jt`;
  }
  return `Rp ${Math.round(num / 1000)}rb`;
}

async function loadCatalogJSON() {
  try {
    const res = await fetch('./data/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    catalogData = {
      phones: Array.isArray(json.phones) && json.phones.length ? json.phones : FALLBACK_CATALOG.phones,
      accessories: Array.isArray(json.accessories) && json.accessories.length ? json.accessories : FALLBACK_CATALOG.accessories,
      services: Array.isArray(json.services) && json.services.length ? json.services : FALLBACK_CATALOG.services,
      usedConditions: Array.isArray(json.usedConditions) && json.usedConditions.length ? json.usedConditions : FALLBACK_CATALOG.usedConditions
    };
  } catch (_) {
    catalogData = FALLBACK_CATALOG;
  }
}

class Visitor {
  constructor(idx, isVip = false, forcePurpose = null) {
    this.idx = idx;
    this.isVip = isVip;
    this.forcePurpose = forcePurpose;
    this.mesh = createChar(isVip ? 0xfbbf24 : OUTFIT_COLORS[idx % OUTFIT_COLORS.length], isVip || Math.random() < 0.3, false);
    if (isVip) this.mesh.scale.set(1.14, 1.14, 1.14);
    scene.add(this.mesh);
    this.reset(true);
  }

  reset(initial = false) {
    this.dir = Math.random() < 0.5 ? 1 : -1;
    const lanes = [1.4, 2.8, 4.3];
    this.laneZ = lanes[this.idx % lanes.length] + (Math.random() - 0.5) * 0.3;
    this.speed = this.isVip ? 2.5 : (1.55 + Math.random() * 0.75);
    this.state = 'WALKING';
    this.waitTimer = 0;
    this.hasVisited = false;

    if (this.forcePurpose) {
      this.purpose = this.forcePurpose;
    } else if (this.isVip) {
      this.purpose = 'BUY_HP';
    } else {
      const roll = Math.random();
      if (roll < 0.24) this.purpose = 'BUY_HP';
      else if (roll < 0.48) this.purpose = 'SELL_USED';
      else if (roll < 0.74) this.purpose = 'ACCESSORY';
      else this.purpose = 'SERVICE';
    }

    const stopProb = (this.isVip || this.forcePurpose) ? 1.0 : (gameState.promoTimer > 0 ? 0.62 : 0.34);
    this.willStop = Math.random() < stopProb;

    const startX = initial ? (Math.random() - 0.5) * 32 : (this.dir === 1 ? -19 - Math.random() * 5 : 19 + Math.random() * 5);
    this.mesh.position.set(startX, 0, this.laneZ);
    this.targetPos = new THREE.Vector3(this.dir === 1 ? 20 : -20, 0, this.laneZ);
  }

  update(delta, all) {
    if (isGamePausedForTransaction()) {
      this.animateWalk(0, delta);
      return;
    }

    if (this.state === 'INTERACTING') {
      this.waitTimer -= delta;
      this.mesh.rotation.y = Math.PI;
      this.animateWalk(0, delta);
      if (this.waitTimer <= 0) {
        if (this.purpose === 'SELL_USED' && !activeTradeIn && !activeServiceTx) {
          startLiveTradeInVote(this);
        } else if (this.purpose === 'SERVICE' && !activeTradeIn && !activeServiceTx) {
          startServiceTransactionPause(this);
        } else {
          resolveCustomerTransaction(this);
          this.state = 'WALKING';
          this.targetPos.set(this.dir === 1 ? 20 : -20, 0, this.laneZ);
          if (this.isVip || this.forcePurpose) {
            scene.remove(this.mesh);
            this.removeMe = true;
          }
        }
      }
      return;
    }

    if (
      gameState.status === 'BUKA' &&
      this.willStop &&
      !this.hasVisited &&
      Math.abs(this.mesh.position.x - POSITIONS.stopZone.x) < 2.2
    ) {
      this.hasVisited = true;
      this.state = 'APPROACHING';
      this.targetPos.set(POSITIONS.stopZone.x + (Math.random() - 0.5) * 2.0, 0, POSITIONS.stopZone.z + (Math.random() - 0.5) * 0.3);
    }

    let mult = 1.0;
    for (let i = 0; i < all.length; i++) {
      const o = all[i];
      if (o === this || o.removeMe) continue;
      if (this.mesh.position.distanceTo(o.mesh.position) < 0.85 && Math.sign(o.mesh.position.x - this.mesh.position.x) === this.dir) {
        mult = 0.25;
        break;
      }
    }

    const dx = this.targetPos.x - this.mesh.position.x;
    const dz = this.targetPos.z - this.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.16) {
      const curSpd = this.speed * mult;
      this.mesh.position.x += (dx / dist) * curSpd * delta;
      this.mesh.position.z += (dz / dist) * curSpd * delta;
      this.mesh.rotation.y = Math.atan2(dx, dz);
      this.animateWalk(curSpd, delta);
    } else if (this.state === 'APPROACHING') {
      if (gameState.status === 'BUKA') {
        if ((this.purpose === 'SELL_USED' || this.purpose === 'SERVICE') && isGamePausedForTransaction()) {
          this.state = 'WALKING';
          this.targetPos.set(this.dir === 1 ? 20 : -20, 0, this.laneZ);
          return;
        }
        this.state = 'INTERACTING';
        this.waitTimer = this.isVip ? 2.0 : (0.9 + Math.random() * 0.6);
      } else {
        this.state = 'WALKING';
        this.targetPos.set(this.dir === 1 ? 20 : -20, 0, this.laneZ);
      }
    } else {
      this.reset(false);
    }
  }

  animateWalk(spd, delta) {
    const { leftLeg, rightLeg } = this.mesh.userData;
    if (spd > 0.05) {
      this.mesh.userData.walkPhase += delta * spd * 7.5;
      const s = Math.sin(this.mesh.userData.walkPhase) * 0.45;
      leftLeg.rotation.x = s;
      rightLeg.rotation.x = -s;
      this.mesh.position.y = Math.abs(Math.cos(this.mesh.userData.walkPhase)) * 0.04;
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      this.mesh.position.y = 0;
    }
  }
}

function spawnVisitors(n) {
  for (let i = 0; i < n; i++) visitors.push(new Visitor(i, false));
}

function spawnVipCustomer(sender = 'Sultan_LIVE') {
  const vip = new Visitor(visitors.length + 1, true, 'BUY_HP');
  vip.dir = 1;
  vip.laneZ = 1.2;
  vip.mesh.position.set(-9, 0, 1.2);
  vip.willStop = true;
  visitors.push(vip);
  playTone(780, 0.2, 'triangle', 0.08);
  addLiveFeedMessage(sender, '👑 Gift Sultan Beli HP! Pembeli flagship menuju etalase!', 'gift');
  showToast('👑 Pembeli VIP menuju Etalase HP!');
}

function spawnTradeInCustomer(sender = 'Penonton_LIVE') {
  if (isGamePausedForTransaction()) {
    showToast('⏸ Masih ada transaksi yang sedang di-pause!');
    return;
  }
  if (gameState.status !== 'BUKA') setTenantStatus('BUKA');
  const seller = new Visitor(visitors.length + 1, false, 'SELL_USED');
  seller.dir = 1;
  seller.laneZ = 1.1;
  seller.mesh.position.set(-7.5, 0, 1.1);
  seller.willStop = true;
  visitors.push(seller);
  addLiveFeedMessage(sender, '📲 Pelanggan datang mau jual HP bekas ke Rudi Cell!', 'gift');
  showToast('📲 Pelanggan bawa HP bekas menuju etalase!');
}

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
  checkStoryProgression();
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

function hasFrontCustomerActivity() {
  if (isGamePausedForTransaction()) return true;
  for (let i = 0; i < visitors.length; i++) {
    const v = visitors[i];
    if (!v.removeMe && (v.state === 'APPROACHING' || v.state === 'INTERACTING')) {
      return true;
    }
  }
  return false;
}

function updateRudi(delta) {
  if (!rudiGroup) return;

  const paused = isGamePausedForTransaction();
  const frontBusy = hasFrontCustomerActivity();
  const shouldWorkService = (
    gameState.status === 'BUKA' &&
    !frontBusy &&
    gameState.serviceQueue.some((j) => j.progress < 1)
  );

  let target = POSITIONS.counterWork;
  let activityText = paused ? 'Sedang Transaksi (Pause)' : 'Jaga Etalase HP';

  if (gameState.status === 'ISTIRAHAT' && !paused) {
    target = POSITIONS.loungeBench;
    activityText = 'Istirahat di Bangku';
  } else if (shouldWorkService) {
    target = POSITIONS.serviceDesk;
    const curJob = gameState.serviceQueue.find((j) => j.progress < 1);
    activityText = `Servis: ${curJob.phone} (${Math.round(curJob.progress * 100)}%)`;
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
    } else if (!paused && shouldWorkService) {
      rudiGroup.position.y = 0;
      rightArm.rotation.x = -0.95 + Math.sin(performance.now() * 0.015) * 0.3;
      setServicePhoneVisible(true);

      const job = gameState.serviceQueue.find((j) => j.progress < 1);
      if (job) {
        job.progress = Math.min(1, job.progress + delta * 0.16);
        if (job.progress >= 1) {
          gameState.energy = Math.max(0, gameState.energy - 3);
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
            spawnFloatingPopup('Servis Bekas Beres!', new THREE.Vector3(2.05, 2.2, -2.1), '#a855f7');
            addLiveFeedMessage('Rudi_Servis', `🛠️ ${job.phone} selesai diperbaiki & masuk Etalase Bekas!`, 'sale');
          } else {
            playTone(760, 0.16, 'sine', 0.06);
            spawnFloatingPopup('Siap Diambil!', new THREE.Vector3(2.05, 2.2, -2.1), '#06b6d4');
            addLiveFeedMessage('Rudi_Servis', `✅ Servis ${job.phone} (${job.desc}) selesai & siap diambil ${job.customer}!`, 'sale');
          }
          saveGame();
          syncHUD();
        }
      }
    } else {
      rudiGroup.position.y = 0;
      setServicePhoneVisible(gameState.serviceQueue.length > 0);
      if (!paused && workAnimTimer > 0) {
        workAnimTimer -= delta;
        rightArm.rotation.x = -0.9 + Math.sin(workAnimTimer * 18) * 0.35;
      } else {
        rightArm.rotation.x = 0;
      }
    }
  }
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

function boostEnergy(amt = 30, msg = '☕ Mental Rudi pulih!') {
  gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + amt);
  playTone(720, 0.15, 'sine', 0.06);
  spawnFloatingPopup(`+${amt}% Mental`, rudiGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0)), '#38bdf8');
  showToast(msg);
  saveGame();
  syncHUD();
}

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

function saveGame() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      status: gameState.status,
      balance: gameState.balance,
      totalRevenue: gameState.totalRevenue,
      totalExpense: gameState.totalExpense,
      stock: gameState.stock,
      maxStock: gameState.maxStock,
      usedPhones: gameState.usedPhones,
      spareparts: gameState.spareparts,
      serviceQueue: gameState.serviceQueue,
      serviceDone: gameState.serviceDone,
      energy: gameState.energy,
      chapterUnlocked: gameState.chapterUnlocked
    }));
  } catch (_) {}
}

function loadGame() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.assign(gameState, parsed);
      if (!Array.isArray(gameState.usedPhones)) gameState.usedPhones = [];
      if (!Array.isArray(gameState.serviceQueue)) gameState.serviceQueue = [];
    }
  } catch (_) {}
}

function bindEvents() {
  document.getElementById('btn-toggle-open').addEventListener('click', () => {
    setTenantStatus(gameState.status === 'BUKA' ? 'TUTUP' : 'BUKA',
      gameState.status === 'BUKA' ? '🔒 Rudi Cell ditutup sementara.' : '🟢 Rudi Cell dibuka!');
  });

  document.getElementById('btn-quick-restock').addEventListener('click', () => restockItem('acc', false));
  document.getElementById('btn-buy-acc').addEventListener('click', () => restockItem('acc', false));
  document.getElementById('btn-buy-hp').addEventListener('click', () => restockItem('hp', false));
  document.getElementById('btn-buy-parts').addEventListener('click', () => restockItem('parts', false));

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
    btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam));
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

  window.addEventListener('resize', () => resizeScene3D(containerEl));
}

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
  addLiveFeedMessage('Kisah_Rudi', 'Struktur multi-file & catalog.json aktif! Game otomatis pause saat jual bekas atau servis.', 'chat');
  animate(performance.now());
};
