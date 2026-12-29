/* ============================================================
   道具强化成长系统 + 游戏主循环（输入缓冲/极限擦肩/3D粒子/倾斜相机）+ 街机 UI
   ============================================================ */
'use strict';

const REVIVE_BASE = 50;
const MAX_REVIVE = 2;

/* ------------------------------------------------------------
   道具强化工坊（本地持久化，与云端金币数实时联动）
   ------------------------------------------------------------ */
const UPGRADE_DEFS = [
  { key: 'magnet',   name: '强力磁铁',   emoji: '🧲', base: 8.0,  step: 1.5, desc: '自动吸附三车道沿途金币' },
  { key: 'jetpack',  name: '喷气背包',   emoji: '🚀', base: 7.5,  step: 1.4, desc: '高空极速飞行并铺设空中金币带' },
  { key: 'sneakers', name: '超级运动鞋', emoji: '👟', base: 9.0,  step: 1.6, desc: '弹跳高度提升，轻松跃上高车顶' },
  { key: 'double',   name: '双倍积分',   emoji: '✨', base: 12.0, step: 2.0, desc: '奔跑里程与金币得分全面翻倍' },
  { key: 'board',    name: '悬浮滑板',   emoji: '🛹', base: 12.0, step: 2.0, desc: '贴地悬浮滑行，抵御一次致命撞击' }
];
const UPGRADE_COSTS = [0, 60, 130, 220, 350]; // Lv1 -> Lv5

const Upgrades = {
  levels: { magnet: 1, jetpack: 1, sneakers: 1, double: 1, board: 1 },
  load() {
    try {
      const raw = localStorage.getItem('metroRush.upgrades');
      if (raw) {
        const obj = JSON.parse(raw);
        UPGRADE_DEFS.forEach(d => {
          if (obj[d.key]) this.levels[d.key] = clamp(obj[d.key] | 0, 1, 5);
        });
      }
    } catch (e) {}
  },
  save() {
    try { localStorage.setItem('metroRush.upgrades', JSON.stringify(this.levels)); } catch (e) {}
  },
  duration(key) {
    const def = UPGRADE_DEFS.find(d => d.key === key);
    if (!def) return 8;
    const lv = this.levels[key] || 1;
    return def.base + (lv - 1) * def.step;
  },
  buy(key) {
    const lv = this.levels[key] || 1;
    if (lv >= 5) return false;
    const cost = UPGRADE_COSTS[lv];
    if ((Profile.data.coins || 0) < cost) return false;
    Profile.data.coins -= cost;
    this.levels[key] = lv + 1;
    this.save();
    Profile.save();
    Sound.power('good');
    return true;
  }
};

/* ============================================================
   游戏核心状态机
   ============================================================ */
