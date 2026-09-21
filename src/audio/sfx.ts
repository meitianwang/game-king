// ============================================================
// 程序化音效 —— WebAudio 合成（无需音频素材）
// ============================================================

export class SFX {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;

  /** 必须在用户手势后调用 */
  init() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    // 卷积混响：程序生成脉冲响应（指数衰减噪声），去掉干瘪感
    const ir = this.ctx.createBuffer(2, this.ctx.sampleRate * 1.8, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.6);
      }
    }
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.28;
    this.reverb.connect(wet);
    wet.connect(this.ctx.destination);
    this.master.connect(this.reverb);
  }

  private get c(): AudioContext | null { return this.ctx; }

  private env(node: AudioNode, t0: number, attack: number, decay: number, peak = 1) {
    const g = this.c!.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    node.connect(g);
    g.connect(this.master!);
    return g;
  }

  private noise(duration: number): AudioBufferSourceNode {
    const ctx = this.c!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
  }

  /** 抽卡 */
  draw() {
    if (!this.c) return;
    const t = this.c.currentTime;
    const src = this.noise(0.08);
    const filter = this.c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    src.connect(filter);
    this.env(filter, t, 0.005, 0.07, 0.35);
    src.start(t);
  }

  /** 放卡 */
  place() {
    if (!this.c) return;
    const t = this.c.currentTime;
    const osc = this.c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);
    this.env(osc, t, 0.004, 0.1, 0.5);
    osc.start(t); osc.stop(t + 0.12);
  }

  /** 召唤（能量上升） */
  summon(big = false) {
    if (!this.c) return;
    const t = this.c.currentTime;
    const osc = this.c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(big ? 1400 : 900, t + (big ? 0.8 : 0.5));
    const filter = this.c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(4000, t + 0.7);
    osc.connect(filter);
    this.env(filter, t, 0.25, big ? 1.0 : 0.6, big ? 0.5 : 0.35);
    osc.start(t); osc.stop(t + 1.6);
    // 光柱轰鸣
    const n = this.noise(1.2);
    const nf = this.c.createBiquadFilter();
    nf.type = 'lowpass'; nf.frequency.value = 900;
    n.connect(nf);
    this.env(nf, t, 0.15, big ? 1.1 : 0.7, big ? 0.4 : 0.22);
    n.start(t);
  }

  /** 光束充能+发射 */
  beam() {
    if (!this.c) return;
    const t = this.c.currentTime;
    // 充能
    const chargeOsc = this.c.createOscillator();
    chargeOsc.type = 'sine';
    chargeOsc.frequency.setValueAtTime(300, t);
    chargeOsc.frequency.exponentialRampToValueAtTime(1600, t + 0.4);
    this.env(chargeOsc, t, 0.05, 0.4, 0.3);
    chargeOsc.start(t); chargeOsc.stop(t + 0.5);
    // 发射
    const blast = this.noise(0.8);
    const bf = this.c.createBiquadFilter();
    bf.type = 'highpass'; bf.frequency.value = 500;
    blast.connect(bf);
    this.env(bf, t + 0.42, 0.02, 0.7, 0.5);
    blast.start(t + 0.42);
  }

  /** 爆炸（分层：冲击层+低频层+碎片层） */
  explosion(big = false) {
    if (!this.c) return;
    const t = this.c.currentTime;
    const n = this.noise(big ? 1.4 : 0.9);
    const filter = this.c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(big ? 2500 : 1800, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + (big ? 1.2 : 0.7));
    n.connect(filter);
    this.env(filter, t, 0.01, big ? 1.3 : 0.8, big ? 0.95 : 0.65);
    n.start(t);
    // 低频冲击
    const sub = this.c.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(90, t);
    sub.frequency.exponentialRampToValueAtTime(35, t + 0.4);
    this.env(sub, t, 0.01, 0.5, big ? 0.9 : 0.6);
    sub.start(t); sub.stop(t + 0.6);
    // 高频碎片（短促金属碎裂感）
    const shard = this.noise(0.25);
    const hf = this.c.createBiquadFilter();
    hf.type = 'highpass'; hf.frequency.value = 3800;
    shard.connect(hf);
    this.env(hf, t + 0.015, 0.005, 0.22, big ? 0.4 : 0.28);
    shard.start(t + 0.015);
  }

  /** 陷阱翻开 */
  trap() {
    if (!this.c) return;
    const t = this.c.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.c.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 500 + i * 350;
      this.env(osc, t + i * 0.07, 0.01, 0.14, 0.16);
      osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.16);
    }
  }

  /** 受伤 */
  damage() {
    if (!this.c) return;
    const t = this.c.currentTime;
    const osc = this.c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.3);
    const dist = this.c.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 128) - 1;
      curve[i] = Math.tanh(x * 4);
    }
    dist.curve = curve;
    osc.connect(dist);
    this.env(dist, t, 0.01, 0.35, 0.5);
    osc.start(t); osc.stop(t + 0.4);
  }

  /** 胜利号角 */
  fanfare() {
    if (!this.c) return;
    const t = this.c.currentTime;
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      const osc = this.c!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      this.env(osc, t + i * 0.16, 0.02, i === notes.length - 1 ? 0.9 : 0.22, 0.4);
      osc.start(t + i * 0.16);
      osc.stop(t + i * 0.16 + 1.1);
    });
  }

  /** 背景音乐：紧张感低音循环 */
  startBgm() {
    if (!this.c || this.bgmTimer !== null) return;
    this.bgmGain = this.c.createGain();
    this.bgmGain.gain.value = 0.12;
    this.bgmGain.connect(this.master!);
    const bassLine = [55, 55, 65.4, 55, 49, 49, 55, 58.3];
    const arpNotes = [220, 261.6, 329.6, 261.6];
    let step = 0;
    const tick = () => {
      if (!this.c || !this.bgmGain) return;
      const t = this.c.currentTime;
      // 低音
      const bass = this.c.createOscillator();
      bass.type = 'triangle';
      bass.frequency.value = bassLine[step % bassLine.length];
      const bg = this.c.createGain();
      bg.gain.setValueAtTime(0.7, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bass.connect(bg); bg.connect(this.bgmGain);
      bass.start(t); bass.stop(t + 0.45);
      // 琶音（每 2 步）
      if (step % 2 === 0) {
        const arp = this.c.createOscillator();
        arp.type = 'sine';
        arp.frequency.value = arpNotes[(step / 2) % arpNotes.length] * 2;
        const ag = this.c.createGain();
        ag.gain.setValueAtTime(0.12, t);
        ag.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        arp.connect(ag); ag.connect(this.bgmGain);
        arp.start(t); arp.stop(t + 0.32);
      }
      step++;
    };
    this.bgmTimer = window.setInterval(tick, 450);
  }

  stopBgm() {
    if (this.bgmTimer !== null) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    this.bgmGain?.disconnect();
    this.bgmGain = null;
  }
}
