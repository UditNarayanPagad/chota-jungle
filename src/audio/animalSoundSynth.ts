import type { CreatureId, FoodItem, WeatherMode } from '../data/creatures';

export type SpeechLang = 'en' | 'hi';

type Curve = [number, number][];

interface FormantTrack {
  f: Curve; // [timeOffset, hz]
  q: number;
  g: number;
}

interface ToneOpts {
  start: number;
  dur: number;
  f0?: Curve; // [timeOffset, hz]; if omitted -> noise only
  rolloff?: number; // 0.5 = bright/buzzy, 2 = soft/flute-like
  harmonics?: number;
  vibrato?: { rate: number; depth: number; delay?: number }; // depth in cents
  jitter?: number; // cents of organic pitch wobble
  formants?: FormantTrack[];
  noise?: number; // breath/turbulence level relative to voiced source
  amp: Curve; // [timeOffset, gain]
  growl?: { rate: number; depth: number }; // amplitude modulation
  distortion?: number;
  pan?: number;
  gain?: number;
}

interface BioVoiceOpts {
  start: number;
  dur: number;
  /** Fundamental frequency contour [timeOffsetSec, Hz] */
  f0: Curve;
  /** Primary FM modulator frequency ratio (e.g. 1.0 brass/reed, 1.38 canine chaos, 1.52 avian grit) */
  modRatio?: number;
  /** Dynamic FM modulation depth curve [timeOffsetSec, modIndex (0..4)] */
  modIndex?: Curve;
  /** Optional second FM modulator for big-cat/canine subharmonic roughness */
  subModHz?: number;
  subModDepth?: number;
  /** Breath / lung turbulence mixed INTO the same vocal tract cavity (0..1.5) */
  breath?: number;
  /** Broad anatomical cavity resonances (low Q 1.2..3.8 for realistic organic timbre) */
  cavities: { freq: Curve; q: number; gain: number }[];
  /** Natural lip/beak lowpass ceiling (Hz) to remove synthetic digital harshness */
  lowpass?: number;
  /** Amplitude envelope [timeOffsetSec, gain] */
  amp: Curve;
  /** Subtle biological pitch jitter in cents */
  jitter?: number;
  /** Optional vibrato / lip-flutter */
  vibrato?: { rate: number; depth: number; delay?: number };
  /** Soft glottal saturation (0..1) */
  drive?: number;
  /** Optional larynx amplitude flutter (purr/growl) */
  flutter?: { rate: number; depth: number };
  pan?: number;
  gain?: number;
}

type Vowel = 'aa' | 'ow' | 'oo' | 'ee' | 'eh' | 'uh' | 'ih';

const VOWELS: Record<Vowel, [number, number, number]> = {
  aa: [780, 1180, 2600],
  ow: [560, 920, 2450],
  oo: [330, 800, 2500],
  ee: [320, 2350, 3050],
  eh: [560, 1850, 2550],
  uh: [620, 1250, 2450],
  ih: [400, 2000, 2800],
};

