/**
 * 水墨折纸 × 东方五声音阶（宫商角徵羽）Web Audio 音效合成器
 * 无需任何外部音频文件，纯程序化生成：
 * - 纸张翻折咔哒声、宣纸滑翔风声
 * - 古筝/木琴五声音阶吃币与大星印音
 * - 木鱼节拍（红蓝翻折板提示）
 * - 踩怪弹跳、莲花弹簧、下压重鼓、终点雅乐凯旋曲
 */
export class InkAudio {
  private ctx: AudioContext | null = null;
  muted = false;
  private coinCombo = 0;
  private lastCoinTime = 0;

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0,
  ) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private paperNoise(dur = 0.09, filterHz = 1800, gainVal = 0.12, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 4.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterHz, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  jump(longJump = false) {
    this.unlock();
    this.tone(longJump ? 320 : 280, longJump ? 680 : 580, 0.14, 'triangle', 0.14);
    this.paperNoise(0.06, 2200, 0.06);
  }

  glideOpen() {
    this.unlock();
    this.paperNoise(0.11, 2600, 0.11);
    this.tone(523, 659, 0.1, 'sine', 0.07);
  }

  roll() {
    this.unlock();
    this.paperNoise(0.09, 1400, 0.1);
    this.tone(260, 420, 0.09, 'triangle', 0.1);
  }

  groundPound() {
    this.unlock();
    this.tone(160, 48, 0.22, 'sine', 0.24);
    this.paperNoise(0.14, 700, 0.16);
  }

  coin() {
    this.unlock();
    const now = performance.now();
    if (now - this.lastCoinTime < 750) this.coinCombo = Math.min(7, this.coinCombo + 1);
    else this.coinCombo = 0;
    this.lastCoinTime = now;

    // 五声音阶 C5 D5 E5 G5 A5 C6 D6 E6
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const f = scale[this.coinCombo];
    this.tone(f, f, 0.18, 'triangle', 0.13);
    this.tone(f * 1.5, f * 1.5, 0.14, 'sine', 0.06, 0.04);
  }

  starMedal() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      this.tone(f, f, 0.28, 'triangle', 0.15, idx * 0.065);
      this.tone(f * 2, f * 2, 0.18, 'sine', 0.05, idx * 0.065);
    });
  }

  stomp() {
    this.unlock();
    this.tone(240, 560, 0.13, 'triangle', 0.18);
    this.paperNoise(0.08, 1600, 0.13);
  }

  blockHit() {
    this.unlock();
    this.tone(360, 520, 0.12, 'square', 0.08);
    this.paperNoise(0.06, 1200, 0.09);
  }

  powerup() {
    this.unlock();
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, f * 1.02, 0.22, 'triangle', 0.14, i * 0.055));
  }

  bounce() {
    this.unlock();
    this.tone(210, 740, 0.22, 'sine', 0.18);
    this.paperNoise(0.09, 2000, 0.09);
  }

  foldClack(step = 0) {
    this.unlock();
    const base = 392 * Math.pow(1.12, step);
    this.paperNoise(0.09, 2100, 0.14);
    this.tone(base, base * 1.25, 0.11, 'triangle', 0.12);
  }

  beatTick(strong: boolean) {
    if (this.muted || !this.ctx) return;
    // 清脆木鱼声提示红蓝翻折板节奏
    this.tone(strong ? 660 : 440, strong ? 520 : 380, 0.07, 'sine', strong ? 0.12 : 0.06);
  }

  checkpoint() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, f, 0.24, 'triangle', 0.14, i * 0.08);
    });
  }

  hurt() {
    this.unlock();
    this.tone(310, 140, 0.22, 'sawtooth', 0.09);
    this.paperNoise(0.1, 900, 0.12);
  }

  clearFanfare() {
    this.unlock();
    const melody: [number, number][] = [
      [523.25, 0.0],
      [659.25, 0.11],
      [783.99, 0.22],
      [1046.5, 0.34],
      [880.0, 0.50],
      [1046.5, 0.62],
      [1318.51, 0.78],
    ];
    for (const [f, d] of melody) {
      this.tone(f, f, 0.34, 'triangle', 0.16, d);
      this.tone(f * 0.5, f * 0.5, 0.32, 'sine', 0.08, d);
    }
  }
}
