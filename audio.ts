export class ForestAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private ambientStarted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.45, this.ctx.currentTime, 0.06);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.ambientStarted && this.ctx && this.masterGain) {
      this.startAmbience();
      this.ambientStarted = true;
    }
  }

  private startAmbience(): void {
    if (!this.ctx || !this.masterGain) return;
    // Soft filtered noise bed for campfire crackle & forest breeze
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.992 ? 0.9 : 0.12);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.7;

    this.fireGain = this.ctx.createGain();
    this.fireGain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(this.fireGain);
    this.fireGain.connect(this.masterGain);
    noise.start();
  }

  public updateCampfireProximity(dist: number, fuelRatio: number): void {
    if (!this.ctx || !this.fireGain) return;
    const prox = Math.max(0, 1 - dist / 22);
    const target = (0.015 + prox * 0.12) * Math.max(0.2, fuelRatio);
    this.fireGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playChop(): void {
    this.playTone(170, 58, 0.12, 'triangle', 0.35);
    this.playTone(95, 42, 0.1, 'sawtooth', 0.14);
  }

  public playMine(): void {
    this.playTone(540, 220, 0.14, 'square', 0.16);
    this.playTone(150, 60, 0.12, 'triangle', 0.28);
  }

  public playPickup(): void {
    this.playTone(480, 720, 0.11, 'sine', 0.18);
  }

  public playCraft(): void {
    this.playTone(320, 640, 0.14, 'triangle', 0.24);
    setTimeout(() => this.playTone(520, 780, 0.16, 'sine', 0.2), 70);
  }

  public playFireFeed(): void {
    this.playTone(140, 260, 0.22, 'sawtooth', 0.14);
    this.playTone(220, 440, 0.18, 'sine', 0.16);
  }

  public playFlashlight(): void {
    this.playTone(920, 660, 0.045, 'square', 0.11);
  }

  public playHurt(): void {
    this.playTone(140, 48, 0.24, 'sawtooth', 0.36);
  }

  public playWolfGrowl(): void {
    this.playTone(115, 62, 0.35, 'sawtooth', 0.22);
  }

  public playDeerHorn(): void {
    // Low ominous brass-like forest call
    this.playTone(92, 68, 0.9, 'sawtooth', 0.25);
    this.playTone(138, 102, 0.85, 'triangle', 0.2);
  }

  public playRescue(): void {
    this.playTone(440, 554, 0.16, 'sine', 0.22);
    setTimeout(() => this.playTone(554, 659, 0.2, 'sine', 0.22), 110);
    setTimeout(() => this.playTone(659, 880, 0.32, 'sine', 0.25), 220);
  }

  public playDawn(): void {
    this.playTone(330, 495, 0.35, 'sine', 0.16);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
