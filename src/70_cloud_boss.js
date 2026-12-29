/* ============================================================
   账号与云同步：邮箱 + 密码登录，成绩存云端
   ------------------------------------------------------------
   说明：账号体系只在本应用的 HTTPS 发布域名下可用（平台限制）。
   本地双击打开 / 预览环境会退化为「单机模式」，成绩只存本机。
   ============================================================ */

/* publicConfig（由云服务开通时下发；endpoint 就是本应用发布域名） */
const CLOUD_CFG = {
  endpoint: 'https://metro-rush-14520.app.workbuddy.host',
  publishableKey: 'wbpk_oTvTeOqVui0P09WgZofmWX_bGL7URLhAGt2XZEzmZ0a3wClfPtztHzJ'
};

/* ------------------------------------------------------------
   档案：本地缓存 + 云端为准
   ------------------------------------------------------------ */
const Profile = {
  data: { name: '玩家', best: 0, coins: 0, runs: 0, char: 'astronaut', mount: 'warhorse', scene: 'city', mode: 'classic', returned: false },
  _timer: null,
  _pushing: false,
  _dirty: false,

  /* ---------- 本地（缓存 / 离线模式） ---------- */
  loadLocal() {
    try {
      const raw = localStorage.getItem('metroRush.profile');
      if (raw) Object.assign(this.data, JSON.parse(raw));
      else {
        this.data.best = +(localStorage.getItem('metroRush.best') || 0);
        this.data.coins = +(localStorage.getItem('metroRush.coins') || 0);
      }
    } catch (e) { /* 忽略 */ }
    if (!SPECIES[this.data.char]) this.data.char = 'astronaut';
    if (typeof MOUNTS !== 'undefined' && !MOUNTS[this.data.mount]) this.data.mount = 'warhorse';
    if (!THEMES[this.data.scene]) this.data.scene = 'city';
    if (this.data.mode !== 'boss') this.data.mode = 'classic';
    return this.data;
  },

  saveLocal() {
    try { localStorage.setItem('metroRush.profile', JSON.stringify(this.data)); } catch (e) {}
  },

  /* ---------- 对外统一入口 ---------- */
  save() {
    this.saveLocal();
    this.schedulePush();
  },

  /* 合并写：1 秒内的多次改动只发一次请求 */
  schedulePush() {
    if (!Account.ready) return;
    this._dirty = true;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.push(), 900);
  },

  /* ---------- 云端读 ---------- */
  async pull() {
    if (!Account.ready) return false;
    const db = Account.cloud.database;
    const { data, error } = await db.from('profiles').select('*').maybeSingle();
    if (error) {
      console.warn('[profile.pull]', error.message || error);
      return false;
    }
    if (!data) {
      // 首次登录：把本地档案当作初始值传上去
      this._dirty = true;
      await this.push();
      return true;
    }
    this.data.name = data.name || this.data.name || '玩家';
    this.data.best = Math.max(0, data.best | 0);
    this.data.coins = Math.max(0, data.coins | 0);
    this.data.runs = Math.max(0, data.runs | 0);
    this.data.char = SPECIES[data.char] ? data.char : 'astronaut';
    this.data.scene = THEMES[data.scene] ? data.scene : 'city';
    this.data.mode = data.mode === 'boss' ? 'boss' : 'classic';
    this.data.returned = true;
    this.saveLocal();
    return true;
  },

  /* ---------- 云端写 ---------- */
  async push() {
    if (!Account.ready) return false;
    if (this._pushing) { this._dirty = true; return false; }
    this._pushing = true;
    this._dirty = false;
    const d = this.data;
    const base = {
      p_name: String(d.name || '玩家').slice(0, 24),
      p_best: Math.max(0, d.best | 0),
      p_coins: Math.max(0, d.coins | 0),
      p_runs: Math.max(0, d.runs | 0),
      p_char: d.char || 'astronaut',
      p_scene: d.scene || 'city'
    };
    try {
      /* 先试带 mode 的 7 参版本；旧环境没有就退回 6 参 */
      let { error } = await Account.cloud.database.rpc('save_profile',
        Object.assign({}, base, { p_mode: d.mode === 'boss' ? 'boss' : 'classic' }));
      if (error) {
        const msg = String(error.message || error.code || '');
        if (/function|not found|PGRST202|404|参数/i.test(msg)) {
          ({ error } = await Account.cloud.database.rpc('save_profile', base));
        }
      }
      if (error) console.warn('[profile.push]', error.message || error);
      else return true;
    } catch (e) {
      console.warn('[profile.push]', e);
    } finally {
      this._pushing = false;
      if (this._dirty) this.schedulePush();
    }
    return false;
  },

  /* 单局记录归档 */
  async submitRun(score, coins, dist) {
    if (!Account.ready) return;
    try {
      const { error } = await Account.cloud.database.from('runs').insert({
        score: Math.max(0, score | 0),
        coins: Math.max(0, coins | 0),
        distance: Math.max(0, dist | 0),
        scene: this.data.scene || 'city',
        char: this.data.char || 'astronaut'
      });
      if (error) console.warn('[submitRun]', error.message || error);
    } catch (e) { console.warn('[submitRun]', e); }
  },

  /* 最近几局（首页展示用，可选） */
  async recentRuns(n) {
    if (!Account.ready) return [];
    const { data, error } = await Account.cloud.database
      .from('runs')
      .select('score, coins, distance, created_at')
      .order('created_at', { ascending: false })
      .limit(n || 5);
    if (error) return [];
    return data || [];
  },

  /* ---------- 全球排行榜（云端 SECURITY DEFINER RPC） ---------- */
  /* 返回 { rows: [{rank,name,best,coins,runs}], myRank: number|null }；不可用时 null */
  async fetchBoard(limit) {
    if (!Account.ready) return null;
    const db = Account.cloud.database;
    try {
      const lb = await db.rpc('get_leaderboard', { p_limit: limit || 100 });
      if (!lb || lb.error) { console.warn('[board]', lb && lb.error); return null; }
      let rows = lb.data || [];
      if (rows && !Array.isArray(rows)) rows = [rows];
      const mr = await db.rpc('get_my_rank');
      let myRank = null;
      if (mr && !mr.error && mr.data != null) {
        const d = mr.data;
        myRank = typeof d === 'number' ? d
          : (Array.isArray(d) ? +((d[0] != null && (d[0].get_my_rank != null ? d[0].get_my_rank : d[0])) || 0)
          : +(d.get_my_rank != null ? d.get_my_rank : d) || null);
      }
      return { rows: rows.map(r => ({
        rank: +r.rank, name: String(r.player_name || r.name || '玩家').slice(0, 16),
        best: +r.best || 0, coins: +r.coins || 0, runs: +r.runs || 0
      })), myRank };
    } catch (e) {
      console.warn('[board]', e);
      return null;
    }
  },

  /* 我的名次（结算页显示用），失败返回 null */
  async fetchMyRank() {
    if (!Account.ready) return null;
    try {
      const mr = await Account.cloud.database.rpc('get_my_rank');
      if (!mr || mr.error || mr.data == null) return null;
      const d = mr.data;
      const v = typeof d === 'number' ? d : (Array.isArray(d) ? d[0] : d);
      const n = +(v != null && typeof v === 'object' ? v.get_my_rank : v);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch (e) { return null; }
  }
};

