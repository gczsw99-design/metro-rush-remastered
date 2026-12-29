/* ============================================================
   角色：圆润卡通造型（胶囊 + 球体塑形）+ 生动跑跳动画 + 二段跳空翻
   ============================================================ */
'use strict';

/* 脚掌跟随膝盖角度，避免脚踝始终水平 */
function tiltFor(knee) { return clamp(-knee * 0.45, -0.6, 0.55); }

/* 精选 6 款 Polyfork 3D 骨骼动画角色（内置 Gzip+GLB 离线极速直载） */
const DEFAULT_CHAR = 'astronaut';
const SPECIES = {
  astronaut: {
    label: '星际宇航员', emoji: '👨‍🚀', seatClear: 0.03,
    sub: '深空探索装甲 · 全景镀膜面罩与维生背包',
    kind: 'human', bulkX: 1.0, armMat: 'top', hasPack: true, tail: false,
    skin: 0xeed2b7, skinD: 0xd6b494, hair: 0x33221a,
    top: 0xeed2b7, topD: 0xd97324, leg: 0xeed2b7, legD: 0xd6b494,
    shoe: 0x3b3530, sole: 0xeed2b7, pack: 0xd97324, packD: 0xb85c18,
    hat: 0x45a39e, hatD: 0x2d7a76
  },
  samurai: {
    label: '疾风武士', emoji: '⛩️', seatClear: 0.04,
    sub: '战国赤备具足 · 背负指物战旗与腰间双太刀',
    kind: 'human', bulkX: 1.0, armMat: 'top', hasPack: false, tail: false,
    skin: 0xd9a87e, skinD: 0xb8865c, hair: 0x241a14,
    top: 0x8f4e2b, topD: 0x6e381c, leg: 0x3f4c59, legD: 0x2f3944,
    shoe: 0x4f5861, sole: 0xc29b61, pack: 0xc9962c, packD: 0x9e721b,
    hat: 0xc9962c, hatD: 0x8f4e2b
  },
  mariachi: {
    label: '亡灵乐手', emoji: '💀', seatClear: 0.02,
    sub: '亡灵节礼服绅士 · 宽檐刺绣礼帽与骷髅燕尾服',
    kind: 'human', bulkX: 1.0, armMat: 'top', hasPack: false, tail: false,
    skin: 0xe3d4b4, skinD: 0xc7b693, hair: 0x18181f,
    top: 0x1d1d26, topD: 0x121218, leg: 0x181820, legD: 0x101016,
    shoe: 0x0f1322, sole: 0x0a0c16, pack: 0x9e1c28, packD: 0x73121b,
    hat: 0x1d1d26, hatD: 0xc7b693
  },
  pirate: {
    label: '海盗船长', emoji: '🏴‍☠️', seatClear: 0.04,
    sub: '赤羽三角船长帽 · 猩红大衣与蔚蓝腰带',
    kind: 'human', bulkX: 1.0, armMat: 'top', hasPack: false, tail: false,
    skin: 0xd9a579, skinD: 0xb88358, hair: 0x3a2618,
    top: 0xc62828, topD: 0x8e1919, leg: 0x2d4868, legD: 0x1e324a,
    shoe: 0x4b2f1d, sole: 0x2a1a10, pack: 0x2f6ec4, packD: 0x1f4d8e,
    hat: 0x9e1b1b, hatD: 0xe6b830
  },
  witch: {
    label: '暗夜魔女', emoji: '🧙‍♀️', seatClear: 0.05,
    sub: '紫晶尖顶巫师帽 · 暗黑斗篷与条纹长袜',
    kind: 'human', bulkX: 0.96, armMat: 'top', hasPack: false, tail: false,
    skin: 0xe0b189, skinD: 0xc4936c, hair: 0x8c3f1d,
    top: 0x6b2f9e, topD: 0x4a1d70, leg: 0x26202b, legD: 0xe87b1e,
    shoe: 0x1d1b22, sole: 0x121016, pack: 0xe87b1e, packD: 0xb85c0e,
    hat: 0x6b2f9e, hatD: 0xe87b1e
  },
  knight: {
    label: '圣殿骑士', emoji: '🛡️', seatClear: 0.03,
    sub: '银辉全覆式板甲 · 铁栅面甲重装勇者',
    kind: 'human', bulkX: 1.06, armMat: 'top', hasPack: false, tail: false,
    skin: 0xb08052, skinD: 0x8f643c, hair: 0x383c44,
    top: 0xaab0b8, topD: 0x7e848d, leg: 0x9a9fa8, legD: 0x6e737b,
    shoe: 0x5c4734, sole: 0x30251b, pack: 0xd49a3a, packD: 0xa37426,
    hat: 0xb8bec7, hatD: 0x6e737b
  }
};

/* 海陆空三界动物坐骑配置（基于真实网格顶点宽度/背高精确校准，杜绝穿模） */
const DEFAULT_MOUNT = 'warhorse';
const MOUNTS = {
  none: {
    label: '徒步', emoji: '🚶', biome: 'none', biomeLabel: '无坐骑',
    sub: '轻装上阵 · 原生奔跑与灵敏空翻',
    gravMul: 1.0, trail: 0x7dd3fc, auraCol: 0x00e5ff, hoverY: 0, bobAmp: 0
  },
  warhorse: {
    label: '披甲赤兔', emoji: '🐴', biome: 'land', biomeLabel: '陆',
    sub: '金甲红缨战马 · 稳健疾驰踏破铁道',
    src: 'models/warhorse.glb', scale: 0.88, rotY: Math.PI,
    seatZ: -0.10, seatY: 1.50, seatSink: 0.0, riderScale: 0.80,
    thighSplay: 0.72, thighPitch: -1.04, kneeBend: 1.14,
    hoverY: 0.0, bobAmp: 0.0, bobFreq: 0,
    gravMul: 1.0, trail: 0xffb347, auraCol: 0xf59e0b, hasReins: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run' }
  },
  trex: {
    label: '黄金暴龙', emoji: '🦖', biome: 'land', biomeLabel: '陆',
    sub: '史前霸主迅猛冲锋 · 巨尾平衡震慑全场',
    src: 'models/trex.glb', scale: 0.36, rotY: Math.PI,
    seatZ: 0.72, seatY: 3.92, seatSink: 0.0, riderScale: 0.74,
    thighSplay: 0.82, thighPitch: -1.04, kneeBend: 1.06,
    hoverY: 0.0, bobAmp: 0.0, bobFreq: 0,
    gravMul: 0.98, trail: 0xf59e0b, auraCol: 0xea580c, hasReins: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run' }
  },
  shark: {
    label: '深海礁鲨', emoji: '🦈', biome: 'sea', biomeLabel: '海',
    sub: '浪涌破风滑行 · 跳跃下落柔和更稳健',
    src: 'models/shark.glb', scale: 1.52, rotY: Math.PI,
    seatZ: 0.34, seatY: 0.42, seatSink: 0.0, riderScale: 0.78,
    thighSplay: 0.68, thighPitch: -1.04, kneeBend: 1.04,
    hoverY: 0.24, bobAmp: 0.05, bobFreq: 3.2,
    gravMul: 0.88, trail: 0x00e5ff, auraCol: 0x06b6d4, hasReins: false,
    anims: { idle: 'Idle', walk: 'Swim', run: 'Swim fast' }
  },
  koi: {
    label: '祥瑞锦鲤', emoji: '🐟', biome: 'sea', biomeLabel: '海',
    sub: '碧波赤鳞御浪 · 透光尾鳍逐光破雾',
    src: 'models/koi.glb', scale: 2.90, rotY: Math.PI,
    seatZ: 0.24, seatY: 0.285, seatSink: 0.0, riderScale: 0.76,
    thighSplay: 0.70, thighPitch: -1.00, kneeBend: 1.04,
    hoverY: 0.26, bobAmp: 0.055, bobFreq: 3.5,
    gravMul: 0.88, trail: 0x38bdf8, auraCol: 0x22d3ee, hasReins: false,
    anims: { idle: 'Idle', walk: 'Swim', run: 'Swim fast' }
  },
  firedragon: {
    label: '烈焰火龙', emoji: '🐉', biome: 'air', biomeLabel: '空',
    sub: '振翼御空翱翔 · 熔岩龙鳞与滞空滑翔',
    src: 'models/firedragon.glb', scale: 0.54, rotY: Math.PI,
    seatZ: 0.14, seatY: 1.68, seatSink: 0.0, riderScale: 0.76,
    thighSplay: 0.76, thighPitch: -1.06, kneeBend: 1.10,
    hoverY: 0.44, bobAmp: 0.085, bobFreq: 3.9,
    gravMul: 0.82, trail: 0xff6b35, auraCol: 0xf97316, hasReins: false,
    proceduralWings: true,
    anims: { idle: 'Idle', walk: 'Run', run: 'Run' }
  },
  snowyowl: {
    label: '极光雪鸮', emoji: '🦉', biome: 'air', biomeLabel: '空',
    sub: '冰羽御风凌空 · 展翅高飞滞空更久',
    src: 'models/snowyowl.glb', scale: 1.95, rotY: Math.PI,
    seatZ: 0.02, seatY: 0.54, seatSink: 0.0, riderScale: 0.76,
    thighSplay: 0.78, thighPitch: -1.04, kneeBend: 1.05,
    hoverY: 0.48, bobAmp: 0.08, bobFreq: 4.1,
    gravMul: 0.82, trail: 0x93c5fd, auraCol: 0x60a5fa, hasReins: false,
    useFlyPose: true,
    anims: { idle: 'Idle', walk: 'Fly', run: 'Fly' }
  }
};

