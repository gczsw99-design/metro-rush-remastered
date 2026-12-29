/* ============================================================
   障碍物池
   ============================================================ */
let obstacles = [];
const OB_POOL = 40;

function initObstaclePool() {
  obstacles = [];
  for (let i = 0; i < OB_POOL; i++) {
    const holder = new THREE.Group();
    holder.visible = false;
    laneGroup.add(holder);
    obstacles.push({
      holder, mesh: null, active: false, kind: 'x',
      lane: 1, x: 0, z: 0, len: 0, top: 0, bottom: 0, zMin: 0, zMax: 0, vz: 0, passed: false
    });
  }
}
function getObstacle() { return obstacles.find(o => !o.active) || null; }

function spawnObstacle(kind, lane, z, len, opts) {
  const o = getObstacle();
  if (!o) return null;
  while (o.holder.children.length) o.holder.remove(o.holder.children[0]);

  let mesh, top, bottom = 0, oncoming = false, vz = 0;
  if (kind === 'jump') {
    mesh = barrierMesh(0.85, 1.95, 'jump');
    top = 0.85; len = 0.5;
  } else if (kind === 'slide') {
    mesh = barrierMesh(1.42, 1.95, 'slide');
    top = 4.0; bottom = 1.42; len = 0.45;
  } else if (kind === 'train') {
    len = len || 15;
    mesh = trainMesh(len, false, randInt(0, 3), false);
    top = 2.05;
  } else {
    len = len || 20;
    oncoming = !!(opts && opts.oncoming);
    mesh = trainMesh(len, true, oncoming ? randInt(4, 5) : randInt(0, 5), oncoming);
    top = 3.62;
    if (oncoming) vz = (opts && opts.speed) || 14;
  }
  o.holder.add(mesh);
  o.holder.position.set(CFG.laneX[lane], 0, z);
  o.holder.visible = true;
  o.mesh = mesh; o.active = true; o.kind = kind; o.lane = lane;
  o.x = CFG.laneX[lane]; o.z = z; o.len = len; o.top = top; o.bottom = bottom;
  o.zMin = z - len / 2; o.zMax = z + len / 2;
  o.vz = vz; o.passed = false;
  return o;
}

/* ============================================================
   金币（实例化 + 自转 + 光晕）
   ============================================================ */
let coins = [];
const COIN_POOL = 150;
let coinIM = null, coinGlow = null, coinGlowPos = null;
const _dummy = new THREE.Object3D();

function initCoinPool() {
  // 车工旋成的金币轮廓（带倒角）
  const pts = [
    new THREE.Vector2(0, 0.030),
    new THREE.Vector2(0.185, 0.030),
    new THREE.Vector2(0.232, 0.019),
    new THREE.Vector2(0.252, 0),
    new THREE.Vector2(0.232, -0.019),
    new THREE.Vector2(0.185, -0.030),
    new THREE.Vector2(0, -0.030)
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd23c, metalness: 1.0, roughness: 0.16,
    emissive: 0xb87a00, emissiveIntensity: 0.6
  });
  coinIM = new THREE.InstancedMesh(geo, mat, COIN_POOL);
  coinIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  coinIM.castShadow = true;
  coinIM.frustumCulled = false;
  laneGroup.add(coinIM);

  // 光晕点云（单次 draw call）
  coinGlowPos = new Float32Array(COIN_POOL * 3).fill(-9999);
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(coinGlowPos, 3));
  coinGlow = new THREE.Points(gg, new THREE.PointsMaterial({
    map: TEX.glow, color: 0xffe07a, size: 0.95, transparent: true,
    opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false,
    sizeAttenuation: true
  }));
  coinGlow.frustumCulled = false;
  laneGroup.add(coinGlow);

  coins = [];
  for (let i = 0; i < COIN_POOL; i++) {
    coins.push({ idx: i, active: false, x: 0, y: 0, z: 0, spin: rand(0, TAU), baseY: 0, ph: rand(0, TAU) });
  }
  // 隐藏所有实例
  for (let i = 0; i < COIN_POOL; i++) {
    _dummy.position.set(0, -999, 0); _dummy.scale.setScalar(0.001); _dummy.updateMatrix();
    coinIM.setMatrixAt(i, _dummy.matrix);
  }
  coinIM.instanceMatrix.needsUpdate = true;
}

function spawnCoin(lane, z, y) {
  const c = coins.find(o => !o.active);
  if (!c) return;
  c.active = true;
  c.x = CFG.laneX[lane];
  c.baseY = y ?? 0.95;
  c.y = c.baseY;
  c.z = z;
  c.ph = rand(0, TAU);
}

