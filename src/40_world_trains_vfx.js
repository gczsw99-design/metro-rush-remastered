/* ============================================================
   次世代世界场景：立体幕墙建筑 + 发光霓虹灯牌 + 穹顶地铁隧道 + 雪松林 + 流线型动车 + 3D粒子池
   ============================================================ */
'use strict';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function toTex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}
function makeGlowTexture() {
  const c = cv(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,240,185,0.82)');
  gr.addColorStop(0.62, 'rgba(255,200,90,0.28)');
  gr.addColorStop(1, 'rgba(255,180,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return toTex(c);
}
function makeCloudTexture() {
  const c = cv(256, 128), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 18; i++) {
    const x = 36 + Math.random() * 184, y = 56 + Math.random() * 34, r = 24 + Math.random() * 36;
    const gr = g.createRadialGradient(x, y - r * 0.18, 2, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(242,248,255,0.50)');
    gr.addColorStop(1, 'rgba(230,242,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  return toTex(c);
}

/* 建筑双通道贴图（漫反射 + 独立窗户/商铺/霓虹灯带自发光贴图） */
function makeFacadeTexturePair(style) {
  const W = 256, H = 512;
  const cd = cv(W, H), gd = cd.getContext('2d');
  const ce = cv(W, H), ge = ce.getContext('2d');

  gd.fillStyle = style.wall; gd.fillRect(0, 0, W, H);
  ge.fillStyle = '#000000'; ge.fillRect(0, 0, W, H);

  // 墙面细腻竖向幕墙线条与层间腰线
  gd.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < H; y += 44) gd.fillRect(0, y, W, 3);
  gd.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < W; x += 32) gd.fillRect(x, 0, 2, H);

  // 顶部霓虹灯带装饰条
  gd.fillStyle = style.neon; gd.fillRect(0, 8, W, 7);
  ge.fillStyle = style.neon; ge.fillRect(0, 8, W, 7);

  let s = style.seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

  const cols = style.cols || 5;
  const rows = 9;
  const padX = 16, gapX = (W - padX * 2) / cols;
  for (let r = 0; r < rows; r++) {
    const wy = 32 + r * 46;
    for (let cI = 0; cI < cols; cI++) {
      const wx = padX + cI * gapX + 3;
      const ww = gapX - 8, wh = 30;
      const lit = rnd() > 0.38;
      // 白天玻璃反光渐变
      const wg = gd.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (lit) {
        wg.addColorStop(0, style.winLit);
        wg.addColorStop(1, style.winSub);
      } else {
        wg.addColorStop(0, '#1a2736');
        wg.addColorStop(1, '#2b3e52');
      }
      gd.fillStyle = wg;
      gd.fillRect(wx, wy, ww, wh);
      gd.fillStyle = 'rgba(255,255,255,0.20)';
      gd.fillRect(wx + 2, wy + 2, ww * 0.42, 4);

      if (lit) {
        ge.fillStyle = rnd() > 0.22 ? style.winLit : style.neon;
        ge.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  // 一层明亮商业橱窗灯箱
  gd.fillStyle = '#18202c'; gd.fillRect(0, H - 56, W, 56);
  gd.fillStyle = style.neon; gd.fillRect(14, H - 46, W - 28, 6);
  ge.fillStyle = style.neon; ge.fillRect(14, H - 46, W - 28, 6);
  for (let k = 0; k < 3; k++) {
    const sx = 18 + k * 78;
    gd.fillStyle = '#ffe9b8'; gd.fillRect(sx, H - 34, 64, 24);
    ge.fillStyle = style.shopGlow; ge.fillRect(sx, H - 34, 64, 24);
  }

  const td = toTex(cd), te = toTex(ce);
  td.wrapS = td.wrapT = THREE.RepeatWrapping;
  te.wrapS = te.wrapT = THREE.RepeatWrapping;
  return { map: td, emissiveMap: te };
}

/* 街头霓虹招牌贴图 */
function makeNeonSignTexture(title, sub, bg, borderCol, glowCol) {
  const c = cv(256, 128), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
  const gr = g.createLinearGradient(0, 0, 256, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)');
  gr.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);

  g.strokeStyle = borderCol; g.lineWidth = 7;
  g.strokeRect(8, 8, 240, 112);
  g.strokeStyle = '#ffffff'; g.lineWidth = 2;
  g.strokeRect(14, 14, 228, 100);

  g.shadowColor = glowCol; g.shadowBlur = 16;
  g.fillStyle = '#ffffff';
  g.font = '900 42px "Microsoft YaHei", "Segoe UI", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, 128, 52);

  g.shadowBlur = 8;
  g.fillStyle = borderCol;
  g.font = '800 18px "Segoe UI", sans-serif';
  g.fillText(sub, 128, 94);
  return toTex(c);
}

/* 龙门架 LED 电子指示屏贴图 */
function makeGantryLedTexture() {
  const c = cv(512, 64), g = c.getContext('2d');
  g.fillStyle = '#0c131d'; g.fillRect(0, 0, 512, 64);
  g.strokeStyle = '#29384d'; g.lineWidth = 4; g.strokeRect(2, 2, 508, 60);
  g.fillStyle = '#00f0ff';
  g.font = '900 24px "Microsoft YaHei", monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('◀ LINE 01 · 城市快线 METRO EXPRESS · 注意列车 ▶', 256, 33);
  return toTex(c);
}

/* 现代动车组侧面涂装（含发光车窗贴图） */
function makeLiveryTexturePair(base, dark, accent) {
  const W = 256, H = 128;
  const cd = cv(W, H), gd = cd.getContext('2d');
  const ce = cv(W, H), ge = ce.getContext('2d');

  gd.fillStyle = base; gd.fillRect(0, 0, W, H);
  ge.fillStyle = '#000000'; ge.fillRect(0, 0, W, H);

  const gr = gd.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(255,255,255,0.34)');
  gr.addColorStop(0.20, 'rgba(255,255,255,0.06)');
  gr.addColorStop(0.76, 'rgba(0,0,0,0.06)');
  gr.addColorStop(1, 'rgba(0,0,0,0.30)');
  gd.fillStyle = gr; gd.fillRect(0, 0, W, H);

  // 顶部流线装饰带 + 底部双色动车腰线
  gd.fillStyle = accent; gd.fillRect(0, 10, W, 5);
  gd.fillStyle = accent; gd.fillRect(0, 92, W, 11);
  gd.fillStyle = '#ffffff'; gd.fillRect(0, 90, W, 2);

  // 现代圆角一体式观景黑玻车窗 + 铝合金滑门
  gd.fillStyle = dark; gd.fillRect(18, 18, 52, 92);
  gd.fillStyle = '#101c28'; gd.fillRect(25, 27, 17, 38); gd.fillRect(46, 27, 17, 38);
  ge.fillStyle = '#ffe6b0'; ge.fillRect(26, 29, 15, 34); ge.fillRect(47, 29, 15, 34);
  gd.strokeStyle = 'rgba(255,255,255,0.35)'; gd.lineWidth = 2; gd.strokeRect(18, 18, 52, 92);

  // 贯通黑玻窗带
  gd.fillStyle = '#0b1520'; gd.fillRect(88, 25, 152, 44);
  for (let i = 0; i < 2; i++) {
    const x = 94 + i * 74;
    const wg = gd.createLinearGradient(x, 28, x + 64, 66);
    wg.addColorStop(0, '#1c334a'); wg.addColorStop(0.5, '#2b4f70'); wg.addColorStop(1, '#122232');
    gd.fillStyle = wg; gd.fillRect(x, 28, 64, 38);
    gd.fillStyle = 'rgba(255,255,255,0.32)';
    gd.beginPath(); gd.moveTo(x + 6, 66); gd.lineTo(x + 26, 28); gd.lineTo(x + 38, 28); gd.lineTo(x + 18, 66); gd.fill();
    ge.fillStyle = '#ffdfa0'; ge.fillRect(x + 3, 31, 58, 32);
  }

  const td = toTex(cd), te = toTex(ce);
  td.wrapS = te.wrapS = THREE.RepeatWrapping;
  td.wrapT = te.wrapT = THREE.ClampToEdgeWrapping;
  td.offset.x = te.offset.x = 0.5;
  return { map: td, emissiveMap: te };
}

/* 现代流线型车头正面贴图（含 LED 线路牌与矩阵大灯） */
function makeCabTexturePair(base, dark, accent, oncoming) {
  const cd = cv(256, 320), gd = cd.getContext('2d');
  const ce = cv(256, 320), ge = ce.getContext('2d');

  gd.fillStyle = base; gd.fillRect(0, 0, 256, 320);
  ge.fillStyle = '#000000'; ge.fillRect(0, 0, 256, 320);

  const gr = gd.createLinearGradient(0, 0, 0, 320);
  gr.addColorStop(0, 'rgba(255,255,255,0.28)');
  gr.addColorStop(1, 'rgba(0,0,0,0.28)');
  gd.fillStyle = gr; gd.fillRect(0, 0, 256, 320);

  // 顶部 LED 终点显示屏
  gd.fillStyle = '#091018'; gd.fillRect(46, 18, 164, 26);
  gd.fillStyle = oncoming ? '#ff4d42' : '#00f0ff';
  gd.font = 'bold 17px monospace'; gd.textAlign = 'center'; gd.textBaseline = 'middle';
  gd.fillText(oncoming ? 'EXPRESS · 特快' : 'METRO · 01', 128, 31);
  ge.fillStyle = oncoming ? '#ff4d42' : '#00f0ff';
  ge.fillRect(54, 22, 148, 18);

  // 宽幅全景前挡风玻璃
  gd.fillStyle = '#0c1824'; gd.fillRect(24, 52, 208, 102);
  const wg = gd.createLinearGradient(24, 52, 232, 154);
  wg.addColorStop(0, 'rgba(120,195,255,0.34)');
  wg.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  wg.addColorStop(1, 'rgba(60,130,200,0.22)');
  gd.fillStyle = wg; gd.fillRect(28, 56, 200, 94);
  gd.strokeStyle = 'rgba(255,255,255,0.55)'; gd.lineWidth = 4; gd.strokeRect(24, 52, 208, 102);

  // 动感 V 型前脸饰带
  gd.fillStyle = accent;
  gd.beginPath();
  gd.moveTo(0, 220); gd.lineTo(128, 246); gd.lineTo(256, 220);
  gd.lineTo(256, 242); gd.lineTo(128, 268); gd.lineTo(0, 242);
  gd.closePath(); gd.fill();

  // 矩阵式贯穿日行灯 + 大灯
  const lampCol = oncoming ? '#fffbe6' : '#dce8f5';
  gd.fillStyle = '#141c26';
  gd.fillRect(22, 184, 62, 28); gd.fillRect(172, 184, 62, 28);
  gd.fillStyle = lampCol;
  gd.fillRect(28, 190, 50, 16); gd.fillRect(178, 190, 50, 16);
  if (oncoming) {
    ge.fillStyle = '#fff5cc';
    ge.fillRect(26, 188, 54, 20); ge.fillRect(176, 188, 54, 20);
  }

  gd.fillStyle = dark; gd.fillRect(0, 270, 256, 50);
  return { map: toTex(cd), emissiveMap: toTex(ce) };
}

let TEX = {};
let GLOW_MAT = null;
function headGlowMat() {
  if (!GLOW_MAT) {
    GLOW_MAT = new THREE.SpriteMaterial({
      map: TEX.glow, color: 0xfff3c0, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
  }
  return GLOW_MAT;
}

/* ============================================================
   3D 粒子与冲击波特效池（零 GC 单次实例化绘制）
   ============================================================ */
const FX = {
  MAX: 140,
  im: null,
  parts: [],
  rings: [],
  _d: new THREE.Object3D(),
  _c: new THREE.Color(),

  init() {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.im = new THREE.InstancedMesh(geo, mat, this.MAX);
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.im.frustumCulled = false;
    scene.add(this.im);

    this.parts = [];
    for (let i = 0; i < this.MAX; i++) {
      this.parts.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, t: 0, dur: 0.5, sc: 1, grav: 12 });
      this._d.position.set(0, -999, 0); this._d.scale.setScalar(0.001); this._d.updateMatrix();
      this.im.setMatrixAt(i, this._d.matrix);
      this.im.setColorAt(i, this._c.setHex(0xffd24a));
    }
    this.im.instanceMatrix.needsUpdate = true;
    if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;

    // 拾取/落地光环冲击波池
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.52, 28),
        new THREE.MeshBasicMaterial({
          color: 0x5eead4, transparent: true, opacity: 0.85,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      this.rings.push({ m, active: false, t: 0, dur: 0.42, maxS: 3.2 });
    }
  },

  burst(x, y, z, hexColor, count, spd, grav) {
    if (!this.im) return;
    let spawned = 0;
    this._c.setHex(hexColor);
    for (let i = 0; i < this.MAX && spawned < count; i++) {
      const p = this.parts[i];
      if (p.active) continue;
      const a = rand(0, TAU), el = rand(-0.25, 1.15), v = rand(spd * 0.45, spd);
      p.active = true;
      p.x = x + rand(-0.15, 0.15);
      p.y = y + rand(-0.1, 0.15);
      p.z = z + rand(-0.15, 0.15);
      p.vx = Math.cos(a) * v;
      p.vy = el * v + rand(0.8, 2.6);
      p.vz = Math.sin(a) * v;
      p.t = 0;
      p.dur = rand(0.28, 0.56);
      p.sc = rand(0.7, 1.45);
      p.grav = grav === undefined ? 14 : grav;
      this.im.setColorAt(i, this._c);
      spawned++;
    }
    if (spawned > 0 && this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
  },

  ring(x, y, z, hexColor, maxScale) {
    const r = this.rings.find(o => !o.active);
    if (!r) return;
    r.active = true; r.t = 0; r.dur = 0.42; r.maxS = maxScale || 2.8;
    r.m.position.set(x, y, z);
    r.m.scale.setScalar(0.35);
    r.m.material.color.setHex(hexColor);
    r.m.material.opacity = 0.9;
    r.m.visible = true;
  },

  update(dt) {
    if (!this.im) return;
    let dirty = false;
    for (let i = 0; i < this.MAX; i++) {
      const p = this.parts[i];
      if (!p.active) continue;
      dirty = true;
      p.t += dt;
      if (p.t >= p.dur) {
        p.active = false;
        this._d.position.set(0, -999, 0);
        this._d.scale.setScalar(0.001);
        this._d.updateMatrix();
        this.im.setMatrixAt(i, this._d.matrix);
        continue;
      }
      p.vy -= p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = 1.0 - p.t / p.dur;
      this._d.position.set(p.x, p.y, p.z);
      this._d.rotation.set(p.t * 8, p.t * 6, 0);
      this._d.scale.setScalar(Math.max(0.01, p.sc * k));
      this._d.updateMatrix();
      this.im.setMatrixAt(i, this._d.matrix);
    }
    if (dirty) this.im.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.active) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.active = false; r.m.visible = false; continue; }
      r.m.scale.setScalar(0.35 + k * r.maxS);
      r.m.material.opacity = 0.9 * (1 - k);
    }
  }
};

/* ============================================================
   世界场景构建与动态滚动
   ============================================================ */
const World = {
  sleepers: null, sleeperZ: [], sleeperN: 0, spacing: 1.35,
  buildings: [], buildingMats: [], decos: [], lampHalos: [], gates: [], trees: [],
  boards: [], neons: [], snowCurbs: [], clouds: [], birds: [],
  dust: null, dustPos: null, cloudT: 0,

  init() {
    TEX.glow = makeGlowTexture();
    TEX.cloud = makeCloudTexture();
    FX.init();

    /* ---------- 地面与反光路基 ---------- */
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(88, 460), MAT.asphalt);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -170);
    ground.receiveShadow = true;
    laneGroup.add(ground);

    /* ---------- 三条碎石道床 ---------- */
    for (let i = 0; i < 3; i++) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.045, 460), MAT.gravel);
      bed.position.set(CFG.laneX[i], 0.022, -170);
      bed.receiveShadow = true;
      laneGroup.add(bed);
    }

    /* ---------- 高光双轨工字钢轨 ---------- */
    for (let i = 0; i < 3; i++) {
      [-0.62, 0.62].forEach(off => {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 460), MAT.rail);
        r.position.set(CFG.laneX[i] + off, 0.095, -170);
        r.castShadow = true;
        laneGroup.add(r);
      });
    }

    /* ---------- 实例化枕木 ---------- */
    this.sleeperN = 120;
    const sgeo = new THREE.BoxGeometry(2.52, 0.13, 0.36);
    const im = new THREE.InstancedMesh(sgeo, MAT.sleeper, this.sleeperN * 3);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.receiveShadow = true;
    this.sleeperZ = new Array(this.sleeperN * 3);
    for (let i = 0; i < this.sleeperN; i++) {
      for (let l = 0; l < 3; l++) this.sleeperZ[i * 3 + l] = { z: 12 - i * this.spacing, l };
    }
    laneGroup.add(im);
    this.sleepers = im;
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this.updateSleepers();

    /* ---------- 现代站台人行道 + 安全盲道 + 护栏 + 雪堆层 ---------- */
    const snowDriftMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.85, metalness: 0.05 });
    [-1, 1].forEach(s => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.30, 460), MAT.curb);
      walk.position.set(s * 5.6, 0.15, -170);
      walk.receiveShadow = true;
      laneGroup.add(walk);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.30, 1.32, 460), MAT.wall);
      wall.position.set(s * 8.1, 0.66, -170);
      wall.castShadow = true; wall.receiveShadow = true;
      laneGroup.add(wall);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 460), MAT.metal);
      cap.position.set(s * 8.1, 1.36, -170);
      laneGroup.add(cap);

      // 墙侧流线发光灯带（夜间与隧道发亮）
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.07, 460),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x00d4ff, emissiveIntensity: 0.9 })
      );
      ledStrip.position.set(s * 7.93, 1.12, -170);
      laneGroup.add(ledStrip);

      // 雪天专属路沿积雪带
      const drift = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 458, 4, 8), snowDriftMat);
      drift.rotation.x = Math.PI / 2;
      drift.scale.set(1.8, 1, 0.65);
      drift.position.set(s * 3.35, 0.24, -170);
      drift.visible = false;
      laneGroup.add(drift);
      this.snowCurbs.push(drift);
    });

    /* ---------- 5 种现代都市/赛博幕墙大楼 ---------- */
    const styles = [
      { wall: '#546375', winLit: '#ffe4a0', winSub: '#8ec5fc', neon: '#00e5ff', shopGlow: '#ffd166', seed: 11, cols: 5 },
      { wall: '#6e655f', winLit: '#ffd584', winSub: '#b8cde0', neon: '#ff6b35', shopGlow: '#ffbe55', seed: 37, cols: 4 },
      { wall: '#424d5c', winLit: '#b8f2ff', winSub: '#6a93b8', neon: '#ff2a85', shopGlow: '#ff7eb3', seed: 73, cols: 6 },
      { wall: '#786c61', winLit: '#ffe0a8', winSub: '#a8bfd4', neon: '#fbbf24', shopGlow: '#ffe28a', seed: 109, cols: 4 },
      { wall: '#495668', winLit: '#e0d4ff', winSub: '#7fa6cc', neon: '#a855f7', shopGlow: '#c084fc', seed: 151, cols: 5 }
    ];
    this.buildingMats = styles.map(st => {
      const pair = makeFacadeTexturePair(st);
      return new THREE.MeshStandardMaterial({
        map: pair.map,
        emissive: 0xffffff,
        emissiveMap: pair.emissiveMap,
        emissiveIntensity: 0.12,
        roughness: 0.62,
        metalness: 0.22
      });
    });

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const makeBuilding = (side, z) => {
      const w = rand(5.0, 8.6), h = rand(10, 23), d = rand(5.5, 9.5);
      const mat = pick(this.buildingMats);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(side * (11.2 + w / 2) + side * rand(0, 1.8), h / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      laneGroup.add(m);

      // 多层次退台屋顶 + 航空障碍红灯 + 冷却塔
      const top = new THREE.Group();
      top.position.set(m.position.x, h, z);
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 1.1, d * 0.66), MAT.metalDark);
      tier.position.set(0, 0.55, 0); tier.castShadow = true; top.add(tier);
      if (h > 14) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.0, 6), MAT.metal);
        spire.position.set(0, 2.4, 0); top.add(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), beaconMat);
        beacon.position.set(0, 3.95, 0); top.add(beacon);
      }
      laneGroup.add(top);
      return { mesh: m, top, side, w, d };
    };
    let zc = -8;
    for (let i = 0; i < 11; i++) {
      this.buildings.push(makeBuilding(-1, zc - rand(0, 5)));
      this.buildings.push(makeBuilding(1, zc - rand(0, 5)));
      zc -= rand(13, 18);
    }

    /* ---------- 悬挑发光霓虹招牌（夜景赛博氛围拉满，日间精致街景） ---------- */
    const neonDefs = [
      ['霓虹快线', 'NEON EXPRESS', '#0f172a', '#00f0ff', '#00f0ff'],
      ['深夜食堂', 'RAMEN · 24H', '#1f1024', '#ff2a85', '#ff2a85'],
      ['极速电玩', 'CYBER ARCADE', '#17132e', '#a855f7', '#a855f7'],
      ['都会咖啡', 'METRO COFFEE', '#1c1917', '#fbbf24', '#fbbf24'],
      ['星际轨道', 'SKYLINE 01', '#0c1e2c', '#34d399', '#34d399']
    ];
    const neonMats = neonDefs.map(d => {
      const tex = makeNeonSignTexture(d[0], d[1], d[2], d[3], d[4]);
      return new THREE.MeshStandardMaterial({
        map: tex, emissive: 0xffffff, emissiveMap: tex,
        emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.2
      });
    });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const g = new THREE.Group();
      const mat = neonMats[i % neonMats.length];
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 2.9), [
        mat, mat, MAT.metalDark, MAT.metalDark, MAT.metalDark, MAT.metalDark
      ]);
      g.add(box);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 0.10), MAT.metalDark);
      arm.position.set(side * 0.75, 0.45, 0); g.add(arm);
      g.position.set(side * 9.3, rand(4.6, 7.8), -16 - i * 21);
      laneGroup.add(g);
      this.neons.push({ g, mat });
    }

    /* ---------- 现代钢构龙门架 + LED 电子屏 + 铁路信号灯 ---------- */
    const gantryLedTex = makeGantryLedTexture();
    const gantryLedMat = new THREE.MeshStandardMaterial({
      map: gantryLedTex, emissive: 0xffffff, emissiveMap: gantryLedTex,
      emissiveIntensity: 0.85, roughness: 0.3
    });
    const sigGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const makeGate = (z) => {
      const g = new THREE.Group();
      [-1, 1].forEach(s => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.46, 7.3, 0.46), MAT.metalDark);
        col.position.set(s * 8.0, 3.65, 0); col.castShadow = true; g.add(col);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.22), MAT.metal);
        brace.position.set(s * 7.3, 6.5, 0); brace.rotation.z = -s * 0.55; g.add(brace);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.62, 0.65), MAT.metalDark);
      beam.position.set(0, 7.2, 0); beam.castShadow = true; g.add(beam);

      // LED 电子信息屏
      const ledBox = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.88, 0.22), MAT.metalDark);
      ledBox.position.set(0, 6.45, 0.22); g.add(ledBox);
      const ledFace = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 0.74), gantryLedMat);
      ledFace.position.set(0, 6.45, 0.34); g.add(ledFace);

      // 三车道绿色通行信号灯
      [-2.2, 0, 2.2].forEach(lx => {
        const sig = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sigGreen);
        sig.position.set(lx, 6.82, 0.36); g.add(sig);
      });

      g.position.z = z;
      laneGroup.add(g);
      return g;
    };
    let gz = -30;
    for (let i = 0; i < 6; i++) { this.gates.push(makeGate(gz)); gz -= 46; }

    /* ---------- 现代弧形路灯 + 柔光灯晕 ---------- */
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffdfa0, emissiveIntensity: 1.5
    });
    const lampHaloMat = new THREE.SpriteMaterial({
      map: TEX.glow, color: 0xffe4a8, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const makeLamp = (side, z) => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 6.1, 10), MAT.metalDark);
      pole.position.y = 3.05; pole.castShadow = true; g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 0.10), MAT.metalDark);
      arm.position.set(-side * 0.72, 5.95, 0); arm.rotation.z = side * 0.12; g.add(arm);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.30), lampBulbMat);
      lamp.position.set(-side * 1.32, 5.92, 0); g.add(lamp);

      const halo = new THREE.Sprite(lampHaloMat);
      halo.scale.setScalar(2.2);
      halo.position.set(-side * 1.32, 5.82, 0);
      g.add(halo);
      this.lampHalos.push(halo);

      g.position.set(side * 7.35, 0, z);
      laneGroup.add(g);
      return g;
    };
    let lz = -18;
    for (let i = 0; i < 14; i++) {
      this.decos.push({ obj: makeLamp(-1, lz), gap: 26 });
      this.decos.push({ obj: makeLamp(1, lz - 13), gap: 26 });
      lz -= 26;
    }

    /* ---------- 双形态景观树（晴天/夜色为层次阔叶树，雪天自动切换为覆雪冷杉松树！） ---------- */
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.92 });
    const leafA = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.78 });
    const leafB = new THREE.MeshStandardMaterial({ color: 0x238636, roughness: 0.80 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x2b5948, roughness: 0.85 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf2f8ff, roughness: 0.75 });

    const makeTree = (side, z) => {
      const g = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.2, 8), trunkMat);
      tr.position.y = 1.1; tr.castShadow = true; g.add(tr);

      const summer = new THREE.Group();
      const lm = Math.random() < 0.5 ? leafA : leafB;
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.72, 0.98), 1), lm);
        b.position.set(rand(-0.38, 0.38), 2.25 + i * 0.46, rand(-0.35, 0.35));
        b.castShadow = true;
        summer.add(b);
      }
      g.add(summer);

      const winter = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const r = 1.15 - i * 0.24;
        const h = 1.35 - i * 0.16;
        const y = 2.0 + i * 0.82;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), pineMat);
        cone.position.y = y; cone.castShadow = true; winter.add(cone);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.92, h * 0.55, 9), snowCapMat);
        cap.position.y = y + h * 0.24; winter.add(cap);
      }
      winter.visible = false;
      g.add(winter);

      g.position.set(side * rand(6.0, 6.85), 0.28, z);
      g.scale.setScalar(rand(0.88, 1.16));
      laneGroup.add(g);
      return { g, summer, winter };
    };
    let tz = -14;
    for (let i = 0; i < 9; i++) {
      this.trees.push(makeTree(-1, tz));
      this.trees.push(makeTree(1, tz - 11));
      tz -= 22;
    }

    /* ---------- 轨道侧发光灯箱广告牌 ---------- */
    const ads = [
      makeNeonSignTexture('METRO RUSH', 'HIGH SPEED RUNNER', '#111827', '#ff6b35', '#ff6b35'),
      makeNeonSignTexture('TURBO ×2', 'BOOST YOUR SCORE', '#0f292e', '#2dd4bf', '#2dd4bf'),
      makeNeonSignTexture('BOSS ZONE', 'CHALLENGE AWAITS', '#1e1035', '#c084fc', '#c084fc'),
      makeNeonSignTexture('GOLD RUSH', 'COLLECT & UPGRADE', '#291d09', '#fbbf24', '#fbbf24')
    ];
    const makeBoard = (side, z, idx) => {
      const g = new THREE.Group();
      const tex = ads[idx % ads.length];
      const mat = new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.35, metalness: 0.15,
        emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42
      });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.55), mat);
      g.add(p);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.28, 1.72, 0.10), MAT.metalDark);
      frame.position.z = -0.06; g.add(frame);
      [-1.15, 1.15].forEach(px => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 0.14), MAT.metalDark);
        post.position.set(px, -1.55, -0.08); g.add(post);
      });
      g.position.set(side * 8.75, 2.88, z);
      g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      laneGroup.add(g);
      return { g, mat };
    };
    let bz = -22;
    for (let i = 0; i < 8; i++) {
      this.boards.push(makeBoard(i % 2 ? 1 : -1, bz, i));
      bz -= 33;
    }

    /* ---------- 体积感云层 ---------- */
    const cloudMat = new THREE.SpriteMaterial({
      map: TEX.cloud, transparent: true, opacity: 0.88, depthWrite: false, fog: false
    });
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(cloudMat);
      const sc = rand(42, 86);
      s.scale.set(sc, sc * 0.52, 1);
      s.position.set(rand(-165, 165), rand(54, 98), rand(-380, -110));
      laneGroup.add(s);
      this.clouds.push({ s, z: s.position.z, x: s.position.x, sp: rand(0.02, 0.06) });
    }

    /* ---------- 空中光尘流线粒子 ---------- */
    const N = 240;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = rand(-9.5, 9.5);
      pos[i * 3 + 1] = rand(0.3, 7.5);
      pos[i * 3 + 2] = rand(-95, 10);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(dg, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.14, transparent: true, opacity: 0.42,
      depthWrite: false, sizeAttenuation: true,
      map: TEX.glow || null, alphaTest: 0.01, blending: THREE.AdditiveBlending
    }));
    pts.frustumCulled = false;
    laneGroup.add(pts);
    this.dust = pts; this.dustPos = pos;

    /* ---------- 飞鸟 ---------- */
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x334155, fog: true });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const bodyB = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 5), birdMat);
      bodyB.rotation.x = Math.PI / 2; g.add(bodyB);
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.28), birdMat);
      wingL.position.x = -0.42; wingL.rotation.y = 0.1;
      const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.28), birdMat);
      wingR.position.x = 0.42; wingR.rotation.y = -0.1;
      g.add(wingL); g.add(wingR);
      g.scale.setScalar(rand(0.9, 1.5));
      g.position.set(rand(-24, 24), rand(14, 26), rand(-140, -60));
      laneGroup.add(g);
      this.birds.push({ g, wingL, wingR, ph: rand(0, TAU), sp: rand(0.6, 1.4) });
    }

    initObstaclePool();
    initCoinPool();
    initPowerups();
  },

  updateSleepers() {
    const m4 = this._m4, q = this._q, v = this._v, s = this._s;
    const arr = this.sleeperZ;
    for (let i = 0; i < arr.length; i++) {
      v.set(CFG.laneX[arr[i].l], 0.055, arr[i].z);
      m4.compose(v, q, s);
      this.sleepers.setMatrixAt(i, m4);
    }
    this.sleepers.instanceMatrix.needsUpdate = true;
  },

  update(dt, speed, t) {
    const dz = speed * dt;
    if (skyMat) skyMat.uniforms.uTime.value = t;
    FX.update(dt);

    const total = this.sleeperN * this.spacing;
    for (let i = 0; i < this.sleeperZ.length; i++) {
      const o = this.sleeperZ[i];
      o.z += dz;
      if (o.z > 14) o.z -= total;
    }
    this.updateSleepers();

    for (const side of [-1, 1]) {
      const list = this.buildings.filter(b => b.side === side);
      let minZ = Infinity;
      for (const b of list) minZ = Math.min(minZ, b.mesh.position.z);
      for (const b of list) {
        b.mesh.position.z += dz;
        b.top.position.z = b.mesh.position.z;
        if (b.mesh.position.z > 38) {
          minZ -= rand(14, 19);
          b.mesh.position.z = minZ;
          b.top.position.z = minZ;
        }
      }
    }
    for (const n of this.neons) {
      n.g.position.z += dz;
      if (n.g.position.z > 32) n.g.position.z -= 12 * 21;
    }
    for (const g of this.gates) {
      g.position.z += dz;
      if (g.position.z > 34) g.position.z -= 6 * 46;
    }
    for (const d of this.decos) {
      d.obj.position.z += dz;
      if (d.obj.position.z > 34) d.obj.position.z -= 14 * 26;
    }
    for (const tr of this.trees) {
      tr.g.position.z += dz;
      if (tr.g.position.z > 34) tr.g.position.z -= 9 * 22;
    }
    for (const b of this.boards) {
      b.g.position.z += dz;
      if (b.g.position.z > 34) b.g.position.z -= 8 * 33;
    }
    for (const c of this.clouds) {
      c.s.position.z += dz * 0.12;
      c.s.position.x += c.sp * dt * 6;
      if (c.s.position.z > 40) { c.s.position.z -= 520; c.s.position.x = rand(-165, 165); }
      if (c.s.position.x > 185) c.s.position.x = -185;
    }
    const dp = this.dustPos;
    const ddz = dz * 1.35 + 1.2 * dt;
    for (let i = 0; i < dp.length; i += 3) {
      dp[i + 2] += ddz;
      if (dp[i + 2] > 1.5) {
        dp[i] = rand(-9.5, 9.5);
        dp[i + 1] = rand(0.3, 7.5);
        dp[i + 2] = rand(-95, -80);
      }
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    for (const b of this.birds) {
      b.g.position.z += dz * 0.5;
      b.g.position.x += Math.sin(t * b.sp + b.ph) * dt * 1.4;
      b.wingL.rotation.z = Math.sin(t * 8 + b.ph) * 0.6;
      b.wingR.rotation.z = -Math.sin(t * 8 + b.ph) * 0.6;
      if (b.g.position.z > 15) {
        b.g.position.z -= 150;
        b.g.position.y = rand(14, 26);
      }
    }
  }
};

