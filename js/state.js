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
  isPortraitPreview: false,
  timeScale: 1,
  pendingDelivery: null,
  upgrades: { etalaseLevel: 0, asistenLevel: 0, dayaTarikLevel: 0, kurirKilat: false }
};

let activeTradeIn = null;
let activeServiceTx = null;
let visitors = [];
let workAnimTimer = 0;

const CUSTOMERS = [
  'Rina_Shop', 'BudiSantoso', 'Neng_Giska', 'Kang_Ujang', 'DinaMall',
  'Pak_RT', 'Sari_Wangi', 'Aldi_Gaming', 'Teh_Melati', 'Bang_Jek'
];

// OPTIMASI TABLET: batas maksimum visitor aktif di layar. Cek tabrakan antar
// visitor adalah O(n²), jadi n=24 → 576 cek/frame (masih ringan). Tanpa cap,
// tap penonton TikTok bisa melonjakkan visitor dan menyebabkan lag mendadak.
const MAX_VISITORS = 24;

// FITUR: kecepatan waktu (Lambat/Normal/Cepat). timeScale mengalikan delta untuk
// clock mal, timer promo, gerak visitor, dan gerak Rudi. Kamera & FPS tetap
// real-time. Saat pause transaksi, world dibekukan jadi timeScale tak berdampak.
const TIME_SPEEDS = { slow: 0.5, normal: 1, fast: 2 };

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
      chapterUnlocked: gameState.chapterUnlocked,
      timeScale: gameState.timeScale,
      pendingDelivery: gameState.pendingDelivery,
      upgrades: gameState.upgrades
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
  // FITUR UPGRADE: pastikan struktur upgrades lengkap & maxStock konsisten dgn level etalase.
  const defUp = { etalaseLevel: 0, asistenLevel: 0, dayaTarikLevel: 0, kurirKilat: false };
  gameState.upgrades = Object.assign(defUp, gameState.upgrades || {});
  gameState.maxStock = 16 + (gameState.upgrades.etalaseLevel || 0) * 4;
}