/* 一排金币：直线 / 弧线 / 上坡 */
function coinLine(lane, z, count, mode, baseY) {
  const step = 2.75;
  for (let i = 0; i < count; i++) {
    let y = baseY ?? 0.95;
    if (mode === 'arc') y = (baseY ?? 0.95) + Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 2.0;
    if (mode === 'rise') y = (baseY ?? 0.95) + (i / count) * 2.2;
    if (mode === 'down') y = (baseY ?? 0.95) + 2.2 - (i / count) * 2.2;
    spawnCoin(lane, z - i * step, y);
  }
}

/* ------------------------------------------------------------
   空中金币带：喷气背包期间在三条车道上空铺金币
   ------------------------------------------------------------ */
const AirCoins = {
  on: false,
  nextZ: -20,
  lane: 1,

  reset() { this.on = false; this.nextZ = -20; },

  start() {
    this.on = true;
    this.lane = Player.lane;
    this.nextZ = -16;
    let guard = 0;
    while (this.nextZ > -198 && guard++ < 60) {
      this.spawnAt(this.nextZ);
      this.nextZ -= 5.4;
    }
  },

  stop() {
    this.on = false;
    // 收掉高空残留金币，避免落地后头顶挂着一串
    for (const c of coins) if (c.active && c.baseY > 3) c.active = false;
  },

  spawnAt(z) {
    if (Math.random() < 0.26) {
      // 三条道横向一排，随便换道都能吃
      for (let l = 0; l < 3; l++) spawnCoin(l, z, 4.3);
    } else {
      this.lane = clamp(this.lane + pick([-1, 0, 0, 0, 1]), 0, 2);
      spawnCoin(this.lane, z, 4.3);
      if (Math.random() < 0.35) spawnCoin(this.lane, z - 1.4, 4.3);
    }
  },

  update(dt, speed) {
    if (!this.on) return;
    this.nextZ += speed * dt;
    let guard = 0;
    while (this.nextZ > -196 && guard++ < 10) {
      this.spawnAt(this.nextZ);
      this.nextZ -= 5.4;
    }
  }
};

/* 每帧把金币状态写进实例矩阵与光晕点 */
function syncCoins(dt, t) {
  let gi = 0;
  const pulse = 0.55 + 0.45 * Math.sin(t * 6.0);
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (!c.active) {
      _dummy.position.set(0, -999, 0); _dummy.scale.setScalar(0.001);
      _dummy.rotation.set(0, 0, 0); _dummy.updateMatrix();
      coinIM.setMatrixAt(i, _dummy.matrix);
      continue;
    }
    c.spin += dt * 3.6;
    c.y = c.baseY + Math.sin(t * 2.2 + c.ph) * 0.07;
    _dummy.position.set(c.x, c.y, c.z);
    _dummy.rotation.set(0, c.spin, 0);
    const sc = 1 + Math.sin(t * 5 + c.ph) * 0.06;
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    coinIM.setMatrixAt(i, _dummy.matrix);

    coinGlowPos[gi * 3] = c.x;
    coinGlowPos[gi * 3 + 1] = c.y;
    coinGlowPos[gi * 3 + 2] = c.z;
    gi++;
  }
  coinIM.instanceMatrix.needsUpdate = true;
  for (let i = gi; i < COIN_POOL; i++) coinGlowPos[i * 3 + 1] = -9999;
  coinGlow.geometry.attributes.position.needsUpdate = true;
  coinGlow.material.opacity = 0.55 + pulse * 0.45;
}

/* ============================================================
   道具
   ============================================================ */
let powerups = [];
const PU_TYPES = {
  magnet: { color: 0xe8453c, name: '磁铁', emoji: '🧲' },
  jetpack: { color: 0x2f8ce8, name: '喷气背包', emoji: '🚀' },
  sneakers: { color: 0x35b34a, name: '超级运动鞋', emoji: '👟' },
  double: { color: 0x9b52d8, name: '双倍积分', emoji: '✨' },
  board: { color: 0xf07b22, name: '悬浮滑板', emoji: '🛹' }
};

/* 通用发光材质（道具主体都用它，颜色按类型走）。发光压得比较低，否则白天场景里会发白 */
function puMat(color, glow, metal) {
  return new THREE.MeshStandardMaterial({
    color: color, emissive: color,
    emissiveIntensity: glow === undefined ? 0.26 : glow,
    roughness: 0.45, metalness: metal === undefined ? 0.2 : metal
  });
}