/** Build 3 formant tracks gliding through a sequence of vowels. */
function vowelTracks(seq: [number, Vowel][], scale = 1, q: [number, number, number] = [4, 5, 6]): FormantTrack[] {
  const gains = [1.0, 0.7, 0.4];
  return [0, 1, 2].map((i) => ({
    f: seq.map(([t, v]) => [t, VOWELS[v][i] * scale] as [number, number]),
    q: q[i],
    g: gains[i],
  }));
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const vary = (x: number, pct: number) => x * (1 + (Math.random() * 2 - 1) * pct);

/**
 * Bioacoustic Web Audio API sound engine for Chota Jungle.
 * Uses physical FM vocal-fold/brass/syrinx models coupled with anatomical throat/beak
 * cavity resonators, organic breath turbulence, natural outdoor reverb, and a kid-safe
 * DynamicsCompressorNode limiter.
 */
class AnimalSoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbIn: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private jitterBuffer: AudioBuffer | null = null;
  private waveCache = new Map<string, PeriodicWave>();
  private curveCache = new Map<number, Float32Array<ArrayBuffer>>();
  private masterVolume = 0.85;
  private muted = false;

  // Dance music state
  private danceTimer: number | null = null;
  private danceStep = 0;
  private dancePhrase: [number, number, number][] = [];
  private droneNodes: AudioScheduledSourceNode[] = [];
  private droneGain: GainNode | null = null;

  // Ambience state
  private ambientGain: GainNode | null = null;
  private ambientDuckGain: GainNode | null = null;
  private ambientDucked = false;
  private ambientSources: AudioScheduledSourceNode[] = [];
  private ambientTimers: number[] = [];
  private ambientToken = 0;

  // Speech state
  private voices: SpeechSynthesisVoice[] = [];
  private speechWatchdog: number | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => {
        this.voices = window.speechSynthesis.getVoices();
      };
      load();
      try {
        window.speechSynthesis.addEventListener('voiceschanged', load);
      } catch {
        // ignore
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Context, routing, helpers
  // ---------------------------------------------------------------------------
  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      const ctx = this.ctx;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-15, ctx.currentTime);
      this.compressor.knee.setValueAtTime(22, ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, ctx.currentTime);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, ctx.currentTime);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(ctx, 2.5);
      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(ctx, 2.5);
      this.jitterBuffer = this.createJitterBuffer(ctx, 2.0);

      // Natural outdoor courtyard/forest slapback + diffuse reverb
      const convolver = ctx.createConvolver();
      convolver.buffer = this.createImpulse(ctx, 1.45, 3.0);
      this.reverbIn = ctx.createGain();
      this.reverbIn.gain.value = 1;
      const reverbLp = ctx.createBiquadFilter();
      reverbLp.type = 'lowpass';
      reverbLp.frequency.value = 3400;
      const reverbOut = ctx.createGain();
      reverbOut.gain.value = 0.45;
      this.reverbIn.connect(convolver);
      convolver.connect(reverbLp);
      reverbLp.connect(reverbOut);
      reverbOut.connect(this.compressor);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getDestination(): AudioNode {
    this.ensureContext();
    return this.compressor!;
  }

  /** A gain bus feeding both the dry output and the outdoor reverb (optionally auto-disconnects after ttlMs). */
  public getBus(volume = 1, wet = 0.2, ttlMs = 0): GainNode {
    const ctx = this.ensureContext();
    const g = ctx.createGain();
    g.gain.value = volume;
    g.connect(this.compressor!);
    let w: GainNode | null = null;
    if (wet > 0.001) {
      w = ctx.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(this.reverbIn!);
    }
    if (ttlMs > 0) {
      window.setTimeout(() => {
        try {
          g.disconnect();
          w?.disconnect();
        } catch {
          // ignore
        }
      }, ttlMs);
    }
    return g;
  }

  /** Gently duck ambient jungle sounds while the child is talking into the microphone */
  public duckAmbience(ducked: boolean): void {
    this.ambientDucked = ducked;
    if (this.ambientDuckGain && this.ctx) {
      this.ambientDuckGain.gain.setTargetAtTime(ducked ? 0.14 : 1.0, this.ctx.currentTime, 0.12);
    }
  }

  public setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.03);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.03);
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.14 * white) / 1.14;
      data[i] = white * 0.65 + last * 0.6;
    }
    return buffer;
  }

  /** Warm Paul Kellet pink noise — sounds natural like real breath, wind, and animal lung airflow */
  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.16;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  /** Smooth random walk (+/-1) used for organic pitch jitter. */
  private createJitterBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let v = 0;
    let max = 0.0001;
    for (let i = 0; i < length; i++) {
      v += (Math.random() * 2 - 1 - v) * 0.004;
      data[i] = v;
      max = Math.max(max, Math.abs(v));
    }
    for (let i = 0; i < length; i++) data[i] /= max;
    return buffer;
  }

  private createImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Subtle natural outdoor early reflection around 25-45ms + soft air tail
        const early = i > ctx.sampleRate * 0.022 && i < ctx.sampleRate * 0.045 ? 1.35 : 1.0;
        const n = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * early;
        lp += (n - lp) * 0.38;
        data[i] = lp;
      }
    }
    return buffer;
  }

  private getWave(ctx: AudioContext, rolloff: number, n: number): PeriodicWave {
    const key = `${rolloff}-${n}`;
    let wave = this.waveCache.get(key);
    if (!wave) {
      const real = new Float32Array(n + 1);
      const imag = new Float32Array(n + 1);
      for (let h = 1; h <= n; h++) imag[h] = 1 / Math.pow(h, rolloff);
      wave = ctx.createPeriodicWave(real, imag);
      this.waveCache.set(key, wave);
    }
    return wave;
  }

  private getCurve(amount: number): Float32Array<ArrayBuffer> {
    const key = Math.round(amount * 100);
    let curve = this.curveCache.get(key);
    if (!curve) {
      const n = 1024;
      curve = new Float32Array(n);
      const k = amount * 16 + 1.2;
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        // Warm asymmetric tanh-like glottal saturation (rich organic even+odd harmonics, never harsh clipping)
        curve[i] = Math.tanh((x + 0.08 * amount) * k) / Math.tanh(k);
      }
      this.curveCache.set(key, curve);
    }
    return curve;
  }

  private newNoiseSource(ctx: AudioContext, loop = true, pink = false): AudioBufferSourceNode {
    const src = ctx.createBufferSource();
    src.buffer = pink ? this.pinkNoiseBuffer : this.noiseBuffer;
    src.loop = loop;
    return src;
  }

  /**
   * Physical Bioacoustic Voice Synthesizer:
   * Dynamic FM vocal folds / lip-reed / syrinx + breath airflow fused through broad
   * anatomical throat/snout/beak cavities + soft glottal saturation + lip radiation lowpass.
   */
  private bioVoice(ctx: AudioContext, out: AudioNode, o: BioVoiceOpts): void {
    const t0 = o.start;
    const end = t0 + o.dur + 0.09;
    const tractIn = ctx.createGain();
    const stops: AudioScheduledSourceNode[] = [];

    // 1. Primary biological carrier oscillator
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    const f0Start = Math.max(24, o.f0[0][1]);
    carrier.frequency.setValueAtTime(f0Start, t0);
    for (let i = 1; i < o.f0.length; i++) {
      carrier.frequency.exponentialRampToValueAtTime(Math.max(24, o.f0[i][1]), t0 + o.f0[i][0]);
    }

    // 2. Dynamic FM harmonic modulator (tracks f0 * modRatio — creates organic brass/reed/vocal-fold grit!)
    if (o.modRatio && o.modIndex && o.modIndex.length > 0) {
      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(Math.max(18, f0Start * o.modRatio), t0);
      for (let i = 1; i < o.f0.length; i++) {
        mod.frequency.exponentialRampToValueAtTime(
          Math.max(18, o.f0[i][1] * o.modRatio),
          t0 + o.f0[i][0]
        );
      }
      const modGain = ctx.createGain();
      // Scale FM deviation in Hz relative to instantaneous pitch
      const avgF0 = o.f0.reduce((s, p) => s + p[1], 0) / o.f0.length;
      modGain.gain.setValueAtTime(o.modIndex[0][1] * avgF0, t0);
      for (let i = 1; i < o.modIndex.length; i++) {
        modGain.gain.linearRampToValueAtTime(o.modIndex[i][1] * avgF0, t0 + o.modIndex[i][0]);
      }
      mod.connect(modGain).connect(carrier.frequency);
      mod.start(t0);
      stops.push(mod);
    }

    // 3. Optional inharmonic sub-laryngeal chaos (gives tigers & dogs unmistakable organic vocal-fold roughness)
    if (o.subModHz && o.subModDepth) {
      const subMod = ctx.createOscillator();
      subMod.type = 'triangle';
      subMod.frequency.setValueAtTime(o.subModHz, t0);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(o.subModDepth, t0);
      subMod.connect(subGain).connect(carrier.frequency);
      subMod.start(t0);
      stops.push(subMod);
    }

    // 4. Organic pitch micro-jitter + vibrato
    if (o.jitter && this.jitterBuffer) {
      const jit = ctx.createBufferSource();
      jit.buffer = this.jitterBuffer;
      jit.loop = true;
      const jg = ctx.createGain();
      jg.gain.value = o.jitter;
      jit.connect(jg).connect(carrier.detune);
      jit.start(t0, Math.random());
      stops.push(jit);
    }
    if (o.vibrato) {
      const vib = ctx.createOscillator();
      vib.frequency.value = o.vibrato.rate;
      const vg = ctx.createGain();
      vg.gain.setValueAtTime(0, t0);
      vg.gain.linearRampToValueAtTime(o.vibrato.depth, t0 + (o.vibrato.delay ?? 0.04) + 0.08);
      vib.connect(vg).connect(carrier.detune);
      vib.start(t0);
      stops.push(vib);
    }

    carrier.connect(tractIn);
    carrier.start(t0);
    stops.push(carrier);

    // 5. Turbulent lung/nostril breath airflow fused directly into the vocal tract
    if (o.breath && o.breath > 0.001) {
      const ns = this.newNoiseSource(ctx, true, true);
      const ng = ctx.createGain();
      ng.gain.value = o.breath;
      ns.connect(ng).connect(tractIn);
      ns.start(t0, Math.random());
      stops.push(ns);
    }

    // 6. Soft glottal nonlinear warmth BEFORE cavity resonance (physically accurate!)
    let preCavity: AudioNode = tractIn;
    if (o.drive && o.drive > 0.01) {
      const ws = ctx.createWaveShaper();
      ws.curve = this.getCurve(o.drive);
      ws.oversample = '2x';
      preCavity.connect(ws);
      preCavity = ws;
    }

    // 7. Broad anatomical throat / chest / trunk / beak cavities
    const cavitySum = ctx.createGain();
    if (o.cavities.length > 0) {
      for (const cav of o.cavities) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = cav.q;
        bp.frequency.setValueAtTime(cav.freq[0][1], t0);
        for (let i = 1; i < cav.freq.length; i++) {
          bp.frequency.exponentialRampToValueAtTime(Math.max(40, cav.freq[i][1]), t0 + cav.freq[i][0]);
        }
        const g = ctx.createGain();
        g.gain.value = cav.gain;
        preCavity.connect(bp).connect(g).connect(cavitySum);
      }
      // Slight direct bleed (18%) keeps body warmth & natural fullness
      const bleed = ctx.createGain();
      bleed.gain.value = 0.18;
      preCavity.connect(bleed).connect(cavitySum);
    } else {
      preCavity.connect(cavitySum);
    }

    // 8. Natural biological radiation lowpass (eliminates metallic digital edge)
    let postNode: AudioNode = cavitySum;
    if (o.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(o.lowpass, t0);
      lp.Q.value = 0.7;
      postNode.connect(lp);
      postNode = lp;
    }

    // 9. Amplitude envelope
    const amp = ctx.createGain();
    const peak = o.gain ?? 1;
    amp.gain.setValueAtTime(0.0001, t0);
    for (const [t, v] of o.amp) {
      amp.gain.linearRampToValueAtTime(Math.max(0.0001, v * peak), t0 + t);
    }
    postNode.connect(amp);
    postNode = amp;

    // 10. Optional laryngeal flutter (purr / elephant lip-flutter / growl pulse)
    if (o.flutter) {
      const am = ctx.createGain();
      am.gain.value = 1 - o.flutter.depth * 0.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = o.flutter.rate;
      const lg = ctx.createGain();
      lg.gain.value = o.flutter.depth * 0.5;
      lfo.connect(lg).connect(am.gain);
      lfo.start(t0);
      stops.push(lfo);
      postNode.connect(am);
      postNode = am;
    }

    if (o.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = o.pan;
      postNode.connect(panner);
      postNode = panner;
    }

    postNode.connect(out);
    stops.forEach((s) => s.stop(end));
  }

  /**
   * Core source-filter voice (used for melodic dance flute/tabla/ambience and tonal accents).
   */
  private tone(ctx: AudioContext, out: AudioNode, o: ToneOpts): void {
    const t0 = o.start;
    const end = t0 + o.dur + 0.08;
    const bankIn = ctx.createGain();
    const stops: AudioScheduledSourceNode[] = [];

    if (o.f0 && o.f0.length > 0) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.getWave(ctx, o.rolloff ?? 1, o.harmonics ?? 32));
      osc.frequency.setValueAtTime(o.f0[0][1], t0);
      for (let i = 1; i < o.f0.length; i++) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f0[i][1]), t0 + o.f0[i][0]);
      }

      if (o.vibrato) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = o.vibrato.rate;
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t0);
        depth.gain.linearRampToValueAtTime(o.vibrato.depth, t0 + (o.vibrato.delay ?? 0.05) + 0.1);
        lfo.connect(depth).connect(osc.detune);
        lfo.start(t0);
        stops.push(lfo);
      }
      if (o.jitter && this.jitterBuffer) {
        const jit = ctx.createBufferSource();
        jit.buffer = this.jitterBuffer;
        jit.loop = true;
        const jg = ctx.createGain();
        jg.gain.value = o.jitter;
        jit.connect(jg).connect(osc.detune);
        jit.start(t0, Math.random());
        stops.push(jit);
      }
      osc.connect(bankIn);
      osc.start(t0);
      stops.push(osc);
    }

    if (o.noise !== undefined || !o.f0) {
      const ns = this.newNoiseSource(ctx, true, true);
      const ng = ctx.createGain();
      ng.gain.value = o.f0 ? (o.noise ?? 0) : 1;
      ns.connect(ng).connect(bankIn);
      ns.start(t0, Math.random() * 1.0);
      stops.push(ns);
    }

    const mix = ctx.createGain();
    if (o.formants && o.formants.length > 0) {
      for (const fm of o.formants) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = fm.q;
        bp.frequency.setValueAtTime(fm.f[0][1], t0);
        for (let i = 1; i < fm.f.length; i++) {
          bp.frequency.linearRampToValueAtTime(fm.f[i][1], t0 + fm.f[i][0]);
        }
        const g = ctx.createGain();
        g.gain.value = fm.g * 2.1;
        bankIn.connect(bp);
        bp.connect(g);
        g.connect(mix);
      }
    } else {
      bankIn.connect(mix);
    }

    const amp = ctx.createGain();
    const peak = o.gain ?? 1;
    amp.gain.setValueAtTime(0.0001, t0);
    for (const [t, v] of o.amp) {
      amp.gain.linearRampToValueAtTime(Math.max(0.0001, v * peak), t0 + t);
    }
    mix.connect(amp);

    let node: AudioNode = amp;
    if (o.growl) {
      const am = ctx.createGain();
      am.gain.value = 1 - o.growl.depth / 2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = o.growl.rate;
      const lg = ctx.createGain();
      lg.gain.value = o.growl.depth / 2;
      lfo.connect(lg).connect(am.gain);
      lfo.start(t0);
      stops.push(lfo);
      node.connect(am);
      node = am;
    }
    if (o.distortion) {
      const ws = ctx.createWaveShaper();
      ws.curve = this.getCurve(o.distortion);
      ws.oversample = '2x';
      node.connect(ws);
      node = ws;
    }
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      node.connect(p);
      node = p;
    }
    node.connect(out);
    stops.forEach((s) => s.stop(end));
  }

  // ---------------------------------------------------------------------------
  // UI sounds
  // ---------------------------------------------------------------------------
  public playPop(pitch = 520): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 0.8, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.35, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.getBus(1, 0.08, 350));
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playStarChime(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const bus = this.getBus(1, 0.28, 1800);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.075;
      [1, 2.01].forEach((mult, k) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * mult, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(k === 0 ? 0.14 : 0.035, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain).connect(bus);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Species reactions (pet / tickle)
  // ---------------------------------------------------------------------------
  public playPetSound(creatureId: CreatureId): void {
    const ctx = this.ensureContext();
    const s = ctx.currentTime + 0.01;
    const bus = this.getBus(0.88, 0.18, 2000);
    switch (creatureId) {
      case 'shera':
        // Warm happy dog sigh + soft content whine
        this.bioVoice(ctx, bus, {
          start: s, dur: 0.48,
          f0: [[0, 420], [0.16, 610], [0.48, 390]],
          modRatio: 1.0, modIndex: [[0, 0.45], [0.48, 0.15]],
          breath: 0.35, jitter: 22, vibrato: { rate: 6.5, depth: 28 },
          cavities: [{ freq: [[0, 720]], q: 1.8, gain: 1.0 }, { freq: [[0, 1500]], q: 2.2, gain: 0.5 }],
          lowpass: 2600, amp: [[0.04, 0.5], [0.28, 0.42], [0.48, 0.0001]],
        });
        break;
      case 'gaju':
        this.synthElephantRumble(ctx, bus, s, 0.95);
        break;
      case 'raja':
        this.synthTigerPurr(ctx, bus, s, 0.9);
        break;
      case 'mayur':
        [0, 0.19].forEach((o, i) => {
          this.bioVoice(ctx, bus, {
            start: s + o, dur: 0.16,
            f0: [[0, 680 + i * 95], [0.09, 860 + i * 80], [0.16, 740]],
            modRatio: 1.0, modIndex: [[0, 0.35], [0.16, 0.1]],
            breath: 0.14, cavities: [{ freq: [[0, 1200]], q: 2.2, gain: 1.0 }],
            lowpass: 3400, amp: [[0.02, 0.42], [0.1, 0.32], [0.16, 0.0001]],
          });
        });
        break;
      case 'mitthu':
        this.bioVoice(ctx, bus, {
          start: s, dur: 0.32,
          f0: [[0, 1550], [0.14, 2150], [0.32, 1820]],
          modRatio: 1.0, modIndex: [[0, 0.25], [0.32, 0.08]],
          vibrato: { rate: 8, depth: 32 }, breath: 0.08,
          cavities: [{ freq: [[0, 2200]], q: 1.6, gain: 1.0 }],
          lowpass: 5200, amp: [[0.025, 0.42], [0.22, 0.35], [0.32, 0.0001]],
        });
        break;
      case 'chintu':
        this.synthMonkeySmack(ctx, bus, s);
        break;
    }
  }

  public playTickleGiggle(creatureId: CreatureId): void {
    const ctx = this.ensureContext();
    const s = ctx.currentTime + 0.01;
    const bus = this.getBus(0.9, 0.16, 1800);
    switch (creatureId) {
      case 'shera':
        // Playful panting dog play-snort + happy mini yip
        for (let i = 0; i < 4; i++) {
          this.tone(ctx, bus, {
            start: s + i * 0.11, dur: 0.08,
            formants: [{ f: [[0, 1100 + (i % 2) * 350]], q: 1.5, g: 0.9 }],
            amp: [[0.01, 0.48], [0.08, 0.0001]],
          });
        }
        this.synthBark(ctx, bus, s + 0.42, 340, 0.12, 0.25);
        break;
      case 'gaju':
        this.synthWaterSnort(ctx, bus, s);
        break;
      case 'raja':
        this.synthTigerChuff(ctx, bus, s);
        break;
      case 'mayur':
        this.synthFeatherRustle(ctx, bus, s);
        break;
      case 'mitthu':
        this.synthParrotTrill(ctx, bus, s);
        break;
      case 'chintu':
        this.synthMonkeyChatter(ctx, bus, s);
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Eating
  // ---------------------------------------------------------------------------
  public playEatSound(style: FoodItem['crunchStyle']): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const bus = this.getBus(1, 0.08, 1800);

    if (style === 'slurp') {
      for (let i = 0; i < 3; i++) {
        this.tone(ctx, bus, {
          start: now + i * 0.26, dur: 0.22,
          formants: [{ f: [[0, 500], [0.1, 1500], [0.22, 700]], q: 2.5, g: 0.9 }],
          amp: [[0.02, 0.48], [0.12, 0.48], [0.22, 0.0001]],
        });
        this.tone(ctx, bus, {
          start: now + i * 0.26 + 0.08, dur: 0.1, f0: [[0, 290], [0.1, 155]], rolloff: 2.2,
          amp: [[0.01, 0.32], [0.1, 0.0001]],
        });
      }
      return;
    }

    const bites = style === 'nibble' ? 6 : 3;
    const spacing = style === 'nibble' ? 0.13 : 0.24;
    for (let i = 0; i < bites; i++) {
      const t = now + i * spacing + rand(0, 0.02);
      const cf = style === 'crunch' ? rand(1700, 2400) : style === 'nibble' ? rand(2600, 3400) : rand(900, 1400);
      for (let k = 0; k < (style === 'crunch' ? 4 : 2); k++) {
        this.tone(ctx, bus, {
          start: t + k * 0.018, dur: 0.045,
          formants: [{ f: [[0, cf * rand(0.8, 1.3)]], q: 1.5, g: 1.0 }],
          amp: [[0.003, 0.72], [0.045, 0.0001]],
        });
      }
      this.tone(ctx, bus, {
        start: t, dur: 0.09, f0: [[0, style === 'nibble' ? 320 : 165], [0.085, 78]], rolloff: 2.3,
        amp: [[0.004, 0.45], [0.085, 0.0001]],
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Bioacoustic Indian Animal & Bird Calls (All 18 calls)
  // ---------------------------------------------------------------------------
  public playAnimalCall(callId: string, volumeScale = 1.0): void {
    const ctx = this.ensureContext();
    const s = ctx.currentTime + 0.01;
    const bus = this.getBus(volumeScale, 0.22, 3600);

    switch (callId) {
      case 'shera_happy':
        this.synthBark(ctx, bus, s, 295, 0.145, 0.38);
        this.synthBark(ctx, bus, s + 0.24, 330, 0.155, 0.34);
        break;
      case 'shera_alert':
        this.synthBark(ctx, bus, s, 185, 0.20, 0.72);
        this.synthBark(ctx, bus, s + 0.34, 172, 0.22, 0.78);
        this.synthBark(ctx, bus, s + 0.72, 165, 0.24, 0.80);
        break;
      case 'shera_yip':
        this.synthYip(ctx, bus, s, 1.0);
        this.synthYip(ctx, bus, s + 0.26, 1.1);
        this.synthWhine(ctx, bus, s + 0.56);
        break;
      case 'gaju_trumpet':
        this.synthTrumpet(ctx, bus, s);
        break;
      case 'gaju_rumble':
        this.synthElephantRumble(ctx, bus, s, 1.75);
        break;
      case 'gaju_snort':
        this.synthWaterSnort(ctx, bus, s);
        break;
      case 'raja_roar':
        this.synthTigerRoar(ctx, bus, s);
        break;
      case 'raja_chuff':
        this.synthTigerChuff(ctx, bus, s);
        break;
      case 'raja_purr':
        this.synthTigerPurr(ctx, bus, s, 1.0);
        this.synthTigerPurr(ctx, bus, s + 0.78, 0.9);
        break;
      case 'mayur_call':
        this.synthPeacockCall(ctx, bus, s, 1.0);
        this.synthPeacockCall(ctx, bus, s + 1.12, 0.96);
        break;
      case 'mayur_rustle':
        this.synthFeatherRustle(ctx, bus, s);
        break;
      case 'mayur_song':
        this.synthPeacockSong(ctx, bus, s);
        break;
      case 'mitthu_squawk':
        this.synthParrotSquawk(ctx, bus, s, 1.0);
        this.synthParrotSquawk(ctx, bus, s + 0.23, 1.08);
        this.synthParrotSquawk(ctx, bus, s + 0.47, 0.96);
        break;
      case 'mitthu_whistle':
        this.synthParrotWhistle(ctx, bus, s);
        break;
      case 'mitthu_trill':
        this.synthParrotTrill(ctx, bus, s);
        break;
      case 'chintu_chatter':
        this.synthMonkeyChatter(ctx, bus, s);
        break;
      case 'chintu_whoop':
        this.synthMonkeyWhoop(ctx, bus, s);
        break;
      case 'chintu_smack':
        this.synthMonkeySmack(ctx, bus, s);
        break;
      default:
        this.playPop(600);
        break;
    }
  }

  // ----- 1. Shera — Indian Pariah Dog (Authentic Canine Acoustics) -----
  private synthBark(ctx: AudioContext, out: AudioNode, s: number, baseHz: number, dur: number, grit: number): void {
    const b = vary(baseHz, 0.05);
    // 1. Sub-glottal chest diaphragm thump ("B-")
    this.tone(ctx, out, {
      start: s, dur: 0.048,
      f0: [[0, b * 0.65], [0.045, b * 0.28]],
      rolloff: 2.6, harmonics: 6,
      amp: [[0.004, 0.62], [0.048, 0.0001]],
    });
    // 2. Husky explosive canine vocal-fold bark (inharmonic FM chaos + breath in broad snout/chest cavity!)
    this.bioVoice(ctx, out, {
      start: s + 0.008, dur,
      f0: [[0, b * 0.92], [dur * 0.16, b * 1.38], [dur * 0.55, b * 0.85], [dur, b * 0.52]],
      modRatio: 1.37,
      modIndex: [[0, 1.5 + grit * 1.1], [dur * 0.28, 1.1 + grit * 0.7], [dur, 0.3]],
      subModHz: 38 + grit * 18,
      subModDepth: 18 + grit * 34,
      breath: 0.58 + grit * 0.35,
      jitter: 36,
      drive: 0.35 + grit * 0.35,
      cavities: [
        { freq: [[0, 560], [dur, 380]], q: 1.6, gain: 1.25 },
        { freq: [[0, 1320], [dur, 880]], q: 2.1, gain: 0.85 },
        { freq: [[0, 2250], [dur, 1650]], q: 2.4, gain: 0.4 },
      ],
      lowpass: 3300,
      amp: [[0.012, 1.0], [dur * 0.32, 0.82], [dur * 0.72, 0.28], [dur, 0.0001]],
      gain: 0.95,
    });
    // 3. Sharp turbulent air-chuff from muzzle
    this.tone(ctx, out, {
      start: s + 0.005, dur: dur * 0.72,
      formants: [{ f: [[0, 1450], [dur * 0.7, 780]], q: 0.9, g: 0.55 }],
      amp: [[0.006, 0.52], [dur * 0.72, 0.0001]],
    });
  }

  private synthYip(ctx: AudioContext, out: AudioNode, s: number, pitch: number): void {
    const dur = 0.18;
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: [[0, 680 * pitch], [dur * 0.38, 1180 * pitch], [dur, 790 * pitch]],
      modRatio: 1.0,
      modIndex: [[0, 0.65], [dur * 0.4, 0.9], [dur, 0.25]],
      breath: 0.22,
      jitter: 24,
      cavities: [
        { freq: [[0, 1050], [dur, 850]], q: 2.0, gain: 1.1 },
        { freq: [[0, 2250]], q: 2.6, gain: 0.55 },
      ],
      lowpass: 3900,
      amp: [[0.012, 0.8], [dur * 0.5, 0.55], [dur, 0.0001]],
    });
  }

  private synthWhine(ctx: AudioContext, out: AudioNode, s: number): void {
    const dur = 0.55;
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: [[0, 640], [dur * 0.42, 980], [dur, 690]],
      modRatio: 1.0,
      modIndex: [[0, 0.32], [dur * 0.5, 0.42], [dur, 0.15]],
      breath: 0.16,
      jitter: 18,
      vibrato: { rate: 6.2, depth: 36, delay: 0.1 },
      cavities: [{ freq: [[0, 920], [dur, 760]], q: 2.4, gain: 1.15 }],
      lowpass: 3200,
      amp: [[0.05, 0.52], [dur * 0.62, 0.45], [dur, 0.0001]],
    });
  }

  // ----- 2. Gaju — Indian Elephant (Brassy Lip-Reed Trunk + Infrasound Rumble) -----
  private synthTrumpet(ctx: AudioContext, out: AudioNode, s: number): void {
    const dur = 1.48;
    const f: Curve = [[0, 240], [0.1, 470], [0.24, 690], [0.62, 740], [1.05, 590], [dur, 310]];
    // 1. Primary brassy lip-reed horn (dynamic FM tied to air pressure!)
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: f,
      modRatio: 1.0,
      modIndex: [[0, 0.9], [0.2, 2.75], [0.85, 2.3], [dur, 0.6]],
      subModHz: 33,
      subModDepth: 28,
      breath: 0.28,
      jitter: 42,
      vibrato: { rate: 16, depth: 42, delay: 0.22 },
      drive: 0.42,
      flutter: { rate: 44, depth: 0.18 },
      cavities: [
        { freq: [[0, 540], [0.3, 660], [dur, 480]], q: 2.4, gain: 1.25 },
        { freq: [[0, 1180], [0.5, 1380], [dur, 980]], q: 3.1, gain: 0.95 },
        { freq: [[0, 2100], [0.4, 2450], [dur, 1750]], q: 3.0, gain: 0.6 },
      ],
      lowpass: 4400,
      amp: [[0.06, 0.92], [0.22, 1.0], [0.95, 0.84], [dur, 0.0001]],
      gain: 0.92,
    });
    // 2. Deep cylindrical trunk sub-octave resonance
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: f.map(([t, v]) => [t, v * 0.5] as [number, number]),
      modRatio: 2.0,
      modIndex: [[0, 0.6], [0.3, 1.35], [dur, 0.4]],
      breath: 0.15,
      jitter: 25,
      cavities: [{ freq: [[0, 380], [0.4, 460], [dur, 310]], q: 1.8, gain: 1.1 }],
      lowpass: 1800,
      amp: [[0.08, 0.56], [0.9, 0.48], [dur, 0.0001]],
      gain: 0.8,
    });
    // 3. Forceful nasal blast air hiss
    this.tone(ctx, out, {
      start: s, dur: dur * 0.85,
      formants: [{ f: [[0, 1700], [dur * 0.85, 950]], q: 0.85, g: 0.52 }],
      amp: [[0.08, 0.34], [0.75, 0.24], [dur * 0.85, 0.0001]],
    });
  }

  private synthElephantRumble(ctx: AudioContext, out: AudioNode, s: number, dur = 1.75): void {
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: [[0, 44], [dur * 0.35, 60], [dur * 0.72, 52], [dur, 38]],
      modRatio: 2.0,
      modIndex: [[0, 1.2], [dur * 0.5, 1.7], [dur, 0.8]],
      breath: 0.24,
      jitter: 18,
      drive: 0.28,
      flutter: { rate: 15, depth: 0.48 },
      cavities: [
        { freq: [[0, 140]], q: 1.2, gain: 1.35 },
        { freq: [[0, 310], [dur, 240]], q: 1.6, gain: 0.85 },
      ],
      lowpass: 720,
      amp: [[0.18, 0.95], [dur * 0.68, 0.85], [dur, 0.0001]],
      gain: 0.95,
    });
  }

  private synthWaterSnort(ctx: AudioContext, out: AudioNode, s: number): void {
    // Trunk nasal air blast + flapping trunk tip
    this.tone(ctx, out, {
      start: s, dur: 0.65,
      formants: [
        { f: [[0, 480], [0.16, 1750], [0.5, 620]], q: 1.8, g: 1.0 },
        { f: [[0, 2600], [0.4, 1400]], q: 1.1, g: 0.45 },
      ],
      growl: { rate: 36, depth: 0.45 },
      amp: [[0.03, 0.88], [0.12, 0.25], [0.18, 0.82], [0.35, 0.42], [0.65, 0.0001]],
    });
    // Sparkling water droplets & bubble pops
    for (let i = 0; i < 11; i++) {
      const f1 = rand(420, 1150);
      this.tone(ctx, out, {
        start: s + 0.14 + i * 0.052 + rand(0, 0.018), dur: 0.055,
        f0: [[0, f1], [0.055, f1 * rand(1.45, 2.2)]],
        rolloff: 3.4, harmonics: 4,
        amp: [[0.008, 0.22], [0.055, 0.0001]],
        pan: rand(-0.35, 0.35),
      });
    }
  }

  // ----- 3. Raja — Bengal Tiger (Nonlinear Feline Roar, Authentic Prusten Chuff, Purr) -----
  private synthTigerRoar(ctx: AudioContext, out: AudioNode, s: number): void {
    const dur = 1.42;
    const f: Curve = [[0, 112], [0.18, 192], [0.52, 165], [1.0, 110], [dur, 72]];
    // 1. Chaotic feline vocal-fold roar (inharmonic FM + heavy lung rush)
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: f,
      modRatio: 1.46,
      modIndex: [[0, 1.8], [0.22, 3.1], [0.75, 2.4], [dur, 0.9]],
      subModHz: 29,
      subModDepth: 42,
      breath: 0.78,
      jitter: 65,
      drive: 0.62,
      flutter: { rate: 27, depth: 0.45 },
      cavities: [
        { freq: [[0, 360], [0.5, 440], [dur, 290]], q: 1.4, gain: 1.3 },
        { freq: [[0, 880], [0.45, 980], [dur, 680]], q: 1.9, gain: 0.95 },
        { freq: [[0, 1650], [dur, 1200]], q: 2.2, gain: 0.45 },
      ],
      lowpass: 2900,
      amp: [[0.07, 1.0], [0.52, 0.94], [1.05, 0.5], [dur, 0.0001]],
      gain: 0.95,
    });
    // 2. Massive tiger chest sub-octave growl
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: f.map(([t, v]) => [t, v * 0.52] as [number, number]),
      modRatio: 1.5,
      modIndex: [[0, 1.1], [0.4, 1.6], [dur, 0.6]],
      breath: 0.3,
      jitter: 35,
      drive: 0.45,
      cavities: [{ freq: [[0, 220]], q: 1.2, gain: 1.25 }],
      lowpass: 950,
      amp: [[0.09, 0.68], [0.8, 0.56], [dur, 0.0001]],
      gain: 0.85,
    });
  }

  private synthTigerChuff(ctx: AudioContext, out: AudioNode, s: number): void {
    // Authentic tiger "prusten": 4 rapid soft warm nasal air-puffs!
    [0, 0.16, 0.33, 0.51].forEach((o, i) => {
      this.tone(ctx, out, {
        start: s + o, dur: 0.125,
        formants: [
          { f: [[0, 420], [0.1, 780]], q: 2.2, g: 1.05 },
          { f: [[0, 1420], [0.11, 1050]], q: 1.5, g: 0.45 },
        ],
        growl: { rate: 34, depth: 0.38 },
        amp: [[0.015, 0.88 - i * 0.08], [0.125, 0.0001]],
      });
      this.tone(ctx, out, {
        start: s + o, dur: 0.1,
        f0: [[0, 138], [0.1, 88]],
        rolloff: 1.6, harmonics: 10,
        amp: [[0.012, 0.28], [0.1, 0.0001]],
      });
    });
  }

  private synthTigerPurr(ctx: AudioContext, out: AudioNode, s: number, level: number): void {
    const dur = 0.88;
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: [[0, 58], [dur * 0.5, 72], [dur, 56]],
      modRatio: 2.0,
      modIndex: [[0, 0.85], [dur * 0.5, 1.1], [dur, 0.75]],
      breath: 0.22,
      jitter: 24,
      drive: 0.22,
      flutter: { rate: 25, depth: 0.88 },
      cavities: [
        { freq: [[0, 195]], q: 1.6, gain: 1.2 },
        { freq: [[0, 460]], q: 2.0, gain: 0.65 },
      ],
      lowpass: 1100,
      amp: [[0.14, 0.78 * level], [dur * 0.65, 0.68 * level], [dur, 0.0001]],
    });
  }

  // ----- 4. Mayur — Indian Peacock (Authentic Continuous Nasal "Mee-YAAAW!" Horn) -----
  private synthPeacockCall(ctx: AudioContext, out: AudioNode, s: number, pitch: number): void {
    // Real Indian Peacock (Mor): ONE unbroken, piercing, nasal reed-horn glide ("Mee-YAAAW!")
    const dur = 0.92;
    this.bioVoice(ctx, out, {
      start: s, dur,
      f0: [
        [0, 480 * pitch],
        [0.09, 885 * pitch],
        [0.26, 940 * pitch],
        [0.58, 760 * pitch],
        [dur, 560 * pitch],
      ],
      modRatio: 1.0,
      modIndex: [[0, 1.2], [0.14, 2.6], [0.55, 2.2], [dur, 0.9]],
      subModHz: 34,
      subModDepth: 16,
      breath: 0.14,
      jitter: 28,
      vibrato: { rate: 28, depth: 24, delay: 0.12 },
      drive: 0.36,
      cavities: [
        { freq: [[0, 820], [0.22, 980], [dur, 740]], q: 2.6, gain: 1.15 },
        { freq: [[0, 1750], [0.25, 2050], [dur, 1550]], q: 3.4, gain: 1.1 },
        { freq: [[0, 2950], [dur, 2550]], q: 3.2, gain: 0.72 },
      ],
      lowpass: 4800,
      amp: [[0.04, 0.85], [0.16, 1.0], [0.58, 0.82], [dur, 0.0001]],
      gain: 0.88,
    });
    // Crisp odd-harmonic nasal reed edge (gives authentic shehnai-like Mor brilliance)
    this.bioVoice(ctx, out, {
      start: s + 0.03, dur: dur - 0.06,
      f0: [[0, 960 * pitch], [0.12, 1770 * pitch], [0.28, 1880 * pitch], [dur - 0.06, 1120 * pitch]],
      modRatio: 1.5,
      modIndex: [[0, 0.5], [0.2, 0.95], [dur - 0.06, 0.3]],
      breath: 0.06,
      cavities: [{ freq: [[0, 2250]], q: 3.0, gain: 0.8 }],
      lowpass: 5000,
      amp: [[0.06, 0.34], [0.5, 0.25], [dur - 0.06, 0.0001]],
      gain: 0.65,
    });
  }

  private synthFeatherRustle(ctx: AudioContext, out: AudioNode, s: number): void {
    // Realistic 26Hz courtship train-quiver quill rattle!
    for (let i = 0; i < 42; i++) {
      const t = s + i * 0.025 + rand(0, 0.008);
      const swell = Math.sin((i / 42) * Math.PI);
      this.tone(ctx, out, {
        start: t, dur: 0.032,
        formants: [
          { f: [[0, rand(3200, 5600)]], q: 1.8, g: 0.9 },
          { f: [[0, rand(6200, 8400)]], q: 1.5, g: 0.55 },
        ],
        amp: [[0.003, 0.14 + swell * 0.34], [0.032, 0.0001]],
        pan: rand(-0.45, 0.45),
      });
    }
  }

  private synthPeacockSong(ctx: AudioContext, out: AudioNode, s: number): void {
    // Expressive monsoon garden avian notes ("Pee-hoo! Koo-aa!")
    const phrases: [number, number, number, number][] = [
      [0, 740, 1080, 0.24],
      [0.26, 980, 780, 0.26],
      [0.56, 860, 1240, 0.22],
      [0.82, 1180, 880, 0.34],
    ];
    phrases.forEach(([o, f1, f2, d]) => {
      this.bioVoice(ctx, out, {
        start: s + o, dur: d,
        f0: [[0, f1], [d * 0.42, (f1 + f2) * 0.54], [d, f2]],
        modRatio: 1.0,
        modIndex: [[0, 0.55], [d * 0.4, 0.72], [d, 0.22]],
        vibrato: { rate: 11, depth: 26, delay: 0.05 },
        breath: 0.09,
        cavities: [{ freq: [[0, 1650]], q: 2.2, gain: 1.0 }],
        lowpass: 4200,
        amp: [[0.025, 0.65], [d * 0.7, 0.52], [d, 0.0001]],
      });
    });
  }

  // ----- 5. Mitthu — Rose-Ringed Parakeet (Authentic Sharp Indian Tota Syrinx) -----
  private synthParrotSquawk(ctx: AudioContext, out: AudioNode, s: number, pitch: number): void {
    // Crisp beak onset click
    this.tone(ctx, out, {
      start: s, dur: 0.018,
      formants: [{ f: [[0, 3900]], q: 1.8, g: 0.9 }],
      amp: [[0.002, 0.42], [0.018, 0.0001]],
    });
    // Authentic Psittacula krameri upward-whipped bright syrinx call ("KREE!")
    const dur = 0.165;
    this.bioVoice(ctx, out, {
      start: s + 0.01, dur,
      f0: [[0, 1680 * pitch], [0.055, 2980 * pitch], [0.11, 2620 * pitch], [dur, 1890 * pitch]],
      modRatio: 1.52,
      modIndex: [[0, 0.95], [0.06, 1.35], [dur, 0.4]],
      jitter: 26,
      vibrato: { rate: 34, depth: 36 },
      breath: 0.14,
      drive: 0.2,
      cavities: [
        { freq: [[0, 2600], [0.08, 3400], [dur, 2400]], q: 1.8, gain: 1.15 },
      ],
      lowpass: 6200,
      amp: [[0.009, 0.88], [0.095, 0.72], [dur, 0.0001]],
      gain: 0.84,
    });
  }

  private synthParrotWhistle(ctx: AudioContext, out: AudioNode, s: number): void {
    // Glossy, pure Indian parakeet melodic whistle!
    const notes: [number, number, number, number][] = [
      [0, 1650, 2350, 0.2],
      [0.23, 2480, 2120, 0.16],
      [0.42, 1980, 2880, 0.28],
      [0.74, 2750, 2580, 0.24],
    ];
    notes.forEach(([o, f1, f2, d]) => {
      this.bioVoice(ctx, out, {
        start: s + o, dur: d,
        f0: [[0, f1], [d * 0.55, f2], [d, f2 * 1.02]],
        modRatio: 2.0,
        modIndex: [[0, 0.14], [d, 0.06]],
        vibrato: { rate: 7.2, depth: 26, delay: 0.05 },
        breath: 0.04,
        cavities: [],
        lowpass: 5600,
        amp: [[0.02, 0.55], [d * 0.72, 0.48], [d, 0.0001]],
      });
    });
  }

  private synthParrotTrill(ctx: AudioContext, out: AudioNode, s: number): void {
    for (let i = 0; i < 10; i++) {
      const f = rand(1650, 2750);
      const dur = 0.064;
      this.bioVoice(ctx, out, {
        start: s + i * 0.078, dur,
        f0: [[0, f], [dur * 0.45, f * rand(1.18, 1.42)], [dur, f * 0.96]],
        modRatio: 1.5,
        modIndex: [[0, 0.65], [dur, 0.2]],
        breath: 0.08,
        cavities: [{ freq: [[0, 2800]], q: 1.7, gain: 1.0 }],
        lowpass: 6000,
        amp: [[0.006, 0.56], [dur, 0.0001]],
        pan: rand(-0.22, 0.22),
      });
    }
  }

  // ----- 6. Chintu — Indian Rhesus Monkey (Authentic Macaque Chatter, Whoop & Lip-Smack) -----
  private synthMonkeyChatter(ctx: AudioContext, out: AudioNode, s: number): void {
    // Sharp excited "Khee-khee-khee!" staccato primate barks
    for (let i = 0; i < 8; i++) {
      const f = vary(860, 0.14) + (i % 2) * 140;
      const dur = 0.078;
      this.bioVoice(ctx, out, {
        start: s + i * 0.102, dur,
        f0: [[0, f], [dur * 0.35, f * 1.65], [dur, f * 1.05]],
        modRatio: 1.42,
        modIndex: [[0, 1.45], [dur * 0.4, 1.7], [dur, 0.4]],
        breath: 0.45,
        jitter: 35,
        drive: 0.3,
        cavities: [
          { freq: [[0, 1380]], q: 2.1, gain: 1.1 },
          { freq: [[0, 2450]], q: 2.5, gain: 0.7 },
        ],
        lowpass: 4400,
        amp: [[0.007, 0.85 - i * 0.025], [dur, 0.0001]],
      });
    }
  }

  private synthMonkeyWhoop(ctx: AudioContext, out: AudioNode, s: number): void {
    // Hollow breathy "Ooh-ooh!" transitioning into bright excited "AAH-AAH!"
    [0, 0.31].forEach((o) => {
      const dur = 0.25;
      this.bioVoice(ctx, out, {
        start: s + o, dur,
        f0: [[0, 340], [0.16, 580], [dur, 510]],
        modRatio: 1.0,
        modIndex: [[0, 0.55], [0.16, 0.85], [dur, 0.3]],
        breath: 0.24,
        vibrato: { rate: 9.5, depth: 30 },
        cavities: [
          { freq: [[0, 440], [dur, 520]], q: 2.4, gain: 1.2 },
          { freq: [[0, 920]], q: 2.6, gain: 0.55 },
        ],
        lowpass: 2400,
        amp: [[0.03, 0.78], [0.18, 0.7], [dur, 0.0001]],
      });
    });
    [0.64, 0.94].forEach((o) => {
      const dur = 0.27;
      this.bioVoice(ctx, out, {
        start: s + o, dur,
        f0: [[0, 740], [0.08, 1060], [dur, 540]],
        modRatio: 1.38,
        modIndex: [[0, 1.3], [0.1, 1.85], [dur, 0.5]],
        breath: 0.34,
        jitter: 35,
        drive: 0.28,
        cavities: [
          { freq: [[0, 950], [dur, 680]], q: 2.0, gain: 1.15 },
          { freq: [[0, 1950], [dur, 1380]], q: 2.4, gain: 0.85 },
        ],
        lowpass: 4100,
        amp: [[0.02, 0.92], [0.16, 0.76], [dur, 0.0001]],
      });
    });
  }

  private synthMonkeySmack(ctx: AudioContext, out: AudioNode, s: number): void {
    for (let i = 0; i < 5; i++) {
      const t = s + i * 0.145 + rand(0, 0.016);
      this.tone(ctx, out, {
        start: t, dur: 0.034,
        formants: [{ f: [[0, 1650], [0.03, 720]], q: 3.0, g: 1.0 }],
        amp: [[0.002, 0.78], [0.034, 0.0001]],
      });
      this.tone(ctx, out, {
        start: t, dur: 0.055,
        f0: [[0, 1180], [0.05, 310]],
        rolloff: 2.4, harmonics: 6,
        amp: [[0.003, 0.42], [0.055, 0.0001]],
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Indian folk-inspired dance music (tanpura drone + tabla + bansuri + marimba)
  // ---------------------------------------------------------------------------
  public startDanceMusic(): void {
    this.stopDanceMusic();
    const ctx = this.ensureContext();
    this.danceStep = 0;

    // Tanpura-like drone (Sa-Pa)
    this.droneGain = ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.droneGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1.2);
    this.droneGain.connect(this.getBus(1, 0.35));
    [130.81, 196.0, 261.63].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(this.getWave(ctx, 1.0, 20));
      osc.frequency.value = f;
      osc.detune.value = i * 2;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.4 : 1;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.15 + i * 0.07;
      const lg = ctx.createGain();
      lg.gain.value = 0.35;
      lfo.connect(lg).connect(g.gain);
      osc.connect(g).connect(this.droneGain!);
      osc.start();
      lfo.start();
      this.droneNodes.push(osc, lfo);
    });

    // Raga Bhupali phrases: [step, hz, lengthInSteps]
    const phrases: [number, number, number][][] = [
      [[0, 523.25, 2], [2, 587.33, 1], [3, 659.25, 1], [4, 783.99, 2], [6, 659.25, 1], [7, 587.33, 1]],
      [[0, 659.25, 2], [2, 783.99, 1], [3, 880.0, 1], [4, 1046.5, 2], [6, 880.0, 1], [7, 783.99, 1]],
      [[0, 880.0, 1], [1, 783.99, 1], [2, 659.25, 2], [4, 587.33, 1], [5, 659.25, 1], [6, 523.25, 2]],
      [[0, 783.99, 3], [3, 659.25, 1], [4, 587.33, 2], [6, 523.25, 2]],
    ];
    const marimbaNotes = [523.25, 659.25, 783.99, 880.0, 1046.5];
    const stepSec = 0.23;

    const playStep = () => {
      if (!this.ctx) return;
      const c = this.ctx;
      const now = c.currentTime + 0.02;
      const step = this.danceStep % 8;
      const bus = this.getBus(1, 0.2, 1500);

      if (step === 0) {
        this.dancePhrase = [];
        const p = phrases[Math.floor(Math.random() * phrases.length)];
        this.dancePhrase = p;
      }

      this.playTablaBol(c, bus, now, step);

      // bansuri flute
      const note = this.dancePhrase.find(([st]) => st === step);
      if (note) {
        const [, hz, len] = note;
        const d = len * stepSec * 0.95;
        this.tone(c, bus, {
          start: now, dur: d,
          f0: [[0, hz * 0.97], [0.06, hz], [d, hz * 1.003]],
          rolloff: 2.3, harmonics: 12, vibrato: { rate: 5.4, depth: 22, delay: 0.12 }, jitter: 8,
          formants: [{ f: [[0, 1600]], q: 0.8, g: 0.8 }],
          noise: 0.05,
          amp: [[0.05, 0.42], [d * 0.7, 0.36], [d, 0.0001]],
        });
      }

      // marimba plink on off-beats
      if (step % 2 === 1) {
        const mf = marimbaNotes[(this.danceStep * 3) % marimbaNotes.length] * 0.5;
        this.tone(c, bus, {
          start: now, dur: 0.3, f0: [[0, mf]], rolloff: 3, harmonics: 6,
          amp: [[0.004, 0.3], [0.3, 0.0001]],
        });
        this.tone(c, bus, {
          start: now, dur: 0.12, f0: [[0, mf * 3.9]], rolloff: 3, harmonics: 3,
          amp: [[0.003, 0.1], [0.12, 0.0001]],
        });
      }

      // ghungroo bells
      if (step % 2 === 0) {
        for (let k = 0; k < 3; k++) {
          this.tone(c, bus, {
            start: now + k * 0.02, dur: 0.05,
            formants: [{ f: [[0, rand(6500, 8500)]], q: 4, g: 1 }],
            amp: [[0.002, 0.1], [0.05, 0.0001]],
          });
        }
      }
      this.danceStep++;
    };

    playStep();
    this.danceTimer = window.setInterval(playStep, stepSec * 1000);
  }

  /** Keherwa taal bols: Dha Ge Na Ti Na Ka Dhi Na */
  private playTablaBol(ctx: AudioContext, out: AudioNode, t: number, step: number): void {
    const bayan = (vol: number, bend: number) => {
      this.tone(ctx, out, {
        start: t, dur: 0.32, f0: [[0, 120 + bend], [0.05, 95], [0.3, 62]], rolloff: 1.8, harmonics: 10,
        amp: [[0.004, vol], [0.3, 0.0001]],
      });
    };
    const dayan = (hz: number, vol: number, dur = 0.14) => {
      this.tone(ctx, out, {
        start: t, dur, f0: [[0, hz * 1.04], [0.02, hz]], rolloff: 1.4, harmonics: 12,
        formants: [{ f: [[0, hz * 2.2]], q: 3, g: 0.6 }],
        amp: [[0.002, vol], [dur, 0.0001]],
      });
      this.tone(ctx, out, {
        start: t, dur: 0.02, formants: [{ f: [[0, 3200]], q: 1.5, g: 1 }], amp: [[0.001, vol * 0.5], [0.02, 0.0001]],
      });
    };
    switch (step) {
      case 0: bayan(0.5, 15); dayan(430, 0.28, 0.2); break; // Dha
      case 1: bayan(0.3, 0); break; // Ge
      case 2: dayan(520, 0.32); break; // Na
      case 3: dayan(660, 0.24, 0.09); break; // Ti
      case 4: dayan(520, 0.3); break; // Na
      case 5:
        this.tone(ctx, out, {
          start: t, dur: 0.05, formants: [{ f: [[0, 1400]], q: 2, g: 1 }], amp: [[0.002, 0.25], [0.05, 0.0001]],
        });
        break; // Ka
      case 6: bayan(0.4, 10); dayan(430, 0.26, 0.18); break; // Dhi
      case 7: dayan(520, 0.3); break; // Na
    }
  }

  public stopDanceMusic(): void {
    if (this.danceTimer !== null) {
      clearInterval(this.danceTimer);
      this.danceTimer = null;
    }
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.droneGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
      const toStop = this.droneNodes;
      window.setTimeout(() => {
        toStop.forEach((n) => {
          try {
            n.stop();
          } catch {
            // ignore
          }
        });
      }, 700);
    }
    this.droneNodes = [];
    this.droneGain = null;
  }

  // ---------------------------------------------------------------------------
  // Habitat ambience
  // ---------------------------------------------------------------------------
  public setAmbience(creatureId: CreatureId, weather: WeatherMode): void {
    this.stopAmbience();
    const ctx = this.ensureContext();
    const token = ++this.ambientToken;
    const isNight = weather === 'night';
    const isRain = weather === 'monsoon';

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
    const duck = ctx.createGain();
    duck.gain.setValueAtTime(this.ambientDucked ? 0.14 : 1.0, ctx.currentTime);
    master.connect(duck);
    duck.connect(this.getBus(1, 0.25));
    this.ambientGain = master;
    this.ambientDuckGain = duck;

    const noiseLoop = (filterType: BiquadFilterType, freq: number, q: number, level: number, lfoRate = 0, lfoDepth = 0) => {
      const src = this.newNoiseSource(ctx);
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      if (lfoRate > 0) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = lfoRate;
        const lg = ctx.createGain();
        lg.gain.value = lfoDepth;
        lfo.connect(lg).connect(g.gain);
        lfo.start();
        this.ambientSources.push(lfo);
      }
      src.connect(f).connect(g).connect(master);
      src.start(0, Math.random());
      this.ambientSources.push(src);
    };

    const schedule = (fn: () => void, minMs: number, maxMs: number) => {
      const tick = () => {
        if (token !== this.ambientToken) return;
        fn();
        const h = window.setTimeout(tick, rand(minMs, maxMs));
        this.ambientTimers.push(h);
      };
      const h = window.setTimeout(tick, rand(minMs * 0.3, maxMs * 0.6));
      this.ambientTimers.push(h);
    };

    const chirp = (base: number) => {
      const c = this.ctx;
      if (!c) return;
      const t = c.currentTime + 0.02;
      const n = 2 + Math.floor(Math.random() * 3);
      const f = base * rand(0.85, 1.25);
      for (let i = 0; i < n; i++) {
        this.tone(c, master, {
          start: t + i * 0.11, dur: 0.09,
          f0: [[0, f * rand(0.9, 1.1)], [0.04, f * rand(1.2, 1.6)], [0.09, f * rand(0.9, 1.2)]],
          rolloff: 2.2, harmonics: 6, vibrato: { rate: 24, depth: 30 },
          amp: [[0.01, 0.09], [0.09, 0.0001]], pan: rand(-0.7, 0.7),
        });
      }
    };

    const bell = () => {
      const c = this.ctx;
      if (!c) return;
      const t = c.currentTime + 0.05;
      [1, 2.4, 3.9, 5.6].forEach((m, i) => {
        this.tone(c, master, {
          start: t, dur: 2.6, f0: [[0, 560 * m]], rolloff: 3, harmonics: 2,
          amp: [[0.004, 0.05 / (i + 1)], [2.6, 0.0001]], pan: 0.5,
        });
      });
    };

    const thunder = () => {
      const c = this.ctx;
      if (!c) return;
      this.tone(c, master, {
        start: c.currentTime + 0.05, dur: 3.2,
        formants: [{ f: [[0, 220], [3.2, 90]], q: 0.7, g: 1.4 }],
        amp: [[0.4, 0.55], [1.2, 0.35], [2.0, 0.4], [3.2, 0.0001]],
      });
    };

    const distant = (callId: string, vol: number) => () => {
      if (token === this.ambientToken && !this.ambientDucked) this.playAnimalCall(callId, vol);
    };

    // Always: gentle wind
    noiseLoop('lowpass', 420, 0.5, 0.06, 0.09, 0.04);

    if (isRain) {
      noiseLoop('highpass', 900, 0.4, 0.07);
      noiseLoop('lowpass', 6500, 0.4, 0.05);
      schedule(thunder, 9000, 18000);
    }

    if (isNight) {
      // crickets
      noiseLoop('bandpass', 4600, 14, 0.12, 22, 0.1);
      noiseLoop('bandpass', 5200, 16, 0.09, 17, 0.08);
      schedule(() => {
        // owl hoot
        const c = this.ctx;
        if (!c) return;
        const t = c.currentTime + 0.05;
        [0, 0.38].forEach((o, i) => {
          this.tone(c, master, {
            start: t + o, dur: 0.3, f0: [[0, 430 - i * 70], [0.3, 400 - i * 70]], rolloff: 2.2,
            formants: vowelTracks([[0, 'oo']], 1.0), noise: 0.05,
            amp: [[0.08, 0.16], [0.22, 0.12], [0.3, 0.0001]], pan: 0.3,
          });
        });
      }, 9000, 17000);
    } else if (!isRain) {
      schedule(() => chirp(rand(2600, 4200)), 1600, 4200);
    } else {
      schedule(() => chirp(rand(2800, 3800)), 6000, 12000);
    }

    switch (creatureId) {
      case 'shera':
        schedule(bell, 14000, 24000);
        if (!isNight) schedule(() => chirp(1800), 5000, 9000); // sparrows
        schedule(distant('shera_yip', 0.1), 16000, 30000);
        break;
      case 'gaju':
        noiseLoop('bandpass', 750, 0.7, 0.1, 0.35, 0.05); // river flow
        noiseLoop('bandpass', 2000, 0.8, 0.04, 0.7, 0.03);
        if (isNight) {
          schedule(() => {
            // frogs
            const c = this.ctx;
            if (!c) return;
            const t = c.currentTime + 0.02;
            for (let i = 0; i < 3; i++) {
              this.tone(c, master, {
                start: t + i * 0.12, dur: 0.1, f0: [[0, 260], [0.1, 200]], rolloff: 0.8,
                growl: { rate: 60, depth: 0.7 },
                formants: [{ f: [[0, 700]], q: 3, g: 1 }],
                amp: [[0.01, 0.16], [0.1, 0.0001]], pan: -0.4,
              });
            }
          }, 2500, 6000);
        }
        schedule(distant('gaju_rumble', 0.1), 18000, 32000);
        break;
      case 'raja':
        if (!isNight) noiseLoop('bandpass', 5500, 6, 0.04, 38, 0.03); // cicadas
        noiseLoop('bandpass', 1100, 0.8, 0.035, 0.3, 0.02); // stream
        schedule(distant('mitthu_trill', 0.07), 12000, 24000);
        break;
      case 'mayur':
        noiseLoop('bandpass', 1500, 1, 0.03, 0.5, 0.02); // fountain trickle
        schedule(distant('mayur_call', 0.14), 11000, 20000);
        break;
      case 'mitthu':
        if (!isNight) {
          schedule(() => {
            // bee buzz
            const c = this.ctx;
            if (!c) return;
            this.tone(c, master, {
              start: c.currentTime + 0.02, dur: 1.4, f0: [[0, 175], [0.7, 205], [1.4, 170]], rolloff: 0.8,
              vibrato: { rate: 60, depth: 30 }, formants: [{ f: [[0, 600]], q: 2, g: 1 }],
              amp: [[0.3, 0.05], [1.0, 0.05], [1.4, 0.0001]], pan: rand(-0.8, 0.8),
            });
          }, 7000, 14000);
        }
        schedule(distant('mitthu_squawk', 0.1), 9000, 18000);
        break;
      case 'chintu':
        schedule(bell, 10000, 20000);
        schedule(distant('chintu_chatter', 0.09), 13000, 25000);
        break;
    }
  }

  /** Back-compat helper. */
  public setWeatherAmbience(weather: WeatherMode): void {
    this.setAmbience('shera', weather);
  }

  public stopAmbience(): void {
    this.ambientToken++;
    this.ambientTimers.forEach((h) => clearTimeout(h));
    this.ambientTimers = [];
    const g = this.ambientGain;
    const d = this.ambientDuckGain;
    const srcs = this.ambientSources;
    this.ambientSources = [];
    this.ambientGain = null;
    this.ambientDuckGain = null;
    if (g && this.ctx) {
      g.gain.cancelScheduledValues(this.ctx.currentTime);
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    }
    window.setTimeout(() => {
      srcs.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore
        }
      });
      try {
        g?.disconnect();
        d?.disconnect();
      } catch {
        // ignore
      }
    }, 900);
  }

  // ---------------------------------------------------------------------------
  // Speech (English / Hindi)
  // ---------------------------------------------------------------------------
  private refreshVoices(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices();
    }
  }

  public findVoice(lang: SpeechLang): SpeechSynthesisVoice | null {
    this.refreshVoices();
    const prefix = lang === 'hi' ? 'hi' : 'en';
    const matching = this.voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix));
    if (matching.length === 0) return null;
    const score = (v: SpeechSynthesisVoice) => {
      let sc = 0;
      const l = v.lang.toLowerCase().replace('_', '-');
      if (lang === 'hi' && l === 'hi-in') sc += 3;
      if (lang === 'en' && l === 'en-in') sc += 3;
      if (/google|microsoft|natural|neural/i.test(v.name)) sc += 2;
      if (/female|swara|kalpana|lekha|heera|neerja|veena|priya/i.test(v.name)) sc += 1;
      return sc;
    };
    return matching.sort((a, b) => score(b) - score(a))[0];
  }

  public hasVoice(lang: SpeechLang): boolean {
    return this.findVoice(lang) !== null;
  }

  public cancelSpeech(): void {
    if (this.speechWatchdog !== null) {
      clearTimeout(this.speechWatchdog);
      this.speechWatchdog = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Speak text with a species-tuned voice. Returns false if no voice for the language exists
   * (e.g. Hindi voice not installed) so callers can fall back to on-screen text + animal sounds.
   */
  public speak(
    text: string,
    opts: { lang?: SpeechLang; pitch?: number; rate?: number; onEnd?: () => void } = {}
  ): boolean {
    const lang = opts.lang ?? 'en';
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    const voice = this.findVoice(lang);
    if (!voice && lang === 'hi') return false;
    try {
      this.cancelSpeech();
      const utter = new SpeechSynthesisUtterance(text);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      }
      utter.pitch = Math.max(0, Math.min(2, opts.pitch ?? 1.1));
      utter.rate = Math.max(0.1, Math.min(2, opts.rate ?? 0.98));
      utter.volume = Math.min(1, this.masterVolume);

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (this.speechWatchdog !== null) {
          clearTimeout(this.speechWatchdog);
          this.speechWatchdog = null;
        }
        opts.onEnd?.();
      };
      utter.onend = done;
      utter.onerror = done;
      // Chrome sometimes never fires onend; watchdog guarantees progress.
      this.speechWatchdog = window.setTimeout(done, Math.max(2200, text.length * 140 / (utter.rate || 1)));
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  /** Friendly narration (back-compat signature). */
  public speakFriendly(text: string, pitch = 1.1, rate = 0.98, lang: SpeechLang = 'en', onEnd?: () => void): boolean {
    return this.speak(text, { lang, pitch, rate, onEnd });
  }
}

export const animalSoundSynth = new AnimalSoundSynth();