/* ============================================================
   现代流线型动车组模型（PBR 金属漆 + 发光客舱 + 迎面车灯体积光束）
   ============================================================ */
const TRAIN_COLORS = [
  { base: '#e63946', dark: '#9e1c28', accent: '#ffd166' },
  { base: '#2563eb', dark: '#1e3a8a', accent: '#38bdf8' },
  { base: '#10b981', dark: '#065f46', accent: '#fde047' },
  { base: '#f59e0b', dark: '#92400e', accent: '#1e293b' },
  { base: '#e2e8f0', dark: '#475569', accent: '#0ea5e9' },
  { base: '#334155', dark: '#0f172a', accent: '#f97316' }
];
const MAT_CACHE = {};
function trainMats(ci, oncoming) {
  const key = ci + (oncoming ? 'o' : 'n');
  if (MAT_CACHE[key]) return MAT_CACHE[key];
  const c = TRAIN_COLORS[ci];
  const sidePair = makeLiveryTexturePair(c.base, c.dark, c.accent);
  const cabPair = makeCabTexturePair(c.base, c.dark, c.accent, oncoming);
  const m = {
    base: new THREE.MeshStandardMaterial({ color: new THREE.Color(c.base), roughness: 0.28, metalness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: new THREE.Color(c.dark), roughness: 0.42, metalness: 0.45 }),
    side: new THREE.MeshStandardMaterial({
      map: sidePair.map, emissive: 0xffffff, emissiveMap: sidePair.emissiveMap,
      emissiveIntensity: 0.35, roughness: 0.26, metalness: 0.38
    }),
    cab: new THREE.MeshStandardMaterial({
      map: cabPair.map, emissive: 0xffffff, emissiveMap: cabPair.emissiveMap,
      emissiveIntensity: oncoming ? 1.15 : 0.45, roughness: 0.26, metalness: 0.38
    }),
    roof: new THREE.MeshStandardMaterial({ color: 0xbac4d0, roughness: 0.35, metalness: 0.68 }),
    accent: new THREE.MeshStandardMaterial({ color: new THREE.Color(c.accent), roughness: 0.32, metalness: 0.4 }),
    light: new THREE.MeshStandardMaterial({ color: 0xfffef0, emissive: 0xfff2b2, emissiveIntensity: oncoming ? 2.6 : 1.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xff4d42, emissive: 0xff2211, emissiveIntensity: 1.8 }),
    beam: new THREE.MeshBasicMaterial({
      color: 0xfff6cc, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    })
  };
  MAT_CACHE[key] = m;
  return m;
}

