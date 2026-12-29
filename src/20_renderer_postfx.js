/* ============================================================
   次世代 PBR 渲染管线：PMREM 环境反射 + MSAA HDR Bloom 后处理 + 大气散射天空
   ============================================================ */
'use strict';

const CFG = {
  laneX: [-2.2, 0, 2.2],
  laneW: 2.2,
  gravity: 50,
  jumpV: 15.8,
  slideTime: 0.62,
  speedStart: 13,
  speedMax: 31,
  accel: 0.42,
  spawnZ: -235,
  despawnZ: 26,
  fogNear: 58,
  fogFar: 215,
  camY: 3.48, camZ: 7.05, baseFov: 51
};

let renderer, scene, camera, clock;
let sunLight, hemi, heroLight;
const laneGroup = new THREE.Group();

function applyCameraRig() {
  const a = window.innerWidth / window.innerHeight;
  const t = clamp((a - 0.6) / (1.4 - 0.6), 0, 1);
  CFG.camY = lerp(4.0, 3.48, t);
  CFG.camZ = lerp(8.35, 7.05, t);
  CFG.baseFov = lerp(69, 51, t);
}

/* ------------------------------------------------------------
   程序化 IBL 环境反射贴图生成器（按四大主题烘焙高光反射）
   ------------------------------------------------------------ */
