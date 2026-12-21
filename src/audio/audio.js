import { contact } from "./timbres.js";
import { playBar, scores } from "./regions.js";
import { hash } from "../data/index.js";
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfx = 0.65;
    this.music = 0.28;
    this.muted = false;
    this.playing = false;
    this.nextNote = 0;
    this.note = 0;
    this.counter = 0;
  }
  unlock() {
    try {
      if (!this.activated) return;
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        const a = this.ctx;
        this.master = a.createGain();
        this.master.gain.value = 0.6;
        const compressor = a.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.ratio.value = 4;
        this.filter = a.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 21000;
        this.master.connect(this.filter);
        this.filter.connect(compressor);
        compressor.connect(a.destination);
        this.capture = a.createMediaStreamDestination();
        compressor.connect(this.capture);
        this.ambientGain = a.createGain();
        this.ambientGain.connect(this.master);
        this.sfxGain = a.createGain();
        this.musicGain = a.createGain();
        this.sfxGain.connect(this.master);
        this.musicGain.connect(this.master);
        this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = hash(i, 23) * 2 - 1;
        const reverb = a.createConvolver(),
          impulse = a.createBuffer(2, a.sampleRate * 1.5, a.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const data = impulse.getChannelData(ch);
          for (let i = 0; i < data.length; i++)
            data[i] =
              (hash(i, ch + 89) * 2 - 1) *
              Math.pow(1 - i / data.length, 3) *
              0.35;
        }
        reverb.buffer = impulse;
        const wet = a.createGain();
        wet.gain.value = 0.25;
        this.musicGain.connect(reverb);
        reverb.connect(wet);
        wet.connect(this.master);
        this.apply();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    } catch {}
  }
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(
      this.muted ? 0 : 0.65 * (this.volume ?? 1),
      t,
      0.04,
    );
    this.ambientGain.gain.setTargetAtTime(
      this.playing ? (this.ambient ?? 0.5) : 0,
      t,
      0.09,
    );
    this.sfxGain.gain.setTargetAtTime(this.sfx, t, 0.03);
    this.musicGain.gain.setTargetAtTime(this.playing ? this.music : 0, t, 0.25);
  }
  setPlaying(value) {
    this.playing = value;
    this.apply();
  }
  tone(
    freq,
    time,
    duration,
    volume = 0.1,
    type = "sine",
    target = "sfx",
    endFreq,
  ) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const a = this.ctx,
      o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (endFreq)
      o.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    o.connect(g);
    g.connect(
      target === "music"
        ? this.musicGain
        : target === "ambient"
          ? this.ambientGain
          : this.sfxGain,
    );
    o.start(time);
    o.stop(time + duration + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  noiseSound(time, duration, freq, volume = 0.15, target = "sfx") {
    const a = this.ctx,
      s = a.createBufferSource(),
      f = a.createBiquadFilter(),
      g = a.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.value = freq;
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    s.connect(f);
    f.connect(g);
    g.connect(target === "ambient" ? this.ambientGain : this.sfxGain);
    s.start(time, hash(this.counter++, 5) * 0.5);
    s.stop(time + duration);
    s.onended = () => {
      s.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }
  sound(kind, material = 1) {
    if (!this.ctx || this.ctx.state !== "running" || this.muted) return;
    const t = this.ctx.currentTime,
      v = 0.92 + hash(this.counter++, 19) * 0.16;
    switch (kind) {
      case "equip":
        this.tone(440, t, 0.1, 0.07, "triangle");
        this.tone(660, t + 0.07, 0.15, 0.06);
        break;
      case "impact":
        this.noiseSound(t, 0.08, 900, 0.12);
        this.tone(230, t, 0.13, 0.1, "triangle", "sfx", 140);
        break;
      case "perfect":
        for (const [i, n] of [523, 784, 1046].entries())
          this.tone(n, t + 0.042 * i, 0.24, 0.058, "triangle");
        break;
      case "shield":
        this.tone(420, t, 0.22, 0.1, "triangle", "sfx", 250);
        this.tone(840, t, 0.18, 0.04);
        break;
      case "alert":
        this.tone(330, t, 0.18, 0.06, "triangle");
        this.tone(440, t + 0.12, 0.18, 0.06, "triangle");
        break;
      case "windup":
        this.tone(170, t, 0.45, 0.055, "sine", "sfx", 310);
        break;
      case "bell":
        for (const [i, f] of [659, 831, 988].entries())
          this.tone(
            f * 2 ** (((material % 3) * 2) / 12),
            t + i * 0.09,
            0.8,
            0.06,
          );
        break;
      case "balloon":
        this.noiseSound(t, 0.65, 450, 0.12);
        for (const [i, f] of [392, 523, 659].entries())
          this.tone(f, t + i * 0.12, 0.7, 0.06);
        break;
      case "swing":
        this.noiseSound(t, 0.1, 650, 0.11);
        break;
      case "eat":
        this.noiseSound(t, 0.11, 1700, 0.13);
        this.tone(360 * v, t + 0.07, 0.12, 0.07, "triangle");
        break;
      case "hurt":
        this.tone(180, t, 0.17, 0.09, "sine", "sfx", 110);
        break;
      case "quest":
        for (const [i, f] of [659, 784, 988].entries())
          this.tone(f, t + i * 0.09, 0.3, 0.1);
        break;
      case "reward":
        for (const [i, f] of [523, 659, 784, 1046].entries())
          this.tone(f, t + i * 0.08, 0.4, 0.1);
        break;
      case "lever":
        this.tone(145, t, 0.12, 0.1, "triangle", "sfx", 90);
        this.noiseSound(t, 0.1, 700, 0.1);
        break;
      case "rattle":
        this.tone(420, t, 0.055, 0.055, "triangle");
        break;
      case "swim":
        this.noiseSound(t, 0.22, 1400, 0.13);
        this.tone(280, t, 0.12, 0.035, "sine", "sfx", 170);
        break;
      case "step":
      case "dig":
      case "chip":
        contact(this, material, kind, t, v);
        break;
      case "ui":
        this.tone(625, t, 0.065, 0.039, "sine", "sfx", 810);
        break;
      case "upgrade":
        for (const [i, f] of [523, 784, 880, 1175].entries())
          this.tone(f, t + i * 0.084, 0.35, 0.081);
        break;
      case "place":
        this.noiseSound(t, 0.07, 500, 0.13);
        this.tone(225 * v, t, 0.11, 0.12, "sine", "sfx", 140);
        break;
      case "jump":
        this.tone(240, t, 0.14, 0.07, "sine", "sfx", 390);
        break;
      case "land":
        this.noiseSound(t, 0.12, 400, 0.12);
        break;
      case "water":
        this.noiseSound(t, 0.5, 1200, 0.23);
        this.tone(330, t + 0.1, 0.2, 0.035, "sine", "sfx", 120);
        break;
      case "craft":
        for (const [i, f] of [523, 659, 784].entries())
          this.tone(f, t + i * 0.065, 0.3, 0.07);
        break;
      case "pickup":
        this.tone(740 * v, t, 0.11, 0.06);
        this.tone(990 * v, t + 0.035, 0.13, 0.035);
        break;
      case "door":
        this.tone(130, t, 0.15, 0.06, "triangle", "sfx", 85);
        this.noiseSound(t, 0.08, 450, 0.07);
        break;
      case "feed":
        this.tone(523, t, 0.18, 0.07);
        this.tone(784, t + 0.1, 0.25, 0.06);
        break;
      case "break":
        this.noiseSound(t, 0.25, 2000, 0.18);
        this.tone(140, t, 0.24, 0.07, "triangle", "sfx", 60);
        break;
      default:
        this.tone(550, t, 0.07, 0.04);
    }
  }
  tick(region = "meadow") {
    if (!this.ctx || !this.playing || this.ctx.state !== "running") return;
    playBar(this, region);
  }
}
