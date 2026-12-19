// audio.js — everything synthesised with WebAudio: a puttering radial engine
// tied to throttle, wind rush tied to speed, ring chimes and landing thumps.
// No audio files, so the game stays a handful of static text files.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new window.AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, gain follows throttle.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind: filtered noise, gain follows airspeed.
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }
  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 34 + plane.throttle * 62 + plane.speed * 0.12 : 0;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.028 + plane.throttle * 0.075, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted || !flying ? 0 : Math.min(0.09, plane.speed * 0.0011), t, 0.15);
  }
  blip(freq, dur = 0.16, type = 'sine', gain = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  ring() { this.blip(880, 0.22, 'sine', 0.18); this.blip(1318, 0.3, 'sine', 0.14, 0.09); }
  thump(hard = false) { this.blip(hard ? 58 : 84, 0.28, 'sine', hard ? 0.4 : 0.22); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.34, 'triangle', 0.18, i * 0.13)); }
  warning() { this.blip(392, 0.14, 'square', 0.07); this.blip(392, 0.14, 'square', 0.07, 0.18); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