function trainMesh(len, tall, ci, oncoming) {
  const g = new THREE.Group();
  const H = tall ? 3.42 : 1.85;
  const W = 1.92;
  const Y0 = 0.20;
  const M = trainMats(ci, oncoming);
  const bodyH = H - 0.16;
  const bodyY = Y0 + bodyH / 2;

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, len), M.base);
  body.position.y = bodyY; body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.88, 0.16, len), M.roof);
  roof.position.y = Y0 + bodyH + 0.07;
  roof.castShadow = true;
  g.add(roof);

  const tiles = Math.max(2, Math.round(len / 4.2));
  const sideGeo = new THREE.PlaneGeometry(len, bodyH);
  const uv = sideGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * tiles);
  uv.needsUpdate = true;
  [-1, 1].forEach(s => {
    const p = new THREE.Mesh(sideGeo, M.side);
    p.position.set(s * (W / 2 + 0.004), bodyY, 0);
    p.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(p);
  });

  // 车头微倾流线鼻锥与前脸
  const nose = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, bodyH * 0.93, 0.42), M.base);
  nose.position.set(0, bodyY - 0.02, len / 2 - 0.12);
  nose.castShadow = true;
  g.add(nose);

  const cabF = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, bodyH * 0.93), M.cab);
  cabF.position.set(0, bodyY - 0.02, len / 2 + 0.095);
  g.add(cabF);

  [-0.54, 0.54].forEach(x => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), M.light);
    l.position.set(x, Y0 + bodyH * 0.36, len / 2 + 0.09);
    g.add(l);
  });

  const cow = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, 0.32, 0.52), M.dark);
  cow.position.set(0, 0.32, len / 2 + 0.04);
  cow.rotation.x = -0.36;
  g.add(cow);

  // 迎面高速列车：双大灯光晕 + 体积光锥投射！
  if (oncoming) {
    const gm = headGlowMat();
    const beamGeo = new THREE.ConeGeometry(0.85, 7.5, 16, 1, true);
    beamGeo.translate(0, -3.75, 0);
    beamGeo.rotateX(-Math.PI / 2);
    [-0.54, 0.54].forEach(x => {
      const sp = new THREE.Sprite(gm);
      sp.scale.setScalar(2.1);
      sp.position.set(x, Y0 + bodyH * 0.36, len / 2 + 0.18);
      g.add(sp);

      const cone = new THREE.Mesh(beamGeo, M.beam);
      cone.position.set(x, Y0 + bodyH * 0.36, len / 2 + 0.16);
      cone.rotation.x = 0.07;
      g.add(cone);
    });
  }

  // 车尾红尾灯
  const cabB = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, bodyH * 0.92), M.dark);
  cabB.position.set(0, bodyY, -len / 2 - 0.005);
  cabB.rotation.y = Math.PI;
  g.add(cabB);
  [-0.54, 0.54].forEach(x => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), M.tail);
    l.position.set(x, Y0 + bodyH * 0.62, -len / 2 - 0.04);
    g.add(l);
  });

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.20, len * 0.99), M.dark);
  skirt.position.y = Y0 - 0.02; g.add(skirt);

  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [-len / 2 + 1.9, len / 2 - 1.9].forEach(z => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W * 0.76, 0.34, 1.5), MAT.metalDark);
    b.position.set(0, 0.26, z); b.castShadow = true; g.add(b);
    [-0.62, 0.62].forEach(zz => {
      [-1, 1].forEach(s => {
        const wm = new THREE.Mesh(wheelGeo, MAT.metalDark);
        wm.position.set(s * W * 0.4, 0.26, z + zz);
        g.add(wm);
      });
    });
  });

  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, Math.min(2.3, len * 0.15)), MAT.metal);
  ac.position.set(0, Y0 + bodyH + 0.24, len * 0.18);
  ac.castShadow = true; g.add(ac);
  const ac2 = ac.clone(); ac2.position.z = -len * 0.22; g.add(ac2);
  if (tall) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.4), MAT.metal);
    arm.position.set(0, Y0 + bodyH + 0.55, 0);
    arm.rotation.x = 0.35; g.add(arm);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.08), MAT.metal);
    bar.position.set(0, Y0 + bodyH + 0.86, -0.55); g.add(bar);
  }

  g.userData.h = Y0 + bodyH + 0.16;
  return g;
}

