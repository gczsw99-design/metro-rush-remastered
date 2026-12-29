const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;

/* ------------------------------------------------------------
   音效引擎：全部用 WebAudio 实时合成，无需外部音频文件
   ------------------------------------------------------------ */
const Sound = {
  ctx: null, master: null, sfx: null, music: null,
  muted: false, ready: false, noiseBuf: null,
  _step: 0, _nextNote: 0, _timer: null, musicPlaying: false,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.55; this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = 0.0; this.music.connect(this.master);

    // 噪声缓冲（脚步 / 摩擦 / 撞击）
    const len = ctx.sampleRate * 1.0;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.ready = true;
  },

  resume() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  _tone(type, f0, f1, dur, gain, when, dest) {
    if (!this.ready) return;
    const t = (when ?? this.ctx.currentTime);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.02);
  },

  _noise(dur, gain, when, filterType, freq, q) {
    if (!this.ready) return;
    const t = (when ?? this.ctx.currentTime);
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType || 'bandpass'; flt.frequency.value = freq || 1200; flt.Q.value = q || 1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.sfx);
    src.start(t); src.stop(t + dur + 0.02);
  },

  coin(streak = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const base = 1046 * Math.pow(2, Math.min(streak, 12) / 24);
    this._tone('triangle', base, base, 0.09, 0.32, t);
    this._tone('sine', base * 1.5, base * 1.5, 0.14, 0.22, t + 0.045);
  },
  jump() {
    if (!this.ready) return;
    this._tone('triangle', 300, 760, 0.18, 0.24);
    this._noise(0.16, 0.06, undefined, 'highpass', 900, 0.7);
  },
  land() {
    if (!this.ready) return;
    this._noise(0.1, 0.12, undefined, 'lowpass', 420, 0.9);
  },
  slide() {
    if (!this.ready) return;
    this._noise(0.34, 0.16, undefined, 'bandpass', 900, 0.6);
  },
  lane() {
    if (!this.ready) return;
    this._noise(0.12, 0.07, undefined, 'bandpass', 2400, 1.4);
  },
  crash() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._noise(0.5, 0.5, t, 'lowpass', 1100, 0.6);
    this._tone('sawtooth', 220, 55, 0.5, 0.3, t);
    this._tone('square', 120, 40, 0.6, 0.18, t + 0.02);
  },
  power(kind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const seq = kind === 'bad' ? [520, 400, 300] : [660, 880, 1320];
    seq.forEach((f, i) => this._tone('triangle', f, f, 0.16, 0.24, t + i * 0.075));
  },
  horn() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone('sawtooth', 233, 233, 0.5, 0.10, t);
    this._tone('sawtooth', 311, 311, 0.5, 0.08, t);
    this._tone('sine', 116, 116, 0.55, 0.08, t);
  },
  whoosh() {
    if (!this.ready) return;
    this._noise(0.4, 0.12, undefined, 'bandpass', 500, 0.5);
  },
  flip() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._noise(0.30, 0.14, t, 'bandpass', 760, 0.8);
    this._tone('triangle', 520, 1020, 0.22, 0.16, t);
    this._tone('sine', 1040, 1560, 0.18, 0.09, t + 0.06);
  },
  sparkle() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 2200, 3200, 0.14, 0.05, t);
    this._tone('triangle', 1760, 2640, 0.18, 0.04, t + 0.03);
  },

  /* ---- 背景音乐：Am - F - C - G 循环 ---- */
  startMusic() {
    if (!this.ready || this.musicPlaying) return;
    this.musicPlaying = true;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.music.gain.exponentialRampToValueAtTime(0.13, this.ctx.currentTime + 1.2);
    this._step = 0;
    this._nextNote = this.ctx.currentTime + 0.1;
    this._timer = setInterval(() => this._schedule(), 25);
  },
  stopMusic() {
    if (!this.ready) return;
    this.musicPlaying = false;
    clearInterval(this._timer);
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setValueAtTime(this.music.gain.value, this.ctx.currentTime);
    this.music.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.4);
  },
  duckMusic(v) {
    if (!this.ready || !this.musicPlaying) return;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15);
  },
  midi(n) { return 440 * Math.pow(2, (n - 69) / 12); },

  _schedule() {
    if (!this.ctx) return;
    const spb = 60 / 128 / 2;           // 八分音符时长
    const chords = [
      [57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]
    ];
    while (this._nextNote < this.ctx.currentTime + 0.2) {
      const s = this._step;
      const bar = Math.floor(s / 8) % 4;
      const chord = chords[bar];
      const t = this._nextNote;

      // 贝斯：每小节第 1、3 拍
      if (s % 8 === 0 || s % 8 === 4) {
        this._tone('triangle', this.midi(chord[0] - 24), this.midi(chord[0] - 24), spb * 1.8, 0.30, t, this.music);
      }
      // 琶音
      const arp = [chord[0], chord[2], chord[1], chord[2], chord[0] + 12, chord[2], chord[1] + 12, chord[2]];
      const note = arp[s % 8] + 12;
      this._tone('square', this.midi(note), this.midi(note), spb * 0.75, 0.055, t, this.music);
      // 高音点缀
      if (s % 8 === 6) this._tone('sine', this.midi(note + 12), this.midi(note + 12), spb * 1.2, 0.05, t, this.music);

      // 鼓
      if (s % 4 === 0) { // kick
        this._tone('sine', 150, 55, 0.16, 0.42, t, this.music);
      }
      if (s % 4 === 2) { // snare
        const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1600;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        src.connect(f); f.connect(g); g.connect(this.music);
        src.start(t); src.stop(t + 0.15);
      }
      // hat
      const hs = this.ctx.createBufferSource(); hs.buffer = this.noiseBuf;
      const hf = this.ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 7000;
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.05, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      hs.connect(hf); hf.connect(hg); hg.connect(this.music);
      hs.start(t); hs.stop(t + 0.06);

      this._nextNote += spb;
      this._step++;
    }
  },

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }
};

/* ------------------------------------------------------------
   渲染器 / 场景 / 相机 / 灯光
   ------------------------------------------------------------ */
