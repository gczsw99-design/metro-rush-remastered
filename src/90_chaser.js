/* ============================================================
   追捕者：站务员 + 警犬（开局跟在身后，撞车时冲上来）
   ============================================================ */
'use strict';

const Chaser = {
  group: null,
  guard: null, dog: null,
  gParts: null, dParts: null,
  z: 0, mode: 'idle', phase: 0, grab: 0,

  build() {
    const g = new THREE.Group();

    const uniform = new THREE.MeshStandardMaterial({ color: 0x2b4468, roughness: 0.85 });
    const uniformD = new THREE.MeshStandardMaterial({ color: 0x1f3350, roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8b98d, roughness: 0.8 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9 });
    const badge = new THREE.MeshStandardMaterial({ color: 0xf2c14a, roughness: 0.4, metalness: 0.6 });
    const capM = new THREE.MeshStandardMaterial({ color: 0x24384f, roughness: 0.85 });

    const box = (w, h, d, m, x, y, z, parent) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z); mesh.castShadow = true;
      (parent || g).add(mesh); return mesh;
    };

    /* ---- 站务员 ---- */
    const guard = new THREE.Group();
    g.add(guard);
    // 躯干
    box(0.56, 0.60, 0.32, uniform, 0, 1.28, 0, guard);
    box(0.58, 0.12, 0.34, uniformD, 0, 1.0, 0, guard);
    // 腰带 + 徽章
    box(0.60, 0.09, 0.34, boot, 0, 0.99, 0, guard);
    box(0.09, 0.09, 0.03, badge, -0.14, 1.40, -0.17, guard);
    // 头
    const gh = new THREE.Group(); gh.position.y = 1.60; guard.add(gh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 12), skin);
    head.position.y = 0.085; head.castShadow = true; gh.add(head);
    // 大檐帽
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.185, 0.14, 14), capM);
    capTop.position.y = 0.24; capTop.castShadow = true; gh.add(capTop);
    box(0.30, 0.04, 0.22, capM, 0, 0.19, -0.14, gh);
    box(0.10, 0.05, 0.02, badge, 0, 0.245, -0.20, gh);
    // 眼睛 + 胡子
    box(0.045, 0.05, 0.02, uniformD, -0.065, 0.09, -0.165, gh);
    box(0.045, 0.05, 0.02, uniformD, 0.065, 0.09, -0.165, gh);
    box(0.14, 0.035, 0.02, uniformD, 0, 0.005, -0.168, gh);

    // 四肢
    const armL = new THREE.Group(); armL.position.set(-0.34, 1.50, 0); guard.add(armL);
    box(0.14, 0.34, 0.15, uniform, 0, -0.17, 0, armL);
    const armElbowL = new THREE.Group(); armElbowL.position.y = -0.34; armL.add(armElbowL);
    box(0.13, 0.30, 0.14, uniformD, 0, -0.15, 0, armElbowL);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
    handL.position.y = -0.31; armElbowL.add(handL);

    const armR = new THREE.Group(); armR.position.set(0.34, 1.50, 0); guard.add(armR);
    box(0.14, 0.34, 0.15, uniform, 0, -0.17, 0, armR);
    const armElbowR = new THREE.Group(); armElbowR.position.y = -0.34; armR.add(armElbowR);
    box(0.13, 0.30, 0.14, uniformD, 0, -0.15, 0, armElbowR);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
    handR.position.y = -0.31; armElbowR.add(handR);

    const legL = new THREE.Group(); legL.position.set(-0.15, 0.98, 0); guard.add(legL);
    box(0.18, 0.44, 0.19, uniformD, 0, -0.22, 0, legL);
    const kneeL = new THREE.Group(); kneeL.position.y = -0.44; legL.add(kneeL);
    box(0.16, 0.42, 0.17, uniformD, 0, -0.21, 0, kneeL);
    box(0.19, 0.12, 0.30, boot, 0, -0.44, -0.06, kneeL);

    const legR = new THREE.Group(); legR.position.set(0.15, 0.98, 0); guard.add(legR);
    box(0.18, 0.44, 0.19, uniformD, 0, -0.22, 0, legR);
    const kneeR = new THREE.Group(); kneeR.position.y = -0.44; legR.add(kneeR);
    box(0.16, 0.42, 0.17, uniformD, 0, -0.21, 0, kneeR);
    box(0.19, 0.12, 0.30, boot, 0, -0.44, -0.06, kneeR);

    this.guard = guard;
    this.gParts = { armL, armR, legL, legR, kneeL, kneeR, head: gh };

    /* ---- 警犬 ---- */
    const dog = new THREE.Group();
    const furM = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.95 });
    const furD = new THREE.MeshStandardMaterial({ color: 0x5d3a1c, roughness: 0.95 });
    const furW = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.95 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.78), furM);
    body.position.y = 0.52; body.castShadow = true; dog.add(body);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.20), furW);
    chest.position.set(0, 0.50, -0.30); dog.add(chest);
    // 头
    const dh = new THREE.Group(); dh.position.set(0, 0.62, -0.44); dog.add(dh);
    const dhead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.30), furM);
    dhead.castShadow = true; dh.add(dhead);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), furW);
    snout.position.set(0, -0.04, -0.20); dh.add(snout);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.05), furD);
    nose.position.set(0, -0.02, -0.29); dh.add(nose);
    [-1, 1].forEach(s => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.13), furD);
      ear.position.set(s * 0.10, 0.17, 0.02); ear.rotation.z = s * 0.16; dh.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), furD);
      eye.position.set(s * 0.08, 0.05, -0.155); dh.add(eye);
    });
    // 腿
    const dlegs = [];
    [[-0.12, -0.26], [0.12, -0.26], [-0.12, 0.26], [0.12, 0.26]].forEach(([x, z]) => {
      const p = new THREE.Group(); p.position.set(x, 0.40, z); dog.add(p);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.40, 0.10), furM);
      l.position.y = -0.20; l.castShadow = true; p.add(l);
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.15), furW);
      paw.position.set(0, -0.40, -0.02); p.add(paw);
      dlegs.push(p);
    });
    // 尾巴
    const tail = new THREE.Group(); tail.position.set(0, 0.66, 0.38); dog.add(tail);
    const tm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.26), furD);
    tm.position.z = 0.12; tail.add(tm);
    // 项圈
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.07, 0.12), new THREE.MeshStandardMaterial({ color: 0xd8443a, roughness: 0.6 }));
    collar.position.set(0, 0.60, -0.28); dog.add(collar);

    this.dog = dog;
    this.dParts = { legs: dlegs, head: dh, tail };

    guard.position.x = 1.5;
    dog.position.x = -1.45;
    dog.scale.setScalar(0.95);

    g.visible = false;
    scene.add(g);
    this.group = g;
    this.reset();
  },

  reset() {
    this.mode = 'idle';
    this.z = 2.0;
    this.phase = 0;
    this.grab = 0;
    this.group.visible = false;
    this.group.position.z = this.z;
    this.guard.position.set(1.5, 0, 0);
    this.dog.position.set(-1.45, 0, 0.35);
  },

  /* 开局：刚从身后逃开，他们很快被甩掉 */
  intro() {
    this.mode = 'intro';
    this.z = 1.0;
    this.group.visible = true;
    this.grab = 0;
  },

  /* 撞车：冲上来抓住你 */
  startCatch() {
    this.mode = 'catch';
    this.group.visible = true;
    this.z = 9.5;
    this.grab = 0;
    Sound.power('bad');
  },

  update(dt, speed) {
    if (this.mode === 'idle') return;
    const G = this.gParts, D = this.dParts;

    if (this.mode === 'intro') {
      this.z += (speed - 5.5) * dt;         // 被逐渐甩开
      this.phase += dt * 15;
      if (this.z > 5.4) { this.mode = 'idle'; this.group.visible = false; }
    } else if (this.mode === 'catch') {
      this.z = damp(this.z, 2.4, 4.5, dt);
      this.phase += dt * 18;
      this.grab = Math.min(1, this.grab + dt * 1.6);
      if (this.z < 4.2) Sound.horn();
    }

    this.group.position.z = this.z;

    // 跑步动作
    const s = Math.sin(this.phase), s2 = Math.sin(this.phase + Math.PI);
    G.legL.rotation.x = s * 0.95;
    G.legR.rotation.x = s2 * 0.95;
    G.kneeL.rotation.x = -(0.3 + Math.max(0, -s) * 1.1);
    G.kneeR.rotation.x = -(0.3 + Math.max(0, -s2) * 1.1);
    G.armL.rotation.x = -s * 0.9;
    G.armR.rotation.x = -s2 * 0.9;
    G.head.rotation.x = 0.06;

    // 抓人：双臂前伸
    if (this.grab > 0) {
      G.armL.rotation.x = lerp(G.armL.rotation.x, -1.5, this.grab);
      G.armR.rotation.x = lerp(G.armR.rotation.x, -1.5, this.grab);
      G.head.rotation.x = lerp(G.head.rotation.x, -0.12, this.grab);
    }

    // 狗
    D.legs.forEach((l, i) => {
      l.rotation.x = Math.sin(this.phase * 1.15 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.85;
    });
    D.tail.rotation.y = Math.sin(this.phase * 0.9) * 0.35;
    D.head.rotation.x = this.grab > 0 ? -0.2 * this.grab : 0.05;
    this.dog.position.y = Math.abs(Math.sin(this.phase)) * 0.05;
  }
};
</script>