const Player = {
  root: null, body: null, flip: null, inner: null, P: {},
  lane: 1, x: 0, y: 0, vy: 0,
  onGround: true, sliding: false, slideT: 0,
  groundY: 0, phase: 0, tiltZ: 0,
  jumps: 2, flipT: 0, flipDur: 0.46, squash: 0, flying: false,
  shieldG: null, waist: null, arcs: null, dots: null, dotMat: null,
  fellFromRoof: false, landImpact: 0,
  board: null, boardGlow: null, onBoard: false, boardLift: 0, jetpack: null, flame: null,
  heightRun: 1.9, heightSlide: 0.72,
  alive: true, blinkT: 2.4, blink: 0,

  /* 角色表：同一套骨骼，换外观 */
  build(type, mountType) {
    this.type = SPECIES[type] ? type : DEFAULT_CHAR;
    this.mountType = (mountType && MOUNTS[mountType]) ? mountType : (this.mountType || DEFAULT_MOUNT);
    const S = SPECIES[this.type];
    const MDEF = MOUNTS[this.mountType] || MOUNTS.none;

    const root = new THREE.Group();
    const body = new THREE.Group();
    const flip = new THREE.Group();
    const inner = new THREE.Group();
    flip.position.y = 0.95;
    inner.position.y = -0.95;
    inner.scale.set(S.bulkX, 1, S.bulkX);
    root.add(body); body.add(flip); flip.add(inner);

    // 潮玩手办级微高光 PBR 材质（配合主题 IBL 环境贴图呈现细腻边缘反射）
    const M = {
      skin:  new THREE.MeshStandardMaterial({ color: S.skin, roughness: 0.52, metalness: 0.04 }),
      skinD: new THREE.MeshStandardMaterial({ color: S.skinD, roughness: 0.55, metalness: 0.04 }),
      hair:  new THREE.MeshStandardMaterial({ color: S.hair, roughness: 0.72, metalness: 0.06 }),
      top:   new THREE.MeshStandardMaterial({ color: S.top, roughness: 0.46, metalness: 0.08 }),
      topD:  new THREE.MeshStandardMaterial({ color: S.topD, roughness: 0.50, metalness: 0.08 }),
      leg:   new THREE.MeshStandardMaterial({ color: S.leg, roughness: 0.58, metalness: 0.06 }),
      legD:  new THREE.MeshStandardMaterial({ color: S.legD, roughness: 0.60, metalness: 0.06 }),
      shoe:  new THREE.MeshStandardMaterial({ color: S.shoe, roughness: 0.34, metalness: 0.16 }),
      sole:  new THREE.MeshStandardMaterial({ color: S.sole, roughness: 0.40, metalness: 0.08 }),
      pack:  new THREE.MeshStandardMaterial({ color: S.pack, roughness: 0.44, metalness: 0.14 }),
      packD: new THREE.MeshStandardMaterial({ color: S.packD, roughness: 0.48, metalness: 0.14 }),
      hat:   new THREE.MeshStandardMaterial({ color: S.hat, roughness: 0.42, metalness: 0.10 }),
      hatD:  new THREE.MeshStandardMaterial({ color: S.hatD, roughness: 0.45, metalness: 0.10 }),
      white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38, metalness: 0.08 }),
      dark:  new THREE.MeshStandardMaterial({ color: 0x24272e, roughness: 0.45, metalness: 0.20 }),
      eyeW:  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.10 }),
      eyeB:  new THREE.MeshStandardMaterial({ color: 0x14161d, roughness: 0.12, metalness: 0.25 }),
      pink:  new THREE.MeshStandardMaterial({ color: 0xef9aa4, roughness: 0.48, metalness: 0.05 })
    };

    // 脚底柔和接触阴影圆盘（增强悬空与贴地空间感）
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0x050a14, transparent: true, opacity: 0.32, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    root.add(contactShadow);
    this.contactShadow = contactShadow;

    const add = (mesh, x, y, z, parent) => {
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.castShadow = true;
      (parent || inner).add(mesh);
      return mesh;
    };
    const capG = (r, len, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), mat);
    const sph = (r, mat, ws) => new THREE.Mesh(new THREE.SphereGeometry(r, ws || 16, Math.round((ws || 16) * 0.7)), mat);
    const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const cyl = (rt, rb, h, mat, seg) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat);

    /* ---------------- 躯干 ---------------- */
    const torso = add(capG(0.17, 0.20, M.top), 0, 1.16, 0);
    torso.scale.set(1.18, 1.0, 0.9);
    const hem = add(cyl(0.197, 0.185, 0.10, M.topD), 0, 0.925, 0);
    hem.scale.z = 0.9;

    if (S.kind === 'human') {
      const collar = add(new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.033, 8, 18), M.topD), 0, 1.415, 0);
      collar.rotation.x = Math.PI / 2; collar.scale.z = 0.92;
      const hood = add(sph(0.135, M.topD), 0, 1.29, 0.145);
      hood.scale.set(1.12, 0.86, 0.78);
      add(box(0.022, 0.40, 0.02, M.topD), 0, 1.16, -0.163);
      add(box(0.17, 0.085, 0.03, M.topD), 0, 1.005, -0.148);
      [-0.055, 0.055].forEach(x => {
        const c = add(cyl(0.011, 0.011, 0.16, M.white, 6), x, 1.33, -0.155);
        c.rotation.z = x > 0 ? 0.08 : -0.08;
      });
    } else {
      // 动物：肚皮 + 项圈
      const belly = add(sph(0.15, M.skinD), 0, 1.10, -0.075);
      belly.scale.set(0.86, 1.15, 0.55);
      const col = add(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.030, 8, 20), S.kind === 'bear' ? M.top : M.pack), 0, 1.40, 0);
      col.rotation.x = Math.PI / 2; col.scale.z = 0.92;
      if (S.kind === 'dog' || S.kind === 'cat') {
        const tag = add(sph(0.032, S.kind === 'cat' ? M.hat : M.pack), 0, 1.36, -0.16);
        tag.scale.set(1, 1.2, 0.6);
      }
      // 背心下摆条纹
      add(box(0.30, 0.03, 0.04, M.topD), 0, 1.02, -0.155);
    }

    /* ---------------- 背包 ---------------- */
    if (S.hasPack) {
      add(box(0.30, 0.34, 0.155, M.pack), 0, 1.20, 0.215);
      const packTop = add(cyl(0.152, 0.152, 0.155, M.pack, 16), 0, 1.372, 0.215);
      packTop.rotation.z = Math.PI / 2; packTop.scale.set(1, 1, 0.98);
      add(box(0.22, 0.13, 0.05, M.packD), 0, 1.10, 0.30);
      add(box(0.26, 0.035, 0.03, M.packD), 0, 1.28, 0.295);
      const handle = add(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.017, 6, 14, Math.PI), M.packD), 0, 1.45, 0.215);
      handle.rotation.y = Math.PI / 2;
      [-1, 1].forEach(sd => {
        const st = add(box(0.062, 0.40, 0.045, M.packD), sd * 0.135, 1.20, -0.115);
        st.rotation.x = -0.06; st.rotation.z = sd * 0.06;
      });
    }

    /* ---------------- 头 ---------------- */
    const head = new THREE.Group();
    head.position.y = 1.585;
    inner.add(head);
    this.P.head = head;

    if (S.kind === 'human') {
      const skull = add(sph(0.187, M.skin, 20), 0, 0.098, 0, head);
      skull.scale.set(0.96, 1.04, 0.95);
      add(sph(0.10, M.skin), 0, 0.005, -0.045, head).scale.set(1.0, 0.72, 0.92);
      [-1, 1].forEach(sd => {
        const e = add(sph(0.048, M.skinD, 10), sd * 0.176, 0.085, 0.01, head);
        e.scale.set(0.7, 1, 0.75);
      });
      [-1, 1].forEach(sd => {
        const w = add(sph(0.049, M.eyeW, 12), sd * 0.066, 0.098, -0.142, head);
        w.scale.set(0.92, 1.05, 0.55);
        const b = add(sph(0.026, M.eyeB, 10), sd * 0.068, 0.096, -0.168, head);
        b.scale.set(1, 1, 0.7);
        add(sph(0.010, M.eyeW, 6), sd * 0.079, 0.112, -0.183, head);
        const br = add(box(0.072, 0.019, 0.022, M.hair), sd * 0.066, 0.163, -0.163, head);
        br.rotation.z = -sd * 0.14;
      });
      add(sph(0.024, M.skinD, 8), 0, 0.058, -0.183, head).scale.set(1, 0.9, 0.9);
      const mouth = add(new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0115, 6, 14, Math.PI * 0.85), M.eyeB), 0, 0.012, -0.168, head);
      mouth.rotation.set(0, 0, Math.PI + 0.35);
      [-1, 1].forEach(sd => add(sph(0.045, M.hair, 8), sd * 0.163, 0.135, 0.03, head).scale.set(0.6, 1.1, 0.9));
      add(sph(0.14, M.hair, 12), 0, 0.14, 0.06, head).scale.set(1.05, 0.85, 0.95);

      // 反戴棒球帽
      const hatG = new THREE.Group();
      hatG.position.y = 0.215; head.add(hatG);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.198, 20, 12, 0, TAU, 0, Math.PI * 0.56), M.hat);
      dome.castShadow = true; hatG.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.03, 20, 1, false, 0, Math.PI), M.hatD);
      brim.position.set(0, 0.004, 0.09);
      brim.rotation.y = -Math.PI / 2; brim.rotation.x = -0.16;
      brim.castShadow = true; brim.scale.set(1, 1, 1.2);
      hatG.add(brim);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), M.hatD);
      btn.position.y = 0.135; hatG.add(btn);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.02), M.white);
      patch.position.set(0, 0.04, 0.185); hatG.add(patch);
      const logo = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), M.hat);
      logo.position.set(0, 0.04, 0.197); hatG.add(logo);
    } else if (S.kind === 'dog') {
      const skull = add(sph(0.195, M.skin, 20), 0, 0.095, 0, head);
      skull.scale.set(1.02, 1.0, 1.02);
      // 口鼻
      const muz = add(capG(0.082, 0.05, M.skinD), 0, 0.015, -0.155, head);
      muz.rotation.x = Math.PI / 2; muz.scale.set(1, 1, 0.85);
      add(sph(0.042, M.dark, 10), 0, 0.045, -0.245, head).scale.set(1, 0.8, 0.8);
      add(box(0.09, 0.016, 0.02, M.dark), 0, -0.045, -0.212, head);
      // 眼睛
      [-1, 1].forEach(sd => {
        const w = add(sph(0.046, M.eyeW, 12), sd * 0.075, 0.115, -0.145, head);
        w.scale.set(0.9, 1, 0.6);
        add(sph(0.026, M.eyeB, 10), sd * 0.078, 0.115, -0.172, head).scale.set(1, 1, 0.7);
        add(sph(0.010, M.eyeW, 6), sd * 0.088, 0.128, -0.184, head);
      });
      // 一只眼的花斑
      const patchM = add(sph(0.075, M.skinD, 12), 0.085, 0.13, -0.10, head);
      patchM.scale.set(0.9, 0.9, 0.45);
      // 垂耳
      [-1, 1].forEach(sd => {
        const ear = add(sph(0.072, M.hair, 12), sd * 0.178, 0.095, 0.02, head);
        ear.scale.set(0.45, 1.35, 0.8);
        ear.rotation.z = sd * 0.22;
      });
      // 头顶毛
      add(sph(0.09, M.hair, 10), 0, 0.20, 0.03, head).scale.set(1.1, 0.5, 1.0);
    } else if (S.kind === 'bear') {
      const skull = add(sph(0.205, M.skin, 20), 0, 0.095, 0, head);
      skull.scale.set(1.0, 0.98, 1.0);
      const muz = add(sph(0.105, M.skinD, 14), 0, -0.005, -0.13, head);
      muz.scale.set(1, 0.84, 0.95);
      add(sph(0.045, M.dark, 10), 0, 0.035, -0.218, head).scale.set(1.1, 0.8, 0.8);
      add(box(0.008, 0.07, 0.02, M.dark), 0, -0.05, -0.212, head);
      [-1, 1].forEach(sd => {
        const w = add(sph(0.040, M.eyeW, 10), sd * 0.078, 0.115, -0.152, head);
        w.scale.set(0.9, 1, 0.6);
        add(sph(0.023, M.eyeB, 8), sd * 0.080, 0.113, -0.176, head).scale.set(1, 1, 0.7);
        // 圆耳
        const ear = add(sph(0.075, M.skin, 12), sd * 0.145, 0.175, 0.015, head);
        ear.scale.set(1, 1, 0.7);
        add(sph(0.044, M.skinD, 10), sd * 0.145, 0.178, -0.02, head).scale.set(1, 1, 0.5);
      });
    } else if (S.kind === 'panda') {
      const skull = add(sph(0.205, M.skin, 20), 0, 0.095, 0, head);
      skull.scale.set(1.02, 1.0, 1.0);
      const muz = add(sph(0.095, M.skin, 14), 0, -0.005, -0.115, head);
      muz.scale.set(1.05, 0.8, 0.9);
      add(sph(0.038, M.eyeB, 10), 0, 0.03, -0.195, head).scale.set(1.15, 0.8, 0.8);
      add(box(0.008, 0.06, 0.02, M.eyeB), 0, -0.045, -0.19, head);
      [-1, 1].forEach(sd => {
        // 黑眼圈
        const patchE = add(sph(0.066, M.eyeB, 12), sd * 0.082, 0.105, -0.135, head);
        patchE.scale.set(1.0, 1.35, 0.5);
        patchE.rotation.z = sd * 0.4;
        add(sph(0.030, M.eyeW, 10), sd * 0.086, 0.118, -0.178, head).scale.set(1, 1, 0.6);
        add(sph(0.018, M.eyeB, 8), sd * 0.088, 0.116, -0.192, head).scale.set(1, 1, 0.7);
        // 黑耳
        const ear = add(sph(0.078, M.eyeB, 12), sd * 0.152, 0.172, 0.015, head);
        ear.scale.set(1, 1, 0.62);
      });
    } else { // cat
      const skull = add(sph(0.185, M.skin, 20), 0, 0.095, 0, head);
      skull.scale.set(1.0, 1.0, 0.98);
      // 尖耳
      [-1, 1].forEach(sd => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.16, 10), M.skin);
        ear.position.set(sd * 0.108, 0.205, 0.0);
        ear.rotation.z = sd * 0.18;
        ear.castShadow = true; head.add(ear);
        const inner2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.10, 8), M.pink);
        inner2.position.set(sd * 0.108, 0.20, -0.03);
        inner2.rotation.z = sd * 0.18;
        head.add(inner2);
      });
      // 口鼻
      [-1, 1].forEach(sd => add(sph(0.052, M.skinD, 10), sd * 0.035, 0.02, -0.145, head).scale.set(1, 0.85, 0.85));
      const noseC = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.03, 6), M.pink);
      noseC.position.set(0, 0.06, -0.185); noseC.rotation.x = Math.PI;
      head.add(noseC);
      // 胡须
      [-1, 1].forEach(sd => {
        for (let k = 0; k < 3; k++) {
          const w = add(box(0.13, 0.006, 0.006, M.white), sd * 0.13, 0.035 - k * 0.022, -0.13, head);
          w.rotation.z = sd * (0.12 - k * 0.12);
        }
      });
      // 眼睛
      [-1, 1].forEach(sd => {
        const w = add(sph(0.048, M.eyeW, 12), sd * 0.072, 0.11, -0.148, head);
        w.scale.set(0.95, 1.05, 0.55);
        const b = add(sph(0.022, M.eyeB, 10), sd * 0.074, 0.11, -0.174, head);
        b.scale.set(0.55, 1.5, 0.7);
        add(sph(0.009, M.eyeW, 6), sd * 0.084, 0.125, -0.186, head);
      });
      // 额头虎斑
      for (let k = 0; k < 3; k++) {
        const st = add(box(0.09 - k * 0.02, 0.018, 0.02, M.skinD), 0, 0.198 - k * 0.032, -0.115, head);
      }
    }

    /* ---------------- 四肢 ---------------- */
    const makeArm = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.242, 1.335, 0);
      inner.add(g);
      const up = capG(0.062, 0.185, S.armMat === 'top' ? M.top : M.skin);
      up.position.y = -0.155; up.castShadow = true; g.add(up);
      const cuff = cyl(0.064, 0.06, 0.05, S.armMat === 'top' ? M.topD : M.skinD, 10);
      cuff.position.y = -0.30; g.add(cuff);
      const elbow = new THREE.Group(); elbow.position.y = -0.305; g.add(elbow);
      const fore = capG(0.055, 0.165, M.skin);
      fore.position.y = -0.14; fore.castShadow = true; elbow.add(fore);
      const hand = sph(0.066, M.skin, 10);
      hand.position.y = -0.325; hand.castShadow = true; elbow.add(hand);
      return { root: g, elbow, hand };
    };
    const makeLeg = (side) => {
      const g = new THREE.Group();
      g.position.set(side * 0.108, 0.90, 0);
      inner.add(g);
      const thigh = capG(0.089, 0.255, M.leg);
      thigh.position.y = -0.215; thigh.castShadow = true; g.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.40; g.add(knee);
      const shin = capG(0.075, 0.235, M.legD);
      shin.position.y = -0.195; shin.castShadow = true; knee.add(shin);
      const sock = cyl(0.077, 0.072, 0.06, M.white, 10);
      sock.position.y = -0.345; knee.add(sock);
      const ankle = new THREE.Group(); ankle.position.y = -0.375; knee.add(ankle);
      const sole = box(0.168, 0.055, 0.335, M.sole);
      sole.position.set(0, -0.095, -0.055); sole.castShadow = true; ankle.add(sole);
      const upper = capG(0.072, 0.125, M.shoe);
      upper.rotation.x = Math.PI / 2;
      upper.position.set(0, -0.055, -0.045);
      upper.scale.set(1.05, 1, 0.95);
      upper.castShadow = true; ankle.add(upper);
      const toe = sph(0.066, M.sole, 10);
      toe.position.set(0, -0.075, -0.175); ankle.add(toe);
      return { root: g, knee, ankle };
    };
    this.P.armL = makeArm(-1);
    this.P.armR = makeArm(1);
    this.P.legL = makeLeg(-1);
    this.P.legR = makeLeg(1);

    /* ---------------- 尾巴 ---------------- */
    if (S.tail) {
      const tg = new THREE.Group();
      tg.position.set(0, 0.95, 0.17);
      inner.add(tg);
      if (S.kind === 'dog') {
        const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 4, 10), M.skin);
        t.rotation.x = -0.7; t.position.set(0, 0.14, 0.12); t.castShadow = true; tg.add(t);
      } else if (S.kind === 'cat') {
        const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.42, 4, 10), M.skin);
        t.rotation.x = -0.45; t.position.set(0, 0.22, 0.14); t.castShadow = true; tg.add(t);
        for (let k = 0; k < 3; k++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.012, 6, 12), M.skinD);
          ring.position.set(0, 0.10 + k * 0.09, 0.10 + k * 0.02);
          ring.rotation.x = Math.PI / 2 - 0.45;
          tg.add(ring);
        }
      } else {
        const t = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), M.skin);
        t.position.set(0, 0.02, 0.14); t.castShadow = true; tg.add(t);
      }
      this.P.tail = tg;
    } else {
      this.P.tail = null;
    }

    /* ---------------- 悬浮滑板 ---------------- */
    const board = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x27c4ff, roughness: 0.28, metalness: 0.55,
      emissive: 0x0b6f9c, emissiveIntensity: 1.1
    });
    const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.72, 4, 10), bMat);
    deck.rotation.x = Math.PI / 2; deck.scale.set(1.65, 1, 1);
    deck.position.y = 0.06; deck.castShadow = true; board.add(deck);
    const glowB = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.02, 1.16),
      new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.5 }));
    glowB.position.y = -0.005; board.add(glowB);
    board.position.y = 0.02;
    board.visible = false;
    root.add(board);
    this.board = board;
    this.boardGlow = glowB;

    /* ---------------- 喷气背包（背挂式喷气单元） ---------------- */
    const jp = new THREE.Group();
    const mBody  = new THREE.MeshStandardMaterial({ color: 0xe2e9f2, roughness: 0.30, metalness: 0.72 });
    const mDark  = new THREE.MeshStandardMaterial({ color: 0x2c333d, roughness: 0.48, metalness: 0.62 });
    const mCyan  = new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x2ad4ff, emissiveIntensity: 1.7, roughness: 0.25, metalness: 0.4 });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.085), mDark);
    plate.position.set(0, 1.235, 0.318); plate.castShadow = true; jp.add(plate);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.085, 16), mBody);
    capTop.rotation.z = Math.PI / 2; capTop.position.set(0, 1.452, 0.318); jp.add(capTop);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mCyan);
    core.position.set(0, 1.30, 0.352); jp.add(core);
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (typeof TEX !== 'undefined' && TEX.glow) ? TEX.glow : null,
      color: 0x8ff2ff, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coreGlow.scale.setScalar(0.42);
    coreGlow.position.set(0, 1.30, 0.40);
    jp.add(coreGlow);
    this.coreGlow = coreGlow;

    this.flame = [];
    [-1, 1].forEach(sgn => {
      const x = sgn * 0.125;
      const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.077, 0.17, 4, 12), mBody);
      pod.position.set(x, 1.245, 0.372); pod.castShadow = true; jp.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.080, 0.011, 6, 20), mCyan);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 1.315, 0.372); jp.add(ring);
      const ring2 = ring.clone(); ring2.position.y = 1.185; jp.add(ring2);
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.082, 0.10, 12), mDark);
      noz.position.set(x, 1.075, 0.372); jp.add(noz);
      const nozIn = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.015, 12), mCyan);
      nozIn.position.set(x, 1.025, 0.372); jp.add(nozIn);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.15), mBody);
      fin.position.set(sgn * 0.196, 1.235, 0.345); jp.add(fin);

      const fOut = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.46, 9),
        new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false }));
      fOut.position.set(x, 0.80, 0.372); fOut.rotation.x = Math.PI; jp.add(fOut);
      this.flame.push(fOut);
      const fIn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.26, 8),
        new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.9,
          blending: THREE.AdditiveBlending, depthWrite: false }));
      fIn.position.set(x, 0.90, 0.372); fIn.rotation.x = Math.PI; jp.add(fIn);
      this.flame.push(fIn);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: (typeof TEX !== 'undefined' && TEX.glow) ? TEX.glow : null,
        color: 0xffc46a, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow.scale.setScalar(0.5);
      glow.position.set(x, 0.98, 0.372);
      jp.add(glow);
      this.flame.push(glow);
    });

    jp.visible = false;
    inner.add(jp);
    this.jetpack = jp;

    /* ---------------- 护盾：腰部能量环 ---------------- */
    const shieldG = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (typeof TEX !== 'undefined' && TEX.glow) ? TEX.glow : null,
      color: 0x6fd6ff, transparent: true, opacity: 0.30,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(1.55, 1.75, 1);
    halo.position.y = 1.0;
    shieldG.add(halo);
    this.halo = halo;

    const waist = new THREE.Mesh(
      new THREE.TorusGeometry(0.50, 0.026, 8, 48),
      new THREE.MeshBasicMaterial({
        color: 0xd9f9ff, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    waist.rotation.x = Math.PI / 2;
    waist.position.y = 1.02;
    shieldG.add(waist);
    this.waist = waist;

    const arcs = [];
    const arcCfg = [
      { r: 0.62, tube: 0.016, rx: 1.15, rz: 0.12, spd: 1.0, col: 0x9fe8ff, op: 0.60 },
      { r: 0.70, tube: 0.012, rx: -0.92, rz: -0.52, spd: -0.72, col: 0x7ad8ff, op: 0.46 }
    ];
    arcCfg.forEach((c) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(c.r, c.tube, 6, 52),
        new THREE.MeshBasicMaterial({
          color: c.col, transparent: true, opacity: c.op,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      m.position.y = 1.02;
      m.rotation.set(c.rx, 0, c.rz);
      m.userData.rz = c.rz;
      m.userData.spd = c.spd;
      m.userData.baseOp = c.op;
      shieldG.add(m);
      arcs.push(m);
    });
    this.arcs = arcs;

    const dots = [];
    const dotMat = new THREE.SpriteMaterial({
      map: (typeof TEX !== 'undefined' && TEX.glow) ? TEX.glow : null,
      color: 0xdaf9ff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Sprite(dotMat);
      d.scale.setScalar(0.14 + (i % 3) * 0.045);
      shieldG.add(d);
      dots.push(d);
    }
    this.dotMat = dotMat;
    this.dots = dots;

    shieldG.visible = false;
    root.add(shieldG);
    this.shieldG = shieldG;

    this.root = root;
    this.body = body;
    this.flip = flip;
    this.inner = inner;
    scene.add(root);

    /* ---- 挂载骨骼动画角色 + 可选海陆空坐骑 ---- */
    this.useModel = false;
    this.useMount = false;
    this.modelG = null;
    this.modelSpin = null;
    this.mountAnchor = null;
    this.riderAnchor = null;
    this.biomeAura = null;
    this.reinsG = null;
    const mKey = (typeof CHAR_DEFS !== 'undefined' && CHAR_DEFS[this.type]
      && !(CharModel.fail && CharModel.fail[this.type])) ? this.type : null;

    const buildBiomeAura = (mDef) => {
      if (!mDef || mDef.biome === 'none') return null;
      const ag = new THREE.Group();
      const col = mDef.auraCol || 0x00e5ff;
      if (mDef.biome === 'sea') {
        // 碧波浮浪光盘 + 双扩散水纹环（让海洋坐骑在铁道上破浪滑翔）
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(1.12, 32),
          new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.28,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.05;
        ag.add(disc);
        const r1 = new THREE.Mesh(
          new THREE.RingGeometry(0.68, 0.84, 36),
          new THREE.MeshBasicMaterial({
            color: 0xa5f3fc, transparent: true, opacity: 0.62,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        r1.rotation.x = -Math.PI / 2; r1.position.y = 0.06; r1.scale.set(0.95, 1.38, 1);
        ag.add(r1);
        const r2 = new THREE.Mesh(
          new THREE.RingGeometry(0.96, 1.07, 36),
          new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.36,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        r2.rotation.x = -Math.PI / 2; r2.position.y = 0.055; r2.scale.set(1.0, 1.48, 1);
        ag.add(r2);
        ag.userData = { biome: 'sea', r1, r2, disc };
      } else if (mDef.biome === 'air') {
        // 御空风环 / 烈焰光环（浮空飞行时位于坐骑正下方）
        const r1 = new THREE.Mesh(
          new THREE.RingGeometry(0.62, 0.78, 36),
          new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.50,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        r1.rotation.x = -Math.PI / 2; r1.position.y = 0.05;
        ag.add(r1);
        const r2 = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.024, 6, 36),
          new THREE.MeshBasicMaterial({
            color: mDef === MOUNTS.firedragon ? 0xffd166 : 0xbae6fd,
            transparent: true, opacity: 0.42,
            blending: THREE.AdditiveBlending, depthWrite: false
          })
        );
        r2.rotation.x = Math.PI / 2; r2.position.y = 0.06;
        ag.add(r2);
        ag.userData = { biome: 'air', r1, r2 };
      } else if (mDef.biome === 'land') {
        // 陆地疾驰蹄尘光圈
        const r1 = new THREE.Mesh(
          new THREE.RingGeometry(0.56, 0.70, 32),
          new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.24,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        r1.rotation.x = -Math.PI / 2; r1.position.y = 0.04; r1.scale.set(0.85, 1.35, 1);
        ag.add(r1);
        ag.userData = { biome: 'land', r1 };
      }
      return ag;
    };

    const buildReins = (mDef) => {
      if (!mDef || !mDef.hasReins) return null;
      const rg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: mDef.auraCol || 0xffd166, transparent: true, opacity: 0.78 });
      const sy = mDef.seatY * mDef.scale;
      const sz = -mDef.seatZ * mDef.scale;
      const ty = mDef.reinsY * mDef.scale;
      const tz = -mDef.reinsZ * mDef.scale;
      const tx = mDef.reinsX * mDef.scale;
      [-1, 1].forEach(side => {
        const p0 = new THREE.Vector3(side * 0.14, sy + 0.22, sz - 0.18);
        const pm = new THREE.Vector3(side * (0.14 + tx * 0.32), Math.min(sy, ty) + 0.08, (sz + tz) * 0.5);
        const p1 = new THREE.Vector3(side * tx, ty, tz);
        const curve = new THREE.QuadraticBezierCurve3(p0, pm, p1);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.014, 6, false), mat);
        rg.add(tube);
      });
      return rg;
    };

    const mountModel = (key) => {
      const g = CharModel.mount(key, body, S);
      if (!g) return false;
      // 空翻绕腰部旋转，避免以脚为轴翻成大风车
      const spin = new THREE.Group();
      spin.position.y = 0.95;

      const riderAnchor = new THREE.Group();
      riderAnchor.position.set(0, -0.95, 0);
      riderAnchor.add(g);

      const mountAnchor = new THREE.Group();
      mountAnchor.position.set(0, -0.95, 0);

      // 喷气背包随角色躯干同步俯仰倾斜
      const jpWrap = new THREE.Group();
      jpWrap.add(this.jetpack);
      riderAnchor.add(jpWrap);

      spin.add(mountAnchor);
      spin.add(riderAnchor);

      // 若选择了坐骑且模型已就绪，则装配到角色身下
      let hasMounted = false;
      if (MDEF && MDEF.biome !== 'none' && typeof MountModel !== 'undefined') {
        const mg = MountModel.mount(this.mountType, mountAnchor);
        if (mg) {
          mountAnchor.position.set(0, -0.95 + (MDEF.hoverY || 0), 0);
          const reins = buildReins(MDEF);
          if (reins) { mountAnchor.add(reins); this.reinsG = reins; }
          hasMounted = true;
        } else {
          MountModel.get(this.mountType);
        }
      }

      // 脚下海陆空专属光环放在 root 下，始终贴合赛道/地面
      const aura = buildBiomeAura(hasMounted ? MDEF : null);
      if (aura) { root.add(aura); this.biomeAura = aura; }

      body.add(spin);
      flip.visible = false;
      this.useModel = true;
      this.useMount = hasMounted;
      this.modelG = g;
      this.modelSpin = spin;
      this.mountAnchor = mountAnchor;
      this.riderAnchor = riderAnchor;
      this.modelBaseY = g.position.y;

      if (hasMounted) {
        this._syncRiderOnMount(0, 0, true);
      } else {
        root.updateWorldMatrix(true, true);
        const bb = new THREE.Box3().setFromObject(g);
        if (bb.min.y < -0.04) g.position.y += -bb.min.y;
      }
      return true;
    };

    if (mKey && typeof CharModel !== 'undefined') {
      try {
        if (!mountModel(mKey)) {
          const fb = Object.keys(CharModel.cache)[0];
          if (fb && fb !== mKey) mountModel(fb);
          CharModel.get(mKey);
        }
      } catch (e) {
        console.warn('[player] model mount failed, fallback:', e && e.message);
        this.useModel = false;
        this.useMount = false;
        this.modelG = null;
        this.modelSpin = null;
        flip.visible = true;
        if (this.jetpack && this.jetpack.parent !== inner) inner.add(this.jetpack);
      }
    }

    this.reset();
  },

  /* 骑乘核心同步：真实骨盆世界高度防穿模 + 海陆空自然交替摆臂/身体律动/转弯压弯 */
  _syncRiderOnMount(dt, speed, instant) {
    if (!this.useMount || !this.riderAnchor || !this.mountAnchor) return;
    const MDEF = MOUNTS[this.mountType];
    if (!MDEF || MDEF.biome === 'none') return;
    const mInst = MountModel.cur;
    const cInst = CharModel.cur;
    if (!mInst || !cInst) return;

    const S = SPECIES[this.type] || {};
    const t = performance.now() * 0.001;
    const inMenu = (typeof Game !== 'undefined' && Game.state !== 'running' && Game.state !== 'dying');

    // 浮空起伏（海陆空区分）
    const bob = MDEF.bobAmp ? Math.sin(t * MDEF.bobFreq) * MDEF.bobAmp : 0;
    const baseHover = MDEF.hoverY || 0;
    this.mountAnchor.position.y = -0.95 + baseHover + bob;

    // 采样坐骑实时脊椎弹跳（让骑士与战马/暴龙/鲨鱼/锦鲤/火龙/雪鸮同频呼吸起伏）
    let spineDy = 0, spineDx = 0;
    if (mInst.spineBone) {
      const spPos = mInst.spineBone.position;
      spineDy = (spPos.y - mInst.restSpineY) * mInst.scale * 0.82;
      if (MDEF.biome === 'sea') {
        spineDx = (spPos.x - mInst.restSpineX) * mInst.scale * 0.55;
      }
    }
    const owlFlyLift = MDEF.useFlyPose ? 0.06 : 0.0;
    const clearY = S.seatClear || 0.03;
    const seatWorldY = -0.95 + baseHover + bob + (MDEF.seatY * MDEF.scale) + clearY + spineDy + owlFlyLift;
    const seatWorldZ = -(MDEF.seatZ * MDEF.scale);

    // 关键修复：使用真实绑定姿态世界高度 hipsWorldY 精确对齐臀部与马鞍（修复魔女等矮体型角色严重下沉穿模！）
    const rs = MDEF.riderScale || 0.78;
    const hipsOffY = ((cInst.hipsY || 0.95) * cInst.k) + (cInst.base ? cInst.base.y : 0);
    this.riderAnchor.scale.setScalar(rs);
    this.riderAnchor.position.set(spineDx, seatWorldY - hipsOffY * rs, seatWorldZ);

    const b = cInst.bones;
    if (!b) return;
    const spdN = inMenu ? 0.22 : clamp((speed - 11) / 18, 0.15, 1.0);
    const turn = clamp(this.tiltZ || 0, -0.35, 0.35);

    // 海陆空差异化动态频率
    const gaitFreq = inMenu ? 3.2 : (
      MDEF.biome === 'air' ? clamp(speed * 0.44, 6.2, 9.8) :
      MDEF.biome === 'sea' ? clamp(speed * 0.36, 4.8, 7.6) :
      clamp(speed * 0.58, 7.6, 11.4)
    );
    const p1 = Math.sin(t * gaitFreq);
    const p2 = Math.sin(t * gaitFreq + Math.PI);
    const pc = Math.cos(t * gaitFreq);

    // 双腿跨骑夹紧坐骑外侧 + 微微随节奏呼吸夹紧（消除僵硬与穿模）
    const legPulse = p1 * (inMenu ? 0.025 : 0.05);
    if (b.LeftUpLeg) {
      b.LeftUpLeg.rotation.order = 'XYZ';
      b.LeftUpLeg.rotation.set(MDEF.thighPitch + legPulse * 0.6, 0, MDEF.thighSplay + Math.abs(legPulse) * 0.4);
    }
    if (b.RightUpLeg) {
      b.RightUpLeg.rotation.order = 'XYZ';
      b.RightUpLeg.rotation.set(MDEF.thighPitch - legPulse * 0.6, 0, -MDEF.thighSplay - Math.abs(legPulse) * 0.4);
    }
    if (b.LeftLeg) b.LeftLeg.rotation.set(MDEF.kneeBend + legPulse * 0.8, 0, 0);
    if (b.RightLeg) b.RightLeg.rotation.set(MDEF.kneeBend - legPulse * 0.8, 0, 0);
    if (b.LeftFoot) b.LeftFoot.rotation.set(-0.22 + legPulse, 0, 0);
    if (b.RightFoot) b.RightFoot.rotation.set(-0.22 - legPulse, 0, 0);

    // 自然动态摆臂！（告别死板僵直：交替摆臂 + 手肘曲伸 + 腾空举手 + 转弯张臂平衡）
    if (this.flying || !this.onGround) {
      // 腾空跳跃 / 喷气飞行：双臂随气流欢快上扬外展并轻柔波动
      const airWave = Math.sin(t * 9.5) * 0.16;
      if (b.LeftArm) {
        b.LeftArm.rotation.order = 'YXZ';
        b.LeftArm.rotation.set(0, -0.58 + airWave * 0.6, 0.34 + airWave);
      }
      if (b.RightArm) {
        b.RightArm.rotation.order = 'YXZ';
        b.RightArm.rotation.set(0, 0.58 - airWave * 0.6, -0.34 - airWave);
      }
      if (b.LeftForeArm) { b.LeftForeArm.rotation.order = 'YXZ'; b.LeftForeArm.rotation.set(0, -0.35, 0.25); }
      if (b.RightForeArm) { b.RightForeArm.rotation.order = 'YXZ'; b.RightForeArm.rotation.set(0, 0.35, -0.25); }
    } else if (MDEF.biome === 'sea') {
      // 海洋坐骑（鲨鱼/锦鲤）：双臂张开如冲浪般左右波浪交替摆动平衡！
      const yawAmp = inMenu ? 0.24 : (0.36 + spdN * 0.20);
      const liftAmp = inMenu ? 0.16 : (0.24 + spdN * 0.14);
      if (b.LeftArm) {
        b.LeftArm.rotation.order = 'YXZ';
        b.LeftArm.rotation.set(0, -0.68 + p1 * yawAmp, -0.44 + pc * liftAmp + turn * 0.6);
      }
      if (b.RightArm) {
        b.RightArm.rotation.order = 'YXZ';
        b.RightArm.rotation.set(0, 0.68 + p2 * yawAmp, 0.44 + pc * liftAmp + turn * 0.6);
      }
      if (b.LeftForeArm) { b.LeftForeArm.rotation.order = 'YXZ'; b.LeftForeArm.rotation.set(0, -0.42 - p1 * 0.18, 0.22 + pc * 0.14); }
      if (b.RightForeArm) { b.RightForeArm.rotation.order = 'YXZ'; b.RightForeArm.rotation.set(0, 0.42 - p2 * 0.18, -0.22 - pc * 0.14); }
    } else if (MDEF.biome === 'air') {
      // 空中坐骑（火龙/雪鸮）：随翼拍节奏大开大合驭风舒展摆臂！
      const wingArm = Math.sin(t * gaitFreq - 0.35);
      const yawAmp = inMenu ? 0.26 : 0.42;
      if (b.LeftArm) {
        b.LeftArm.rotation.order = 'YXZ';
        b.LeftArm.rotation.set(0, -0.78 + p1 * yawAmp * 0.65, -0.30 + wingArm * 0.36 + turn * 0.55);
      }
      if (b.RightArm) {
        b.RightArm.rotation.order = 'YXZ';
        b.RightArm.rotation.set(0, 0.78 + p2 * yawAmp * 0.65, 0.30 - wingArm * 0.36 + turn * 0.55);
      }
      if (b.LeftForeArm) { b.LeftForeArm.rotation.order = 'YXZ'; b.LeftForeArm.rotation.set(0, -0.36 - wingArm * 0.16, 0.28 + wingArm * 0.15); }
      if (b.RightForeArm) { b.RightForeArm.rotation.order = 'YXZ'; b.RightForeArm.rotation.set(0, 0.36 + wingArm * 0.16, -0.28 - wingArm * 0.15); }
    } else {
      // 陆地坐骑（战马/暴龙）：经典活力骑手前后交替大摆臂 + 弯肘蓄力！
      const swingY = inMenu ? 0.34 : (0.48 + spdN * 0.24);
      const swingZ = inMenu ? 0.22 : (0.28 + spdN * 0.16);
      if (b.LeftArm) {
        b.LeftArm.rotation.order = 'YXZ';
        b.LeftArm.rotation.set(0, -0.82 + p1 * swingY, -0.58 + pc * swingZ + turn * 0.55);
      }
      if (b.RightArm) {
        b.RightArm.rotation.order = 'YXZ';
        b.RightArm.rotation.set(0, 0.82 + p2 * swingY, 0.58 - pc * swingZ + turn * 0.55);
      }
      if (b.LeftForeArm) {
        b.LeftForeArm.rotation.order = 'YXZ';
        b.LeftForeArm.rotation.set(0, -0.52 - Math.max(0, p1) * 0.28, 0.32 + pc * 0.18);
      }
      if (b.RightForeArm) {
        b.RightForeArm.rotation.order = 'YXZ';
        b.RightForeArm.rotation.set(0, 0.52 + Math.max(0, p2) * 0.28, -0.32 + pc * 0.18);
      }
    }

    // 躯干律动 + 转弯压弯 + 头部自然跟随视线
    const leanFwd = this.sliding ? 0.58 : (this.flying ? 0.26 : (0.10 + spdN * 0.18 + Math.abs(pc) * 0.05));
    const twistY = p1 * (inMenu ? 0.06 : 0.12);
    const leanZ = p1 * (inMenu ? 0.03 : 0.05) + turn * 0.45;
    if (b.Spine) {
      b.Spine.rotation.order = 'YXZ';
      b.Spine.rotation.set(leanFwd, twistY, leanZ);
    }
    if (b.Head) {
      b.Head.rotation.order = 'YXZ';
      b.Head.rotation.set(-leanFwd * 0.45 + pc * 0.04, -twistY * 0.5 - turn * 0.8, -leanZ * 0.4);
    }
    if (b.Hips) {
      b.Hips.rotation.set(0, 0, 0);
    }
  },

  /* 换角色 / 换坐骑：重建外观 */
  setType(type, force, mountType) {
    const nextMount = (mountType !== undefined && MOUNTS[mountType]) ? mountType : this.mountType;
    if (this.type === type && this.mountType === nextMount && this.root && !force) return;
    if (this.root) {
      scene.remove(this.root);
      this.root.traverse(o => {
        if (o.userData && o.userData.shared) return;
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
          else o.material.dispose();
        }
      });
    }
    this.P = {};
    this.build(type, nextMount);
  },

  setMount(mountType) {
    const key = (mountType && MOUNTS[mountType]) ? mountType : 'none';
    if (this.mountType === key && this.root) return;
    this.setType(this.type, true, key);
  },

  rebuild() {
    if (typeof Game !== 'undefined' && Game.state === 'running') return;
    this.setType(this.type, true, this.mountType);
  },

  reset() {
    this.lane = 1; this.x = 0; this.y = 0; this.vy = 0;
    this.onGround = true; this.sliding = false; this.slideT = 0;
    this.groundY = 0; this.phase = 0; this.alive = true;
    this.jumps = 2; this.flipT = 0; this.squash = 0; this.flying = false;
    this.fellFromRoof = false; this.landImpact = 0;
    if (this.shieldG) this.shieldG.visible = false;
    this.root.position.set(0, 0, 0);
    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.flip.rotation.x = 0;
    this.root.rotation.z = 0;
    this.root.visible = true;
    this.board.visible = false;
    this.onBoard = false;
    this.boardLift = 0;
    this.jetpack.visible = false;
    if (this.modelSpin) {
      this.modelSpin.rotation.set(0, 0, 0);
      this.modelSpin.position.y = 0.95;
    }
    if (this.useModel && typeof CharModel !== 'undefined') {
      CharModel.setState(this.useMount ? 'idle' : 'idle', 0.01);
    }
    if (this.useMount && typeof MountModel !== 'undefined') {
      MountModel.setState('walk', 0.01);
    }
  },

  moveLane(dir) {
    const n = clamp(this.lane + dir, 0, 2);
    if (n === this.lane) return false;
    this.lane = n;
    return true;
  },

  /* 跳跃：地面起跳，空中还能再跳一次（二段跳带前空翻） */
  jump() {
    if (this.jumps <= 0) return false;
    const second = !this.onGround;
    this.jumps--;
    this.vy = CFG.jumpV * (Game.sneakers > 0 ? 1.18 : 1) * (second ? 0.80 : 1);
    this.onGround = false;
    this.sliding = false;
    this.slideT = 0;
    if (second) {
      this.flipT = this.flipDur;
      return 'flip';
    }
    this.squash = 0;
    return 'jump';
  },

  slide() {
    if (this.sliding) return false;
    if (!this.onGround) { this.vy = Math.min(this.vy, -17); return true; }
    this.sliding = true;
    this.slideT = CFG.slideTime;
    return true;
  },

  get topY() { return this.y + (this.sliding ? this.heightSlide : this.heightRun); },

  /* 悬浮滑板：显示/收起（角色整体抬高一点，脚正好踩在板上） */
  setBoard(on) {
    on = !!on;
    if (this.onBoard === on) return;
    this.onBoard = on;
    this.boardLift = on ? 0.2 : 0;
    if (this.board) this.board.visible = on;
  },

  /* 板子悬浮抖动 + 侧倾 + 底部光带呼吸 */
  updateBoardHover(dt) {
    const b = this.board;
    if (!b || !this.onBoard) return;
    const t = performance.now() * 0.001;
    const bob = Math.sin(t * 3.2) * 0.035;
    b.position.y = -0.03 + bob;
    // 身体跟着板子一起浮沉，脚始终踩在板面上
    this.boardLift = 0.2 + bob;
    b.rotation.z = damp(b.rotation.z, this.tiltZ * 0.85, 12, dt);
    b.rotation.x = -0.04 + Math.sin(t * 2.2) * 0.018;
    if (this.boardGlow) {
      this.boardGlow.material.opacity = 0.32 + 0.26 * (0.5 + 0.5 * Math.sin(t * 5));
      this.boardGlow.scale.x = 1 + Math.sin(t * 4) * 0.06;
    }
  },

  update(dt, speed) {
    // 横向变道
    const tx = CFG.laneX[this.lane];
    this.x = damp(this.x, tx, 15, dt);
    this.root.position.x = this.x;

    const dx = tx - this.x;
    this.tiltZ = damp(this.tiltZ, clamp(-dx * 0.30, -0.32, 0.32), 12, dt);
    this.root.rotation.z = this.tiltZ;

    if (this.sliding) {
      this.slideT -= dt;
      if (this.slideT <= 0) this.sliding = false;
    }

    // 纵向（空/海坐骑拥有更轻盈柔和的滞空滑翔手感）
    const mDef = this.useMount ? (MOUNTS[this.mountType] || MOUNTS.none) : MOUNTS.none;
    if (!this.onGround) {
      this.vy -= CFG.gravity * (mDef.gravMul || 1.0) * dt;
      this.y += this.vy * dt;
      if (this.y <= this.groundY) {
        const impact = -this.vy;
        this.y = this.groundY;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 2;
        this.flipT = 0;
        this.flip.rotation.x = 0;
        if (impact > 9) { this.squash = 0.20; Sound.land(); }
        if (this.fellFromRoof) { this.landImpact = impact; this.fellFromRoof = false; }
      }
    } else {
      this.y = damp(this.y, this.groundY, 24, dt);
    }
    if (this.onGround && this.y > this.groundY + 0.25) {
      this.onGround = false; this.vy = 0;
      if (this.y > 0.9) this.fellFromRoof = true;   // 从车顶走下来，不是起跳
    }
    this.root.position.y = this.y;

    // 空翻
    if (this.flipT > 0) {
      this.flipT -= dt;
      const k = 1 - Math.max(0, this.flipT) / this.flipDur;
      this.flip.rotation.x = -TAU * (k < 1 ? k : 1);
      if (this.flipT <= 0) this.flip.rotation.x = 0;
    }

    // 落地压扁回弹
    if (this.squash > 0) {
      this.squash = Math.max(0, this.squash - dt);
      const s = this.squash / 0.20;
      this.body.scale.set(1 + 0.10 * s, 1 - 0.15 * s, 1 + 0.06 * s);
    } else if (Math.abs(this.body.scale.y - 1) > 0.002) {
      this.body.scale.y = damp(this.body.scale.y, 1, 14, dt);
      this.body.scale.x = damp(this.body.scale.x, 1, 14, dt);
      this.body.scale.z = damp(this.body.scale.z, 1, 14, dt);
    }

    const spdN = clamp(speed / 18, 0.7, 2.0);
    if (this.onGround && !this.sliding) this.phase += dt * 13 * spdN;
    this.animate(dt, speed);

    // 眨眼
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = 0.09; this.blinkT = rand(2.2, 5.0); }
    if (this.blink > 0) {
      this.blink -= dt;
      const k = this.blink > 0 ? 0.15 : 1;
      if (this.P.eyes) this.P.eyes.forEach(e => e.scale.y = 1.05 * k);
    } else if (this.P.eyes) {
      this.P.eyes.forEach(e => e.scale.y = damp(e.scale.y, 1.05, 20, dt));
    }

    this.updateBoardHover(dt);

    if (this.jetpack.visible) {
      const t = performance.now() * 0.02;
      this.flame.forEach((f, i) => {
        f.scale.y = 0.8 + Math.sin(t + i * 2) * 0.28;
        f.scale.x = 0.9 + Math.cos(t * 1.3 + i) * 0.15;
        f.material.opacity = 0.55 + Math.random() * 0.4;
      });
    }
  },

  /* 喷气背包飞行：仍然可以换道、有飞行姿态 */
  updateAir(dt, speed) {
    const tx = CFG.laneX[this.lane];
    this.x = damp(this.x, tx, 15, dt);
    this.root.position.x = this.x;
    const dx = tx - this.x;
    this.tiltZ = damp(this.tiltZ, clamp(-dx * 0.32, -0.34, 0.34), 12, dt);
    this.root.rotation.z = this.tiltZ;
    this.root.position.y = this.y;
    this.sliding = false;
    this.onGround = false;
    this.phase += dt * 6;
    this.animate(dt, speed);
    this.updateBoardHover(dt);
    if (this.jetpack.visible) {
      const t = performance.now() * 0.02;
      this.flame.forEach((f, i) => {
        f.scale.y = 0.85 + Math.sin(t + i * 2) * 0.3;
        f.scale.x = 0.9 + Math.cos(t * 1.3 + i) * 0.16;
        f.material.opacity = 0.55 + Math.random() * 0.4;
      });
    }
  },

  /* 护盾视觉：腰部亮环 + 两道旋转光环 + 中心辉光 */
  updateShieldVisual(dt, tLeft) {
    const G = this.shieldG;
    if (!G) return;
    const on = tLeft > 0;
    G.visible = on;
    if (!on) return;

    const t = performance.now() * 0.001;
    const blink = tLeft < 1.2 ? (Math.sin(t * 26) > 0 ? 1 : 0.12) : 1;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);

    // 中心辉光
    this.halo.material.opacity = (0.20 + pulse * 0.16) * blink;
    this.halo.scale.set(1.5 + pulse * 0.12, 1.7 + pulse * 0.14, 1);

    // 主环
    this.waist.position.y = 1.02 + Math.sin(t * 2.2) * 0.035;
    this.waist.rotation.z = Math.sin(t * 0.9) * 0.08;
    this.waist.scale.setScalar(0.98 + pulse * 0.06);
    this.waist.material.opacity = (0.70 + pulse * 0.30) * blink;

    // 两道光环
    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      a.rotation.y += dt * a.userData.spd;
      a.rotation.z = a.userData.rz + Math.sin(t * 1.2 + i * 2) * 0.22;
      a.position.y = 1.02 + Math.sin(t * 1.8 + i * 1.4) * 0.12;
      a.scale.setScalar(0.97 + pulse * 0.07);
      a.material.opacity = (a.userData.baseOp * (0.72 + pulse * 0.42)) * blink;
    }

    // 光点
    for (let i = 0; i < this.dots.length; i++) {
      const p = this.dots[i];
      const ang = t * (1.0 + i * 0.13) + i * 0.79;
      const r = 0.55 + Math.sin(t * 1.7 + i) * 0.09;
      p.position.set(
        Math.cos(ang) * r,
        1.02 + Math.sin(t * 2.1 + i * 1.1) * 0.28,
        Math.sin(ang) * r
      );
      p.material.opacity = (0.55 + pulse * 0.40) * blink;
    }
  },

  /* 模型模式：支持独立步行 + 海陆空坐骑协同动画（脊椎同步、龙翼扇动、雪鸮平飞、水波光环） */
  animateModel(dt, speed) {
    const inMenu = (typeof Game !== 'undefined' && Game.state !== 'running' && Game.state !== 'dying');
    const t = performance.now() * 0.001;

    if (this.useMount && typeof MountModel !== 'undefined') {
      // 骑士保持待机呼吸，四肢随后由 _syncRiderOnMount 锁定为跨骑/握缰姿态
      CharModel.setState('idle');
      CharModel.setSpeed(0.65);
      CharModel.update(dt);

      let mSt = 'run';
      let mSpd = clamp(speed / 13.5, 0.95, 1.85);
      if (!this.alive) { mSt = 'idle'; mSpd = 0.2; }
      else if (inMenu) { mSt = 'walk'; mSpd = 1.15; }
      else if (this.flying) { mSt = 'run'; mSpd = 1.25; }
      else if (!this.onGround) { mSt = 'run'; mSpd = 0.72; }
      else if (this.sliding) { mSt = 'run'; mSpd = 0.45; }

      MountModel.setState(mSt);
      MountModel.setSpeed(mSpd);
      MountModel.update(dt, t, inMenu, speed);

      this._syncRiderOnMount(dt, speed, false);

      // 坐骑光环动态呼吸与波纹扩散
      if (this.biomeAura) {
        const u = this.biomeAura.userData;
        this.biomeAura.position.y = (this.groundY || 0) - this.y;
        if (u.biome === 'sea' && u.r1 && u.r2) {
          const p = (t * 0.9) % 1;
          const p2 = (t * 0.9 + 0.5) % 1;
          u.r1.scale.set(0.85 + p * 0.45, 1.2 + p * 0.55, 1);
          u.r1.material.opacity = (1 - p) * 0.62;
          u.r2.scale.set(0.85 + p2 * 0.45, 1.2 + p2 * 0.55, 1);
          u.r2.material.opacity = (1 - p2) * 0.50;
          if (u.disc) u.disc.material.opacity = 0.22 + 0.08 * Math.sin(t * 4);
        } else if (u.biome === 'air' && u.r1 && u.r2) {
          u.r1.scale.setScalar(0.95 + Math.sin(t * 3.8) * 0.10);
          u.r2.rotation.z = t * 1.4;
          u.r2.scale.setScalar(0.92 + Math.cos(t * 3.2) * 0.08);
        } else if (u.biome === 'land' && u.r1) {
          u.r1.material.opacity = inMenu ? 0.18 : 0.24 + 0.12 * Math.sin(t * 9);
        }
      }
    } else {
      let st = 'run';
      let animSpd = clamp(speed / 14.5, 0.95, 1.75);
      if (!this.alive) { st = 'dead'; animSpd = 0.25; }
      else if (this.flying) { st = 'fly'; animSpd = 0.9; }
      else if (!this.onGround) { st = 'air'; animSpd = 0.34; }
      else if (this.sliding) { st = 'slide'; animSpd = 0.18; }
      else if (this.onBoard) { st = 'board'; animSpd = 1.0; }
      else if (inMenu) { st = 'walk'; animSpd = 1.18; }

      CharModel.setState(st);
      CharModel.setSpeed(animSpd);
      CharModel.update(dt);
    }

    const spin = this.modelSpin;
    if (spin) {
      let targetRx = inMenu ? -0.02 : (this.useMount ? -0.04 : -0.08);
      let targetRy = 0;
      let targetY = 0.95;

      if (!this.alive) {
        targetRx = 1.38;
        targetY = 0.32;
      } else if (this.flipT > 0) {
        const k = 1 - Math.max(0, this.flipT) / this.flipDur;
        spin.rotation.x = -TAU * Math.min(1, k);
      } else if (this.flying) {
        targetRx = -0.34;
      } else if (!this.onGround) {
        targetRx = this.vy > 0 ? -0.16 : 0.07;
      } else if (this.sliding) {
        targetRx = this.useMount ? 0.56 : 1.08;
        targetY = this.useMount ? 0.68 : 0.54;
        spin.scale.y = damp(spin.scale.y, this.useMount ? 0.56 : 1.0, 16, dt);
      } else if (this.onBoard && !this.useMount) {
        targetRx = -0.05;
        targetRy = 0.36;
      }

      if (!this.sliding && Math.abs(spin.scale.y - 1.0) > 0.002) {
        spin.scale.y = damp(spin.scale.y, 1.0, 16, dt);
      }
      if (this.flipT <= 0) {
        spin.rotation.x = damp(spin.rotation.x, targetRx, 14, dt);
      }
      spin.rotation.y = damp(spin.rotation.y, targetRy, 12, dt);
      spin.position.y = damp(spin.position.y, targetY, 16, dt);
    }

    this.body.rotation.x = damp(this.body.rotation.x, 0, 14, dt);
    this.body.position.y = damp(this.body.position.y, this.boardLift, 16, dt);
  },

  animate(dt, speed) {
    if (this.useModel) { this.animateModel(dt, speed); return; }
    const P = this.P;
    const p = this.phase;
    const s = Math.sin(p), s2 = Math.sin(p + Math.PI);
    const k = 17, kk = 20;

    let thighL, kneeL, thighR, kneeR, armL, armR, elbL, elbR, bodyRotX, bodyY, headX, headZ, armZ;

    if (this.flying) {
      const t = performance.now() * 0.005;
      bodyRotX = -0.30; bodyY = 0.02 + Math.sin(t) * 0.035;
      thighL = -0.30 + Math.sin(t) * 0.05; kneeL = -0.62;
      thighR = -0.12 - Math.sin(t) * 0.05; kneeR = -0.42;
      armL = -0.42; armR = -0.42; elbL = -0.65; elbR = -0.65;
      headX = 0.10; headZ = Math.sin(t * 0.6) * 0.04; armZ = -0.55;
    } else if (!this.onGround) {
      const rising = this.vy > 0;
      if (this.flipT > 0) {
        bodyRotX = -0.20; bodyY = 0;
        thighL = 1.45; kneeL = -2.10;
        thighR = 1.30; kneeR = -2.00;
        armL = -0.90; armR = -0.90; elbL = -2.00; elbR = -2.00;
        headX = 0.25; headZ = 0; armZ = -0.25;
      } else if (rising) {
        bodyRotX = -0.22; bodyY = 0.02;
        thighL = 0.95; kneeL = -1.15;
        thighR = -0.35; kneeR = -0.55;
        armL = -2.35; armR = -2.10; elbL = -0.55; elbR = -0.40;
        headX = 0.10; headZ = -0.04; armZ = -0.35;
      } else {
        bodyRotX = -0.08; bodyY = 0;
        thighL = 0.42; kneeL = -0.75;
        thighR = 0.10; kneeR = -0.45;
        armL = -1.75; armR = -1.55; elbL = -0.75; elbR = -0.65;
        headX = -0.06; headZ = 0.03; armZ = -0.30;
      }
    } else if (this.sliding) {
      bodyRotX = 1.20; bodyY = -0.50;
      thighL = 1.05; kneeL = -0.18;
      thighR = 0.72; kneeR = -1.55;
      armL = 0.95; armR = 0.62;
      elbL = -1.25; elbR = -0.95;
      headX = -0.62; headZ = 0; armZ = 0.35;
    } else if (this.onBoard) {
      // 站在悬浮滑板上：微屈膝、双臂张开保持平衡
      const tb = performance.now() * 0.004;
      bodyRotX = -0.06; bodyY = 0;
      thighL = 0.12; kneeL = -0.34;
      thighR = -0.06; kneeR = -0.28;
      armL = -0.34 + Math.sin(tb) * 0.06; armR = -0.34 - Math.sin(tb) * 0.06;
      elbL = -0.85; elbR = -0.85;
      headX = 0.02; headZ = Math.sin(tb * 0.7) * 0.05; armZ = -0.62;
    } else {
      bodyRotX = -0.17;
      bodyY = Math.abs(Math.sin(p)) * 0.062;
      thighL = s * 1.02;
      kneeL = -(0.28 + Math.max(0, -s) * 1.40);
      thighR = s2 * 1.02;
      kneeR = -(0.28 + Math.max(0, -s2) * 1.40);
      armL = -s * 0.92;
      armR = -s2 * 0.92;
      elbL = -1.30 - Math.max(0, s) * 0.45;
      elbR = -1.30 - Math.max(0, s2) * 0.45;
      headX = 0.04 + Math.sin(p * 2) * 0.02;
      headZ = -Math.sin(p) * 0.035;
      armZ = -0.13;
    }

    P.legL.root.rotation.x = damp(P.legL.root.rotation.x, thighL, k, dt);
    P.legR.root.rotation.x = damp(P.legR.root.rotation.x, thighR, k, dt);
    P.legL.knee.rotation.x = damp(P.legL.knee.rotation.x, kneeL, kk, dt);
    P.legR.knee.rotation.x = damp(P.legR.knee.rotation.x, kneeR, kk, dt);
    P.legL.ankle.rotation.x = damp(P.legL.ankle.rotation.x, tiltFor(kneeL), kk, dt);
    P.legR.ankle.rotation.x = damp(P.legR.ankle.rotation.x, tiltFor(kneeR), kk, dt);

    if (P.tail) {
      P.tail.rotation.z = Math.sin(p * 1.2) * 0.30;
      P.tail.rotation.x = Math.sin(p * 2.4) * 0.16;
    }

    P.armL.root.rotation.x = damp(P.armL.root.rotation.x, armL, k, dt);
    P.armR.root.rotation.x = damp(P.armR.root.rotation.x, armR, k, dt);
    P.armL.elbow.rotation.x = damp(P.armL.elbow.rotation.x, elbL, kk, dt);
    P.armR.elbow.rotation.x = damp(P.armR.elbow.rotation.x, elbR, kk, dt);
    P.armL.root.rotation.z = damp(P.armL.root.rotation.z, armZ, k, dt);
    P.armR.root.rotation.z = damp(P.armR.root.rotation.z, -armZ, k, dt);

    this.body.rotation.x = damp(this.body.rotation.x, bodyRotX, 15, dt);
    this.body.position.y = damp(this.body.position.y, bodyY + this.boardLift, 19, dt);

    if (P.head) {
      P.head.rotation.x = damp(P.head.rotation.x, headX, 9, dt);
      P.head.rotation.z = damp(P.head.rotation.z, headZ, 9, dt);
    }
  },

  die() {
    this.alive = false;
    this.flipT = 0;
    this.flip.rotation.x = 0;
    if (this.useModel && typeof CharModel !== 'undefined') CharModel.setState('dead', 0.08);
  }
};