/* ------------------------------------------------------------
   账号：注册 / 登录 / 验证码 / 找回密码
   ------------------------------------------------------------ */
const Account = {
  cloud: null,
  ready: false,
  mode: 'boot',        // boot | cloud | guest | offline
  user: null,
  _otp: {},            // email -> { verificationId, isExistingUser }

  /* 云 SDK + 同源域名检查；在第三方国内托管平台或本地打开时零跨域请求、直接秒进单机模式 */
  initCloud() {
    const isHttps = location.protocol === 'https:';
    const hasSdk = (typeof WorkBuddyCloud !== 'undefined');
    if (!isHttps || !hasSdk) return false;
    try {
      const epHost = new URL(CLOUD_CFG.endpoint).hostname;
      if (location.hostname !== epHost) return false;
      this.cloud = WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: CLOUD_CFG.endpoint,
        publishableKey: CLOUD_CFG.publishableKey
      });
      return true;
    } catch (e) {
      console.warn('[cloud] init failed', e);
      return false;
    }
  },

  async boot() {
    if (!this.initCloud()) {
      this.mode = 'offline';
      if (Game.state === 'loading' || Game.state === 'login') Game.toHome();
      ui.refreshHome();
      return;
    }
    this.mode = 'cloud';
    ui.refreshHome();
    try {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500));
      const res = await Promise.race([this.cloud.auth.getSession(), timeout]);
      const session = res && res.data;
      if (session && session.user) {
        await this.afterSignIn(session.user);
      } else {
        ui.refreshHome();
      }
    } catch (e) {
      console.warn('[boot] cloud check skipped:', e && e.message);
      ui.refreshHome();
    }
  },

  /* 从 session.user 里取邮箱（不同返回结构都兜一下）。
     实测：SDK 会话里的 user 只有 id/name/avatarUrl，email 藏在 raw（JWT 载荷）里 */
  userEmail() {
    const u = this.user;
    if (!u) return '';
    const raw = u.raw || {};
    const meta = u.user_metadata || raw.user_metadata || {};
    return u.email || meta.email || raw.email || u.username || '';
  },

  /* 邮箱拿不出人话昵称时（QQ 号邮箱全是数字），退到「玩家+尾号」 */
  defaultName(mail) {
    const pre = String(mail || '').split('@')[0].trim();
    if (pre && /\D/.test(pre)) return pre.slice(0, 12);
    const u = this.user || {};
    const id = String(u.id || (u.raw && u.raw.sub) || '');
    const tail = id.slice(-4) || String(1000 + Math.floor(Math.random() * 9000));
    return '玩家' + tail;
  },

  async afterSignIn(user) {
    this.user = user || null;
    this.ready = true;
    this.mode = 'cloud';
    await Profile.pull();

    // 云端没有昵称（或还是默认"玩家"）时自动起一个；每次登录都会兜一遍
    if (!Profile.data.returned || !Profile.data.name || Profile.data.name === '玩家') {
      Profile.data.name = this.defaultName(this.userEmail());
      Profile.data.returned = true;
      Profile.saveLocal();
      Profile.schedulePush();
    }
    if (Game.state !== 'running' && Game.state !== 'dying') Game.toHome();
    ui.refreshHome();
    if (Profile.data.name && Profile.data.name !== '玩家') {
      ui.toast('欢迎回来', Profile.data.name + '　最高 ' + Profile.data.best + ' 分');
    }
  },

  /* ---------- 邮箱 + 密码 ---------- */
  async signIn(email, password) {
    if (!this.cloud) return this.fail('当前环境不支持账号登录');
    if (!email || !password) return this.fail('请填写邮箱和密码');
    ui.authMsg('登录中…', 'ok');
    try {
      const { data, error } = await this.cloud.auth.signInWithPassword({ email: email, password: password });
      if (error) {
        return this.fail(this.friendly(error, '登录失败，请稍后再试'));
      }
      await this.afterSignIn(data && data.user);
      return true;
    } catch (e) {
      return this.fail('网络不太好，稍后再试');
    }
  },

  /* ---------- 发验证码 ---------- */
  async sendOtp(email) {
    if (!this.cloud) return this.fail('当前环境不支持账号登录');
    if (!email || email.indexOf('@') < 0) return this.fail('请先填邮箱');
    ui.authMsg('验证码发送中…', 'ok');
    try {
      const { data, error } = await this.cloud.auth.sendOtp({ email: email });
      if (error) return this.fail(this.friendly(error, '验证码没发出去，稍后再试'));
      this._otp[email] = {
        verificationId: data.verificationId,
        isExistingUser: !!data.isExistingUser
      };
      ui.authMsg('验证码已发到邮箱，10 分钟内有效', 'ok');
      return true;
    } catch (e) {
      return this.fail('网络不太好，稍后再试');
    }
  },

  /* ---------- 注册（验证码 + 密码） ---------- */
  async signUp(email, code, password) {
    if (!this.cloud) return this.fail('当前环境不支持账号登录');
    if (!email || !code) return this.fail('请填写邮箱和验证码');
    if (!password || password.length < 8) return this.fail('密码至少 8 位');
    const cached = this._otp[email];
    if (!cached) return this.fail('请先点「获取验证码」');
    if (cached.isExistingUser) return this.fail('这个邮箱已经注册过了，直接登录吧');
    ui.authMsg('注册中…', 'ok');
    try {
      const { data, error } = await this.cloud.auth.verifyOtp({
        verificationId: cached.verificationId,
        token: code,
        email: email,
        isExistingUser: false,
        password: password
      });
      if (error) return this.fail(this.friendly(error, '注册失败，稍后再试'));
      await this.afterSignIn(data && data.user);
      return true;
    } catch (e) {
      return this.fail('网络不太好，稍后再试');
    }
  },

  /* ---------- 验证码登录（老用户，不用密码） ---------- */
  async signInWithOtp(email, code) {
    if (!this.cloud) return this.fail('当前环境不支持账号登录');
    if (!email || !code) return this.fail('请填写邮箱和验证码');
    ui.authMsg('验证中…', 'ok');
    try {
      const started = await this.cloud.auth.signInWithOtp({ email: email });
      if (started.error) return this.fail(this.friendly(started.error, '验证码校验失败'));
      const done = await started.data.verify({ token: code });
      if (done.error) return this.fail(this.friendly(done.error, '验证码不对或已失效'));
      await this.afterSignIn(done.data && done.data.user);
      return true;
    } catch (e) {
      return this.fail('网络不太好，稍后再试');
    }
  },

  /* ---------- 找回密码 ---------- */
  async resetPassword(email, code, newPassword) {
    if (!this.cloud) return this.fail('当前环境不支持账号登录');
    if (!email || !code) return this.fail('请填写邮箱和验证码');
    if (!newPassword || newPassword.length < 8) return this.fail('新密码至少 8 位');
    ui.authMsg('重置中…', 'ok');
    try {
      const started = await this.cloud.auth.resetPasswordForEmail(email);
      if (started.error) return this.fail(this.friendly(started.error, '验证码校验失败'));
      const done = await started.data.updateUser({ nonce: code, password: newPassword });
      if (done.error) return this.fail(this.friendly(done.error, '重置失败，稍后再试'));
      await this.afterSignIn(done.data && done.data.user);
      return true;
    } catch (e) {
      return this.fail('网络不太好，稍后再试');
    }
  },

  /* ---------- 改昵称 ---------- */
  async rename(name) {
    const v = (name || '').trim().slice(0, 12);
    if (!v) return false;
    Profile.data.name = v;
    Profile.data.returned = true;
    await Profile.push();
    ui.refreshHome();
    return true;
  },

  /* ---------- 退出 ---------- */
  async signOut() {
    try { if (this.cloud) await this.cloud.auth.signOut(); } catch (e) {}
    this.ready = false;
    this.user = null;
    this.mode = 'cloud';
    Profile.data = { name: '玩家', best: 0, coins: 0, runs: 0, char: 'astronaut', mount: 'warhorse', scene: 'city', returned: false };
    try { localStorage.removeItem('metroRush.profile'); } catch (e) {}
    Game.toHome();
    ui.refreshHome();
  },

  /* ---------- 单机试玩 ---------- */
  guest() {
    this.ready = false;
    this.user = null;
    this.mode = 'guest';
    Profile.loadLocal();
    if (Game.state !== 'running' && Game.state !== 'dying') Game.toHome();
    ui.refreshHome();
  },

  /* 服务端错误会带内部细节（甚至有格式串），统一翻成人话，绝不原样展示 */
  friendly(err, fallback) {
    const k = (err && err.kind) || '';
    const m = String((err && err.message) || '');
    if (k === 'invalid_grant' || k === 'unauthenticated') return '邮箱或密码不对';
    if (/username or password|incorrect|wrong password|密码.{0,4}(错|不对)|账号.{0,4}(错|不存在)/i.test(m)) return '邮箱或密码不对';
    if (k === 'network' || k === 'backend-unavailable' || k === 'timeout') return '网络不太好，稍后再试';
    if (/code does not match|invalid.*code|无效的验证码|expired|已失效/i.test(m)) return '验证码不对或已过期，重新获取一次';
    if (/frequency|too many|rate.?limit|频繁/i.test(m)) return '操作太频繁了，等一分钟再试';
    if (/password.*(short|least|weak)|密码.*(短|弱)/i.test(m)) return '密码太短了，至少 8 位';
    if (/already|exist|registered|已注册/i.test(m)) return '这个邮箱已经注册过了，直接登录吧';
    if (/email.*(invalid|format)|邮箱.*(格式|无效)/i.test(m)) return '邮箱格式好像不对';
    return fallback || '操作失败，稍后再试';
  },

  fail(msg) {
    ui.authMsg(msg, 'err');
    return false;
  }
};


