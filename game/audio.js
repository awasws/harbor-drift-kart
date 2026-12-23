// Harbor Drift — synthesized sound effects (WebAudio, no audio files).
'use strict';
const HD = window.HD;
HD.audio = {
  ctx: null,
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  },
  count(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.07); },
  pickup() { this.tone(660, 0.12, 'triangle', 0.08, 990); },
  boost() { this.tone(220, 0.45, 'sawtooth', 0.05, 880); },
  shield() { this.tone(520, 0.3, 'sine', 0.08, 780); },
  drop() { this.tone(300, 0.2, 'sine', 0.06, 140); },
  spin() { this.tone(700, 0.5, 'square', 0.06, 160); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, 'triangle', 0.09), i * 140)); },
  // little two-stroke engine hum whose pitch follows the player's speed
  engine(speedFrac, boosting) {
    if (!this.ctx) return;
    if (!this.eng) {
      this.eng = this.ctx.createOscillator(); this.engGain = this.ctx.createGain();
      this.eng.type = 'sawtooth'; this.engGain.gain.value = 0.0;
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
      this.eng.connect(filt).connect(this.engGain).connect(this.ctx.destination);
      this.eng.start();
    }
    const t = this.ctx.currentTime;
    this.eng.frequency.setTargetAtTime(55 + speedFrac * 165 + (boosting ? 40 : 0), t, 0.06);
    this.engGain.gain.setTargetAtTime(0.018 + speedFrac * 0.02, t, 0.1);
  }
};
