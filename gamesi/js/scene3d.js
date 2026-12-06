const POSITIONS = {
  counterWork: new THREE.Vector3(-0.75, 0, -2.45),
  serviceDesk: new THREE.Vector3(2.05, 0, -2.55),
  loungeBench: new THREE.Vector3(8.5, 0, 1.55),
  stopZone: new THREE.Vector3(-0.6, 0, -0.35),
  neighborLeftSpot: new THREE.Vector3(-6.6, 0, 0.35),
  neighborRightSpot: new THREE.Vector3(7.4, 0, 0.35)
};

const CAMERA_PRESETS = {
  corridor: { pos: new THREE.Vector3(6.8, 5.4, 8.8), target: new THREE.Vector3(0.2, 1.1, -1.0) },
  counter:  { pos: new THREE.Vector3(-0.6, 2.5, 3.6), target: new THREE.Vector3(-0.6, 1.15, -1.8) },
  service:  { pos: new THREE.Vector3(3.6, 2.7, 2.6), target: new THREE.Vector3(2.05, 1.1, -2.2) },
  lounge:   { pos: new THREE.Vector3(12.2, 4.2, 7.6), target: new THREE.Vector3(8.2, 0.9, 1.6) }
};

const OUTFIT_COLORS = [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x06b6d4];
const SKIN_TONES = [0xfcd5b5, 0xe8b48a, 0xd49a6a, 0xf5cba7];

let scene, camera, renderer;
let rudiGroup;
let displayPhones = [];
let backBoxes = [];
let statusSignMesh;
let serviceLampLight;
let servicePhoneMesh;

const cameraRig = {
  currentPos: CAMERA_PRESETS.corridor.pos.clone(),
  desiredPos: CAMERA_PRESETS.corridor.pos.clone(),
  currentTarget: CAMERA_PRESETS.corridor.target.clone(),
  desiredTarget: CAMERA_PRESETS.corridor.target.clone(),
  yawOffset: 0,
  pitchOffset: 0,
  isDragging: false,
  lastX: 0,
  lastY: 0
};