/* ============================================================
   Boss 系统：每个场景一个 boss，出场悬停放招，招招可躲
   ------------------------------------------------------------
   城市   🛩️ 蜂刺号无人机 —— 丢炸弹：落地红圈警示，1.3s 后爆炸
   雪天   ⛄ 雪球大王    —— 滚雪球：迎面冲来，会碾过同车道障碍
   隧道   🤖 铁钩手机器人 —— 偷道具：锁定车道俯冲，换道让它扑空
   夜色   👻 夜魅霓虹幽灵 —— 丢陷阱：紫圈回溯 30s，橙圈扣 800 分
   ============================================================ */
'use strict';

const BOSS_DEFS = {
  city:   { name: '「蜂刺号」无人机', icon: '🛩️', tip: '小心它丢的炸弹：红圈落地后别站在那条道上！' },
  snow:   { name: '「雪球大王」',     icon: '⛄', tip: '大雪球迎面滚来，提前换道躲开！' },
  tunnel: { name: '「铁钩手」机器人', icon: '🤖', tip: '它会俯冲下来偷你的道具，换个道让它扑空！' },
  night:  { name: '「夜魅」霓虹幽灵', icon: '👻', tip: '看地上的颜色：紫圈回到 30 秒前，橙圈扣 800 分！' }
};

