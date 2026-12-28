import type { GameEventType } from './core/game.js';

export class SoundManager {
  private context: AudioContext | undefined;
  private enabled: boolean;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  async unlock(): Promise<void> {
    if (!this.enabled) {
      return;
    }

    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  play(type: GameEventType): void {
    if (!this.enabled || !this.context) {
      return;
    }

    if (type === 'jump') {
      this.tone(380, 620, 0.11, 'sine', 0.045);
    } else if (type === 'dive') {
      this.tone(340, 170, 0.1, 'triangle', 0.035);
    } else if (type === 'fish') {
      this.tone(720, 980, 0.09, 'sine', 0.04);
    } else if (type === 'nearMiss') {
      this.tone(760, 1120, 0.08, 'sine', 0.035);
      this.tone(980, 1320, 0.09, 'sine', 0.03, 0.07);
    } else if (type === 'combo') {
      this.tone(520, 760, 0.12, 'triangle', 0.04);
    } else if (type === 'turbo') {
      this.tone(440, 660, 0.2, 'sine', 0.055);
      this.tone(554, 830, 0.22, 'sine', 0.045, 0.08);
      this.tone(659, 988, 0.25, 'sine', 0.04, 0.16);
      this.vibrate(45);
    } else if (type === 'smash') {
      this.tone(240, 90, 0.12, 'square', 0.035);
    } else if (type === 'crash') {
      this.tone(190, 55, 0.28, 'sawtooth', 0.065);
      this.vibrate([35, 35, 55]);
    }
  }

  private tone(
    startFrequency: number,
    endFrequency: number,
    duration: number,
    waveform: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.context) {
      return;
    }

    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(startFrequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  private vibrate(pattern: number | number[]): void {
    if (this.enabled && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  }
}