function createTextTexture(text, bgColor, textColor, width = 512, height = 128, fontSize = 48) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.fillStyle = textColor;
  ctx.font = `800 ${fontSize}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function initScene3D(containerEl, phonesCatalog, maxStock) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbeafe);
  scene.fog = new THREE.FogExp2(0xdbeafe, 0.015);

  const w = containerEl.clientWidth || window.innerWidth;
  const h = containerEl.clientHeight || window.innerHeight;
  camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
  camera.position.copy(cameraRig.currentPos);
  camera.lookAt(cameraRig.currentTarget);

  // OPTIMASI TABLET: antialias dimatikan pada layar high-DPR (sudah halus secara
  // alami), pixel ratio dicapai 1.5 (cukup tajam, jauh lebih ringan dari 2), dan
  // shadow type diturunkan dari PCFSoftShadowMap ke PCFShadowMap (lebih ringan).
  const dpr = window.devicePixelRatio || 1;
  renderer = new THREE.WebGLRenderer({
    antialias: dpr < 2,
    powerPreference: 'high-performance',
    alpha: false
  });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(dpr, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // Tangani kehilangan context WebGL (umum di tablet saat ganti app/notifikasi):
  // hentikan render sampai context pulih. Tanpa ini, game bisa blank hitam permanen.
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    window.__webglContextLost = true;
    if (window.__showToastSafe) window.__showToastSafe('⚠️ Grafis terputar sebentar — kembali ke app untuk pulih.');
  }, false);
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    window.__webglContextLost = false;
    if (renderer) renderer.clear();
  }, false);

  containerEl.innerHTML = '';
  containerEl.appendChild(renderer.domElement);

  setupLights();
  buildMallAndKios(phonesCatalog, maxStock);
  buildNeighborTenants();
  buildMallPillarsAndSigns();
  buildRudi();
  setupCameraInteraction();
}

function setupLights() {
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.75);
  dirLight.position.set(8, 16, 10);
  dirLight.castShadow = true;
  // OPTIMASI TABLET: shadow map 512 (sebelumnya 1024) = ~4× lebih ringan digambar
  // per frame, masih cukup tajam untuk skala kios mal ini.
  dirLight.shadow.mapSize.width = 512;
  dirLight.shadow.mapSize.height = 512;
  const d = 18;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  const displayLight = new THREE.PointLight(0x7dd3fc, 1.0, 9);
  displayLight.position.set(-0.75, 2.8, -1.8);
  scene.add(displayLight);

  serviceLampLight = new THREE.PointLight(0xfef08a, 0.9, 6);
  serviceLampLight.position.set(2.05, 2.2, -1.9);
  scene.add(serviceLampLight);
}

function buildMallAndKios(phonesCatalog, maxStock) {
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const ctx = tileCanvas.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);

  const floorTex = new THREE.CanvasTexture(tileCanvas);
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(24, 10);
  floorTex.encoding = THREE.sRGBEncoding;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 22),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const runner = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.01, 2.2);
  runner.receiveShadow = true;
  scene.add(runner);

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(58, 6.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
  );
  backWall.position.set(0, 3.25, -5.2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const railBaseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, roughness: 0.15 });
  const rBot = new THREE.Mesh(new THREE.BoxGeometry(58, 0.25, 0.25), railBaseMat);
  rBot.position.set(0, 0.125, 6.2);
  scene.add(rBot);
  const rGl = new THREE.Mesh(new THREE.BoxGeometry(58, 0.95, 0.08), glassMat);
  rGl.position.set(0, 0.72, 6.2);
  scene.add(rGl);
  const rTop = new THREE.Mesh(new THREE.BoxGeometry(58, 0.1, 0.22), railBaseMat);
  rTop.position.set(0, 1.22, 6.2);
  scene.add(rTop);

  const kiosFloor = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.06, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 })
  );
  kiosFloor.position.set(0.2, 0.03, -3.1);
  kiosFloor.receiveShadow = true;
  scene.add(kiosFloor);

  // Etalase Display HP
  const displayBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.52, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  displayBase.position.set(-0.9, 0.26, -1.65);
  displayBase.castShadow = true;
  displayBase.receiveShadow = true;
  scene.add(displayBase);

  const displayTray = new THREE.Mesh(
    new THREE.BoxGeometry(3.64, 0.05, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  displayTray.position.set(-0.9, 0.54, -1.65);
  scene.add(displayTray);

  const showcaseGlass = new THREE.Mesh(
    new THREE.BoxGeometry(3.76, 0.52, 0.88),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.32,
      roughness: 0.08,
      metalness: 0.15
    })
  );
  showcaseGlass.position.set(-0.9, 0.80, -1.65);
  scene.add(showcaseGlass);

  const showcaseTopFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.84, 0.06, 0.94),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.3 })
  );
  showcaseTopFrame.position.set(-0.9, 1.08, -1.65);
  scene.add(showcaseTopFrame);

  const showcaseLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.32),
    new THREE.MeshBasicMaterial({ map: createTextTexture('ETALASE DISPLAY HP', '#0284c7', '#ffffff', 512, 96, 36) })
  );
  showcaseLabel.position.set(-0.9, 0.28, -1.18);
  scene.add(showcaseLabel);

  // Meja Servis
  const serviceDeskBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.92, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  serviceDeskBody.position.set(2.15, 0.46, -1.75);
  serviceDeskBody.castShadow = true;
  serviceDeskBody.receiveShadow = true;
  scene.add(serviceDeskBody);

  const serviceDeskTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.08, 1.04),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 })
  );
  serviceDeskTop.position.set(2.15, 0.96, -1.75);
  serviceDeskTop.castShadow = true;
  scene.add(serviceDeskTop);

  const antiStaticMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.02, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 })
  );
  antiStaticMat.position.set(2.15, 1.01, -1.75);
  scene.add(antiStaticMat);

  servicePhoneMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.025, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 })
  );
  servicePhoneMesh.position.set(2.1, 1.035, -1.75);
  servicePhoneMesh.rotation.y = 0.25;
  scene.add(servicePhoneMesh);

  const toolStation = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.22, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
  );
  toolStation.position.set(2.75, 1.11, -1.85);
  toolStation.castShadow = true;
  scene.add(toolStation);

  const lampStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.65, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
  );
  lampStand.position.set(2.85, 1.32, -1.5);
  scene.add(lampStand);

  const lampHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.06, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 })
  );
  lampHead.position.set(2.65, 1.62, -1.55);
  scene.add(lampHead);

  const serviceLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.32),
    new THREE.MeshBasicMaterial({ map: createTextTexture('MEJA SERVIS', '#d97706', '#ffffff', 384, 96, 38) })
  );
  serviceLabel.position.set(2.15, 0.55, -1.26);
  scene.add(serviceLabel);

  const backShelf = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 2.5, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  backShelf.position.set(0.2, 1.25, -4.65);
  backShelf.castShadow = true;
  backShelf.receiveShadow = true;
  scene.add(backShelf);

  rebuildDisplayAndShelf(phonesCatalog, maxStock);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 0.85, 4.0),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  fascia.position.set(0.2, 3.7, -3.1);
  fascia.castShadow = true;
  scene.add(fascia);

  const signTex = createTextTexture('RUDI CELL • JUAL BELI HP & SERVIS', '#2563eb', '#ffffff', 640, 128, 38);
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.68), new THREE.MeshBasicMaterial({ map: signTex }));
  signMesh.position.set(0.2, 3.7, -1.09);
  scene.add(signMesh);

  statusSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.45, 0.08),
    new THREE.MeshBasicMaterial({ map: createTextTexture('BUKA', '#10b981', '#ffffff', 256, 128, 52) })
  );
  statusSignMesh.position.set(-2.45, 1.35, -1.65);
  scene.add(statusSignMesh);

  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.14, 0.75),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
  );
  bench.position.set(8.5, 0.48, 2.2);
  bench.castShadow = true;
  scene.add(bench);

  [-0.95, 0.95].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.65), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    leg.position.set(8.5 + lx, 0.24, 2.2);
    leg.castShadow = true;
    scene.add(leg);
  });

  [{ x: -4.6, z: 0.2 }, { x: 5.0, z: 0.2 }, { x: 10.6, z: 2.2 }].forEach((p) => {
    const pg = new THREE.Group();
    pg.position.set(p.x, 0, p.z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.55, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    pot.position.y = 0.275;
    pot.castShadow = true;
    pg.add(pot);
    const fol = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 1), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    fol.position.y = 0.85;
    fol.castShadow = true;
    pg.add(fol);
    scene.add(pg);
  });
}

function buildNeighborTenants() {
  // Kios Tetangga Kiri: KOPI SENJA
  const leftGroup = new THREE.Group();
  leftGroup.position.set(-7.6, 0, -3.1);

  const leftFloor = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.05, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 })
  );
  leftFloor.position.y = 0.025;
  leftFloor.receiveShadow = true;
  leftGroup.add(leftFloor);

  const leftCounter = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.95, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 })
  );
  leftCounter.position.set(0, 0.475, 1.35);
  leftCounter.castShadow = true;
  leftGroup.add(leftCounter);

  const leftFascia = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.78, 3.7),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 })
  );
  leftFascia.position.set(0, 3.65, 0);
  leftFascia.castShadow = true;
  leftGroup.add(leftFascia);

  const leftSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.58),
    new THREE.MeshBasicMaterial({ map: createTextTexture('KOPI SENJA • ES KOPI', '#b45309', '#fef3c7', 512, 128, 36) })
  );
  leftSign.position.set(0, 3.65, 1.86);
  leftGroup.add(leftSign);

  scene.add(leftGroup);

  // Kios Tetangga Kanan: GAYA & TAS
  const rightGroup = new THREE.Group();
  rightGroup.position.set(7.8, 0, -3.1);

  const rightFloor = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.05, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.55 })
  );
  rightFloor.position.y = 0.025;
  rightFloor.receiveShadow = true;
  rightGroup.add(rightFloor);

  const rightRack = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.65, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
  );
  rightRack.position.set(0, 0.825, 1.45);
  rightRack.castShadow = true;
  rightGroup.add(rightRack);

  const rightFascia = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.78, 3.7),
    new THREE.MeshStandardMaterial({ color: 0x500724, roughness: 0.5 })
  );
  rightFascia.position.set(0, 3.65, 0);
  rightFascia.castShadow = true;
  rightGroup.add(rightFascia);

  const rightSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.58),
    new THREE.MeshBasicMaterial({ map: createTextTexture('GAYA & TAS • FASHION', '#be185d', '#ffffff', 512, 128, 36) })
  );
  rightSign.position.set(0, 3.65, 1.86);
  rightGroup.add(rightSign);

  scene.add(rightGroup);
}

function buildMallPillarsAndSigns() {
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.1 });
  [-11.4, -3.9, 4.3, 11.8].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.55), pillarMat);
    pillar.position.set(px, 2.6, -4.85);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
  });

  // Papan petunjuk arah zona koridor mal
  const dirBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.42, 0.1),
    new THREE.MeshBasicMaterial({ map: createTextTexture('← KOPI   |   GADGET & SERVIS   |   FASHION →', '#1e293b', '#f8fafc', 640, 112, 26) })
  );
  dirBoard.position.set(0.2, 2.55, -1.05);
  scene.add(dirBoard);
}

function rebuildDisplayAndShelf(phonesCatalog, maxStock) {
  displayPhones.forEach((p) => scene.remove(p));
  backBoxes.forEach((b) => scene.remove(b));
  displayPhones = [];
  backBoxes = [];

  const list = phonesCatalog && phonesCatalog.length > 0 ? phonesCatalog : [{ color: 0x0ea5e9 }];

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const phoneSpec = list[(row * 5 + col) % list.length];
      const phoneGroup = new THREE.Group();
      const hexColor = typeof phoneSpec.color === 'string' ? Number(phoneSpec.color) : phoneSpec.color;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.36, 0.04),
        new THREE.MeshStandardMaterial({ color: hexColor || 0x0ea5e9, roughness: 0.3, metalness: 0.3 })
      );
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.19, 0.32),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      screen.position.z = 0.022;
      phoneGroup.add(body);
      phoneGroup.add(screen);

      phoneGroup.position.set(-2.35 + col * 0.72, 0.73, -1.85 + row * 0.38);
      phoneGroup.rotation.x = -0.28;
      scene.add(phoneGroup);
      displayPhones.push(phoneGroup);
    }
  }

  const colors = [0x2563eb, 0x38bdf8, 0xf59e0b, 0x8b5cf6, 0x10b981];
  let idx = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      if (idx >= maxStock) break;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.36, 0.34),
        new THREE.MeshStandardMaterial({ color: colors[(row + col) % colors.length], roughness: 0.35 })
      );
      box.position.set(-2.3 + col * 0.71, 0.65 + row * 0.68, -4.32);
      box.castShadow = true;
      scene.add(box);
      backBoxes.push(box);
      idx++;
    }
  }
}

// OPTIMASI TABLET: cache material per (warna, roughness, metalness) dan cache
// geometri bentuk karakter. Sebelumnya setiap createChar membuat 3 material baru
// + beberapa BoxGeometry baru → 14 visitor = puluhan material & geometri duplikat.
// Sekarang total ~14 material dan 7 geometri saja, stabil walau visitor bertambah.
const _matCache = {};
function getCachedMat(color, roughness, metalness = 0) {
  const key = color + ':' + roughness + ':' + metalness;
  let m = _matCache[key];
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    _matCache[key] = m;
  }
  return m;
}

const _geo = {
  leg:   new THREE.BoxGeometry(0.18, 0.58, 0.18),
  torso: new THREE.BoxGeometry(0.48, 0.62, 0.28),
  arm:   new THREE.BoxGeometry(0.14, 0.48, 0.14),
  head:  new THREE.BoxGeometry(0.36, 0.36, 0.36),
  hair:  new THREE.BoxGeometry(0.39, 0.14, 0.39),
  vest:  new THREE.BoxGeometry(0.5, 0.56, 0.3),
  bag:   new THREE.BoxGeometry(0.16, 0.28, 0.26)
};
let _skinIdx = 0;

function createChar(shirtColor, hasBag = false, isRudi = false) {
  const g = new THREE.Group();
  // Putar skin tone secara deterministik supaya ke-4 material skin tetap ter-cache.
  const skinColor = SKIN_TONES[_skinIdx % SKIN_TONES.length];
  _skinIdx++;
  const skinMat = getCachedMat(skinColor, 0.6);
  const shirtMat = getCachedMat(shirtColor, 0.5);
  const pantsMat = getCachedMat(0x1e293b, 0.7);

  // OPTIMASI TABLET: hanya Rudi yang castShadow (1 tokoh statis). Visitor TIDAK
  // castShadow — ini pengurangan beban shadow terbesar karena jumlah visitor
  // banyak dan terus bergerak (shadow map harus gambar ulang tiap frame).
  const castSh = isRudi;

  const leftLeg = new THREE.Mesh(_geo.leg, pantsMat);
  leftLeg.position.set(-0.12, 0.29, 0);
  leftLeg.castShadow = castSh;
  g.add(leftLeg);

  const rightLeg = new THREE.Mesh(_geo.leg, pantsMat);
  rightLeg.position.set(0.12, 0.29, 0);
  rightLeg.castShadow = castSh;
  g.add(rightLeg);

  const torso = new THREE.Mesh(_geo.torso, shirtMat);
  torso.position.set(0, 0.88, 0);
  torso.castShadow = castSh;
  g.add(torso);

  const rightArm = new THREE.Mesh(_geo.arm, shirtMat);
  rightArm.position.set(0.33, 0.92, 0);
  rightArm.castShadow = castSh;
  g.add(rightArm);

  if (isRudi) {
    const vest = new THREE.Mesh(_geo.vest, getCachedMat(0xf59e0b, 0.4));
    vest.position.set(0, 0.88, 0);
    g.add(vest);
  }

  const head = new THREE.Mesh(_geo.head, skinMat);
  head.position.set(0, 1.42, 0);
  head.castShadow = castSh;
  g.add(head);

  const hair = new THREE.Mesh(_geo.hair, getCachedMat(0x0f172a, 0.8));
  hair.position.set(0, 1.58, 0);
  g.add(hair);

  if (hasBag) {
    const bag = new THREE.Mesh(_geo.bag, getCachedMat(0xf43f5e, 0.5));
    bag.position.set(0.34, 0.55, 0.06);
    bag.castShadow = false;
    g.add(bag);
  }

  g.userData = { leftLeg, rightLeg, rightArm, walkPhase: Math.random() * Math.PI * 2 };
  return g;
}

function buildRudi() {
  rudiGroup = createChar(0x2563eb, false, true);
  rudiGroup.position.copy(POSITIONS.counterWork);
  scene.add(rudiGroup);
}

function updateStatusSign(status) {
  if (!statusSignMesh) return;
  const label = status === 'ISTIRAHAT' ? 'SANTAI' : status;
  const bg = status === 'BUKA' ? '#10b981' : (status === 'ISTIRAHAT' ? '#0284c7' : '#e11d48');
  statusSignMesh.material.map = createTextTexture(label, bg, '#ffffff', 256, 128, 52);
  statusSignMesh.material.needsUpdate = true;
}

function updateStockVisuals(displayCount, boxCount) {
  displayPhones.forEach((p, i) => { p.visible = i < displayCount; });
  backBoxes.forEach((b, i) => { b.visible = i < boxCount; });
}

function setServicePhoneVisible(vis) {
  if (servicePhoneMesh) servicePhoneMesh.visible = Boolean(vis);
}

// FITUR: pasang kotak kiriman di tangan kurir (visitor purpose COURIER) supaya
// terlihat membawa paket belanjaan dari aplikasi. Dipanggil dari spawnCourier.
function attachDeliveryBox(mesh) {
  if (!mesh) return null;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.3, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 })
  );
  box.position.set(0.26, 1.02, 0.12);
  mesh.add(box);
  mesh.userData.courierBox = box;
  return box;
}

function setCameraPreset(key) {
  const p = CAMERA_PRESETS[key];
  if (!p) return;
  // Saat pause transaksi, kamera sedang di-zoom ke titik hand-off. Kalau streamer
  // memilih preset manual di tengah pause, anggap override — bersihkan state
  // tersimpan agar release tidak menimpa pilihan streamer.
  if (isGamePausedForTransaction()) {
    cameraRig._txSavedPos = null;
    cameraRig._txSavedTarget = null;
  }
  cameraRig.desiredPos.copy(p.pos);
  cameraRig.desiredTarget.copy(p.target);
  cameraRig.yawOffset = 0;
  cameraRig.pitchOffset = 0;
  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.className = btn.dataset.cam === key
      ? 'cam-btn active bg-indigo-600 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow transition shrink-0'
      : 'cam-btn bg-white/85 hover:bg-white text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-xl shadow transition shrink-0';
  });
}

// FITUR: zoom kamera ke titik hand-off (tangan/HP) saat pause transaksi, supaya
// saat game pause terasa fokus ke aksi jual/servis — bukan "dunia beku". Kamera
// di-zoom ke posisi visitor (titik hand-off) dengan sudut 3/4 dekat & rendah.
function focusCameraOnTransaction() {
  if (!cameraRig._txSavedPos) {
    cameraRig._txSavedPos = cameraRig.desiredPos.clone();
    cameraRig._txSavedTarget = cameraRig.desiredTarget.clone();
  }
  let fx = POSITIONS.stopZone.x, fz = POSITIONS.stopZone.z;
  const v = (activeTradeIn && activeTradeIn.visitor) || (activeServiceTx && activeServiceTx.visitor);
  if (v && v.mesh) { fx = v.mesh.position.x; fz = v.mesh.position.z; }
  cameraRig.desiredPos.set(fx + 1.7, 2.0, fz + 3.3);
  cameraRig.desiredTarget.set(fx, 1.05, fz);
  cameraRig.yawOffset = 0;
  cameraRig.pitchOffset = 0;
}

// Kembalikan kamera ke preset sebelum pause (dipanggil saat transaksi selesai).
// Kamera lerp menghaluskan transisi — tidak ada cut mendadak.
function releaseCameraFromTransaction() {
  if (cameraRig._txSavedPos) {
    cameraRig.desiredPos.copy(cameraRig._txSavedPos);
    cameraRig.desiredTarget.copy(cameraRig._txSavedTarget);
    cameraRig._txSavedPos = null;
    cameraRig._txSavedTarget = null;
  }
}

function setupCameraInteraction() {
  const dom = renderer.domElement;
  const down = (x, y) => { cameraRig.isDragging = true; cameraRig.lastX = x; cameraRig.lastY = y; };
  const move = (x, y) => {
    if (!cameraRig.isDragging) return;
    cameraRig.yawOffset = Math.max(-0.65, Math.min(0.65, cameraRig.yawOffset - (x - cameraRig.lastX) * 0.004));
    cameraRig.pitchOffset = Math.max(-0.25, Math.min(0.35, cameraRig.pitchOffset + (y - cameraRig.lastY) * 0.003));
    cameraRig.lastX = x;
    cameraRig.lastY = y;
  };
  const up = () => { cameraRig.isDragging = false; };
  dom.addEventListener('mousedown', (e) => down(e.clientX, e.clientY));
  window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
  window.addEventListener('mouseup', up);
  dom.addEventListener('touchstart', (e) => { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  dom.addEventListener('touchmove', (e) => { if (e.touches.length === 1) move(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  dom.addEventListener('touchend', up);
}

function resizeScene3D(containerEl) {
  if (!renderer || !camera) return;
  camera.aspect = (containerEl.clientWidth || window.innerWidth) / (containerEl.clientHeight || window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(containerEl.clientWidth || window.innerWidth, containerEl.clientHeight || window.innerHeight);
}

function renderScene3D(delta) {
  if (!renderer || !scene || !camera) return;
  if (window.__webglContextLost) return;
  cameraRig.currentPos.lerp(cameraRig.desiredPos, 5 * delta);
  cameraRig.currentTarget.lerp(cameraRig.desiredTarget, 5 * delta);

  const offset = cameraRig.currentPos.clone().sub(cameraRig.currentTarget);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), cameraRig.yawOffset);
  offset.y = Math.max(1.5, offset.y + cameraRig.pitchOffset * 5);

  camera.position.copy(cameraRig.currentTarget).add(offset);
  camera.lookAt(cameraRig.currentTarget);

  renderer.render(scene, camera);
}