/* ---------------- Boss 程序化模型 ---------------- */
function _stdMat(color, rough, metal, extra) {
  return new THREE.MeshStandardMaterial(Object.assign(
    { color, roughness: rough == null ? 0.8 : rough, metalness: metal == null ? 0.1 : metal }, extra || {}));
}

function bossModel_city() {
  /* 四旋翼无人机 */
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.95), _stdMat(0x3b4149, 0.55, 0.6));
  body.castShadow = true; g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), _stdMat(0xd8443a, 0.4, 0.3, { emissive: 0xd8443a, emissiveIntensity: 0.5 }));
  canopy.position.set(0, 0.22, 0); g.add(canopy);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), _stdMat(0xff3524, 0.3, 0, { emissive: 0xff3524, emissiveIntensity: 1.4 }));
  eye.position.set(0, -0.05, 0.52); g.add(eye);   // 机头红灯朝玩家
  const spin = [];
  [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(([ax, az]) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), _stdMat(0x8e99a6, 0.4, 0.75));
    arm.position.set(ax * 0.55, 0.1, az * 0.55);
    arm.lookAt(new THREE.Vector3(0, 0.1, 0));
    g.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 18),
      new THREE.MeshBasicMaterial({ color: 0xb8c2cc, transparent: true, opacity: 0.4 }));
    rotor.position.set(ax, 0.16, az);
    g.add(rotor); spin.push(rotor);
  });
  const bay = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), _stdMat(0x2a2f36, 0.6, 0.5));
  bay.position.set(0, -0.27, 0); g.add(bay);
  return { g, spin };
}

function bossModel_snow() {
  /* 雪怪 */
  const g = new THREE.Group();
  const white = _stdMat(0xf2f6fa, 0.9, 0);
  const iceBlue = _stdMat(0x9fd4f2, 0.5, 0.1, { emissive: 0x2a5a80, emissiveIntensity: 0.25 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.75, 6, 14), white);
  body.position.y = 0.9; body.castShadow = true; g.add(body);
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.45, 6, 12), iceBlue);
  belly.position.set(0, 0.85, 0.22); g.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), white);
  head.position.set(0, 1.75, 0); g.add(head);
  [-1, 1].forEach(s => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.4, 10), iceBlue);
    horn.position.set(s * 0.34, 2.12, 0); horn.rotation.z = -s * 0.5; g.add(horn);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), _stdMat(0x14202c, 0.4));
    eye.position.set(s * 0.17, 1.82, 0.4); g.add(eye);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.6, 6, 10), white);
    arm.position.set(s * 0.75, 1.1, 0); arm.rotation.z = -s * 0.45; g.add(arm);
  });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.06), _stdMat(0x14202c, 0.6));
  mouth.position.set(0, 1.6, 0.44); g.add(mouth);
  return { g, spin: [] };
}