/* ============================================================
   角色模型管理：每个角色一套独立骨骼模型
   - 机器人 RobotExpressive 内嵌在 HTML 里（离线兜底，CC0）
   - 其它模型从同目录 models/*.glb 按需加载（失败则回落到机器人）
   ============================================================ */
'use strict';

/* 每个角色的模型配置
   h    : 归一化后的身高（米）
   rotY : 模型原生朝向修正（除 Soldier 外都朝 +Z，需要转 180°）
   anims: 游戏状态 → 模型动作名（模型没这段动作就沿用上一个）
   tint : 是否按角色配色重染（只有内嵌机器人需要） */
const CHAR_DEFS = {
  astronaut: {
    src: 'models/astronaut.glb', h: 1.86, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  },
  samurai: {
    // 含背部指物战旗总高 2.12m，使武士头肩身高与宇航员一致
    src: 'models/samurai.glb', h: 2.12, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  },
  mariachi: {
    src: 'models/mariachi.glb', h: 1.88, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  },
  pirate: {
    src: 'models/pirate.glb', h: 2.02, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  },
  witch: {
    src: 'models/witch.glb', h: 1.72, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  },
  knight: {
    src: 'models/knight.glb', h: 1.90, rotY: Math.PI, tint: false,
    anims: { idle: 'Idle', walk: 'Walk', run: 'Run', air: 'Run', slide: 'Run', fly: 'Idle', board: 'Idle', dead: 'Idle' }
  }
};

