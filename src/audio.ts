import { load, save } from './storage';

/** Small synthesised sound set, so the game ships with no audio files. */
class Sfx {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  rainGain: GainNode | null = null;
  muted = load<boolean>('muted', false);
  musicOn = load<boolean>('music', true);
  private musicGain: GainNode | null = null;
  private nextBeat = 0;
  private beat = 0;
  private intensity = 0;
  private last: Record<string, number> = {};
  private noiseBuf: AudioBuffer | null = null;

  /** Must be called from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted || this.adMuted || this.portalMuted ? 0 : 0.55;
    this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // rain bed
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 300;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.05;
    src.connect(lp).connect(hp).connect(this.rainGain).connect(this.master);
    src.start();
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicOn ? 0.5 : 0;
    this.musicGain.connect(this.master);
    this.nextBeat = ctx.currentTime + 0.1;
    window.setInterval(() => this.schedule(), 60);
  }

  private adMuted = false;
  private portalMuted = false;
  private applyGain(): void {
    const off = this.muted || this.adMuted || this.portalMuted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(off ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }
  /** Silence everything while a portal ad plays. */
  adMute(on: boolean): void { this.adMuted = on; this.applyGain(); }
  /** The portal's own mute setting (CrazyGames). */
  portalMute(on: boolean): void { this.portalMuted = on; this.applyGain(); }

  setMusic(on: boolean): void {
    this.musicOn = on;
    save('music', on);
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.1);
  }

  /** 0 = calm menu, 1 = normal run, 2 = boss */
  setIntensity(k: number): void { this.intensity = k; }

  /** A light tabla-and-drone loop, scheduled a little ahead of time. */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;
    const bpm = this.intensity >= 2 ? 132 : this.intensity >= 1 ? 112 : 92;
    const step = 60 / bpm / 2;
    // raag-like scale on C: Sa Re Ga Pa Dha
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
    while (this.nextBeat < ctx.currentTime + 0.25) {
      const t = this.nextBeat, b = this.beat % 16;
      // tabla: "dha" on 0, 6, 8, 11; "na" ticks on the rest
      if (b === 0 || b === 6 || b === 8 || (b === 11 && this.intensity >= 1)) this.drum(t, 95, 55, 0.35, 0.28);
      else if (b % 2 === 1 || this.intensity >= 2) this.tick(t, 0.06 + (b % 4 === 3 ? 0.04 : 0));
      // drone every bar
      if (b === 0) { this.pad(t, 130.8, step * 16, 0.05); this.pad(t, 196, step * 16, 0.03); }
      // a plucked melody note now and then
      if ((b === 2 || b === 7 || b === 10 || b === 14) && Math.random() < (this.intensity >= 1 ? 0.75 : 0.5)) {
        const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.2 ? 2 : 1);
        this.pluck(t, f, 0.07);
      }
      this.nextBeat += step;
      this.beat++;
    }
  }

  private drum(t: number, f0: number, f1: number, dur: number, vol: number): void {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.musicGain!);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private tick(t: number, vol: number): void {
    const ctx = this.ctx!, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noiseBuf;
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 6;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(f).connect(g).connect(this.musicGain!);
    src.start(t, Math.random()); src.stop(t + 0.08);
    const o = ctx.createOscillator(), g2 = ctx.createGain();
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(380, t + 0.08);
    g2.gain.setValueAtTime(vol * 0.8, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g2).connect(this.musicGain!);
    o.start(t); o.stop(t + 0.1);
  }

  private pad(t: number, f: number, dur: number, vol: number): void {
    const ctx = this.ctx!, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.value = 600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(this.musicGain!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  private pluck(t: number, f: number, vol: number): void {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.4);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(lp).connect(g).connect(this.musicGain!);
    o.start(t); o.stop(t + 0.65);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    save('muted', m);
    this.applyGain();
  }

  suspend(s: boolean): void {
    if (!this.ctx) return;
    if (s) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {});
  }

  rain(intensity: number): void {
    if (this.rainGain && this.ctx) this.rainGain.gain.setTargetAtTime(0.02 + intensity * 0.09, this.ctx.currentTime, 0.4);
  }

  private ok(name: string, gap: number): boolean {
    if (!this.ctx || !this.master || this.muted || this.portalMuted) return false;
    const now = this.ctx.currentTime;
    if ((this.last[name] ?? -1) + gap > now) return false;
    this.last[name] = now;
    return true;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random());
    src.stop(t + dur);
  }

  shoot() { if (this.ok('shoot', 0.06)) this.tone('triangle', 520, 260, 0.08, 0.12); }
  hit() { if (this.ok('hit', 0.04)) this.noise(0.07, 0.25, 1800, 2); }
  pop() { if (this.ok('pop', 0.05)) this.tone('sine', 700, 1300, 0.09, 0.16); }
  croak() { if (this.ok('croak', 0.12)) this.tone('sawtooth', 140, 90, 0.16, 0.1); }
  zap() { if (this.ok('zap', 0.07)) { this.tone('square', 1800, 900, 0.05, 0.06); this.noise(0.06, 0.12, 4000, 4); } }
  coin() { if (this.ok('coin', 0.045)) this.tone('sine', 1320, 1760, 0.07, 0.07); }
  bag() { if (this.ok('bag', 0.08)) { this.noise(0.12, 0.4, 260, 1.5); this.tone('sine', 120, 70, 0.12, 0.2); } }
  hurt() { if (this.ok('hurt', 0.2)) this.tone('sawtooth', 220, 110, 0.18, 0.15); }
  levelUp() {
    if (!this.ok('lvl', 0.3)) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.16, 0.14, i * 0.08));
  }
  thunder() { if (this.ok('thunder', 2)) { this.noise(1.6, 0.6, 120, 0.7); this.noise(0.4, 0.3, 500, 0.8); } }
  warn() { if (this.ok('warn', 0.8)) { this.tone('square', 660, 660, 0.12, 0.08); this.tone('square', 495, 495, 0.14, 0.08, 0.14); } }
  boom() { if (this.ok('boom', 0.08)) { this.noise(0.5, 0.7, 180, 0.8); this.tone('sine', 110, 40, 0.35, 0.3); } }
  roar() { if (this.ok('roar', 1)) { this.tone('sawtooth', 110, 55, 0.9, 0.22); this.noise(0.8, 0.3, 300, 1); } }
  bolt() { if (this.ok('bolt', 0.15)) { this.noise(0.25, 0.4, 2500, 1.2); this.tone('square', 900, 120, 0.2, 0.06); } }
  whoosh() { if (this.ok('whoosh', 0.15)) this.noise(0.18, 0.18, 900, 2); }
  block() { if (this.ok('block', 0.3)) { this.tone('triangle', 880, 440, 0.2, 0.15); this.noise(0.2, 0.2, 1500, 1); } }
  chest() {
    if (!this.ok('chest', 1)) return;
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone('sine', f, f, 0.22, 0.12, i * 0.06));
  }
  click() { if (this.ok('click', 0.05)) this.tone('triangle', 660, 880, 0.05, 0.08); }
  win() {
    if (!this.ok('win', 1)) return;
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.25, 0.14, i * 0.11));
  }
  lose() {
    if (!this.ok('lose', 1)) return;
    [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.3, 0.14, i * 0.18));
  }
}

export const sfx = new Sfx();
