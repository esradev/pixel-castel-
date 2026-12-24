// Crownhold — Synthesized Medieval / Retro Sound Effects
// Pure Web Audio API. Zero external audio assets.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'square', gainVal = 0.06, endFreq = null, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.playTone(460, 0.06, 'triangle', 0.045, 560);
  }

  playMove() {
    this.playTone(320, 0.06, 'triangle', 0.04, 420);
  }

  playBuild() {
    this.playTone(170, 0.07, 'square', 0.05, 100);
    this.playTone(240, 0.08, 'triangle', 0.05, 140, 0.08);
  }

  playBuildComplete() {
    this.playTone(392, 0.09, 'triangle', 0.055, null, 0);
    this.playTone(494, 0.09, 'triangle', 0.055, null, 0.09);
    this.playTone(587, 0.16, 'triangle', 0.06, null, 0.18);
  }

  playChop() {
    this.playTone(150, 0.07, 'square', 0.045, 72);
    this.playTone(280, 0.05, 'triangle', 0.03, 180, 0.02);
  }

  playMine() {
    this.playTone(880, 0.06, 'square', 0.03, 520);
    this.playTone(620, 0.09, 'triangle', 0.035, 290, 0.03);
  }

  playSword() {
    this.playTone(620, 0.05, 'sawtooth', 0.03, 240);
  }

  playBow() {
    this.playTone(260, 0.08, 'triangle', 0.035, 120);
  }

  playHit() {
    this.playTone(165, 0.06, 'square', 0.035, 75);
  }

  playCoin() {
    this.playTone(988, 0.06, 'sine', 0.035, 1318);
  }

  playGather() {
    this.playTone(420, 0.05, 'triangle', 0.032, 540);
    this.playTone(620, 0.05, 'triangle', 0.024, 700, 0.035);
  }

  playHorn() {
    this.playTone(196, 0.25, 'sawtooth', 0.05, 196, 0);
    this.playTone(262, 0.35, 'sawtooth', 0.05, 256, 0.22);
    this.playTone(196, 0.42, 'sawtooth', 0.045, 190, 0.54);
  }

  playTrain() {
    this.playTone(330, 0.08, 'triangle', 0.045, 440);
    this.playTone(523, 0.12, 'triangle', 0.045, 523, 0.09);
  }

  playError() {
    this.playTone(180, 0.09, 'sawtooth', 0.045, 120);
  }

  playVictory() {
    this.playTone(392, 0.12, 'triangle', 0.06, null, 0);
    this.playTone(494, 0.12, 'triangle', 0.06, null, 0.12);
    this.playTone(587, 0.12, 'triangle', 0.06, null, 0.24);
    this.playTone(784, 0.36, 'triangle', 0.07, null, 0.36);
  }

  playDefeat() {
    this.playTone(262, 0.2, 'sawtooth', 0.05, null, 0);
    this.playTone(233, 0.2, 'sawtooth', 0.05, null, 0.22);
    this.playTone(196, 0.45, 'sawtooth', 0.055, 165, 0.44);
  }
}

export const sound = new SoundEngine();