/* ============================================================
   高辨识度发光施工路障 / 限高警示门架
   ============================================================ */
function barrierMesh(h, w, kind) {
  const g = new THREE.Group();
  const postMat = MAT.metalDark;
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffaa00, emissive: 0xff7700, emissiveIntensity: 2.0, roughness: 0.2
  });
  if (kind === 'jump') {
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w / 6, h * 0.68, 0.20), i % 2 ? MAT.yellow : MAT.metalDark);
      p.position.set(-w / 2 + w / 12 + i * (w / 6), h * 0.54, 0);
      p.castShadow = true; g.add(p);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w + 0.12, 10), MAT.yellow);
    top.rotation.z = Math.PI / 2; top.position.y = h; g.add(top);
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, h, 0.16), postMat);
      leg.position.set(s * w * 0.46, h * 0.5, 0); g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.68), postMat);
      foot.position.set(s * w * 0.46, 0.05, 0); g.add(foot);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), beaconMat);
      lamp.position.set(s * w * 0.44, h + 0.09, 0); g.add(lamp);
    });
  } else {
    const bottom = h;
    [-1, 1].forEach(s => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, bottom + 1.85, 0.16), postMat);
      post.position.set(s * (w / 2 - 0.06), (bottom + 1.85) / 2, 0);
      post.castShadow = true; g.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), beaconMat);
      lamp.position.set(s * (w / 2 - 0.06), bottom + 1.92, 0); g.add(lamp);
    });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, 1.48, 0.14), MAT.red);
    panel.position.set(0, bottom + 0.94, 0); panel.castShadow = true; g.add(panel);
    const warn = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.18, 0.18), MAT.yellow);
    warn.position.set(0, bottom + 0.18, 0); g.add(warn);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, 0.34, 0.05), MAT.white);
    sign.position.set(0, bottom + 1.02, 0.08); g.add(sign);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.14, 0.16), postMat);
    bar.position.set(0, bottom + 1.76, 0); g.add(bar);
  }
  g.userData.h = h;
  return g;
}