const Game = {
  state: 'loading',
  revives: 0,
  _saved: false,
  _pending: null,
  speed: CFG.speedStart,
  dist: 0,
  score: 0,
  coinCount: 0,
  best: 0,
  mult: 1,
  magnet: 0, magnetMax: 8,
  jetpack: 0, jetpackMax: 7.5,
  sneakers: 0, sneakersMax: 9,
  double: 0, doubleMax: 12,
  boards: 0,
  boardT: 0, boardMax: 12,
  invin: 0,
  shield: 0,
  dyingT: 0,
  shake: 0,
  streak: 0,
  streakT: 0,
  camRoll: 0,
  _inputBuf: null, // { act: 'jump'|'slide', t: 0.13 }
  _trailT: 0,

  init() {
    Profile.loadLocal();
    Upgrades.load();
    initRenderer();
    initLights();
    initSharedAssets();
    initSky();
    World.init();
    Theme.init();
    Theme.apply(Profile.data.scene);
    Player.build(Profile.data.char, Profile.data.mount);
    Chaser.build();
    Boss.init();
    Spawner.reset();

    this.best = Profile.data.best;

    this.bindInput();
    this.bindUI();
    ui.buildSceneCards();
    ui.buildCharDots();
    ui.buildMountGrid();
    ui.syncQualityBtns();
    ui.setAuthTab('signin');
    this.toHome();

    clock.start();
    requestAnimationFrame(() => this.tick());

    Account.boot();

    if (typeof CharModel !== 'undefined') {
      CharModel.boot((ok) => {
        if (ok && Player.root) Player.rebuild();
        if (typeof ui !== 'undefined' && ui.refreshHome) ui.refreshHome();
      });
    }
    if (typeof MountModel !== 'undefined') {
      MountModel.boot((ok) => {
        if (ok && Player.root) Player.rebuild();
        if (typeof ui !== 'undefined' && ui.refreshHome) ui.refreshHome();
      });
    }
  },

  toLogin() {
    this.state = 'login';
    this.speed = 7.5;
    this.dist = 0;
    Player.reset();
    Chaser.reset();
    if (typeof Boss !== 'undefined') Boss.hide();
    obstacles.forEach(o => { o.active = false; o.holder.visible = false; });
    coins.forEach(c => { c.active = false; });
    powerups.forEach(p => { p.active = false; p.mesh.visible = false; });
    ui.showLogin(true);
    ui.showHome(false);
    ui.setHudVisible(false);
  },

  showAuth(tab) {
    this.state = 'login';
    this.speed = 7.5;
    this.dist = 0;
    Player.reset();
    Chaser.reset();
    if (typeof Boss !== 'undefined') Boss.hide();
    obstacles.forEach(o => { o.active = false; o.holder.visible = false; });
    coins.forEach(c => { c.active = false; });
    powerups.forEach(p => { p.active = false; p.mesh.visible = false; });
    ui.setAuthTab(tab || 'signin');
    ui.showLogin(true);
    ui.showHome(false);
    ui.showOver(false);
    ui.setHudVisible(false);
  },

  toHome() {
    this.state = 'home';
    this.speed = 8.2;
    this.dist = 0; this.score = 0; this.coinCount = 0; this.mult = 1;
    this.magnet = 0; this.jetpack = 0; this.sneakers = 0; this.double = 0;
    this.boards = 0; this.boardT = 0; this.invin = 0; this.streak = 0; this.shield = 0;
    Player.setBoard(false);
    Player.reset();
    Chaser.reset();
    obstacles.forEach(o => { o.active = false; o.holder.visible = false; });
    coins.forEach(c => { c.active = false; });
    powerups.forEach(p => { p.active = false; p.mesh.visible = false; });
    camera.position.set(0, CFG.camY, CFG.camZ);
    camera.rotation.z = 0;
    if (typeof Boss !== 'undefined') Boss.hide();
    ui.setSpeedLines(0);
    ui.showLogin(false);
    ui.showHome(true);
    ui.showOver(false);
    ui.hideBoard();
    ui.hideShop();
    ui.refreshHome();
    ui.updateHUD(this);
  },

  selectChar(key) {
    if (!SPECIES[key]) return;
    Profile.data.char = key;
    Profile.save();
    Player.setType(key, false, Profile.data.mount);
    ui.refreshHome();
    Sound.lane();
    FX.ring(Player.x, 0.08, 0, 0x00e5ff, 1.9);
  },

  selectMount(key) {
    if (!MOUNTS[key]) return;
    Profile.data.mount = key;
    Profile.save();
    Player.setMount(key);
    ui.refreshHome();
    Sound.power(key === 'none' ? 'bad' : 'good');
    const col = MOUNTS[key].auraCol || 0x00e5ff;
    FX.burst(Player.x, 0.65, 0, col, 14, 4.8, 6);
    FX.ring(Player.x, 0.08, 0, col, 2.6);
  },

  cycleChar(dir) {
    const keys = Object.keys(SPECIES);
    let i = keys.indexOf(Profile.data.char);
    if (i < 0) i = 0;
    i = (i + dir + keys.length) % keys.length;
    this.selectChar(keys[i]);
  },

  selectScene(name) {
    if (!THEMES[name]) return;
    Profile.data.scene = name;
    Profile.save();
    Theme.apply(name);
    ui.refreshHome();
    Sound.power('good');
  },

  setMode(m) {
    const v = m === 'boss' ? 'boss' : 'classic';
    if (Profile.data.mode === v) return;
    Profile.data.mode = v;
    Profile.save();
    Boss.hide();
    ui.refreshHome();
    Sound.lane();
    ui.toast(v === 'boss' ? '👹 Boss 挑战模式' : '🏃 经典无限模式',
      v === 'boss' ? '四大场景专属领主出没，注意观察预警顶栏' : '纯粹高速跑酷，全力冲击全球纪录');
  },

  start() {
    Theme.apply(Profile.data.scene);
    Player.setType(Profile.data.char, false, Profile.data.mount);
    Sound.init(); Sound.resume(); Sound.startMusic();
    this.state = 'running';
    this.speed = CFG.speedStart;
    this.dist = 0; this.score = 0; this.coinCount = 0; this.mult = 1;
    this.magnet = 0; this.jetpack = 0; this.sneakers = 0; this.double = 0;
    this.boards = 0; this.boardT = 0; this.invin = 1.2; this.shield = 6;
    this._inputBuf = null;
    Player.setBoard(false);
    this.streak = 0;
    this.runT = 0; this.snapT = 0; this.snap = [];
    this.revives = 0; this._saved = false; this._pending = null;
    Player.reset();
    Spawner.reset();
    Chaser.intro();
    if (Profile.data.mode === 'boss') Boss.reset(Profile.data.scene);
    else Boss.hide();
    this.deathCam = 0;
    ui.showHome(false);
    ui.showLogin(false);
    ui.showOver(false);
    ui.hideBoard();
    ui.hideShop();
    ui.setHudVisible(true);
    ui.updateHUD(this);
    FX.ring(0, 0.1, 0, 0x00e5ff, 3.0);
    if (!this._hintShown) {
      this._hintShown = true;
      setTimeout(() => ui.toast('⚡ 全速出击！', '← → 变道 · ↑ 二段空翻 · ↓ 滑铲'), 450);
    }
  },

  die(o) {
    if (this.state !== 'running') return;
    if (this.invin > 0 || this.shield > 0) return;

    if (this.boardT > 0) {
      this.boardT = 0;
      Player.setBoard(false);
      this.invin = 2.4;
      this.jetpack = 0;
      Sound.power('bad');
      Sound.whoosh();
      ui.flash('#ffd166');
      FX.burst(Player.x, Player.y + 0.8, 0, 0x00e5ff, 26, 8, 12);
      FX.ring(Player.x, Player.y + 0.15, 0, 0xffd147, 3.8);
      ui.popText('🛹 滑板护体！抵消撞击', '#ffd147');
      Player.sliding = false;
      Player.vy = 9.5; Player.onGround = false;
      obstacles.forEach(ob => {
        if (ob.active && ob.zMax > -18 && ob.zMin < 10) { ob.active = false; ob.holder.visible = false; }
      });
      ui.updateHUD(this);
      return;
    }

    this.state = 'dying';
    this.dyingT = 0;
    this.shake = 1.1;
    this._deathSpeed = this.speed;
    Sound.crash();
    Sound.stopMusic();
    Sound.duckMusic(0.02);
    Player.die();
    Chaser.startCatch();
    this.deathCam = 0;
    ui.setSpeedLines(0);
    ui.flash('#ff4757');
    FX.burst(Player.x, Player.y + 0.9, 0, 0xff5a4a, 24, 7.5, 14);

    Player.vy = 7;
    Player.onGround = false;
    Player.sliding = false;
  },

  finish() {
    this.state = 'over';
    const sc = Math.floor(this.score);
    this._pending = { sc, coins: this.coinCount, dist: Math.floor(this.dist) };
    this.newRecord = sc > Profile.data.best;

    const cost = this.reviveCost();
    const left = MAX_REVIVE - this.revives;
    const can = left > 0 && (Profile.data.coins || 0) >= cost;

    ui.showOver(true, sc, this.coinCount, Math.max(Profile.data.best, sc), this.newRecord, sc - Profile.data.best);
    ui.showRevive(can, cost, left, this.coinCount);
    ui.updateHUD(this);
    ui.refreshOverRank();

    if (!can) this.doSave();
  },

  doSave() {
    if (this._saved) return;
    this._saved = true;
    const p = this._pending || { sc: Math.floor(this.score), coins: this.coinCount, dist: Math.floor(this.dist) };
    if (p.sc > Profile.data.best) Profile.data.best = p.sc;
    Profile.data.coins = (Profile.data.coins || 0) + p.coins;
    Profile.data.runs = (Profile.data.runs || 0) + 1;
    Profile.save();
    Profile.submitRun(p.sc, p.coins, p.dist);
    this.best = Profile.data.best;
    this._pending = null;
  },

  reviveCost() {
    return REVIVE_BASE * Math.pow(2, this.revives);
  },

  revive() {
    if (this.state !== 'over') return;
    const cost = this.reviveCost();
    const left = MAX_REVIVE - this.revives;
    if (left <= 0 || (Profile.data.coins || 0) < cost) {
      ui.showRevive(false, cost, left);
      return;
    }

    Profile.data.coins -= cost;
    Profile.save();
    this.revives++;
    this._saved = false;
    this._pending = null;

    const lane = Player.lane;
    Player.reset();
    Player.lane = clamp(lane, 0, 2);
    Player.x = CFG.laneX[Player.lane];
    Player.root.position.x = Player.x;
    Player.root.visible = true;
    Player.flying = false;
    Player.onGround = true;

    obstacles.forEach(o => {
      if (o.active && o.zMax > -48 && o.zMin < 30) { o.active = false; o.holder.visible = false; }
    });
    if (typeof Boss !== 'undefined') Boss.hide();
    Chaser.reset();

    this.dyingT = 0;
    this.deathCam = 0;
    this.shake = 0;
    this.invin = 3.0;
    this.shield = Math.max(this.shield, 3.0);
    this.speed = Math.max(CFG.speedStart, this._deathSpeed || CFG.speedStart);
    this.state = 'running';

    ui.showOver(false);
    ui.updateHUD(this);
    FX.ring(Player.x, 0.12, 0, 0xffd147, 3.6);
    Sound.init(); Sound.resume(); Sound.startMusic();
    Sound.power('good');
    ui.toast('🪙 满血复活！', '3 秒能量护盾已开启，继续冲刺');
  },

  rewindTo(seconds) {
    if (!this.snap || !this.snap.length) {
      this.score = Math.max(0, this.score - 400);
      this.dist = Math.max(0, this.dist - 150);
      return;
    }
    const target = this.runT - seconds;
    let s = this.snap[0];
    for (const sn of this.snap) { if (sn.t >= target) { s = sn; break; } }
    this.score = s.score;
    this.dist = s.dist;
  },

  togglePause() {
    if (this.state === 'running') {
      this.state = 'paused';
      Sound.duckMusic(0.04);
      ui.showPause(true);
    } else if (this.state === 'paused') {
      this.state = 'running';
      Sound.duckMusic(0.13);
      ui.showPause(false);
    }
  },

  tick() {
    requestAnimationFrame(() => this.tick());
    let dt = Math.min(clock.getDelta(), 0.05);
    const warp = (this.state === 'running')
      ? clamp((this.speed - 18) / 14, 0, 1) + (this.jetpack > 0 ? 0.45 : 0)
      : 0;
    if (this.state === 'paused') {
      PostFX.render(0);
      return;
    }
    this.update(dt);
    PostFX.render(warp);
  },

  update(dt) {
    const tNow = performance.now() / 1000;
    const running = this.state === 'running';
    const menu = this.state === 'home' || this.state === 'login';
    const dying = this.state === 'dying';

    if (running) {
      this.speed = Math.min(CFG.speedMax, this.speed + CFG.accel * dt);
      ui.setSpeedLines(clamp((this.speed - 20) / 11 + (this.jetpack > 0 ? 0.4 : 0), 0, 0.95));
    } else if (dying) {
      this.speed = damp(this.speed, 0, 4, dt);
    } else if (this.state === 'over') {
      this.speed = damp(this.speed, 0, 6, dt);
    }

    // 120ms 动作输入缓冲（落地瞬间立即响应起跳/滑铲，大幅提升操控手感）
    if (running && this._inputBuf) {
      this._inputBuf.t -= dt;
      if (this._inputBuf.t <= 0) {
        this._inputBuf = null;
      } else if (Player.onGround) {
        const act = this._inputBuf.act;
        this._inputBuf = null;
        if (act === 'jump') this._doJump();
        else if (act === 'slide') this._doSlide();
      }
    }

    const dz = this.speed * dt;
    this._dz = dz;

    World.update(dt, this.speed, tNow);

    /* ---- 障碍滚动与极限擦肩检测 ---- */
    for (const o of obstacles) {
      if (!o.active) continue;
      const odz = dz + (o.vz || 0) * dt;
      o.z += odz; o.zMin += odz; o.zMax += odz;
      o.moveDz = Math.abs(odz);
      o.holder.position.z = o.z;

      if (running && o.vz > 0 && !o.passed && o.z > 1.2) {
        o.passed = true;
        Sound.whoosh();
        this.shake = Math.max(this.shake, 0.38);
        // 擦肩相邻车道的迎面特快列车奖励！
        if (Math.abs(Player.lane - o.lane) === 1 && !Player.flying) {
          const bonus = 30 * this.mult;
          this.score += bonus;
          ui.popText(`⚡ 极限擦肩 +${bonus}`, '#00e5ff');
        }
      }
      if (o.zMin > 26) { o.active = false; o.holder.visible = false; }
    }

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (!o.active || o.vz <= 0) continue;
      for (let j = 0; j < obstacles.length; j++) {
        const b = obstacles[j];
        if (b === o || !b.active || b.lane !== o.lane) continue;
        if (b.zMax > o.zMin && b.zMin < o.zMax) {
          b.active = false; b.holder.visible = false;
        }
      }
    }

    for (const c of coins) {
      if (!c.active) continue;
      c.z += dz;
      if (c.z > 12) c.active = false;
    }
    syncCoins(dt, tNow);

    for (const p of powerups) {
      if (!p.active) continue;
      p.z += dz;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y += dt * 1.9;
      p.mesh.position.y = p.y + Math.sin(performance.now() * 0.0035) * 0.14;
      if (p.spin) p.spin.rotation.z += dt * 2.2;
      if (p.z > 12) { p.active = false; p.mesh.visible = false; }
    }

    if (running) Spawner.update(dt, this.speed);
    if (running) Boss.update(dt, this.speed, dz);

    const wasAir = !Player.onGround;
    if (dying) {
      Player.vy -= CFG.gravity * dt;
      Player.y += Player.vy * dt;
      if (Player.y < 0) { Player.y = 0; Player.vy *= -0.35; if (Math.abs(Player.vy) < 2) Player.vy = 0; }
      Player.root.position.y = Player.y;
      const modelDead = Player.useModel && CharModel.hasDeath();
      Player.body.rotation.x = modelDead
        ? damp(Player.body.rotation.x, 0, 8, dt)
        : damp(Player.body.rotation.x, -1.4, 6, dt);
      if (Player.useModel) { CharModel.setState('dead'); CharModel.update(dt); }
      this.dyingT += dt;
      if (this.dyingT > 1.0) this.finish();
    } else {
      if (this.jetpack > 0) {
        this.jetpack -= dt;
        Player.flying = true;
        Player.onGround = false;
        Player.vy = 0;
        Player.y = damp(Player.y, 3.9, 7, dt);
        Player.groundY = 0;
        Player.jetpack.visible = true;
        Player.updateAir(dt, this.speed);
        AirCoins.update(dt, this.speed);
        this.pickups(dz);

        // 喷气尾焰流光粒子轨迹
        this._trailT -= dt;
        if (this._trailT <= 0) {
          this._trailT = 0.045;
          FX.burst(Player.x, Player.y + 0.75, 0.5, 0xff9f43, 2, 2.2, -1);
        }

        if (this.jetpack <= 0) {
          Player.flying = false;
          Player.jetpack.visible = false;
          Player.vy = -2;
          AirCoins.stop();
          this.shield = Math.max(this.shield, 3.5);
          ui.toast('🛡️ 落地护盾', '3.5 秒无敌缓冲已激活');
        }
      } else {
        Player.jetpack.visible = false;
        Player.update(dt, this.speed);
        if (running && wasAir && Player.onGround) {
          FX.burst(Player.x, Player.y + 0.08, 0, 0xdbeafe, 6, 3.2, 9);
        }
        // 悬浮滑板流光粒子轨迹
        if (running && Player.onBoard) {
          this._trailT -= dt;
          if (this._trailT <= 0) {
            this._trailT = 0.06;
            FX.burst(Player.x, Player.y + 0.12, 0.45, 0x00e5ff, 1, 1.8, 2);
          }
        }
        // 海陆空坐骑专属行进尾迹（蹄尘 / 水浪飞沫 / 火焰与极光羽星）
        if ((running || menu) && Player.useMount) {
          const md = MOUNTS[Player.mountType];
          if (md && md.biome !== 'none') {
            this._mountTrailT = (this._mountTrailT || 0) - dt;
            if (this._mountTrailT <= 0) {
              this._mountTrailT = running ? (md.biome === 'land' ? 0.095 : 0.065) : 0.18;
              const ty = Player.y + (md.biome === 'air' ? 0.42 : (md.biome === 'sea' ? 0.16 : 0.08));
              FX.burst(Player.x + rand(-0.28, 0.28), ty, rand(0.65, 1.05), md.trail || 0x00e5ff, running ? 2 : 1, md.biome === 'air' ? 2.4 : 1.9, md.biome === 'air' ? -1.2 : (md.biome === 'sea' ? 3.5 : 6.0));
            }
          }
        }
        if (running || menu) this.collide(dt);
      }
    }

    // 接触阴影随高度缩放衰减
    if (Player.contactShadow) {
      const hGap = Math.max(0, Player.y - (Player.groundY || 0));
      const sc = clamp(1.0 - hGap * 0.22, 0.32, 1.0);
      Player.contactShadow.position.y = (Player.groundY || 0) - Player.y + 0.025;
      Player.contactShadow.scale.setScalar(sc);
      Player.contactShadow.material.opacity = 0.34 * sc;
    }

    // 主角轮廓补光实时跟随
    if (heroLight) {
      heroLight.position.set(Player.x * 0.85, Player.y + 2.4, 2.4);
    }

    if (this.state !== 'home' && this.state !== 'login') Player.root.position.y = Player.y;
    Player.updateShieldVisual(dt, this.shield);

    if (Player.landImpact) {
      if (running) this.shield = Math.max(this.shield, 1.6);
      Player.landImpact = 0;
    }

    if (running || dying) Chaser.update(dt, this.speed);
    if (dying) this.deathCam = Math.min(1, (this.deathCam || 0) + dt * 1.5);

    if (running) {
      if (this.magnet > 0) this.magnet = Math.max(0, this.magnet - dt);
      if (this.sneakers > 0) this.sneakers = Math.max(0, this.sneakers - dt);
      if (this.double > 0) {
        this.double = Math.max(0, this.double - dt);
        this.mult = this.double > 0 ? 2 : 1;
      } else this.mult = 1;
      if (this.invin > 0) this.invin = Math.max(0, this.invin - dt);
      if (this.boardT > 0) {
        this.boardT = Math.max(0, this.boardT - dt);
        if (this.boardT === 0) {
          Player.setBoard(false);
          ui.toast('🛹 滑板能量耗尽', '恢复徒步冲刺');
        }
      }
      if (this.shield > 0) this.shield = Math.max(0, this.shield - dt);

      this.dist += dz;
      this.score += dz * 1.6 * this.mult;

      this.runT += dt;
      this.snapT += dt;
      if (this.snapT >= 0.5) {
        this.snapT = 0;
        this.snap.push({ t: this.runT, score: this.score, dist: this.dist });
        if (this.snap.length > 240) this.snap.shift();
      }

      if (this.streakT > 0) { this.streakT -= dt; if (this.streakT <= 0) this.streak = 0; }
      ui.updateHUD(this);
    } else if (menu) {
      this.dist += dz;
    }

    if (this.magnet > 0 && running) this.attractCoins(dt);
    this.updateCamera(dt);
  },

  attractCoins(dt) {
    const p = Player;
    const tx = p.x, ty = p.y + 0.9;
    for (const c of coins) {
      if (!c.active) continue;
      if (c.z < -13 || c.z > 4) continue;
      if (Math.abs(c.x - p.x) > 9.5) continue;
      const k = Math.min(1, dt * 13);
      c.x = lerp(c.x, tx, k);
      c.y = lerp(c.y, ty, k);
      c.baseY = lerp(c.baseY, ty, k);
      if (Math.abs(c.z) < 1.15 + (this._dz || 0) * 0.6 && Math.abs(c.x - p.x) < 1.0) this.collectCoin(c);
    }
  },

  collide(dt) {
    const p = Player;
    const feet = p.y;
    const head = p.y + (p.sliding ? p.heightSlide : p.heightRun);
    const dz = this._dz || 0;
    let support = 0;

    for (const o of obstacles) {
      if (!o.active) continue;
      const pad = 0.55 + Math.max(dz, o.moveDz || 0) * 0.6;
      if (o.zMax < -pad || o.zMin > pad) continue;
      if (Math.abs(p.x - o.x) > 0.86) continue;

      if (o.bottom > 0.6) {
        if (head > o.bottom + 0.05) return this.die(o);
      } else if (o.kind === 'jump') {
        if (feet < o.top - 0.12) return this.die(o);
      } else {
        if (feet >= o.top - 0.14) {
          support = Math.max(support, o.top);
        } else if (feet >= o.top - 0.7 && p.vy <= 3) {
          support = Math.max(support, o.top);
          p.y = Math.max(p.y, o.top - 0.02);
        } else {
          return this.die(o);
        }
      }
    }
    p.groundY = support;
    if (p.onGround && p.y < support) p.y = support;

    this.pickups(dz);
  },

  pickups(dz) {
    const p = Player;
    const coinPad = 1.0 + dz * 0.6;
    for (const c of coins) {
      if (!c.active) continue;
      if (c.z < -coinPad || c.z > coinPad) continue;
      if (Math.abs(c.x - p.x) > 0.88) continue;
      if (Math.abs(c.y - (p.y + 0.85)) > 1.15) continue;
      this.collectCoin(c);
    }
    const puPad = 1.1 + dz * 0.6;
    for (const pw of powerups) {
      if (!pw.active) continue;
      if (pw.z < -puPad || pw.z > puPad) continue;
      if (Math.abs(pw.x - p.x) > 1.0) continue;
      if (Math.abs(pw.y - (p.y + 0.9)) > 1.6) continue;
      this.pickPowerup(pw);
    }
  },

  collectCoin(c) {
    FX.burst(c.x, c.y, c.z, 0xffd147, 5, 4.2, 10);
    c.active = false;
    this.coinCount++;
    this.score += 10 * this.mult;
    this.streak++;
    this.streakT = 0.55;
    Sound.coin(this.streak);
    ui.popCoin();
    if (this.streak > 0 && this.streak % 15 === 0) {
      const bonus = 50 * this.mult;
      this.score += bonus;
      ui.popText(`🪙 金币连击 ×${this.streak} (+${bonus})`, '#ffd147');
    }
  },

  pickPowerup(pw) {
    pw.active = false; pw.mesh.visible = false;
    const t = pw.type;
    const dur = Upgrades.duration(t);
    Sound.power('good');
    FX.burst(pw.x, pw.y, 0, PU_TYPES[t].color, 18, 6.5, 10);
    FX.ring(Player.x, Player.y + 0.1, 0, PU_TYPES[t].color, 3.2);

    if (t === 'magnet') { this.magnetMax = dur; this.magnet = dur; ui.toast('🧲 强力磁铁', `持续 ${dur.toFixed(1)} 秒自动吸金`); }
    if (t === 'jetpack') {
      this.jetpackMax = dur; this.jetpack = dur;
      AirCoins.start();
      ui.toast('🚀 喷气背包', `高空冲刺 ${dur.toFixed(1)} 秒，尽享空中金币带`);
    }
    if (t === 'sneakers') { this.sneakersMax = dur; this.sneakers = dur; ui.toast('👟 超级运动鞋', `弹跳强化 ${dur.toFixed(1)} 秒`); }
    if (t === 'double') { this.doubleMax = dur; this.double = dur; this.mult = 2; ui.toast('✨ 双倍积分', `${dur.toFixed(1)} 秒内得分全面 ×2`); }
    if (t === 'board') {
      this.boardMax = dur;
      this.boardT = Math.min(dur * 2, Math.max(0, this.boardT) + dur);
      Player.setBoard(true);
      ui.toast('🛹 悬浮滑板', `护体滑行 ${dur.toFixed(1)} 秒 · 可抵消一次撞击`);
    }
    ui.updateHUD(this);
  },

  updateCamera(dt) {
    const p = Player;
    const jet = this.jetpack > 0;
    const dc = this.deathCam || 0;
    const lift = jet ? 0 : clamp(p.groundY || 0, 0, 3.6);
    let camY = jet ? CFG.camY + 2.25 : CFG.camY + lift * 0.85;
    let camX = p.x * 0.64;
    let camZ = (jet ? CFG.camZ : CFG.camZ + lift * 0.34) + dc * 2.0;
    let lookY = 1.5 + lift * 0.34 + (jet ? 1.4 : 0);
    camY += dc * 0.55;

    if (this.state === 'dying' || this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.0);
      const s = this.shake * 0.34;
      camX += rand(-s, s); camY += rand(-s, s); camZ += rand(-s, s) * 0.4;
    }

    let lookX = p.x * 0.55;
    if (this.state === 'home' || this.state === 'login') {
      const portrait = (window.innerWidth / window.innerHeight) < 0.95;
      const mounted = p.useMount;
      camY = mounted ? 2.66 : 2.32;
      camZ = portrait ? (mounted ? 7.35 : 6.3) : (mounted ? 6.85 : 5.85);
      lookY = portrait ? (mounted ? 0.12 : -0.05) : (mounted ? 0.88 : 0.65);
      lookX = portrait ? 0 : (mounted ? 1.72 : 1.55);
    }

    const bob = (this.state === 'running' && Player.onGround && !Player.sliding)
      ? Math.sin(Player.phase * 2) * 0.022 * clamp(this.speed / 18, 0.6, 1.4) : 0;
    camY += bob;

    camera.position.x = damp(camera.position.x, camX, 7.5, dt);
    camera.position.y = damp(camera.position.y, camY, 5.5, dt);
    camera.position.z = damp(camera.position.z, camZ, 5.5, dt);

    camera.lookAt(lookX, lookY, -9);

    // 变道动态镜头微倾角（赋予跑酷灵动速度感）
    const targetRoll = (this.state === 'running') ? clamp(-Player.tiltZ * 0.16, -0.06, 0.06) : 0;
    this.camRoll = damp(this.camRoll, targetRoll, 9, dt);
    camera.rotation.z += this.camRoll;

    const targetFov = (CFG.baseFov || 52) + clamp((this.speed - 13) * 0.38, 0, 7.5) + (jet ? 3.5 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = damp(camera.fov, targetFov, 3.5, dt);
      camera.updateProjectionMatrix();
    }
    sunLight.target.position.z = camera.position.z - 25;
  },

  _doJump() {
    const r = Player.jump();
    if (r === 'flip') {
      Sound.flip();
      FX.burst(Player.x, Player.y + 0.6, 0, 0x00e5ff, 9, 4.5, 6);
    } else if (r === 'jump') {
      Sound.jump();
      FX.burst(Player.x, Player.y + 0.1, 0, 0xffffff, 5, 2.8, 8);
    } else {
      this._inputBuf = { act: 'jump', t: 0.13 };
    }
  },

  _doSlide() {
    if (Player.slide()) {
      Sound.slide();
    } else {
      this._inputBuf = { act: 'slide', t: 0.13 };
    }
  },

  bindInput() {
    const left = () => {
      if (Player.moveLane(-1)) {
        Sound.lane();
        FX.burst(Player.x, Player.y + 0.4, 0, 0x7dd3fc, 4, 2.4, 6);
      }
    };
    const right = () => {
      if (Player.moveLane(1)) {
        Sound.lane();
        FX.burst(Player.x, Player.y + 0.4, 0, 0x7dd3fc, 4, 2.4, 6);
      }
    };

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();

      // 若弹窗开启（商店/榜单/对话框），仅响应 Esc 关闭
      if (ui.anySubModalOpen()) {
        if (k === 'escape') { ui.hideBoard(); ui.hideShop(); ui._closeDialog(); }
        return;
      }
      if (this.state === 'login') return;
      if (this.state === 'home') {
        if (k === ' ' || k === 'enter') return this.start();
        if (k === 'arrowleft') return this.cycleChar(-1);
        if (k === 'arrowright') return this.cycleChar(1);
        return;
      }
      if (this.state === 'over') {
        if (k === ' ' || k === 'enter' || k === 'r') { this.doSave(); return this.start(); }
        return;
      }
      if (k === 'p' || k === 'escape') return this.togglePause();
      if (k === 'm') return ui.toggleMute();

      if (this.state === 'paused') { if (k === ' ') this.togglePause(); return; }
      if (this.state !== 'running') return;

      if (k === 'arrowleft' || k === 'a') left();
      else if (k === 'arrowright' || k === 'd') right();
      else if (k === 'arrowup' || k === 'w' || k === ' ') this._doJump();
      else if (k === 'arrowdown' || k === 's') this._doSlide();
    }, { passive: false });

    let sx = 0, sy = 0, st = 0, moved = false;
    const el = document.getElementById('scene');
    el.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      sx = t.clientX; sy = t.clientY; st = performance.now(); moved = false;
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
      if (moved) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      moved = true;
      if (this.state !== 'running') return;
      if (Math.abs(dx) > Math.abs(dy)) { dx > 0 ? right() : left(); }
      else { dy > 0 ? this._doSlide() : this._doJump(); }
    }, { passive: true });

    el.addEventListener('touchend', () => {
      if (moved) return;
      if (performance.now() - st > 380) return;
      if (this.state === 'running') this._doJump();
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'running') this.togglePause();
    });
  },

  bindUI() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    const val = (id) => {
      const el = document.getElementById(id);
      return el ? (el.value || '').trim() : '';
    };

    on('btnPlay', () => this.start());
    on('btnRestart', () => { this.doSave(); this.start(); });
    on('btnMenu', () => { this.doSave(); ui.showOver(false); this.toHome(); });
    on('btnOverShop', () => { this.doSave(); ui.showOver(false); this.toHome(); ui.showShop(); });
    on('btnRevive', () => this.revive());
    on('btnPause', () => this.togglePause());
    on('btnMute', () => ui.toggleMute());
    on('btnPauseMute', () => ui.toggleMute());
    on('btnQuality', () => ui.toggleQuality());
    on('btnHomeQuality', () => ui.toggleQuality());
    on('btnPauseQuality', () => ui.toggleQuality());
    on('btnResume', () => this.togglePause());
    on('btnPauseHome', () => {
      ui.showPause(false);
      Sound.duckMusic(0.13);
      this.toHome();
    });
    on('charPrev', () => this.cycleChar(-1));
    on('charNext', () => this.cycleChar(1));
    on('modeClassic', () => this.setMode('classic'));
    on('modeBoss', () => this.setMode('boss'));

    on('btnShopOpen', () => ui.showShop());
    on('btnShopClose', () => ui.hideShop());

    on('btnSignin', () => Account.signIn(val('siEmail'), val('siPass')));
    on('btnSignup', () => Account.signUp(val('suEmail'), val('suCode'), val('suPass')));
    on('btnOtpLogin', () => Account.signInWithOtp(val('otpEmail'), val('otpCode')));
    on('btnReset', () => Account.resetPassword(val('fgEmail'), val('fgCode'), val('fgPass')));
    on('btnSendCode', (e) => ui.sendCode(e.currentTarget, () => Account.sendOtp(val('suEmail'))));
    on('btnSendOtp', (e) => ui.sendCode(e.currentTarget, () => Account.sendOtp(val('otpEmail'))));
    on('btnSendFg', (e) => ui.sendCode(e.currentTarget, () => Account.sendOtp(val('fgEmail'))));
    on('btnGuest', () => Account.guest());
    on('btnLoginOpen', () => this.showAuth('signin'));
    on('btnLogout', () => ui.confirmDialog({
      title: '退出当前云端账号？',
      sub: '云端存档已妥善保存，下次登录自动恢复。',
      ok: '确认退出',
      onOk: () => Account.signOut()
    }));
    on('lnkRename', () => {
      if (!Account.ready) {
        ui.inputDialog({
          title: '修改本地昵称',
          input: Profile.data.name,
          onOk: (v) => {
            const nv = String(v || '').trim().slice(0, 12);
            if (!nv) return true;
            Profile.data.name = nv;
            Profile.saveLocal();
            ui.refreshHome();
            ui.toast('昵称已更新', '当前昵称：' + nv);
            return true;
          }
        });
        return;
      }
      ui.inputDialog({
        title: '修改云端昵称',
        input: Profile.data.name,
        onOk: async (v) => {
          const nv = String(v || '').trim().slice(0, 12);
          if (!nv || nv === Profile.data.name) return true;
          const ok = await Account.rename(nv);
          ui.toast(ok ? '改名成功' : '改名失败', ok ? '全球榜单将显示为 ' + nv : '网络稍后再试');
          return ok !== false;
        }
      });
    });

    on('btnBoard', () => ui.showBoard());
    on('btnBoardClose', () => ui.hideBoard());

    on('dlgCancel', () => ui._closeDialog());
    on('dlgOk', () => ui._submitDialog());

    document.querySelectorAll('.authTab').forEach(t => {
      t.addEventListener('click', () => ui.setAuthTab(t.dataset.tab));
    });
    on('lnkOtp', () => ui.setAuthTab('otp'));
    on('lnkForgot', () => ui.setAuthTab('forgot'));
    on('lnkBackPwd', () => ui.setAuthTab('signin'));
    on('lnkBackPwd2', () => ui.setAuthTab('signin'));

    const bindEnter = (id, btnId) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const b = document.getElementById(btnId);
          if (b) b.click();
        }
      });
    };
    bindEnter('siEmail', 'btnSignin');
    bindEnter('siPass', 'btnSignin');
    bindEnter('suEmail', 'btnSendCode');
    bindEnter('suCode', 'btnSignup');
    bindEnter('suPass', 'btnSignup');
    bindEnter('otpEmail', 'btnSendOtp');
    bindEnter('otpCode', 'btnOtpLogin');
    bindEnter('fgEmail', 'btnSendFg');
    bindEnter('fgCode', 'btnReset');
    bindEnter('fgPass', 'btnReset');
    bindEnter('dlgInput', 'dlgOk');
  }
};

