/** 极简 WebAudio 合成音效（M0 灰盒用，正式版换采样 + 三态音乐状态机） */
export class Sfx {
  private ctx: AudioContext | null = null;

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gain = 0.12,
    slideTo?: number,
  ) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  jump() { this.tone(320, 0.14, 'sine', 0.1, 620); }
  doubleJump() { this.tone(520, 0.16, 'triangle', 0.1, 900); }
  land() { this.tone(110, 0.07, 'sine', 0.08, 70); }
  throwBall() { this.tone(600, 0.09, 'square', 0.045, 220); }
  bounce() { this.tone(240, 0.05, 'sine', 0.04, 180); }
  swallow() { this.tone(300, 0.12, 'triangle', 0.08, 520); }
  star() { this.tone(880, 0.1, 'triangle', 0.09); setTimeout(() => this.tone(1318, 0.14, 'triangle', 0.08), 70); }
  flower() {
    this.tone(660, 0.1, 'triangle', 0.08);
    setTimeout(() => this.tone(880, 0.1, 'triangle', 0.08), 80);
    setTimeout(() => this.tone(1100, 0.16, 'triangle', 0.08), 160);
  }
  fold() { this.tone(160, 0.5, 'sawtooth', 0.05, 60); setTimeout(() => this.tone(90, 0.4, 'sine', 0.08, 45), 60); }
  hurt() { this.tone(420, 0.25, 'sawtooth', 0.07, 120); }
  goal() {
    const seq = [523, 659, 784, 1047];
    seq.forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.09), i * 120));
  }
}
