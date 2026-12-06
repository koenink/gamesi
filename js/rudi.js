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