const EnvIBL = {
  pmrem: null,
  cache: {},
  init() {
    if (!THREE.PMREMGenerator) return;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
  },
  get(themeKey, T) {
    if (!this.pmrem) return null;
    if (this.cache[themeKey]) return this.cache[themeKey];
    const envScene = new THREE.Scene();
    const isDay = !T.night && !T.tunnel;
    const domeMul = isDay ? 0.52 : 1.05;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(40, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          cTop: { value: new THREE.Color(T.skyTop).convertSRGBToLinear() },
          cMid: { value: new THREE.Color(T.skyMid).convertSRGBToLinear() },
          cBot: { value: new THREE.Color(T.skyBot).convertSRGBToLinear() },
          uMul: { value: domeMul }
        },
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot; uniform float uMul; varying vec3 vP;
          void main(){
            float h = normalize(vP).y;
            vec3 c = mix(cBot, cMid, smoothstep(-0.2, 0.25, h));
            c = mix(c, cTop, smoothstep(0.2, 0.9, h));
            gl_FragColor = vec4(c * uMul, 1.0);
          }`
      })
    );
    envScene.add(dome);

    // 高光反射灯板（让金属铁轨、车身、玻璃窗和金币拥有锐利菲涅尔高光带，白天克制防过曝）
    const addPanel = (col, inten, x, y, z, sx, sy) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(sx, sy),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), side: THREE.DoubleSide })
      );
      m.material.color.multiplyScalar(inten);
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    if (T.night) {
      addPanel(0x00e5ff, 2.4, -18, 8, -12, 12, 5);
      addPanel(0xff2a85, 2.2, 18, 9, -10, 12, 5);
      addPanel(0xffb347, 1.8, 0, 16, 10, 14, 4);
    } else if (T.tunnel) {
      addPanel(0xffe4a0, 2.4, 0, 22, -8, 8, 26);
      addPanel(0x38bdf8, 1.8, -18, 5, 0, 4, 22);
      addPanel(0x38bdf8, 1.8, 18, 5, 0, 4, 22);
    } else if (T.snow) {
      addPanel(0xeef6ff, 0.95, -18, 24, -14, 14, 8);
      addPanel(0x7cb8e8, 0.65, 18, 14, 12, 14, 8);
    } else {
      addPanel(0xfff0d0, 1.05, -18, 24, -14, 14, 8);
      addPanel(0x6ab8f5, 0.70, 18, 14, 10, 14, 7);
    }

    const rt = this.pmrem.fromScene(envScene, 0.035);
    this.cache[themeKey] = rt.texture;
    return rt.texture;
  }
};

/* ------------------------------------------------------------
   自定义多通道 GPU Bloom + ACES 色调映射 + 极速暗角畸变后处理
   ------------------------------------------------------------ */
const PostFX = {
  enabled: true,
  ready: false,
  sceneRT: null,
  pingRT: null,
  pongRT: null,
  quadScene: null,
  quadCam: null,
  quad: null,
  matBright: null,
  matBlur: null,
  matComp: null,
  bloomStrength: 0.48,
  bloomThreshold: 0.80,
  exposure: 1.14,

  init() {
    try {
      const saved = localStorage.getItem('metroRush.hq');
      if (saved === '0') this.enabled = false;
    } catch (e) {}

    const isGL2 = renderer.capabilities.isWebGL2;
    const rtType = isGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const w = Math.max(2, Math.floor(window.innerWidth * renderer.getPixelRatio()));
    const h = Math.max(2, Math.floor(window.innerHeight * renderer.getPixelRatio()));

    this._rtOpts = {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    };
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, Object.assign({
      depthBuffer: true,
      samples: isGL2 ? 4 : 0
    }, this._rtOpts));

    const bw = Math.max(2, Math.floor(w * 0.42));
    const bh = Math.max(2, Math.floor(h * 0.42));
    this.pingRT = new THREE.WebGLRenderTarget(bw, bh, this._rtOpts);
    this.pongRT = new THREE.WebGLRenderTarget(bw, bh, this._rtOpts);

    const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    this.matBright = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uThresh: { value: this.bloomThreshold }
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uThresh; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float br = max(c.r, max(c.g, c.b));
          float soft = clamp((br - uThresh + 0.25) / 0.5, 0.0, 1.0);
          float contrib = max(br - uThresh, 0.0) + soft * soft * 0.22;
          gl_FragColor = vec4(c * (contrib / max(br, 0.0001)), 1.0);
        }`
    });

    this.matBlur = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uDir: { value: new THREE.Vector2(1, 0) }
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
        void main(){
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          vec2 off1 = uDir * 1.384615;
          vec2 off2 = uDir * 3.230769;
          sum += texture2D(tDiffuse, vUv + off1).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv - off1).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv + off2).rgb * 0.070270;
          sum += texture2D(tDiffuse, vUv - off2).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }`
    });

    this.matComp = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uBloom: { value: this.bloomStrength },
        uExposure: { value: this.exposure },
        uWarp: { value: 0.0 }
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tScene; uniform sampler2D tBloom;
        uniform float uBloom; uniform float uExposure; uniform float uWarp;
        varying vec2 vUv;
        vec3 ACESFilm(vec3 x){
          float a = 2.51; float b = 0.03; float c = 2.43; float d = 0.59; float e = 0.14;
          return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
        }
        void main(){
          vec2 centered = vUv - 0.5;
          float r2 = dot(centered, centered);
          // 极速奔跑时边缘微弱色散与速度感聚焦
          float ca = uWarp * r2 * 0.016;
          vec3 col;
          col.r = texture2D(tScene, vUv + centered * ca).r;
          col.g = texture2D(tScene, vUv).g;
          col.b = texture2D(tScene, vUv - centered * ca).b;

          vec3 bloom = texture2D(tBloom, vUv).rgb;
          vec3 hdr = (col + bloom * uBloom) * uExposure;

          // ACES 电影级色调映射 + 饱和度微增强
          vec3 mapped = ACESFilm(hdr);
          float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
          mapped = mix(vec3(luma), mapped, 1.12);

          // 柔和暗角突出赛道中心
          float vig = smoothstep(0.88, 0.22, r2);
          mapped *= mix(0.80, 1.02, vig);

          // Linear -> sRGB
          gl_FragColor = vec4(pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
        }`
    });

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matBright);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.ready = true;
  },

  resize() {
    if (!this.ready) return;
    const w = Math.max(2, Math.floor(window.innerWidth * renderer.getPixelRatio()));
    const h = Math.max(2, Math.floor(window.innerHeight * renderer.getPixelRatio()));
    this.sceneRT.setSize(w, h);
    const bw = Math.max(2, Math.floor(w * 0.42));
    const bh = Math.max(2, Math.floor(h * 0.42));
    this.pingRT.setSize(bw, bh);
    this.pongRT.setSize(bw, bh);
  },

  setThemeParams(T) {
    if (T.night) {
      this.bloomStrength = 0.66; this.bloomThreshold = 0.68; this.exposure = 1.14;
    } else if (T.tunnel) {
      this.bloomStrength = 0.56; this.bloomThreshold = 0.72; this.exposure = 1.12;
    } else if (T.snow) {
      this.bloomStrength = 0.14; this.bloomThreshold = 1.30; this.exposure = 0.84;
    } else {
      this.bloomStrength = 0.16; this.bloomThreshold = 1.26; this.exposure = 0.86;
    }
  },

  toggle() {
    this.enabled = !this.enabled;
    try { localStorage.setItem('metroRush.hq', this.enabled ? '1' : '0'); } catch (e) {}
    return this.enabled;
  },

  render(warpAmount) {
    if (!this.enabled || !this.ready) {
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = this.exposure;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }

    // 后处理模式下：渲染到线性 HDR FBO，最后由 matComp 统一执行 ACES + sRGB 输出
    renderer.outputEncoding = THREE.LinearEncoding;
    renderer.toneMapping = THREE.NoToneMapping;

    renderer.setRenderTarget(this.sceneRT);
    renderer.render(scene, camera);

    // 1. 提取高亮发光区域
    this.matBright.uniforms.tDiffuse.value = this.sceneRT.texture;
    this.matBright.uniforms.uThresh.value = this.bloomThreshold;
    this.quad.material = this.matBright;
    renderer.setRenderTarget(this.pingRT);
    renderer.render(this.quadScene, this.quadCam);

    // 2. 双轮分离高斯模糊（宽半径柔和霓虹辉光）
    const tx = 1.0 / this.pingRT.width;
    const ty = 1.0 / this.pingRT.height;
    this.quad.material = this.matBlur;
    for (let pass = 0; pass < 2; pass++) {
      const rScale = pass === 0 ? 1.0 : 1.75;
      this.matBlur.uniforms.tDiffuse.value = this.pingRT.texture;
      this.matBlur.uniforms.uDir.value.set(tx * rScale, 0);
      renderer.setRenderTarget(this.pongRT);
      renderer.render(this.quadScene, this.quadCam);

      this.matBlur.uniforms.tDiffuse.value = this.pongRT.texture;
      this.matBlur.uniforms.uDir.value.set(0, ty * rScale);
      renderer.setRenderTarget(this.pingRT);
      renderer.render(this.quadScene, this.quadCam);
    }

    // 3. 合成输出至屏幕
    this.matComp.uniforms.tScene.value = this.sceneRT.texture;
    this.matComp.uniforms.tBloom.value = this.pingRT.texture;
    this.matComp.uniforms.uBloom.value = this.bloomStrength;
    this.matComp.uniforms.uExposure.value = this.exposure;
    this.matComp.uniforms.uWarp.value = warpAmount || 0.0;
    this.quad.material = this.matComp;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCam);
  }
};