/* 「×2」圆盘贴图：金底 + 深色描边数字，认得出是双倍 */
function makeMulTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 112, 16, 128, 128, 128);
  grd.addColorStop(0, '#ffe9a8');
  grd.addColorStop(0.66, '#ffc02e');
  grd.addColorStop(1, '#c97c00');
  g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fillStyle = grd; g.fill();
  g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.9)';
  g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 168px Arial, Helvetica, sans-serif';
  g.fillStyle = '#4d2800';
  g.fillText('×2', 128, 136);
  g.font = 'bold 160px Arial, Helvetica, sans-serif';
  g.fillStyle = '#fffdf2';
  g.fillText('×2', 128, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

/* 每种道具一个专属外形 —— 磁铁是马蹄形、背包是双罐、鞋是球鞋、双倍是×2金盘、滑板是板 */
function buildPowerupModel(type) {
  const g = new THREE.Group();
  const main = puMat(PU_TYPES[type].color, type === 'board' ? 0.1 : 0.26);
  const white = puMat(0xf4f9ff, 0.28, 0.1);
  const dark = puMat(0x39424f, 0.04, 0.6);

  if (type === 'magnet') {
    /* 马蹄磁铁：上半圆环 + 两条腿 + 银白磁极 */
    const body = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.1, 10, 22, Math.PI), main);
    body.position.y = 0.08;
    g.add(body);
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 14), main);
      leg.position.set(s * 0.255, -0.09, 0);
      g.add(leg);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.113, 0.16, 14), white);
      pole.position.set(s * 0.255, -0.29, 0);
      g.add(pole);
    });

  } else if (type === 'jetpack') {
    /* 喷气背包：背板 + 两个圆头燃料罐 + 喷嘴 + 火焰 + 肩带 */
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.16), dark);
    pack.position.set(0, 0.02, -0.03);
    g.add(pack);
    [-1, 1].forEach(s => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.44, 16), main);
      tank.position.set(s * 0.12, 0.02, 0.1);
      g.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 10), main);
      cap.position.set(s * 0.12, 0.24, 0.1);
      g.add(cap);
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.108, 0.14, 14), dark);
      noz.position.set(s * 0.12, -0.28, 0.1);
      g.add(noz);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.26, 12),
        new THREE.MeshBasicMaterial({ color: 0xff8a1e }));
      flame.rotation.x = Math.PI;
      flame.position.set(s * 0.12, -0.46, 0.1);
      g.add(flame);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), dark);
      strap.position.set(s * 0.255, 0.02, 0.05);
      g.add(strap);
    });

  } else if (type === 'sneakers') {
    /* 超级球鞋：侧向摆（鞋头朝 +x），正面看也是鞋的轮廓而不是一团绿球 */
    const shoe = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.34), white);
    sole.position.set(0.02, -0.2, 0);
    shoe.add(sole);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), main);
    toe.scale.set(1.05, 0.72, 1);
    toe.position.set(0.34, -0.07, 0);
    shoe.add(toe);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.3), main);
    body.position.set(-0.02, -0.02, 0);
    shoe.add(body);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.3, 16), main);
    collar.position.set(-0.26, 0.06, 0);
    shoe.add(collar);
    /* 侧条 */
    [-1, 1].forEach(s => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.03), white);
      strip.position.set(0.02, -0.09, s * 0.155);
      strip.rotation.z = 0.12;
      shoe.add(strip);
    });
    /* 鞋带 */
    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.26), white);
      lace.position.set(0.1 - i * 0.11, 0.145, 0);
      shoe.add(lace);
    }
    shoe.rotation.z = -0.18;
    g.add(shoe);

  } else if (type === 'double') {
    /* 双倍积分：一枚立起来的 ×2 金盘，正反两面都贴了字（背面贴图已镜像，不会出现反字） */
    const texFront = makeMulTexture();
    const texBack = texFront.clone();
    texBack.wrapS = THREE.RepeatWrapping;
    texBack.repeat.x = -1;
    texBack.offset.x = 1;
    texBack.needsUpdate = true;
    const faceMat = (tex) => new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffe08a, emissiveIntensity: 0.2,
      roughness: 0.42, metalness: 0.15
    });
    const rimMat = puMat(PU_TYPES.double.color, 0.3, 0.5);
    /* 盘体厚度 */
    const thick = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 34), rimMat);
    thick.rotation.x = Math.PI / 2;
    g.add(thick);
    /* 正反两面 */
    const front = new THREE.Mesh(new THREE.CircleGeometry(0.415, 34), faceMat(texFront));
    front.position.z = 0.048;
    g.add(front);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.415, 34), faceMat(texBack));
    back.position.z = -0.048;
    back.rotation.y = Math.PI;
    g.add(back);
    /* 外圈金环 */
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 8, 30), rimMat);
    g.add(rim2);

  } else if (type === 'board') {
    /* 悬浮滑板：整块板斜立起来（正面也能看出板形），下面带悬浮光 */
    const bd = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.86), main);
    bd.add(deck);
    [-1, 1].forEach(s => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.26), main);
      tip.position.set(0, 0.07, s * 0.5);
      tip.rotation.x = -s * 0.5;
      bd.add(tip);
    });
    /* 板面防滑条（深色细条，别用大白块，否则正面像块招牌） */
    for (let i = -1; i <= 1; i++) {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.06), dark);
      grip.position.set(0, 0.055, i * 0.22);
      bd.add(grip);
    }
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.7),
      new THREE.MeshBasicMaterial({ color: 0x6fe4ff, transparent: true, opacity: 0.9 }));
    glowBar.position.y = -0.085;
    bd.add(glowBar);
    [-1, 1].forEach(s => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.84), dark);
      rail.position.set(s * 0.24, 0, 0);
      bd.add(rail);
      /* 悬浮盘（板底两个发光圆盘） */
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16),
        new THREE.MeshBasicMaterial({ color: 0x6fe4ff }));
      pad.position.set(s * 0.14, -0.1, s * 0.24);
      bd.add(pad);
    });
    bd.rotation.x = 0.5;
    g.add(bd);
  }

  return g;
}