const CharModel = {
  ready: false,
  err: '',
  cache: {},
  loading: {},
  waiters: {},
  fail: {},
  cur: null,
  _state: '',
  _speed: 1,

  /* ---------- 解压内嵌 Gzip+Base64 Polyfork GLB 资产（离线零延迟直出） ---------- */
  async _decodeGzB64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(stream).arrayBuffer();
  },

  boot(cb) {
    if (this.ready) { cb && cb(true); return; }
    if (typeof GLTFLoader === 'undefined') {
      this.err = 'no-loader'; cb && cb(false); return;
    }
    if (typeof POLYFORK_GLB_GZ === 'undefined' || typeof DecompressionStream === 'undefined') {
      this.preload(Object.keys(CHAR_DEFS));
      cb && cb(false);
      return;
    }
    const allKeys = Object.keys(CHAR_DEFS).filter(k => !!POLYFORK_GLB_GZ[k]);
    if (!allKeys.length) {
      this.preload(Object.keys(CHAR_DEFS));
      cb && cb(false);
      return;
    }
    // 优先解码当前选中的角色，再依次静默解码其余角色，确保首屏丝滑 0 卡顿
    const prio = (typeof Profile !== 'undefined' && Profile.data && Profile.data.char) || DEFAULT_CHAR;
    const keys = [prio, ...allKeys.filter(k => k !== prio)].filter(k => !!POLYFORK_GLB_GZ[k]);
    this.ready = true;
    const loadSeq = (idx) => {
      if (idx >= keys.length) { cb && cb(true); return; }
      const key = keys[idx];
      if (this.cache[key]) { loadSeq(idx + 1); return; }
      this._decodeGzB64(POLYFORK_GLB_GZ[key]).then(buf => {
        new GLTFLoader().parse(buf, '', (gltf) => {
          this._register(key, gltf);
          this._onLoaded(key);
          setTimeout(() => loadSeq(idx + 1), idx === 0 ? 12 : 40);
        }, (e) => {
          console.warn('[char] embedded parse fail:', key, e);
          this.get(key);
          setTimeout(() => loadSeq(idx + 1), 20);
        });
      }).catch(e => {
        console.warn('[char] gzip decode fail:', key, e);
        this.get(key);
        setTimeout(() => loadSeq(idx + 1), 20);
      });
    };
    loadSeq(0);
  },

  /* 取某个角色的模型；没缓存就返回 false 并优先从内嵌 Gzip 解压，避免不必要外网请求 */
  get(key, cb) {
    if (this.cache[key]) { cb && cb(this.cache[key]); return true; }
    const def = CHAR_DEFS[key];
    if (!def) { cb && cb(null); return false; }

    if (this.loading[key]) {
      if (cb) (this.waiters[key] = this.waiters[key] || []).push(cb);
      return false;
    }
    this.loading[key] = true;
    this.waiters[key] = cb ? [cb] : [];
    const done = (inst) => {
      const ws = this.waiters[key] || [];
      this.waiters[key] = [];
      ws.forEach(f => { try { f(inst); } catch (e) { console.warn('[char] cb', e); } });
    };

    if (typeof POLYFORK_GLB_GZ !== 'undefined' && POLYFORK_GLB_GZ[key] && typeof DecompressionStream !== 'undefined') {
      this._decodeGzB64(POLYFORK_GLB_GZ[key]).then(buf => {
        new GLTFLoader().parse(buf, '', (gltf) => {
          this._register(key, gltf);
          this.loading[key] = false;
          this._onLoaded(key);
          done(this.cache[key]);
        }, (e) => {
          this.loading[key] = false; this.fail[key] = true; done(null);
        });
      }).catch(() => {
        this.loading[key] = false; this.fail[key] = true; done(null);
      });
      return false;
    }

    const loader = new GLTFLoader();
    // 线上站点需要带上分享码参数才能取到文件，直接沿用当前页面的查询串
    const q = (typeof location !== 'undefined' && location.search) ? location.search : '';
    loader.load(def.src + q, (gltf) => {
      this._register(key, gltf);
      this.loading[key] = false;
      this._onLoaded(key);
      done(this.cache[key]);
    }, undefined, (e) => {
      this.loading[key] = false;
      this.fail[key] = true;               // 记下来，后续直接用该角色的手工造型
      this.err = (e && e.message) || String(e);
      console.warn('[char] load fail', def.src, this.err);
      done(null);
      // 如果正停在这个角色上，重建一次让手工造型立刻顶上
      try {
        if (typeof Player !== 'undefined' && Player.root && Player.type === key) Player.rebuild();
      } catch (err) { /* ignore */ }
    });
    return false;
  },

  /* 某个角色模型加载完成后：如果正停在这个角色上，重建外观 */
  _onLoaded(key) {
    try {
      if (typeof Player !== 'undefined' && Player.root && Player.type === key) Player.rebuild();
      if (typeof Game !== 'undefined' && Game.state === 'home' && typeof ui !== 'undefined' && ui.refreshHome) {
        ui.refreshHome();
      }
    } catch (e) { console.warn('[char] after-load hook:', e && e.message); }
  },

  /* 后台并行预加载，避免切换角色时才现下 */
  preload(list) {
    list.forEach(k => {
      if (!CHAR_DEFS[k] || CHAR_DEFS[k].src === 'embedded') return;
      this.get(k);
    });
  },

  /* 量模型的真实尺寸。
     坑：蒙皮网格的 bindMatrix 可能带着补偿缩放（Xbot 就是 0.01），
     Box3.setFromObject 只看 bind pose 顶点，会把真实渲染尺寸算小 100 倍，
     导致归一化系数被放大 100 倍、整只模型糊在镜头上。这里用骨骼变换后的顶点采样来量。 */
  _measure(scene) {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let skinned = 0, plain = 0;
    scene.traverse(o => {
      if (!(o.isMesh || o.isSkinnedMesh)) return;
      const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
      if (!pos) return;
      const boneFn = o.isSkinnedMesh && (o.applyBoneTransform || o.boneTransform);
      if (boneFn) {
        skinned++;
        const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i);
          boneFn.call(o, i, v);
          v.applyMatrix4(o.matrixWorld);
          box.expandByPoint(v);
        }
      } else {
        plain++;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    return { box, skinned, plain };
  },

  _register(key, gltf) {
    const def = CHAR_DEFS[key];
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);

    let box = this._measure(scene).box;
    if (box.isEmpty()) box = new THREE.Box3().setFromObject(scene);
    const h = Math.max(0.001, box.max.y - box.min.y);
    const k = def.h / h;
    const base = {
      x: -((box.min.x + box.max.x) / 2) * k,
      y: -box.min.y * k,
      z: -((box.min.z + box.max.z) / 2) * k
    };

    const bones = {};
    scene.traverse(o => {
      o.userData.shared = true;
      if (o.name && !bones[o.name]) bones[o.name] = o;
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => {
            if ('roughness' in m) m.roughness = 0.64;
            if ('metalness' in m) m.metalness = 0.05;
            if ('envMapIntensity' in m) m.envMapIntensity = 0.70;
          });
        }
      }
    });

    // 关键修复：通过矩阵世界坐标计算真实绑定姿态 Hips 高度（witch 为 0.540，knight 为 1.000，非硬编码 0.95）
    let hipsY = 0.95;
    if (bones.Hips) {
      scene.updateMatrixWorld(true);
      const hv = new THREE.Vector3();
      const sv = new THREE.Vector3();
      bones.Hips.getWorldPosition(hv);
      scene.getWorldPosition(sv);
      const diff = hv.y - sv.y;
      if (diff > 0.25 && diff < 2.5) hipsY = diff;
    }
    const inst = {
      key, def, scene, base, k, bones, hipsY,
      mixer: new THREE.AnimationMixer(scene),
      actions: {},
      clips: {}
    };
    (gltf.animations || []).forEach(c => {
      inst.clips[c.name] = c;
      inst.actions[c.name] = inst.mixer.clipAction(c);
    });

    /* 标准位姿：按配置缩放、脚底贴地、x/z 居中、朝向修正 */
    scene.scale.setScalar(k);
    scene.position.set(base.x, base.y, base.z);
    scene.rotation.set(0, def.rotY, 0);

    this.cache[key] = inst;
    return inst;
  },

  /* ---------- 挂载 ---------- */
  mount(key, parent, S) {
    const inst = this.cache[key];
    if (!inst) return null;
    this.resetTransform(inst);
    if (inst.scene.parent !== parent) parent.add(inst.scene);
    if (inst.def.tint) this.tint(inst, S);
    this.cur = inst;
    this._state = '';
    return inst.scene;
  },

  resetTransform(inst) {
    inst = inst || this.cur;
    if (!inst) return;
    inst.scene.scale.setScalar(inst.k);
    inst.scene.position.set(inst.base.x, inst.base.y, inst.base.z);
    inst.scene.rotation.set(0, inst.def.rotY, 0);
  },

  /* 按角色配色重染（只对内嵌机器人用：Main=衣服，Grey=皮肤） */
  tint(inst, S) {
    inst.scene.traverse(o => {
      if (!(o.isMesh || o.isSkinnedMesh) || !o.material) return;
      const arr = Array.isArray(o.material) ? o.material : [o.material];
      const out = arr.map(m => {
        const c = m.clone();
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('main') >= 0) c.color.setHex(S.top);
        else if (n.indexOf('grey') >= 0 || n.indexOf('gray') >= 0) c.color.setHex(S.skin);
        else if (n.indexOf('black') >= 0) c.color.setHex(0x232830);
        return c;
      });
      o.material = out.length === 1 ? out[0] : out;
    });
  },

  /* ---------- 动作 ---------- */
  hasAnim(name) {
    const d = this.cur && this.cur.def;
    return !!(d && d.anims && d.anims[name] && this.cur.actions[d.anims[name]]);
  },

  setState(name, fade) {
    const inst = this.cur;
    if (!inst) return;
    if (this._state === name) return;
    const clipName = inst.def.anims && inst.def.anims[name];
    const next = clipName ? inst.actions[clipName] : null;
    if (!next) { this._state = name; return; }   // 该模型没这段动作，保持当前姿势

    const f = fade === undefined ? 0.16 : fade;
    const prevName = inst.def.anims[this._state];
    const prev = prevName ? inst.actions[prevName] : null;

    next.reset();
    if (name === 'dead') {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = false;
    }
    next.timeScale = this._speed;
    next.fadeIn(f).play();
    if (prev && prev !== next) prev.fadeOut(f);
    this._state = name;
  },

  setSpeed(v) {
    this._speed = v;
    const inst = this.cur;
    if (!inst) return;
    const n = inst.def.anims && inst.def.anims[this._state || 'run'];
    const a = n ? inst.actions[n] : null;
    if (a) a.timeScale = v;
  },

  update(dt) {
    if (this.cur) this.cur.mixer.update(dt);
  },

  /* 模型自带死亡动作吗（没有就用整体后仰代替） */
  hasDeath() {
    return this.hasAnim('dead');
  }
};