function initRenderer() {
  const canvas = document.getElementById('scene');
  renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: 'high-performance', stencil: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd8ecfa, 0.0068);

  applyCameraRig();
  const aspect = window.innerWidth / window.innerHeight;
  camera = new THREE.PerspectiveCamera(CFG.baseFov, aspect, 0.1, 700);
  camera.position.set(0, CFG.camY, CFG.camZ);
  camera.lookAt(0, 1.5, -9);

  scene.add(laneGroup);
  clock = new THREE.Clock();

  EnvIBL.init();
  PostFX.init();

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    PostFX.resize();
    camera.aspect = window.innerWidth / window.innerHeight;
    applyCameraRig();
    camera.fov = CFG.baseFov;
    camera.position.set(0, CFG.camY, CFG.camZ);
    camera.updateProjectionMatrix();
  });
}

function initLights() {
  hemi = new THREE.HemisphereLight(0xd4eeff, 0x6e6256, 0.58);
  scene.add(hemi);

  sunLight = new THREE.DirectionalLight(0xfff0d4, 1.05);
  sunLight.position.set(-18, 28, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const sc = sunLight.shadow.camera;
  sc.left = -17; sc.right = 17; sc.top = 24; sc.bottom = -72; sc.near = 1; sc.far = 96;
  sunLight.shadow.bias = -0.0009;
  sunLight.shadow.normalBias = 0.018;
  scene.add(sunLight);
  scene.add(sunLight.target);
  sunLight.target.position.set(0, 0, -22);

  // 主角轮廓补光灯（在隧道与夜景中勾勒角色立体边缘高光）
  heroLight = new THREE.PointLight(0x9ee8ff, 0.65, 9.5, 2.0);
  heroLight.position.set(0, 2.6, 2.4);
  scene.add(heroLight);
}

/* 大气散射天空穹顶：支持太阳日冕光晕 + 夜间动态闪烁星空 + 霓虹地平线光雾 */
let skyMesh = null, skyMat = null, sunSprite = null;
function initSky() {
  const geo = new THREE.SphereGeometry(560, 36, 24);
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(0x0f52a8).convertSRGBToLinear() },
      cMid: { value: new THREE.Color(0x3b8ee0).convertSRGBToLinear() },
      cBot: { value: new THREE.Color(0x9fd0f5).convertSRGBToLinear() },
      uSunDir: { value: new THREE.Vector3(-0.48, 0.50, -0.72).normalize() },
      uSunCol: { value: new THREE.Color(0xffeab8).convertSRGBToLinear() },
      uNight: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cBot;
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uNight; uniform float uTime;
      varying vec3 vP;
      float hash(vec3 p){
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      void main(){
        vec3 d = normalize(vP);
        float h = d.y;
        vec3 col = mix(cBot, cMid, smoothstep(-0.04, 0.24, h));
        col = mix(col, cTop, smoothstep(0.20, 0.82, h));

        // 柔和太阳日冕 / 月晕（置于左上方天空，避免正中地平线泛白过曝）
        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += uSunCol * pow(sunAmt, 14.0) * (0.14 - uNight * 0.06);
        col += uSunCol * pow(sunAmt, 110.0) * (0.45 - uNight * 0.20);

        // 夜色星空与赛博地平线霓虹反光
        if (uNight > 0.01 && h > 0.04) {
          vec3 grid = floor(d * 230.0);
          float n = hash(grid);
          if (n > 0.993) {
            float tw = 0.55 + 0.45 * sin(uTime * 2.8 + n * 120.0);
            col += vec3(0.85, 0.92, 1.0) * tw * smoothstep(0.04, 0.32, h) * uNight * 1.3;
          }
        }
        if (uNight > 0.01) {
          float hz = exp(-abs(h - 0.02) * 14.0);
          vec3 neonHz = mix(vec3(0.95, 0.18, 0.55), vec3(0.05, 0.78, 0.98), 0.5 + 0.5 * d.x);
          col += neonHz * hz * 0.28 * uNight;
        }
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  skyMesh = new THREE.Mesh(geo, skyMat);
  scene.add(skyMesh);

  sunSprite = new THREE.Mesh(
    new THREE.CircleGeometry(13, 36),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4d2).convertSRGBToLinear(), fog: false, transparent: true, opacity: 0.86 })
  );
  sunSprite.position.set(-168, 175, -252);
  sunSprite.lookAt(0, 0, 0);
  scene.add(sunSprite);
}