function initPowerups() {
  powerups = [];
  const types = Object.keys(PU_TYPES);
  const templates = {};
  types.forEach(t => { templates[t] = buildPowerupModel(t); });

  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const models = {};
    types.forEach(t => {
      const m = templates[t].clone(true);
      m.visible = false;
      g.add(m);
      models[t] = m;
    });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: TEX.glow, color: 0xffffff, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.setScalar(1.9);
    g.add(halo);
    g.visible = false;
    laneGroup.add(g);
    powerups.push({ mesh: g, models, halo, spin: null, active: false, type: 'magnet', x: 0, z: 0, y: 1.15 });
  }
}

function spawnPowerup(type, lane, z) {
  const p = powerups.find(o => !o.active);
  if (!p) return;
  const t = PU_TYPES[type];
  // 只露出这一种造型，其余藏起来
  for (const k in p.models) p.models[k].visible = (k === type);
  p.halo.material.color.setHex(t.color);
  p.active = true; p.type = type; p.x = CFG.laneX[lane]; p.z = z; p.y = 1.15;
  p.mesh.position.set(p.x, p.y, z);
  p.mesh.visible = true;
}

/* ============================================================
   逆向列车调度
   ============================================================ */
const Oncoming = {
  timer: 3.5,
  reset() { this.timer = 4; },
  update(dt, speed) {
    if (Game.state !== 'running') return;
    if (Game.dist < 40) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = rand(5.5, 8.5);

    // 选一条"前方最空"的车道给逆向车跑
    const load = [0, 1, 2].map(l => obstacles.filter(o =>
      o.active && o.lane === l && o.zMax > -215 && o.zMin < -18).length);
    const least = Math.min(load[0], load[1], load[2]);
    let cands = [0, 1, 2].filter(l => load[l] === least);
    // 尽量不占玩家当前车道
    const notMine = cands.filter(l => l !== Player.lane);
    if (notMine.length && Math.random() < 0.5) cands = notMine;
    const lane = pick(cands);

    const spd = rand(12, 20);
    const low = Math.random() < 0.28;
    const len = low ? randInt(9, 14) : randInt(14, 22);
    spawnObstacle(low ? 'train' : 'bigtrain', lane, -210, len, { oncoming: true, speed: spd });
    Sound.horn();
  }
};

/* ============================================================
   关卡生成
   ============================================================ */
function laneBusyOncoming(l) {
  return obstacles.some(o => o.active && o.lane === l && o.vz > 0 && o.zMin < 30);
}