function bossModel_tunnel() {
  /* 小偷机器人 */
  const g = new THREE.Group();
  const metal = _stdMat(0x8e99a6, 0.4, 0.75);
  const dark = _stdMat(0x3b4149, 0.55, 0.6);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.6), metal);
  body.position.y = 0.85; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.52), dark);
  head.position.y = 1.55; g.add(head);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10),
    _stdMat(0xff3524, 0.3, 0, { emissive: 0xff3524, emissiveIntensity: 1.6 }));
  eye.position.set(0, 1.58, 0.3); g.add(eye);
  [-1, 1].forEach(s => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), dark);
    arm.position.set(s * 0.55, 0.85, 0); arm.rotation.z = -s * 0.25; g.add(arm);
    /* 钩爪 */
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 14, Math.PI * 1.4), metal);
    claw.position.set(s * 0.66, 0.42, 0); claw.rotation.set(Math.PI / 2, 0, s * 0.3); g.add(claw);
  });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.25), dark);
  pack.position.set(0, 0.95, -0.42); g.add(pack);
  const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 10),
    new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  thruster.position.y = 0.18; thruster.rotation.x = Math.PI; g.add(thruster);
  return { g, spin: [], thruster };
}

function bossModel_night() {
  /* 霓虹幽灵 */
  const g = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0xb07aff, transparent: true, opacity: 0.55, roughness: 0.35,
    emissive: 0x7a3bff, emissiveIntensity: 0.85
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 18, 14), ghostMat);
  body.position.y = 1.1; body.castShadow = false; g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.0, 14), ghostMat);
  tail.position.y = 0.35; tail.rotation.x = Math.PI; g.add(tail);
  [-1, 1].forEach(s => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    eye.position.set(s * 0.2, 1.25, 0.5); g.add(eye);
  });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x1b0f2e }));
  mouth.position.set(0, 1.0, 0.53); g.add(mouth);
  return { g, spin: [], ghostMat };
}

/* ---------------- Boss 实体池（炸弹 / 雪球 / 陷阱） ---------------- */
const BOSS_BOMBS = [];   /* {group,ring,spark,active,lane,z,y,vy,phase,t,arm} */
const BOSS_BALLS = [];   /* {mesh,glow,active,lane,z,vz,extra,rot} */
const BOSS_TRAPS = [];   /* {group,mark,active,lane,z,type,armT} */
const BOSS_FX = [];      /* 爆炸冲击环 {mesh,active,t} */

function bossMakeBomb() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), _stdMat(0x23272e, 0.4, 0.7));
  ball.castShadow = true; g.add(ball);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 16), _stdMat(0xd8443a, 0.5, 0.3, { emissive: 0xd8443a, emissiveIntensity: 0.6 }));
  band.rotation.x = Math.PI / 2; g.add(band);
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), _stdMat(0x8a6a3a, 0.9));
  fuse.position.set(0, 0.36, 0); fuse.rotation.z = 0.4; g.add(fuse);
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.glow, color: 0xffc03a, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  spark.scale.setScalar(0.5); spark.position.set(0.06, 0.47, 0); g.add(spark);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 28),
    new THREE.MeshBasicMaterial({ color: 0xff3524, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;

  laneGroup.add(g); laneGroup.add(ring);
  g.visible = false; ring.visible = false;
  return { group: g, ring, spark, active: false, lane: 1, z: 0, y: 4, vy: 0, phase: 'fall', t: 0 };
}

function bossMakeBall() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 14), _stdMat(0xeaf2f8, 0.85, 0));
  core.castShadow = true; g.add(core);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.06, 8, 20), _stdMat(0x9fd4f2, 0.5, 0.1));
  band.rotation.x = Math.PI / 2; g.add(band);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.glow, color: 0x9fd4f2, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.scale.setScalar(2.4); g.add(glow);
  laneGroup.add(g); g.visible = false;
  return { mesh: g, core, active: false, lane: 1, z: 0, extra: 12, rot: 0, sc: 0.5 };
}

function bossMakeTrap() {
  const g = new THREE.Group();
  const matRewind = new THREE.MeshBasicMaterial({ color: 0x9b52d8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const matPenalty = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const ringR = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.85, 28), matRewind);
  ringR.rotation.x = -Math.PI / 2; ringR.position.y = 0.035;
  const ringP = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.85, 28), matPenalty);
  ringP.rotation.x = -Math.PI / 2; ringP.position.y = 0.035;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.glow, color: 0x9b52d8, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.scale.setScalar(1.6); glow.position.y = 0.3;
  g.add(ringR); g.add(ringP); g.add(glow);
  laneGroup.add(g); g.visible = false;
  return { group: g, ringR, ringP, glow, active: false, lane: 1, z: 0, type: 'rewind', armT: 0 };
}

function bossMakeFx() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  laneGroup.add(m); m.visible = false;
  return { mesh: m, active: false, t: 0 };
}

/* ============================================================
   Boss 主控
   ============================================================ */