/* ------------------------------------------------------------
   程序化高精度 PBR 材质与纹理缓存
   ------------------------------------------------------------ */
const MAT = {};
const GEO = {};

function makeGravelBallastTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5f5b55'; g.fillRect(0, 0, 256, 256);
  let s = 17;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const cols = ['#4a4641', '#736e66', '#857f76', '#3d3a36', '#69635b'];
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const x = rnd() * 256, y = rnd() * 256, w = 2 + rnd() * 4.5, h = 2 + rnd() * 3.5;
    g.fillRect(x, y, w, h);
  }
  // 轨道两侧微暗道床阴影
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0.32)');
  gr.addColorStop(0.18, 'rgba(0,0,0,0.0)');
  gr.addColorStop(0.82, 'rgba(0,0,0,0.0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.32)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 95);
  return t;
}

function makeSleeperWoodTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#4e3c2e'; g.fillRect(0, 0, 256, 64);
  for (let y = 0; y < 64; y += 3) {
    g.fillStyle = y % 6 === 0 ? 'rgba(25,15,8,0.24)' : 'rgba(255,220,185,0.06)';
    g.fillRect(0, y, 256, 2);
  }
  // 钢轨扣件垫板
  g.fillStyle = '#2d3239';
  [56, 184].forEach(x => {
    g.fillRect(x, 4, 16, 56);
    g.fillStyle = '#8b95a2';
    g.fillRect(x + 3, 10, 4, 4); g.fillRect(x + 9, 48, 4, 4);
    g.fillStyle = '#2d3239';
  });
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makePlatformCurbTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8d95a0'; g.fillRect(0, 0, 256, 256);
  // 站台石材方砖网格
  g.strokeStyle = 'rgba(30,40,52,0.22)'; g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  // 地铁站台亮黄色安全盲道警示线（靠轨道内侧）
  g.fillStyle = '#f5b82e';
  g.fillRect(8, 0, 18, 256);
  g.fillStyle = '#d4940a';
  for (let y = 4; y < 256; y += 16) g.fillRect(11, y, 12, 8);
  g.fillRect(230, 0, 18, 256);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 75);
  return t;
}

