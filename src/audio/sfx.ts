type ToneOptions = {
  duration?: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  endFrequency?: number;
};

const MUTE_KEY = 'gift-o-matic-2000:muted';

class SfxEngine {
  muted = false;

  private context: AudioContext | null = null;
  private master: GainNode | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture before playing anything. */
  unlock(): void {
    if (!this.context) {
      const AudioContextConstructor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      this.context = new AudioContextConstructor();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') {
      void this.context.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.context.currentTime, 0.015);
    } else if (!muted) {
      this.unlock();
    }
  }

  toggle(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) this.ui();
    return this.muted;
  }

  private tone(frequency: number, options: ToneOptions = {}): void {
    if (!this.context || !this.master || this.muted) return;
    const { duration = 0.08, type = 'square', volume = 0.14, delay = 0, endFrequency } = options;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  tick(): void {
    this.tone(1250, { duration: 0.028, volume: 0.045 });
  }

  lever(): void {
    this.tone(240, { duration: 0.3, type: 'sawtooth', volume: 0.11, endFrequency: 55 });
    this.tone(90, { duration: 0.09, type: 'square', volume: 0.12, delay: 0.24 });
  }

  stop(): void {
    this.tone(150, { duration: 0.09, type: 'triangle', volume: 0.12, endFrequency: 70 });
    this.tone(70, { duration: 0.1, type: 'square', volume: 0.05 });
  }

  coin(): void {
    this.tone(988, { duration: 0.06, volume: 0.08 });
    this.tone(1319, { duration: 0.1, volume: 0.08, delay: 0.07 });
  }

  jackpot(): void {
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((note, index) => {
      this.tone(note, { duration: 0.16, type: 'square', volume: 0.075, delay: index * 0.085 });
    });
    this.tone(131, { duration: 0.7, type: 'triangle', volume: 0.06, delay: 0.1, endFrequency: 262 });
    this.tone(1976, { duration: 0.22, type: 'square', volume: 0.04, delay: 0.6 });
  }

  ui(): void {
    this.tone(660, { duration: 0.035, volume: 0.045 });
  }

  error(): void {
    this.tone(180, { duration: 0.12, type: 'square', volume: 0.07 });
    this.tone(120, { duration: 0.16, type: 'square', volume: 0.07, delay: 0.12 });
  }
}

export const sfx = new SfxEngine();