const Boss = {
  def: BOSS_DEFS.city,
  models: {},          /* key -> {root, spin[], extras} */
  root: null,          /* 当前 boss 的 group */
  spin: [],
  extras: null,

  state: 'idle',       /* idle | enter | attack | leave */
  enabled: false,      /* 经典模式下为 false，完全不激活 */
  nextIn: 25,
  t: 0,
  attacksLeft: 0,
  attackCd: 0,
  bobPh: 0,
  trapAlt: 0,
  swoop: null,         /* {lockedLane, t, phase:'go'|'hold'|'back', stolen:false} */
  hover: { x: 0, y: 5.1, z: -11.5 },

  init() {
    for (const key of Object.keys(BOSS_DEFS)) {
      const m = ({ city: bossModel_city, snow: bossModel_snow, tunnel: bossModel_tunnel, night: bossModel_night })[key]();
      m.g.visible = false;
      m.g.scale.setScalar(1.7);
      scene.add(m.g);
      this.models[key] = m;
    }
    for (let i = 0; i < 4; i++) BOSS_BOMBS.push(bossMakeBomb());
    for (let i = 0; i < 4; i++) BOSS_BALLS.push(bossMakeBall());
    for (let i = 0; i < 6; i++) BOSS_TRAPS.push(bossMakeTrap());
    for (let i = 0; i < 3; i++) BOSS_FX.push(bossMakeFx());
  },

  /* 每局开始（Boss 模式）：按当前场景选 boss，重置节奏 */
  reset(sceneKey) {
    this.enabled = true;
    const key = BOSS_DEFS[sceneKey] ? sceneKey : 'city';
    this.def = BOSS_DEFS[key];
    for (const k of Object.keys(this.models)) this.models[k].g.visible = false;
    this.root = this.models[key].g;
    this.spin = this.models[key].spin || [];
    this.extras = this.models[key];
    this.state = 'idle';
    this.nextIn = 25;                    /* 开场缓冲 */
    this.attacksLeft = 0;
    this.attackCd = 0;
    this.swoop = null;
    this.trapAlt = 0;
    this._clearEntities();
  },

  /* 经典模式 / 回首页：彻底关掉，连节奏都不推进 */
  hide() {
    this.enabled = false;
    this.state = 'idle';
    this.swoop = null;
    if (this.root) this.root.visible = false;
    this._clearEntities();
    if (typeof ui !== 'undefined' && ui.updateBossHUD) ui.updateBossHUD(this);
  },

  _clearEntities() {
    BOSS_BOMBS.forEach(b => { b.active = false; b.group.visible = false; b.ring.visible = false; });
    BOSS_BALLS.forEach(b => { b.active = false; b.mesh.visible = false; });
    BOSS_TRAPS.forEach(t => { t.active = false; t.group.visible = false; });
    BOSS_FX.forEach(f => { f.active = false; f.mesh.visible = false; });
  },

  /* ---------------- 主更新（仅 running 时调用；经典模式直接跳过） ---------------- */
  update(dt, speed, dz) {
    if (!this.enabled) return;
    this.bobPh += dt * 3;
    /* 旋翼常转 */
    for (const r of this.spin) r.rotation.y += dt * 28;
    if (this.extras && this.extras.thruster) {
      this.extras.thruster.scale.y = 1 + Math.sin(this.bobPh * 5) * 0.3;
    }
    if (this.extras && this.extras.ghostMat) {
      this.extras.g.scale.x = 1.7 + Math.sin(this.bobPh * 2) * 0.11;
      this.extras.g.scale.y = 1.7 + Math.cos(this.bobPh * 2.3) * 0.08;
      this.extras.g.scale.z = 1.7;
    }

    if (this.state === 'idle') {
      this.nextIn -= dt;
      if (this.nextIn <= 0) this._enter();
    } else if (this.state === 'enter') {
      this.t += dt;
      const k = Math.min(1, this.t / 1.3);
      this.root.position.set(
        lerp(8, this.hover.x, k),
        lerp(9, this.hover.y + Math.sin(this.bobPh) * 0.3, k),
        lerp(-26, this.hover.z, k));
      if (k >= 1) { this.state = 'attack'; this.maxAttacks = randInt(3, 4); this.attacksLeft = this.maxAttacks; this.attackCd = 1.0; }
    } else if (this.state === 'attack') {
      this.root.position.set(
        this.hover.x + Math.sin(this.bobPh * 0.55) * 0.9,
        this.hover.y + Math.sin(this.bobPh) * 0.32,
        this.hover.z);
      if (this.swoop) {
        this._updateSwoop(dt);
      } else {
        this.attackCd -= dt;
        if (this.attackCd <= 0) {
          if (this.attacksLeft > 0) {
            this.attacksLeft--;
            this._attack(speed);
            this.attackCd = rand(2.4, 3.2);
          } else {
            this.state = 'leave'; this.t = 0;
          }
        }
      }
    } else if (this.state === 'leave') {
      this.t += dt;
      const k = Math.min(1, this.t / 1.2);
      this.root.position.x += (-10 - this.root.position.x) * k * dt * 3;
      this.root.position.y += (10 - this.root.position.y) * k * dt * 3;
      this.root.position.z += (-30 - this.root.position.z) * k * dt * 3;
      if (k >= 1) {
        this.root.visible = false;
        this.state = 'idle';
        this.nextIn = rand(38, 55);
      }
    }

    this._updateBombs(dt, speed, dz);
    this._updateBalls(dt, speed, dz);
    this._updateTraps(dt, dz);
    this._updateFx(dt);
    if (typeof ui !== 'undefined' && ui.updateBossHUD) ui.updateBossHUD(this);
  },

  _enter() {
    this.root.visible = true;
    this.root.position.set(8, 9, -26);
    this.state = 'enter';
    this.t = 0;
    Sound.power('bad');
    ui.toast(this.def.icon + ' ' + this.def.name + ' 出现了！', this.def.tip);
  },

  /* ---------------- 四种攻击 ---------------- */
  _attack(speed) {
    const sceneKey = Object.keys(BOSS_DEFS).find(k => BOSS_DEFS[k] === this.def);
    if (sceneKey === 'city') this._throwBomb(speed);
    else if (sceneKey === 'snow') this._throwBall(speed);
    else if (sceneKey === 'tunnel') this._startSwoop();
    else this._throwTrap(speed);
  },

  _throwBomb(speed) {
    const b = BOSS_BOMBS.find(x => !x.active);
    if (!b) return;
    /* 落点：大部分时候瞄玩家车道，偶尔歪一道 */
    let lane = Player.lane;
    if (Math.random() < 0.35) lane = clamp(lane + pick([-1, 1]), 0, 2);
    /* 抛物线时间 0.45s + 引爆 1.35s，按当前速度预估落点让它在玩家附近炸 */
    b.lane = lane;
    b.z = -(speed * 1.35) - 2;
    b.y = this.hover.y;
    b.vy = 0;
    b.phase = 'fall';
    b.t = 0;
    b.active = true;
    b.group.visible = true;
    b.ring.visible = true;
    Sound.whoosh();
  },

  _throwBall(speed) {
    const ball = BOSS_BALLS.find(x => !x.active);
    if (!ball) return;
    let lane = Player.lane;
    if (Math.random() < 0.4) lane = randInt(0, 2);
    ball.lane = lane;
    ball.z = -48;
    ball.extra = 13 + speed * 0.25;      /* 相对逼近速度 */
    ball.sc = 0.55;
    ball.active = true;
    ball.mesh.visible = true;
    ball.mesh.position.set(CFG.laneX[lane], 0.8, ball.z);
    Sound.whoosh();
  },

  _startSwoop() {
    this.swoop = { lockedLane: Player.lane, t: 0, phase: 'go', stolen: false };
    Sound.power('bad');
  },

  _throwTrap(speed) {
    const t = BOSS_TRAPS.find(x => !x.active);
    if (!t) return;
    t.type = this.trapAlt ? 'penalty' : 'rewind';
    this.trapAlt ^= 1;
    t.lane = Math.random() < 0.5 ? Player.lane : randInt(0, 2);
    t.z = -(speed * 1.15) - 8;
    t.armT = 0.5;
    t.active = true;
    t.group.visible = true;
    const isRewind = t.type === 'rewind';
    t.ringR.visible = isRewind;
    t.ringP.visible = !isRewind;
    t.glow.material.color.setHex(isRewind ? 0x9b52d8 : 0xff7a3a);
  },

  /* ---------------- 偷道具俯冲 ---------------- */
  _updateSwoop(dt) {
    const s = this.swoop;
    s.t += dt;
    const tx = CFG.laneX[s.lockedLane];
    if (s.phase === 'go') {
      const k = Math.min(1, s.t / 0.7);
      this.root.position.set(
        lerp(this.hover.x, tx, k),
        lerp(this.hover.y, 1.5, k),
        lerp(this.hover.z, 0.6, k));
      if (k >= 1) { s.phase = 'hold'; s.t = 0; }
    } else if (s.phase === 'hold') {
      if (!s.stolen) {
        s.stolen = true;
        if (Player.lane === s.lockedLane && !Player.flying) this._steal();
        else ui.toast('💨 它扑空了！', '换道躲过了偷盗');
      }
      if (s.t >= 0.28) { s.phase = 'back'; s.t = 0; }
    } else {
      const k = Math.min(1, s.t / 0.7);
      this.root.position.set(
        lerp(tx, this.hover.x, k),
        lerp(1.5, this.hover.y, k),
        lerp(0.6, this.hover.z, k));
      if (k >= 1) { this.swoop = null; this.attackCd = rand(2.0, 2.8); }
    }
  },

  _steal() {
    const g = Game;
    const pool = [];
    if (g.magnet > 0) pool.push(['magnet', '磁铁']);
    if (g.sneakers > 0) pool.push(['sneakers', '超级球鞋']);
    if (g.double > 0) pool.push(['double', '双倍得分']);
    if (g.jetpack > 0) pool.push(['jetpack', '喷气背包']);
    let what = null;
    if (pool.length) {
      const [field, label] = pick(pool);
      g[field] = 0;
      what = label;
    } else if (g.boards > 0) {
      g.boards--; what = '悬浮滑板';
    } else if (g.shield > 0) {
      g.shield = 0; what = '护盾';
    } else if (g.coinCount > 0) {
      const n = Math.min(30, g.coinCount);
      g.coinCount -= n;
      what = n + ' 个金币';
    }
    if (what) {
      ui.toast('🤖 道具被偷了！', '它抢走了你的 ' + what);
      ui.flash('#ff5a4a');
      Sound.power('bad');
    } else {
      ui.toast('🤖 啥也没偷到', '你一穷二白，它很失望');
    }
    ui.updateHUD(g);
  },

  /* ---------------- 炸弹 ---------------- */
  _updateBombs(dt, speed, dz) {
    for (const b of BOSS_BOMBS) {
      if (!b.active) continue;
      if (b.phase === 'fall') {
        b.vy -= CFG.gravity * 0.55 * dt;
        b.y += b.vy * dt;
        b.z += dz * 0.5;
        if (b.y <= 0.32) {
          b.y = 0.32; b.vy = 0; b.phase = 'tick'; b.t = 1.35;
        }
      } else {
        b.z += dz;
        b.t -= dt;
        /* 越临近爆炸闪得越快 */
        b.spark.material.opacity = 0.5 + 0.5 * Math.sin(performance.now() * 0.004 * (1.35 - b.t + 1));
        b.ring.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(performance.now() * 0.008));
        const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.08;
        b.ring.scale.setScalar(pulse);
        if (b.t <= 0) this._explode(b);
      }
      b.group.position.set(CFG.laneX[b.lane], b.y, b.z);
      b.ring.position.set(CFG.laneX[b.lane], 0.04, b.z);
      if (b.z > 14 && b.phase === 'tick') { b.active = false; b.group.visible = false; b.ring.visible = false; }
    }
  },

  _explode(b) {
    b.active = false; b.group.visible = false; b.ring.visible = false;
    const fx = BOSS_FX.find(x => !x.active);
    if (fx) {
      fx.active = true; fx.t = 0;
      fx.mesh.visible = true;
      fx.mesh.position.set(CFG.laneX[b.lane], 0.3, b.z);
      fx.mesh.scale.setScalar(0.4);
      fx.mesh.material.opacity = 0.9;
    }
    Sound.crash();
    ui.flash('#ff7a3a');
    if (typeof FX !== 'undefined') FX.burst(CFG.laneX[b.lane], 0.6, b.z, 0xff6b35, 22, 9, 14);
    Game.shake = Math.max(Game.shake, 0.9);
    /* 爆炸判定：同车道、接近、没跳开 */
    if (Game.state === 'running' && Player.lane === b.lane &&
        Math.abs(b.z) < 1.8 && Player.y < 1.9) {
      Game.die(null);
    }
  },

  /* ---------------- 雪球 ---------------- */
  _updateBalls(dt, speed, dz) {
    for (const ball of BOSS_BALLS) {
      if (!ball.active) continue;
      const approach = (speed + ball.extra) * dt;
      ball.z += approach;
      ball.sc = Math.min(1, ball.sc + dt * 0.5);
      ball.mesh.scale.setScalar(ball.sc);
      ball.rot += approach * 1.2;
      ball.core.rotation.x = ball.rot;
      ball.mesh.position.set(CFG.laneX[ball.lane], 0.8, ball.z);
      /* 碾过同车道障碍 */
      for (const o of obstacles) {
        if (o.active && o.lane === ball.lane && o.zMax > ball.z - 1.2 && o.zMin < ball.z + 1.2) {
          o.active = false; o.holder.visible = false;
        }
      }
      /* 命中判定 */
      if (Game.state === 'running' && Player.lane === ball.lane &&
          Math.abs(ball.z) < 1.15 && Player.y < 1.7) {
        ball.active = false; ball.mesh.visible = false;
        Game.die(null);
        continue;
      }
      if (ball.z > 2 && !ball.passed) { ball.passed = true; Sound.whoosh(); }
      if (ball.z > 8) { ball.active = false; ball.mesh.visible = false; ball.passed = false; }
    }
  },

  /* ---------------- 陷阱 ---------------- */
  _updateTraps(dt, dz) {
    for (const t of BOSS_TRAPS) {
      if (!t.active) continue;
      t.z += dz;
      if (t.armT > 0) t.armT -= dt;
      const ph = performance.now() * 0.005;
      t.group.position.set(CFG.laneX[t.lane], 0, t.z);
      t.group.scale.setScalar(1 + Math.sin(ph) * 0.1);
      t.glow.material.opacity = 0.45 + 0.35 * Math.abs(Math.sin(ph * 1.4));
      /* 踩中判定：已激活、同车道、贴地（不在车顶/空中/飞行） */
      if (t.armT <= 0 && Game.state === 'running' && Player.lane === t.lane &&
          Math.abs(t.z) < 0.85 && Player.onGround && Player.groundY === 0 && !Player.flying) {
        t.active = false; t.group.visible = false;
        this._trapHit(t.type);
        continue;
      }
      if (t.z > 6) { t.active = false; t.group.visible = false; }
    }
  },

  _trapHit(type) {
    if (type === 'rewind') {
      Game.rewindTo(30);
      ui.toast('⏪ 时间陷阱！', '分数和里程回到 30 秒前');
      ui.flash('#9b52d8');
    } else {
      Game.score = Math.max(0, Game.score - 800);
      Game.coinCount = Math.max(0, Game.coinCount - 10);
      ui.toast('💥 扣分陷阱！', '-800 分，还掉了 10 个金币');
      ui.flash('#ff7a3a');
    }
    Sound.power('bad');
    Game.shake = Math.max(Game.shake, 0.5);
    ui.updateHUD(Game);
  },

  /* ---------------- 爆炸特效 ---------------- */
  _updateFx(dt) {
    for (const fx of BOSS_FX) {
      if (!fx.active) continue;
      fx.t += dt;
      const k = fx.t / 0.55;
      if (k >= 1) { fx.active = false; fx.mesh.visible = false; continue; }
      fx.mesh.scale.setScalar(0.4 + k * 5.5);
      fx.mesh.material.opacity = 0.9 * (1 - k);
    }
  }
};