/* ============================================================
   四大次世代主题与动态环境切换（晴空都市 / 凛冬雪境 / 深邃隧道 / 赛博霓虹）
   ============================================================ */
const THEMES = {
  city: {
    label: '晴空都市', emoji: '🏙️', desc: '蔚蓝晴空 · 现代城际轻轨',
    fog: 0x7cb2e0, fogDensity: 0.0040,
    skyTop: 0x0d4c9e, skyMid: 0x3282d6, skyBot: 0x8ec4ed,
    sun: 0xffe8c2, sunI: 0.74, hemiSky: 0x7ec0f8, hemiGround: 0x453d35, hemiI: 0.34,
    asphalt: 0x2c333d, asphaltRough: 0.78, asphaltMetal: 0.12,
    gravel: 0xd6d1ca, curb: 0xd2dbe4, wall: 0x6e7682,
    tint: 0xdde3ea, bEmissiveI: 0.06, neonEmissiveI: 0.26,
    heroCol: 0xfff0d4, heroI: 0.12,
    tunnel: false, snow: false, props: true, night: false,
    swatch: ['#0f4ea3', '#3b8ee0', '#f5923e']
  },
  snow: {
    label: '凛冬雪境', emoji: '❄️', desc: '极地冷杉 · 冰蓝飞雪铁道',
    fog: 0x85a9cc, fogDensity: 0.0052,
    skyTop: 0x1d497a, skyMid: 0x4b7fb3, skyBot: 0x99bddc,
    sun: 0xdceeff, sunI: 0.66, hemiSky: 0x8cbdf0, hemiGround: 0x4d5e70, hemiI: 0.36,
    asphalt: 0x56687a, asphaltRough: 0.64, asphaltMetal: 0.15,
    gravel: 0xb6c7db, curb: 0xbfd0e2, wall: 0x8294a8,
    tint: 0xc8d9ea, bEmissiveI: 0.16, neonEmissiveI: 0.45,
    heroCol: 0xcce8ff, heroI: 0.14,
    tunnel: false, snow: true, props: true, night: false,
    swatch: ['#1e456e', '#3870a4', '#659fd1']
  },
  tunnel: {
    label: '深邃隧道', emoji: '🚇', desc: '流光拱顶 · 地下疾速动脉',
    fog: 0x0b1017, fogDensity: 0.0175,
    skyTop: 0x04070b, skyMid: 0x080d14, skyBot: 0x0e1520,
    sun: 0xcfe4ff, sunI: 0.38, hemiSky: 0x6c88a8, hemiGround: 0x1c222c, hemiI: 0.48,
    asphalt: 0x262c35, asphaltRough: 0.42, asphaltMetal: 0.28,
    gravel: 0x68645e, curb: 0x68707a, wall: 0x454c56,
    tint: 0x7a828e, bEmissiveI: 0.35, neonEmissiveI: 0.9,
    heroCol: 0x38bdf8, heroI: 0.88,
    tunnel: true, snow: false, props: false, night: false,
    swatch: ['#090e16', '#0284c7', '#d97706']
  },
  night: {
    label: '夜色霓虹', emoji: '🌃', desc: '赛博雨夜 · 霓虹流光倒影',
    fog: 0x121d38, fogDensity: 0.0072,
    skyTop: 0x060c22, skyMid: 0x142650, skyBot: 0x382563,
    sun: 0x8cb8ff, sunI: 0.48, hemiSky: 0x3b629b, hemiGround: 0x141024, hemiI: 0.46,
    asphalt: 0x1c222e, asphaltRough: 0.16, asphaltMetal: 0.42, // 雨夜湿滑路面高光反射！
    gravel: 0x64605c, curb: 0x5c6472, wall: 0x323946,
    tint: 0x8b9bb4, bEmissiveI: 1.42, neonEmissiveI: 1.75,
    heroCol: 0x60efff, heroI: 0.85,
    tunnel: false, snow: false, props: true, night: true,
    swatch: ['#070b1e', '#7c3aed', '#ec4899']
  }
};