/* ============================================================
   海陆空动物坐骑模型管理（内置 Gzip+GLB 离线极速直载 + 程序化龙翼扇动 + 脊椎起伏采样）
   ============================================================ */
const MountModel = {
  ready: false,
  cache: {},
  loading: {},
  fail: {},
  cur: null,
  _state: '',
  _speed: 1,

  boot(cb) {
    if (this.ready) { cb && cb(true); return; }
    if (typeof GLTFLoader === 'undefined') { cb && cb(false); return; }
    const allKeys = Object.keys(MOUNTS).filter(k => MOUNTS[k].biome !== 'none');
    const prio = (typeof Profile !== 'undefined' && Profile.data && Profile.data.mount) || DEFAULT_MOUNT;
    const keys = [prio, ...allKeys.filter(k => k !== prio)].filter(k => MOUNTS[k] && MOUNTS[k].biome !== 'none');
    this.ready = true;
    const loadSeq = (idx) => {
      if (idx >= keys.length) { cb && cb(true); return; }
      const k = keys[idx];
      if (this.cache[k]) { loadSeq(idx + 1); return; }
      this.get(k, () => setTimeout(() => loadSeq(idx + 1), idx === 0 ? 15 : 55));
    };
    loadSeq(0);
  },

  get(key, cb) {
    const def = MOUNTS[key];
    if (!def || def.biome === 'none') { cb && cb(null); return false; }
    if (this.cache[key]) { cb && cb(this.cache[key]); return true; }
    if (this.loading[key]) return false;
    this.loading[key] = true;

    const finish = (inst) => {
      this.loading[key] = false;
      if (inst) {
        try {
          if (typeof Player !== 'undefined' && Player.root && Player.mountType === key) Player.rebuild();
          if (typeof Game !== 'undefined' && Game.state === 'home' && typeof ui !== 'undefined' && ui.refreshHome) ui.refreshHome();
        } catch (e) {}
      }
      cb && cb(inst);
    };

    if (typeof POLYFORK_GLB_GZ !== 'undefined' && POLYFORK_GLB_GZ[key] && typeof DecompressionStream !== 'undefined') {
      CharModel._decodeGzB64(POLYFORK_GLB_GZ[key]).then(buf => {
        new GLTFLoader().parse(buf, '', (gltf) => {
          finish(this._register(key, gltf));
        }, (e) => {
          console.warn('[mount] embedded parse fail:', key, e);
          this.fail[key] = true; finish(null);
        });
      }).catch(e => {
        console.warn('[mount] gzip decode fail:', key, e);
        this.fail[key] = true; finish(null);
      });
      return false;
    }

    const q = (typeof location !== 'undefined' && location.search) ? location.search : '';
    new GLTFLoader().load(def.src + q, (gltf) => {
      finish(this._register(key, gltf));
    }, undefined, () => {
      this.fail[key] = true; finish(null);
    });
    return false;
  },

  _register(key, gltf) {
    const def = MOUNTS[key];
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);

    const bones = {};
    scene.traverse(o => {
      o.userData.shared = true;
      if (o.name && !bones[o.name]) bones[o.name] = o;
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => {
            if ('roughness' in m) m.roughness = key === 'koi' ? 0.38 : (key === 'shark' ? 0.42 : 0.62);
            if ('metalness' in m) m.metalness = key === 'warhorse' ? 0.14 : 0.05;
            if ('envMapIntensity' in m) m.envMapIntensity = 0.72;
          });
        }
      }
    });

    const scale = def.scale || 1.0;
    const spineBone = bones.Spine || bones.Spine1 || bones.Hips || null;
    const restSpineY = spineBone ? spineBone.position.y : 0;
    const restSpineX = spineBone ? spineBone.position.x : 0;

    scene.scale.setScalar(scale);
    scene.position.set(0, 0, 0);
    scene.rotation.set(0, def.rotY || Math.PI, 0);

    const inst = {
      key, def, scene, bones, scale,
      spineBone, restSpineY, restSpineX,
      mixer: new THREE.AnimationMixer(scene),
      actions: {}
    };
    (gltf.animations || []).forEach(c => {
      inst.actions[c.name] = inst.mixer.clipAction(c);
    });

    this.cache[key] = inst;
    return inst;
  },

  mount(key, parent) {
    const inst = this.cache[key];
    if (!inst) return null;
    inst.scene.scale.setScalar(inst.scale);
    inst.scene.position.set(0, 0, 0);
    inst.scene.rotation.set(0, inst.def.rotY || Math.PI, 0);
    if (inst.scene.parent !== parent) parent.add(inst.scene);
    this.cur = inst;
    this._state = '';
    return inst.scene;
  },

  setState(name, fade) {
    const inst = this.cur;
    if (!inst || this._state === name) return;
    const clipName = inst.def.anims && inst.def.anims[name];
    const next = clipName ? inst.actions[clipName] : null;
    if (!next) { this._state = name; return; }
    const f = fade === undefined ? 0.16 : fade;
    const prevName = inst.def.anims[this._state];
    const prev = prevName ? inst.actions[prevName] : null;
    next.reset().setLoop(THREE.LoopRepeat, Infinity);
    next.timeScale = this._speed;
    next.fadeIn(f).play();
    if (prev && prev !== next) prev.fadeOut(f);
    this._state = name;
  },

  setSpeed(v) {
    this._speed = v;
    const inst = this.cur;
    if (!inst) return;
    const n = inst.def.anims && inst.def.anims[this._state || 'run'];
    const a = n ? inst.actions[n] : null;
    if (a) a.timeScale = v;
  },

  update(dt, t, inMenu, speed) {
    const inst = this.cur;
    if (!inst) return;
    inst.mixer.update(dt);

    // 烈焰火龙：在原动画基础上叠加双翼展开与破空扇动（二级翼骨滞后跟随）
    if (inst.def.proceduralWings && inst.bones) {
      const b = inst.bones;
      const freq = inMenu ? 4.2 : clamp(speed * 0.44, 6.2, 9.8);
      const flap = Math.sin(t * freq);
      const lag = Math.sin(t * freq - 0.65);
      const baseSpread = 0.90;
      if (b.LeftWing) {
        b.LeftWing.rotation.set(0.14, 0.08, -(baseSpread + flap * 0.30));
      }
      if (b.RightWing) {
        b.RightWing.rotation.set(0.14, -0.08, (baseSpread + flap * 0.30));
      }
      if (b.LeftWingFore) b.LeftWingFore.rotation.set(0, 0, -(0.22 + lag * 0.18));
      if (b.RightWingFore) b.RightWingFore.rotation.set(0, 0, (0.22 + lag * 0.18));
      if (b.Tail) b.Tail.rotation.y = Math.sin(t * (freq * 0.7)) * 0.18;
      if (b.Flame) b.Flame.scale.setScalar(inMenu ? 0.001 : (0.55 + Math.max(0, flap) * 0.55));
    }
  }
};