const Spawner = {
  nextZ: -250,
  lastFree: 1,

  reset() {
    obstacles.forEach(o => { o.active = false; o.holder.visible = false; });
    coins.forEach(c => { c.active = false; });
    powerups.forEach(p => { p.active = false; p.mesh.visible = false; });
    Oncoming.reset();
    AirCoins.reset();
    this.lastFree = 1;
    let z = -55;
    while (z > -245) z -= this.row(z, true);
    this.nextZ = z;
  },

  update(dt, speed) {
    this.nextZ += speed * dt;
    let guard = 0;
    while (this.nextZ > -238 && guard++ < 8) {
      const used = this.row(this.nextZ, false);
      this.nextZ -= used;
    }
    Oncoming.update(dt, speed);
  },

  row(z, safe) {
    const difficulty = clamp((Game.speed - CFG.speedStart) / (CFG.speedMax - CFG.speedStart), 0, 1);
    const cand = [this.lastFree - 1, this.lastFree, this.lastFree + 1].filter(l => l >= 0 && l <= 2);
    const free = pick(cand);
    const others = [0, 1, 2].filter(l => l !== free);
    let len = 16;

    // 金币大道
    if (Math.random() < 0.16) {
      coinLine(randInt(0, 2), z, randInt(3, 5), pick(['line', 'line', 'arc']));
      return 15;
    }

    const roll = Math.random();
    if (roll < 0.30 + difficulty * 0.05) {
      /* 可跳上的火车 */
      const tl = randInt(9, 16);
      const lane = pick(others.filter(l => !laneBusyOncoming(l)).length ? others.filter(l => !laneBusyOncoming(l)) : others);
      spawnObstacle('train', lane, z - tl / 2, tl);
      if (Math.random() < 0.75) coinLine(lane, z - 2, Math.max(2, Math.floor(tl / 3.4)), 'line', 2.55);
      const rest = others.filter(l => l !== lane);
      if (rest.length && Math.random() < 0.5) spawnObstacle('jump', pick(rest), z, 0);
      len = tl + 6;
    } else if (roll < 0.50) {
      /* 高车挡路 */
      const lane = pick(others.filter(l => !laneBusyOncoming(l)).length ? others.filter(l => !laneBusyOncoming(l)) : others);
      const tl = randInt(14, 24);
      spawnObstacle('bigtrain', lane, z - tl / 2, tl);
      coinLine(free, z, 3, 'line', 1.0);
      if (Math.random() < 0.4 + difficulty * 0.3) {
        const l2 = pick(others.filter(l => l !== lane));
        if (l2 !== undefined && Math.random() < 0.7) {
          spawnObstacle(Math.random() < 0.5 ? 'jump' : 'slide', l2, z - 1, 0);
        }
      }
      len = tl + 5;
    } else if (roll < 0.68) {
      /* 双子火车 */
      const a = pick(others);
      const b = others.filter(l => l !== a)[0];
      if (b !== undefined && Math.random() < 0.5 + difficulty * 0.35) {
        const tl = randInt(10, 18);
        spawnObstacle('bigtrain', a, z - tl / 2, tl);
        spawnObstacle('train', b, z - tl / 2, tl);
        len = tl + 5;
      } else {
        spawnObstacle('train', a, z - 8, 14);
        len = 20;
      }
      coinLine(free, z - 2, 4, 'line', 1.0);
    } else if (roll < 0.86) {
      /* 栏杆组合 */
      const n = Math.random() < 0.35 + difficulty * 0.3 ? 2 : 1;
      const lanes = others.slice().sort(() => Math.random() - 0.5).slice(0, n);
      lanes.forEach((l, i) => {
        spawnObstacle(Math.random() < 0.55 ? 'jump' : 'slide', l, z - i * rand(3, 6), 0);
      });
      coinLine(free, z, 3, 'line', 1.0);
      if (Math.random() < 0.45) coinLine(free, z - 3, 3, 'arc', 1.0);
      len = 14;
    } else {
      const l = pick(others);
      spawnObstacle('jump', l, z, 0);
      coinLine(l, z - 4, 3, 'arc', 1.0);
      coinLine(free, z, 4, 'line', 1.0);
      len = 16;
    }

    if (Math.random() < 0.14) {
      const t = pick(['magnet', 'magnet', 'jetpack', 'sneakers', 'double', 'board', 'board']);
      spawnPowerup(t, free, z - 8);
    }
    if (Math.random() < 0.45) coinLine(free, z - rand(2, 6), randInt(2, 4), 'line', 1.0);

    this.lastFree = free;
    return Math.max(len, 8) + Math.max(0, (Game.speed - CFG.speedStart) * 0.55);
  }
};