/* ============================================================
   次世代街机 UI 控制器
   ============================================================ */
const ui = {
  el: {},
  init() {
    const g = id => document.getElementById(id);
    this.el = {
      hud: g('hud'), score: g('score'), dist: g('dist'), speedVal: g('speedVal'), coin: g('coinCount'),
      mult: g('multBadge'), powerbar: g('powerbar'), speedLines: g('speedLines'), popLayer: g('popLayer'),
      bossBar: g('bossBar'), bossIcon: g('bossIcon'), bossName: g('bossName'), bossWaves: g('bossWaves'), bossTip: g('bossTip'),
      login: g('login'), home: g('home'), over: g('over'), pause: g('pause'), shop: g('shop'),
      shopCoins: g('shopCoins'), shopList: g('shopList'),
      board: g('board'), boardList: g('boardList'), boardMe: g('boardMe'), overRank: g('overRank'),
      finalScore: g('finalScore'), finalCoin: g('finalCoin'), finalBest: g('finalBest'),
      newRec: g('newRec'), flash: g('flash'), toast: g('toast'),
      btnRevive: g('btnRevive'), reviveHint: g('reviveHint'),
      btnMute: g('btnMute'), btnQuality: g('btnQuality'), btnHomeQuality: g('btnHomeQuality'),
      btnPauseQuality: g('btnPauseQuality'), btnPauseMute: g('btnPauseMute'),
      loading: g('loading'), sceneRow: g('sceneRow'), charDots: g('charDots'), charIdxLabel: g('charIdxLabel'),
      mountGrid: g('mountGrid'), mountSub: g('mountSub'),
      hName: g('hName'), hAvatar: g('hAvatar'), hBest: g('hBest'), hBest2: g('hBest2'),
      hCoins: g('hCoins'), hCoinsTop: g('hCoinsTop'), hRuns: g('hRuns'),
      charEmoji: g('charEmoji'), charName: g('charName'), charTag: g('charTag'), charSub: g('charSub')
    };
    this._lastScore = -1; this._lastCoin = -1; this._lastDist = -1; this._lastSpd = -1;
  },

  anySubModalOpen() {
    return (this.el.shop && this.el.shop.classList.contains('show')) ||
           (this.el.board && this.el.board.classList.contains('show')) ||
           (document.getElementById('dlg') && document.getElementById('dlg').classList.contains('show'));
  },

  showLogin(v) { this.el.login.classList.toggle('show', v); },
  showHome(v) {
    this.el.home.classList.toggle('show', v);
    if (this.el.hud) this.el.hud.style.visibility = v ? 'hidden' : 'visible';
  },
  setHudVisible(v) { if (this.el.hud) this.el.hud.style.visibility = v ? 'visible' : 'hidden'; },
  setSpeedLines(op) { if (this.el.speedLines) this.el.speedLines.style.opacity = op.toFixed(2); },

  popText(text, color) {
    const p = this.el.popLayer;
    if (!p) return;
    const d = document.createElement('div');
    d.className = 'floatPop';
    d.textContent = text;
    if (color) d.style.color = color;
    p.appendChild(d);
    setTimeout(() => d.remove(), 960);
  },

  updateBossHUD(boss) {
    const bar = this.el.bossBar;
    if (!bar) return;
    const show = boss.enabled && (boss.state === 'enter' || boss.state === 'attack');
    bar.classList.toggle('show', show);
    if (!show) return;
    this.el.bossIcon.textContent = boss.def.icon;
    this.el.bossName.textContent = boss.def.name;
    this.el.bossTip.textContent = boss.def.tip;
    const total = boss.maxAttacks || 4;
    const left = boss.attacksLeft || 0;
    let pips = '';
    for (let i = 0; i < total; i++) {
      pips += `<i class="bossPip${i < left ? ' on' : ''}"></i>`;
    }
    this.el.bossWaves.innerHTML = pips;
  },

  /* ---- 道具强化工坊 ---- */
  showShop() {
    if (!this.el.shop) return;
    this.renderShop();
    this.el.shop.classList.add('show');
  },
  hideShop() {
    if (this.el.shop) this.el.shop.classList.remove('show');
  },
  renderShop() {
    const coins = Profile.data.coins || 0;
    this.el.shopCoins.textContent = coins.toLocaleString();
    this.el.shopList.innerHTML = UPGRADE_DEFS.map(d => {
      const lv = Upgrades.levels[d.key] || 1;
      const dur = Upgrades.duration(d.key);
      const isMax = lv >= 5;
      const cost = isMax ? 0 : UPGRADE_COSTS[lv];
      const canAfford = !isMax && coins >= cost;
      let bars = '';
      for (let i = 1; i <= 5; i++) bars += `<i class="lvlBar${i <= lv ? ' on' : ''}"></i>`;
      return `
        <div class="shopItem">
          <div class="shopIco">${d.emoji}</div>
          <div class="shopMeta">
            <div class="shopTitle">${d.name} <span class="charTag">Lv.${lv} · ${dur.toFixed(1)}s</span></div>
            <div class="shopSub">${d.desc}</div>
            <div class="lvlBars">${bars}</div>
          </div>
          <button class="shopBuyBtn" data-upg="${d.key}" ${(!canAfford || isMax) ? 'disabled' : ''}>
            ${isMax ? '已满级' : `◆ ${cost} 升级`}
          </button>
        </div>`;
    }).join('');

    this.el.shopList.querySelectorAll('.shopBuyBtn').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.upg;
        if (Upgrades.buy(k)) {
          this.renderShop();
          this.refreshHome();
        }
      });
    });
  },

  /* ---- 账号面板 ---- */
  _tab: 'signin',
  setAuthTab(tab) {
    this._tab = tab || 'signin';
    const map = { signin: 'paneSignin', signup: 'paneSignup', otp: 'paneOtp', forgot: 'paneForgot' };
    Object.keys(map).forEach(k => {
      const p = document.getElementById(map[k]);
      if (p) p.style.display = (k === this._tab) ? 'block' : 'none';
    });
    const tabs = document.getElementById('authTabs');
    if (tabs) tabs.style.display = (this._tab === 'signin' || this._tab === 'signup') ? 'flex' : 'none';
    document.querySelectorAll('.authTab').forEach(t => {
      t.classList.toggle('on', t.dataset.tab === this._tab);
    });
    this.authMsg('');
  },

  authMsg(msg, kind) {
    const el = document.getElementById('authMsg');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'authMsg' + (kind === 'ok' ? ' ok' : '');
  },

  sendCode(btn, fn) {
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    let left = 60;
    btn.textContent = left + 's';
    const timer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(timer);
        btn.disabled = false;
        btn.textContent = '获取验证码';
      } else {
        btn.textContent = left + 's';
      }
    }, 1000);
    const reset = () => {
      clearInterval(timer);
      btn.disabled = false;
      btn.textContent = '获取验证码';
    };
    Promise.resolve(fn()).then(ok => { if (ok === false) reset(); }).catch(reset);
  },

  buildCharDots() {
    if (!this.el.charDots) return;
    this.el.charDots.innerHTML = '';
    Object.keys(SPECIES).forEach(k => {
      const d = document.createElement('button');
      d.className = 'cDot';
      d.dataset.char = k;
      d.title = SPECIES[k].label;
      d.innerHTML = `<span class="cDotEmo">${SPECIES[k].emoji}</span><span class="cDotNm">${SPECIES[k].label}</span>`;
      d.addEventListener('click', () => Game.selectChar(k));
      this.el.charDots.appendChild(d);
    });
  },

  buildMountGrid() {
    if (!this.el.mountGrid) return;
    this.el.mountGrid.innerHTML = '';
    Object.keys(MOUNTS).forEach(k => {
      const m = MOUNTS[k];
      const b = document.createElement('button');
      b.className = 'mDot biome-' + m.biome;
      b.dataset.mount = k;
      b.title = `${m.label}（${m.biomeLabel}）· ${m.sub}`;
      const badge = m.biome === 'none' ? '' : `<i class="mTag">${m.biomeLabel}</i>`;
      b.innerHTML = `${badge}<span class="mEmo">${m.emoji}</span><span class="mNm">${m.label}</span>`;
      b.addEventListener('click', () => Game.selectMount(k));
      this.el.mountGrid.appendChild(b);
    });
  },

  buildSceneCards() {
    const row = this.el.sceneRow;
    row.innerHTML = '';
    Object.keys(THEMES).forEach(k => {
      const T = THEMES[k];
      const d = document.createElement('div');
      d.className = 'sceneCard';
      d.dataset.scene = k;
      d.style.background = `linear-gradient(155deg, ${T.swatch[0]} 0%, ${T.swatch[1]} 58%, ${T.swatch[2]} 100%)`;
      d.innerHTML = `<div class="emo">${T.emoji}</div><div class="nm">${T.label}</div>`;
      d.addEventListener('click', () => Game.selectScene(k));
      row.appendChild(d);
    });
  },

  refreshHome() {
    const P = Profile.data;
    const keys = Object.keys(SPECIES);
    const idx = Math.max(0, keys.indexOf(P.char));
    const S = SPECIES[P.char] || SPECIES.astronaut;

    this.el.hName.textContent = (P.name || '玩家') + (Account.ready ? '' : '（本地）');
    const lo = document.getElementById('btnLogout');
    if (lo) lo.style.display = Account.ready ? 'inline' : 'none';
    const li = document.getElementById('btnLoginOpen');
    if (li) li.style.display = (!Account.ready && Account.cloud) ? 'inline' : 'none';
    this.el.hAvatar.textContent = S.emoji;
    this.el.hBest.textContent = (P.best || 0).toLocaleString();
    this.el.hBest2.textContent = (P.best || 0).toLocaleString();
    this.el.hCoins.textContent = (P.coins || 0).toLocaleString();
    this.el.hCoinsTop.textContent = (P.coins || 0).toLocaleString();
    this.el.hRuns.textContent = P.runs || 0;
    this.el.charEmoji.textContent = S.emoji;
    this.el.charName.textContent = S.label;
    if (this.el.charIdxLabel) this.el.charIdxLabel.textContent = `${idx + 1} / ${keys.length}`;

    const isModelChar = (typeof CHAR_DEFS !== 'undefined') && !!CHAR_DEFS[P.char];
    if (this.el.charTag) {
      this.el.charTag.textContent = 'Polyfork 3D';
    }
    const subDesc = S.sub || '';
    const modelReady = !isModelChar || (typeof CharModel !== 'undefined' && (!!CharModel.cache[P.char] || CharModel.fail[P.char]));
    this.el.charSub.textContent = modelReady ? subDesc : '正在解压 3D 骨骼模型…';

    if (this.el.charDots) {
      [...this.el.charDots.children].forEach(c => c.classList.toggle('on', c.dataset.char === P.char));
    }
    const curMount = (P.mount && MOUNTS[P.mount]) ? P.mount : DEFAULT_MOUNT;
    const M = MOUNTS[curMount] || MOUNTS.none;
    if (this.el.mountGrid) {
      [...this.el.mountGrid.children].forEach(c => c.classList.toggle('on', c.dataset.mount === curMount));
    }
    if (this.el.mountSub) {
      const ready = M.biome === 'none' || (typeof MountModel !== 'undefined' && (!!MountModel.cache[curMount] || MountModel.fail[curMount]));
      this.el.mountSub.textContent = ready ? `${M.biomeLabel} · ${M.label}（${M.sub}）` : '正在解压 3D 坐骑模型…';
    }
    if (this.el.sceneRow) {
      [...this.el.sceneRow.children].forEach(c => c.classList.toggle('on', c.dataset.scene === P.scene));
    }
    const mc = document.getElementById('modeClassic');
    const mb = document.getElementById('modeBoss');
    const bossMode = P.mode === 'boss';
    if (mc) mc.classList.toggle('on', !bossMode);
    if (mb) mb.classList.toggle('on', bossMode);
  },

  showOver(v, s, c, b, isNew, delta) {
    this.el.over.classList.toggle('show', v);
    if (v) {
      this.el.finalScore.textContent = s.toLocaleString();
      this.el.finalCoin.textContent = c;
      this.el.finalBest.textContent = b.toLocaleString();
      if (isNew) {
        this.el.newRec.textContent = delta > 0 ? `🎉 刷新最高纪录！超出 ${delta.toLocaleString()} 分` : '🎉 创造全新最高纪录！';
        this.el.newRec.classList.add('show');
      } else {
        this.el.newRec.classList.remove('show');
      }
    }
  },

  showPause(v) { this.el.pause.classList.toggle('show', v); },

  showRevive(can, cost, left, runCoins) {
    const b = this.el.btnRevive, h = this.el.reviveHint;
    if (!b || !h) return;
    if (left <= 0) {
      b.style.display = 'none';
      h.classList.add('hide');
      return;
    }
    b.style.display = '';
    b.disabled = !can;
    b.textContent = can ? `🪙 立即复活（消耗 ${cost} 金币）` : `🪙 金币不足（复活需 ${cost} 金币）`;
    h.classList.remove('hide');
    const bank = (Profile.data.coins || 0).toLocaleString();
    h.textContent = can
      ? `本局剩余复活 ${left} 次 · 库存金币 ${bank}`
      : (runCoins > 0
          ? `库存金币 ${bank}（本局拾取 +${runCoins} 结算后入账）`
          : `当前库存金币 ${bank} · 多局积累金币可随时复活`);
  },

  hideBoard() { if (this.el.board) this.el.board.classList.remove('show'); },
  async showBoard() {
    const b = this.el.board;
    if (!b) return;
    b.classList.add('show');
    this.el.boardMe.textContent = '正在同步云端榜单…';
    this.el.boardList.innerHTML = '';
    const res = await Profile.fetchBoard(100);
    if (!b.classList.contains('show')) return;
    if (!res) {
      this.el.boardMe.textContent = Account.ready ? '暂时无法连接榜单服务器' : '登录云端账号即可解锁全球排行榜';
      this.el.boardList.innerHTML = '<div class="boardEmpty">当前处于本地单机模式<br>使用邮箱注册/登录后，与全球玩家同台竞技！</div>';
      return;
    }
    if (!res.rows.length) {
      this.el.boardMe.textContent = '虚位以待，跑出一局即可登顶榜首！';
      this.el.boardList.innerHTML = '';
      return;
    }
    const me = Profile.data.name || '';
    this.el.boardList.innerHTML = res.rows.map(r => {
      const isMe = (res.myRank != null && r.rank === res.myRank) || (r.name === me && r.best === Profile.data.best);
      const cls = ['boardRow', isMe ? 'me' : ''].join(' ');
      const rk = r.rank <= 3 ? 'bRank g' + r.rank : 'bRank';
      const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank;
      return `<div class="${cls}"><div class="${rk}">${medal}</div>` +
        `<div class="bName">${this.esc(r.name)}</div>` +
        `<div class="bSub">${r.coins} 币 · ${r.runs} 局</div>` +
        `<div class="bScore">${r.best.toLocaleString()}</div></div>`;
    }).join('');
    this.el.boardMe.textContent = (res.myRank != null)
      ? `我的全球排名：第 ${res.myRank} 名（最高 ${Profile.data.best.toLocaleString()} 分）`
      : '跑完一局即可上传成绩上榜';
  },

  esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  async refreshOverRank() {
    if (!this.el.overRank || !Account.ready) return;
    this.el.overRank.classList.remove('show');
    const r = await Profile.fetchMyRank();
    if (!r || !this.el.over.classList.contains('show')) return;
    this.el.overRank.textContent = `🌍 当前全球排名 第 ${r} 名`;
    this.el.overRank.classList.add('show');
  },

  _dlgOk: null,
  inputDialog(o) { this._dialog(Object.assign({ input: Profile.data.name || '' }, o)); },
  confirmDialog(o) { this._dialog(o); },
  _dialog(o) {
    const d = document.getElementById('dlg');
    if (!d) return;
    const t = document.getElementById('dlgTitle');
    const sub = document.getElementById('dlgSub');
    const input = document.getElementById('dlgInput');
    if (t) t.textContent = o.title || '';
    if (sub) { sub.textContent = o.sub || ''; sub.style.display = o.sub ? 'block' : 'none'; }
    if (input) {
      input.style.display = 'input' in o ? 'block' : 'none';
      input.value = o.input || '';
      if ('input' in o) setTimeout(() => input.focus(), 300);
    }
    const okBtn = document.getElementById('dlgOk');
    if (okBtn) okBtn.textContent = o.ok || '确 定';
    this._dlgOk = o.onOk || null;
    d.classList.add('show');
  },
  _closeDialog() {
    const d = document.getElementById('dlg');
    if (d) d.classList.remove('show');
    this._dlgOk = null;
  },
  async _submitDialog() {
    const input = document.getElementById('dlgInput');
    const visible = input && input.style.display !== 'none';
    const fn = this._dlgOk;
    if (!fn) return this._closeDialog();
    const ok = await fn(visible ? input.value : null);
    if (ok !== false) this._closeDialog();
  },

  updateHUD(gg) {
    const s = Math.floor(gg.score);
    if (s !== this._lastScore) { this.el.score.textContent = s.toLocaleString(); this._lastScore = s; }
    const d = Math.floor(gg.dist);
    if (d !== this._lastDist) { this.el.dist.textContent = d; this._lastDist = d; }
    const kmh = Math.round(gg.speed * 3.6);
    if (kmh !== this._lastSpd && this.el.speedVal) { this.el.speedVal.textContent = kmh; this._lastSpd = kmh; }
    if (gg.coinCount !== this._lastCoin) {
      this.el.coin.textContent = gg.coinCount;
      this._lastCoin = gg.coinCount;
    }
    this.el.mult.textContent = '×' + gg.mult;
    this.el.mult.classList.toggle('on', gg.mult > 1);

    const items = [];
    if (gg.magnet > 0) items.push(['🧲', '磁铁', gg.magnet, gg.magnetMax || 8, '#ff5a4a']);
    if (gg.jetpack > 0) items.push(['🚀', '喷气', gg.jetpack, gg.jetpackMax || 7.5, '#38bdf8']);
    if (gg.sneakers > 0) items.push(['👟', '弹跳', gg.sneakers, gg.sneakersMax || 9, '#34d399']);
    if (gg.double > 0) items.push(['✨', '双倍', gg.double, gg.doubleMax || 12, '#c084fc']);
    if (gg.boardT > 0) items.push(['🛹', '滑板', gg.boardT, gg.boardMax || 12, '#fb923c']);
    if (gg.shield > 0) items.push(['🛡️', '护盾', gg.shield, 6, '#00e5ff']);
    else if (gg.invin > 0) items.push(['🛡️', '无敌', gg.invin, 3.0, '#ffd147']);

    const html = items.map(([e, nm, rem, mx, c]) =>
      `<div class="pw" style="--c:${c}">` +
      `<span class="pwL">${e} ${nm}</span>` +
      `<span class="pwT">${rem.toFixed(1)}s</span>` +
      `<i style="width:${clamp(Math.round((rem / mx) * 100), 0, 100)}%"></i></div>`
    ).join('');
    if (html !== this._lastPower) { this.el.powerbar.innerHTML = html; this._lastPower = html; }
  },

  popCoin() {
    this.el.coin.parentElement.classList.remove('pop');
    void this.el.coin.parentElement.offsetWidth;
    this.el.coin.parentElement.classList.add('pop');
  },

  flash(color) {
    this.el.flash.style.background = color;
    this.el.flash.classList.remove('go');
    void this.el.flash.offsetWidth;
    this.el.flash.classList.add('go');
  },

  toast(title, sub) {
    const t = this.el.toast;
    t.innerHTML = `<b>${title}</b><small>${sub || ''}</small>`;
    t.classList.remove('go');
    void t.offsetWidth;
    t.classList.add('go');
  },

  toggleMute() {
    const m = !Sound.muted;
    Sound.setMuted(m);
    if (this.el.btnMute) this.el.btnMute.textContent = m ? '🔇' : '🔊';
    if (this.el.btnPauseMute) this.el.btnPauseMute.textContent = m ? '🔇 音效: 关' : '🔊 音效: 开';
  },

  syncQualityBtns() {
    const hq = PostFX.enabled;
    if (this.el.btnQuality) {
      this.el.btnQuality.classList.toggle('hqOn', hq);
      this.el.btnQuality.textContent = hq ? '✨' : '⚡';
    }
    if (this.el.btnHomeQuality) {
      this.el.btnHomeQuality.textContent = hq ? '✨ 极致画质' : '⚡ 流畅模式';
    }
    if (this.el.btnPauseQuality) {
      this.el.btnPauseQuality.textContent = hq ? '✨ 画质: 极致' : '⚡ 画质: 流畅';
    }
  },

  toggleQuality() {
    const hq = PostFX.toggle();
    this.syncQualityBtns();
    this.toast(hq ? '✨ 已开启 HDR Bloom 极致画质' : '⚡ 已切换为原生竞技流畅模式',
      hq ? 'ACES 色调映射 + 多重辉光已启用' : '关闭后处理以降低显卡负载');
  }
};

window.addEventListener('load', () => {
  ui.init();
  Game.init();
  const l = document.getElementById('loading');
  if (l) {
    l.classList.add('hide');
    setTimeout(() => l.remove(), 650);
  }
});
