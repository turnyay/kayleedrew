export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private wind: GainNode | null = null;
  private hearth: GainNode | null = null;
  private indoors = true;
  private ice = false;
  private ambienceAt = 0;
  private timer = 0;
  private stepAt = 0;
  muted = false;
  private started = false;
  private noteIndex = 0;

  bind(target: Window): void {
    const boot = () => {
      this.ensure();
      target.removeEventListener("pointerdown", boot);
      target.removeEventListener("keydown", boot);
    };
    target.addEventListener("pointerdown", boot);
    target.addEventListener("keydown", boot);
  }

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    const music = ctx.createGain();
    music.gain.value = 0.052;
    music.connect(master);
    const wind = this.noise(ctx, 420, 0.03);
    wind.connect(master);
    const hearth = this.noise(ctx, 1020, 0.025);
    hearth.connect(master);
    this.ctx = ctx;
    this.master = master;
    this.music = music;
    this.wind = wind;
    this.hearth = hearth;
    this.started = true;
    return ctx;
  }

  private noise(ctx: AudioContext, freq: number, gain: number): GainNode {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    source.start();
    return amp;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    localStorage.setItem("kaylee-drew-muted", muted ? "1" : "0");
    if (this.master) this.master.gain.value = muted ? 0 : 0.22;
    if (!muted) this.ensure();
  }

  loadMute(): void {
    if (localStorage.getItem("kaylee-drew-muted") === "1") this.setMuted(true);
  }

  setScene(zone: string, time: "day" | "night"): void {
    if (!this.hearth || !this.wind || !this.ctx) return;
    this.indoors = zone === "hall" || zone === "wing";
    this.ice = zone === "lake" || zone === "boathouse";
    this.hearth.gain.value = this.indoors ? 0.027 : 0;
    const gust = 1 + 0.32 * Math.sin(this.ctx.currentTime * 0.96);
    this.wind.gain.value = this.indoors ? 0.008 : (time === "night" ? 0.094 : 0.038) * gust;
  }

  update(dt: number): void {
    if (!this.started || this.muted || !this.ctx || !this.music) return;
    this.ambienceAt -= dt;
    if (this.ambienceAt <= 0) {
      if (this.indoors) this.blip(450 + Math.random()*640, 0.027, 0.014);
      else if (this.ice) this.tone(79 + Math.random()*20, 1.8, 0.025, "triangle");
      this.ambienceAt = this.indoors ? 0.14 + Math.random()*0.48 : 3 + Math.random()*7;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    const scale = [261.6, 329.6, 293.7, 392, 329.6, 196, 246.9, 220];
    const freq = scale[this.noteIndex % scale.length] ?? 392;
    this.noteIndex += 1;
    this.tone(freq, 2.4, 0.12, "sine", this.music);
    this.tone(freq*2.002, 0.84, 0.04, "sine", this.music);
    this.timer = 1.35 + (this.noteIndex % 3) * 0.25;
  }

  step(running = false): void {
    const now = performance.now();
    if (now - this.stepAt < (running ? 245 : 320)) return;
    this.stepAt = now;
    this.blip(140 + Math.random() * 40, 0.05, 0.03);
  }

  chime(): void {
    this.tone(660, 0.18, 0.06, "sine");
    this.tone(880, 0.28, 0.04, "sine");
  }

  lock(): void {
    this.tone(180, 0.08, 0.07, "square");
    this.tone(90, 0.16, 0.05, "triangle");
  }

  private blip(freq: number, dur: number, gain: number): void {
    this.tone(freq, dur, gain, "triangle");
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType, dest?: AudioNode): void {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(dest ?? this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }
}