function initSharedAssets() {
  const std = (color, rough, metal, extra) => new THREE.MeshStandardMaterial(
    Object.assign({ color, roughness: rough ?? 0.78, metalness: metal ?? 0.05 }, extra || {})
  );
  MAT.asphalt   = std(0x3a404a, 0.78, 0.12);
  MAT.gravel    = std(0xffffff, 0.92, 0.04, { map: makeGravelBallastTex() });
  MAT.rail      = std(0xd8e2ec, 0.18, 0.94);
  MAT.sleeper   = std(0xffffff, 0.86, 0.08, { map: makeSleeperWoodTex() });
  MAT.curb      = std(0xffffff, 0.72, 0.08, { map: makePlatformCurbTex() });
  MAT.wall      = std(0x7c838e, 0.82, 0.10);
  MAT.metal     = std(0x9ba7b4, 0.28, 0.84);
  MAT.metalDark = std(0x2d333c, 0.42, 0.72);
  MAT.yellow    = std(0xf7b928, 0.38, 0.18, { emissive: 0x3a2500, emissiveIntensity: 0.15 });
  MAT.red       = std(0xe63b32, 0.38, 0.18, { emissive: 0x3a0805, emissiveIntensity: 0.15 });
  MAT.white     = std(0xf4f7fb, 0.48, 0.08);
  MAT.gold      = new THREE.MeshStandardMaterial({
    color: 0xffd447, roughness: 0.16, metalness: 0.96,
    emissive: 0xa86c00, emissiveIntensity: 0.62
  });
  MAT.glass     = std(0x132536, 0.08, 0.88);

  GEO.box = new THREE.BoxGeometry(1, 1, 1);
  GEO.circle = new THREE.CircleGeometry(0.5, 24);
}
