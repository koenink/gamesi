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
      if (roll < 0.20) this.purpose = 'BUY_HP';
      else if (roll < 0.40) this.purpose = 'SELL_USED';
      else if (roll < 0.62) this.purpose = 'ACCESSORY';
      else if (roll < 0.80) this.purpose = 'SERVICE';
      else this.purpose = 'NEIGHBOR';
    }

    const dtLv = (gameState.upgrades && gameState.upgrades.dayaTarikLevel) || 0;
    const baseStop = gameState.promoTimer > 0 ? 0.65 : 0.42;
    const stopProb = (this.isVip || this.forcePurpose) ? 1.0 : Math.min(0.92, baseStop + dtLv * 0.08);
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
        if (this.purpose === 'NEIGHBOR') {
          this.state = 'WALKING';
          this.targetPos.set(this.dir === 1 ? 20 : -20, 0, this.laneZ);
        } else if (this.purpose === 'SELL_USED' && !activeTradeIn && !activeServiceTx) {
          startLiveTradeInVote(this);
        } else if (this.purpose === 'SERVICE' && !activeTradeIn && !activeServiceTx) {
          startServiceTransactionPause(this);
        } else if (this.purpose === 'COURIER') {
          receiveDelivery(this);
          this.state = 'WALKING';
          this.targetPos.set(this.dir === 1 ? 20 : -20, 0, this.laneZ);
          scene.remove(this.mesh);
          this.removeMe = true;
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
      this.willStop &&
      !this.hasVisited &&
      this.purpose === 'NEIGHBOR' &&
      Math.abs(this.mesh.position.x - POSITIONS.neighborLeftSpot.x) < 1.8
    ) {
      this.hasVisited = true;
      this.state = 'APPROACHING';
      this.targetPos.set(POSITIONS.neighborLeftSpot.x + (Math.random() - 0.5) * 0.8, 0, POSITIONS.neighborLeftSpot.z);
    } else if (
      this.willStop &&
      !this.hasVisited &&
      this.purpose === 'NEIGHBOR' &&
      Math.abs(this.mesh.position.x - POSITIONS.neighborRightSpot.x) < 1.8
    ) {
      this.hasVisited = true;
      this.state = 'APPROACHING';
      this.targetPos.set(POSITIONS.neighborRightSpot.x + (Math.random() - 0.5) * 0.8, 0, POSITIONS.neighborRightSpot.z);
    } else if (
      (gameState.status === 'BUKA' || this.purpose === 'COURIER') &&
      this.willStop &&
      !this.hasVisited &&
      this.purpose !== 'NEIGHBOR' &&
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
      if (gameState.status === 'BUKA' || this.purpose === 'NEIGHBOR' || this.purpose === 'COURIER') {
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
  // OPTIMASI TABLET: hormati MAX_VISITORS — jangan spawn melebihi cap.
  // FITUR UPGRADE: Daya Tarik memberi peluang visitor VIP otomatis (+3%/level).
  const dtLv = (gameState.upgrades && gameState.upgrades.dayaTarikLevel) || 0;
  const vipChance = dtLv * 0.03;
  for (let i = 0; i < n; i++) {
    if (visitors.length >= MAX_VISITORS) break;
    visitors.push(new Visitor(visitors.length, Math.random() < vipChance));
  }
}

function spawnVipCustomer(sender = 'Sultan_LIVE') {
  // OPTIMASI TABLET: jika koridor penuh, singkirkan 1 visitor NEIGHBOR/walking
  // terlama agar VIP (dari gift) tetap masuk. Tidak ada slot → beri toast.
  if (visitors.length >= MAX_VISITORS) {
    const idx = visitors.findIndex((v) => !v.removeMe && (v.purpose === 'NEIGHBOR' || v.state === 'WALKING'));
    if (idx !== -1) {
      scene.remove(visitors[idx].mesh);
      visitors.splice(idx, 1);
    } else {
      showToast('👥 Koridor padat! Coba lagi sebentar.');
      return;
    }
  }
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
  // OPTIMASI TABLET: tolak spawn jika koridor sudah penuh.
  if (visitors.length >= MAX_VISITORS) {
    showToast('👥 Koridor padat! Coba lagi sebentar.');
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

// FITUR: kurir membawa kiriman pesanan kulakan dari aplikasi belanja. Kurir
// berjalan ke etalase, menyerahkan kotak (receiveDelivery), lalu pulang.
function spawnCourier() {
  if (visitors.length >= MAX_VISITORS) {
    const idx = visitors.findIndex((v) => !v.removeMe && (v.purpose === 'NEIGHBOR' || v.state === 'WALKING'));
    if (idx !== -1) {
      scene.remove(visitors[idx].mesh);
      visitors.splice(idx, 1);
    } else {
      showToast('👥 Koridor padat, kurir menunggu di luar...');
      return false;
    }
  }
  const c = new Visitor(visitors.length + 1, false, 'COURIER');
  c.dir = 1;
  c.laneZ = 1.1;
  c.mesh.position.set(-8.5, 0, 1.1);
  c.targetPos.set(20, 0, 1.1); // arahkan jalan ke +x (lewati stopZone etalase)
  c.willStop = true;
  c.speed = 1.7 * ((gameState.upgrades && gameState.upgrades.kurirKilat) ? 1.5 : 1);
  attachDeliveryBox(c.mesh);
  visitors.push(c);
  playTone(540, 0.16, 'triangle', 0.06);
  addLiveFeedMessage('Kurir', '🛵 Kurir berangkat membawa pesanan kulakan Rudi!', 'gift');
  return true;
}