const Theme = {
  current: 'city',
  tunnelGroup: null,
  arches: [],
  snow: null,
  snowPos: null,
  snowVel: null,

  init() {
    /* ---------- 现代拱肋地铁隧道外壳 + 双色流光灯环 ---------- */
    const g = new THREE.Group();
    const conc = new THREE.MeshStandardMaterial({ color: 0x343b46, roughness: 0.82, metalness: 0.18 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x20262f, roughness: 0.55, metalness: 0.55 });
    const warmLed = new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffc966, emissiveIntensity: 2.1 });
    const cyanLed = new THREE.MeshStandardMaterial({ color: 0xb8f4ff, emissive: 0x00d8ff, emissiveIntensity: 1.9 });

    const ceil = new THREE.Mesh(new THREE.BoxGeometry(22, 0.7, 460), conc);
    ceil.position.set(0, 9.5, -170);
    g.add(ceil);

    // 隧道远端消隐封口幕墙，彻底消除远景天际黑块
    const endCap = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x0b1017).convertSRGBToLinear(), fog: true })
    );
    endCap.position.set(0, 4.8, -245);
    g.add(endCap);

    [-1, 1].forEach(s => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.8, 460), conc);
      wall.position.set(s * 9.8, 4.8, -170);
      wall.receiveShadow = true;
      g.add(wall);

      // 隧道侧壁双管道与连续青色导光带
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 460, 8), ribMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(s * 9.28, 2.5, -170);
      g.add(pipe);

      const guide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 460), cyanLed);
      guide.position.set(s * 9.34, 3.55, -170);
      g.add(guide);
    });

    // 30 组滚动钢构拱肋 + 顶部暖金灯箱 + 侧拱灯条
    for (let i = 0; i < 30; i++) {
      const ag = new THREE.Group();
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.36, 0.45), ribMat);
      topBeam.position.y = 9.05; ag.add(topBeam);

      [-1, 1].forEach(s => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 9.1, 0.45), ribMat);
        pil.position.set(s * 9.35, 4.55, 0); ag.add(pil);
        const corner = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.42), ribMat);
        corner.position.set(s * 8.2, 8.2, 0); corner.rotation.z = -s * 0.65; ag.add(corner);
      });

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.8), warmLed);
      lamp.position.set(0, 8.84, 0); ag.add(lamp);

      ag.position.z = 12 - i * 8.4;
      g.add(ag);
      this.arches.push(ag);
    }

    g.visible = false;
    laneGroup.add(g);
    this.tunnelGroup = g;

    /* ---------- 漫天飞雪粒子层 ---------- */
    const N = 620;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = rand(-16, 16);
      pos[i * 3 + 1] = rand(0, 16);
      pos[i * 3 + 2] = rand(-75, 14);
      vel[i] = rand(1.7, 3.6);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sp = new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xffffff, size: 0.16, transparent: true, opacity: 0.92,
      depthWrite: false, sizeAttenuation: true,
      map: TEX.glow || null, alphaTest: 0.01
    }));
    sp.frustumCulled = false;
    sp.visible = false;
    laneGroup.add(sp);
    this.snow = sp;
    this.snowPos = pos;
    this.snowVel = vel;
  },

  apply(name) {
    const key = THEMES[name] ? name : 'city';
    const T = THEMES[key];
    this.current = key;

    const fogLin = new THREE.Color(T.fog).convertSRGBToLinear();
    scene.fog.color.copy(fogLin);
    scene.fog.density = T.fogDensity;
    if (typeof renderer !== 'undefined' && renderer) renderer.setClearColor(fogLin, 1);

    // 绑定主题专属 IBL 高光环境贴图与后处理曝光参数
    const envTex = EnvIBL.get(key, T);
    if (envTex) scene.environment = envTex;
    PostFX.setThemeParams(T);

    if (skyMat) {
      skyMat.uniforms.cTop.value.setHex(T.skyTop).convertSRGBToLinear();
      skyMat.uniforms.cMid.value.setHex(T.skyMid).convertSRGBToLinear();
      skyMat.uniforms.cBot.value.setHex(T.skyBot).convertSRGBToLinear();
      skyMat.uniforms.uNight.value = T.night ? 1.0 : 0.0;
    }
    if (skyMesh) skyMesh.visible = !T.tunnel;
    if (sunSprite) {
      sunSprite.visible = !T.tunnel;
      sunSprite.material.color.setHex(T.night ? 0xdbeafe : 0xfff2cc).convertSRGBToLinear();
      sunSprite.scale.setScalar(T.night ? 0.65 : 0.90);
    }

    sunLight.color.setHex(T.sun).convertSRGBToLinear();
    sunLight.intensity = T.sunI;
    hemi.color.setHex(T.hemiSky).convertSRGBToLinear();
    hemi.groundColor.setHex(T.hemiGround).convertSRGBToLinear();
    hemi.intensity = T.hemiI;

    if (heroLight) {
      heroLight.color.setHex(T.heroCol).convertSRGBToLinear();
      heroLight.intensity = T.heroI;
    }

    MAT.asphalt.color.setHex(T.asphalt).convertSRGBToLinear();
    MAT.asphalt.roughness = T.asphaltRough;
    MAT.asphalt.metalness = T.asphaltMetal;
    MAT.gravel.color.setHex(T.gravel).convertSRGBToLinear();
    MAT.curb.color.setHex(T.curb).convertSRGBToLinear();
    MAT.wall.color.setHex(T.wall).convertSRGBToLinear();

    for (const m of World.buildingMats) {
      m.color.setHex(T.tint).convertSRGBToLinear();
      m.emissiveIntensity = T.bEmissiveI;
    }
    for (const n of World.neons) {
      n.g.visible = T.props;
      n.mat.emissiveIntensity = T.neonEmissiveI;
    }
    for (const b of World.boards) {
      b.g.visible = T.props;
      b.mat.emissiveIntensity = T.night ? 1.15 : 0.35;
    }
    for (const h of World.lampHalos) {
      h.visible = T.night || T.snow || T.tunnel;
      h.material.opacity = T.night ? 0.82 : 0.45;
    }
    for (const sc of World.snowCurbs) sc.visible = !!T.snow;

    const propVis = T.props;
    for (const tr of World.trees) {
      tr.g.visible = propVis;
      tr.summer.visible = !T.snow;
      tr.winter.visible = !!T.snow;
    }
    for (const c of World.clouds) {
      c.s.visible = propVis;
      c.s.material.opacity = T.night ? 0.18 : (T.snow ? 0.36 : 0.52);
    }
    for (const g of World.gates) g.visible = propVis;
    for (const d of World.decos) d.obj.visible = propVis;
    for (const b of World.birds) b.g.visible = propVis && !T.night;

    if (this.tunnelGroup) this.tunnelGroup.visible = !!T.tunnel;
    if (this.snow) this.snow.visible = !!T.snow;
    if (World.dust) World.dust.material.opacity = T.snow ? 0.15 : (T.night ? 0.55 : 0.38);
  },

  update(dt, speed) {
    const T = THEMES[this.current];
    if (!T) return;
    if (T.tunnel) {
      const dz = speed * dt;
      for (const a of this.arches) {
        a.position.z += dz;
        if (a.position.z > 18) a.position.z -= 30 * 8.4;
      }
    }
    if (T.snow) {
      const p = this.snowPos, v = this.snowVel;
      const dz = speed * 0.65 * dt;
      for (let i = 0; i < v.length; i++) {
        p[i * 3 + 1] -= v[i] * dt;
        p[i * 3 + 2] += dz;
        p[i * 3] += Math.sin(p[i * 3 + 2] * 0.12 + i) * 0.014;
        if (p[i * 3 + 1] < 0.05) {
          p[i * 3 + 1] = 16;
          p[i * 3] = rand(-16, 16);
        }
        if (p[i * 3 + 2] > 1.5) {
          p[i * 3 + 2] = -75;
          p[i * 3] = rand(-16, 16);
        }
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
  }
};
