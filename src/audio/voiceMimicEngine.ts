import type { CreatureConfig, CreatureId } from '../data/creatures';
import type { Language } from '../data/hindi';
import { animalSoundSynth } from './animalSoundSynth';
import { buildLiveReply, type LiveReply } from './conversationBrain';

export type VoiceEngineState =
  | 'idle'
  | 'armed'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'unavailable';

export type MicErrorReason =
  | 'insecure-context'
  | 'iframe-blocked'
  | 'permission-denied'
  | 'no-device'
  | 'mic-busy'
  | 'no-api'
  | 'unknown';

export interface VoiceEngineCallbacks {
  onStateChange: (state: VoiceEngineState) => void;
  onInputLevel: (level: number) => void;
  onLipSyncLevel: (level: number) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onLiveReply?: (heardText: string, reply: LiveReply) => void;
  onSpokeComplete?: () => void;
  onError?: (reason: MicErrorReason, detail?: string) => void;
}

// Crystal-clear Talking-Cactus / Talking-Tom playback rates tuned per species
// (expressive & hilarious while keeping 100% of spoken words crystal clear!)
const CLEAR_SPECIES_PITCH: Record<
  CreatureId,
  { rate: number; presenceHz: number; presenceDb: number; lowShelfDb: number; highShelfDb: number; wet: number }
> = {
  shera: { rate: 1.24, presenceHz: 1850, presenceDb: 2.5, lowShelfDb: -1.5, highShelfDb: 2.0, wet: 0.07 },
  gaju: { rate: 0.84, presenceHz: 520, presenceDb: 3.0, lowShelfDb: 4.0, highShelfDb: -1.0, wet: 0.11 },
  raja: { rate: 0.91, presenceHz: 780, presenceDb: 2.8, lowShelfDb: 3.2, highShelfDb: 0.5, wet: 0.09 },
  mayur: { rate: 1.18, presenceHz: 2200, presenceDb: 3.0, lowShelfDb: -2.0, highShelfDb: 2.8, wet: 0.12 },
  mitthu: { rate: 1.42, presenceHz: 2750, presenceDb: 3.2, lowShelfDb: -3.5, highShelfDb: 3.5, wet: 0.06 },
  chintu: { rate: 1.32, presenceHz: 2100, presenceDb: 2.8, lowShelfDb: -2.5, highShelfDb: 2.5, wet: 0.07 },
};

// Minimal browser SpeechRecognition types so strict TS compiles cleanly everywhere
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Persist mic stream across creature switches while user stays in Talking Mode
let sharedMicStream: MediaStream | null = null;
let lastMicUserWantedOn = false;

export function hasActiveSharedMic(): boolean {
  return Boolean(sharedMicStream && sharedMicStream.getAudioTracks().some((t) => t.readyState === 'live'));
}

export function getPreferredMicActive(): boolean {
  return lastMicUserWantedOn && hasActiveSharedMic();
}

export function releaseSharedMic(): void {
  lastMicUserWantedOn = false;
  if (sharedMicStream) {
    sharedMicStream.getTracks().forEach((t) => t.stop());
    sharedMicStream = null;
  }
}

/**
 * Instant Talking-Cactus / Talking-Tom Direct Voice Mimic Engine
 *
 * Uses zero-latency Web Audio Float32 PCM capture with a 280ms pre-roll ring buffer
 * and adaptive noise-floor VAD — completely eliminating MediaRecorder/codec failures,
 * clipped first syllables, and missed laptop speech!
 */
export class VoiceMimicEngine {
  private creature: CreatureConfig;
  private callbacks: VoiceEngineCallbacks;
  private mixAnimalSound = true;
  private liveChatEnabled = false; // Default: pure instant Talking-Tom / Talking-Cactus repeat!
  private language: Language = 'en';

  // Direct Web Audio PCM capture graph
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentSink: GainNode | null = null;
  private captureSampleRate = 48000;

  // Ring buffer & captured PCM chunks
  private preRollChunks: Float32Array[] = [];
  private readonly maxPreRollChunks = 7; // ~300ms at 2048 samples / 48kHz
  private capturedChunks: Float32Array[] = [];
  private capturedSampleCount = 0;

  // Adaptive VAD state
  private noiseFloor = 0.009;
  private consecutiveSpeechFrames = 0;
  private speechStartedAt = 0;
  private lastLoudAt = 0;
  private cooldownUntil = 0;

  // Optional SpeechRecognition (only used when liveChatEnabled === true)
  private recognition: SpeechRecognitionLike | null = null;
  private latestTranscript = '';
  private finalTranscript = '';
  private recognitionEndedResolve: (() => void) | null = null;

  private state: VoiceEngineState = 'idle';
  private autoMode = false;
  private holdRecording = false;
  private disposed = false;

  // Playback & real-time lip-sync
  private playbackSource: AudioBufferSourceNode | null = null;
  private playbackAnalyser: AnalyserNode | null = null;
  private lipSyncRaf: number | null = null;
  private timers: number[] = [];
  private playbackSessionId = 0;

  constructor(creature: CreatureConfig, callbacks: VoiceEngineCallbacks) {
    this.creature = creature;
    this.callbacks = callbacks;
  }

  public setCreature(creature: CreatureConfig): void {
    this.creature = creature;
  }

  public setMixAnimalSound(enabled: boolean): void {
    this.mixAnimalSound = enabled;
  }

  public setLiveChatEnabled(enabled: boolean): void {
    this.liveChatEnabled = enabled;
  }

  public setLanguage(lang: Language): void {
    this.language = lang;
  }

  public getState(): VoiceEngineState {
    return this.state;
  }

  public isSpeechRecognitionSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  private scheduleTimer(fn: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
    return id;
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers = [];
  }

  private updateState(next: VoiceEngineState): void {
    if (this.disposed) return;
    this.state = next;
    this.callbacks.onStateChange(next);
  }

  /** Request (or reuse) microphone access and attach zero-latency PCM capture graph */
  public async initMic(): Promise<boolean> {
    const ctx = animalSoundSynth.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }

    if (this.stream && this.processorNode && this.stream.getAudioTracks().some((t) => t.readyState === 'live')) {
      return true;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.callbacks.onError?.('insecure-context', 'HTTPS or localhost is required for microphone access.');
      this.updateState('unavailable');
      return false;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      this.callbacks.onError?.(inIframe ? 'iframe-blocked' : 'no-api');
      this.updateState('unavailable');
      return false;
    }

    try {
      if (hasActiveSharedMic() && sharedMicStream) {
        this.stream = sharedMicStream;
      } else {
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch (firstErr) {
          const name = firstErr instanceof DOMException ? firstErr.name : '';
          if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
            throw firstErr;
          }
          // Retry with plain { audio: true } for headsets/mobile drivers that reject constraints
          this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        sharedMicStream = this.stream;
      }

      this.captureSampleRate = ctx.sampleRate;
      this.teardownCaptureNodes();

      this.sourceNode = ctx.createMediaStreamSource(this.stream);
      // ScriptProcessorNode works reliably across 100% of browsers with zero external worklet files
      this.processorNode = ctx.createScriptProcessor(2048, 1, 1);
      this.silentSink = ctx.createGain();
      this.silentSink.gain.value = 0;

      this.processorNode.onaudioprocess = (ev) => {
        this.handleAudioFrame(ev.inputBuffer.getChannelData(0));
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.silentSink);
      this.silentSink.connect(ctx.destination);

      return true;
    } catch (err) {
      const errName = err instanceof DOMException || err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;

      let reason: MicErrorReason = 'unknown';
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        reason = 'no-device';
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        reason = 'mic-busy';
      } else if (
        errName === 'NotAllowedError' ||
        errName === 'SecurityError' ||
        errName === 'PermissionDeniedError'
      ) {
        const policyBlocked = /permissions policy|feature policy|not allowed in this document/i.test(errMsg);
        reason = inIframe || policyBlocked ? 'iframe-blocked' : 'permission-denied';
      }

      this.callbacks.onError?.(reason, errMsg || errName);
      this.updateState('unavailable');
      return false;
    }
  }

  private teardownCaptureNodes(): void {
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // ignore
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.silentSink) {
      try {
        this.silentSink.disconnect();
      } catch {
        // ignore
      }
      this.silentSink = null;
    }
  }

  /** Enable Always-Listening Talking Cactus / Talking Tom Auto-Listen Mode */
  public async startAutoListen(): Promise<boolean> {
    const ok = await this.initMic();
    if (!ok) return false;
    lastMicUserWantedOn = true;
    this.autoMode = true;
    this.holdRecording = false;
    this.noiseFloor = 0.009;
    this.consecutiveSpeechFrames = 0;
    this.preRollChunks = [];
    this.capturedChunks = [];
    this.capturedSampleCount = 0;
    this.cooldownUntil = performance.now() + 180;
    animalSoundSynth.duckAmbience(true);
    this.updateState('armed');
    return true;
  }

  public stopAutoListen(releaseMic = false): void {
    this.autoMode = false;
    this.holdRecording = false;
    this.consecutiveSpeechFrames = 0;
    this.capturedChunks = [];
    this.capturedSampleCount = 0;
    this.abortRecognition();
    animalSoundSynth.duckAmbience(false);
    this.callbacks.onInputLevel(0);
    if (releaseMic) {
      this.teardownCaptureNodes();
      releaseSharedMic();
      this.stream = null;
    }
    if (this.state !== 'speaking') {
      this.updateState('idle');
    }
  }

  /** Hold-to-Talk press — starts capturing immediately! */
  public async startHoldToTalk(): Promise<boolean> {
    const ok = await this.initMic();
    if (!ok) return false;
    this.stopPlayback(true);
    this.autoMode = false;
    this.holdRecording = true;
    animalSoundSynth.duckAmbience(true);
    this.beginPcmCapture(false);
    return true;
  }

  /** Hold-to-Talk release — immediately repeats what you said! */
  public stopHoldToTalk(): void {
    if (!this.holdRecording) return;
    this.holdRecording = false;
    this.callbacks.onInputLevel(0);
    if (this.state === 'listening') {
      this.finishCaptureAndRepeat();
    } else {
      animalSoundSynth.duckAmbience(false);
      this.updateState('idle');
    }
  }

  /** Allow user to tap "Repeat Now!" while speaking in noisy rooms */
  public forceFinishAndRepeat(): void {
    if (this.state === 'listening') {
      this.holdRecording = false;
      this.finishCaptureAndRepeat();
    }
  }

  /** Core real-time PCM frame handler — runs every ~42ms with zero latency */
  private handleAudioFrame(input: Float32Array): void {
    if (this.disposed) return;

    // Ignore mic input completely while the animal is talking or cooling down (prevents echo loop!)
    const now = performance.now();
    if (this.state === 'speaking' || this.state === 'processing' || now < this.cooldownUntil) {
      this.callbacks.onInputLevel(0);
      return;
    }

    if (!this.autoMode && !this.holdRecording) {
      return;
    }

    // Compute RMS energy of this audio frame
    let sumSq = 0;
    for (let i = 0; i < input.length; i++) {
      const s = input[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / input.length);

    // Send responsive visual VU meter level (0..1) so user immediately sees their voice!
    const visualLevel = Math.min(1, Math.pow(rms * 14, 0.78));
    this.callbacks.onInputLevel(visualLevel);

    // Copy frame (Web Audio reuses input buffer)
    const copy = new Float32Array(input.length);
    copy.set(input);

    if (this.holdRecording && this.state === 'listening') {
      this.appendCapturedFrame(copy);
      const maxSamples = this.captureSampleRate * 11;
      if (this.capturedSampleCount >= maxSamples) {
        this.stopHoldToTalk();
      }
      return;
    }

    if (!this.autoMode) return;

    // Adaptive threshold: sensitive enough for normal laptop speech, immune to steady fan hum!
    const triggerThreshold = Math.max(0.013, Math.min(0.052, this.noiseFloor * 2.5));
    const continueThreshold = triggerThreshold * 0.65;

    if (this.state === 'armed') {
      // Maintain ~280ms pre-roll ring buffer so first syllable is NEVER cut off
      this.preRollChunks.push(copy);
      if (this.preRollChunks.length > this.maxPreRollChunks) {
        this.preRollChunks.shift();
      }

      if (rms > triggerThreshold) {
        this.consecutiveSpeechFrames++;
        if (this.consecutiveSpeechFrames >= 2) {
          this.consecutiveSpeechFrames = 0;
          this.speechStartedAt = now;
          this.lastLoudAt = now;
          this.beginPcmCapture(true);
        }
      } else {
        this.consecutiveSpeechFrames = 0;
        // Slowly adapt room noise floor while quiet
        this.noiseFloor = this.noiseFloor * 0.94 + rms * 0.06;
      }
    } else if (this.state === 'listening') {
      this.appendCapturedFrame(copy);

      if (rms > continueThreshold) {
        this.lastLoudAt = now;
      }

      const elapsed = now - this.speechStartedAt;
      const silence = now - this.lastLoudAt;

      // Snappy Talking-Tom / Talking-Cactus stop after 0.68s of pause (or 9.5s max)
      if ((silence >= 680 && elapsed >= 340) || elapsed >= 9500) {
        this.finishCaptureAndRepeat();
      }
    }
  }

  private beginPcmCapture(includePreRoll: boolean): void {
    this.capturedChunks = [];
    this.capturedSampleCount = 0;

    if (includePreRoll && this.preRollChunks.length > 0) {
      for (const c of this.preRollChunks) {
        this.capturedChunks.push(c);
        this.capturedSampleCount += c.length;
      }
      this.preRollChunks = [];
    }

    // Only run SpeechRecognition when "+ Smart Reply" is ON (keeps pure Talking Cactus mode 100% instant!)
    if (this.liveChatEnabled) {
      this.startRecognition();
    }
    this.updateState('listening');
  }

  private appendCapturedFrame(frame: Float32Array): void {
    this.capturedChunks.push(frame);
    this.capturedSampleCount += frame.length;
  }

  private finishCaptureAndRepeat(): void {
    const chunks = this.capturedChunks;
    const totalSamples = this.capturedSampleCount;
    this.capturedChunks = [];
    this.capturedSampleCount = 0;
    this.callbacks.onInputLevel(0);

    // Need at least 180ms of audio
    if (totalSamples < this.captureSampleRate * 0.18) {
      this.abortRecognition();
      this.finishTurn();
      return;
    }

    const rawBuffer = this.buildNormalizedBuffer(chunks, totalSamples);
    if (!rawBuffer) {
      this.abortRecognition();
      this.finishTurn();
      return;
    }

    if (this.liveChatEnabled && this.recognition) {
      this.updateState('processing');
      void this.stopRecognitionAndCollect().then((transcript) => {
        this.playRepeatedVoice(rawBuffer, transcript);
      });
    } else {
      this.abortRecognition();
      this.playRepeatedVoice(rawBuffer, '');
    }
  }

  /**
   * Concatenates Float32 PCM chunks into a crisp, silence-trimmed, peak-normalized AudioBuffer
   * in under 1 millisecond — zero codec failures, zero clipped words!
   */
  private buildNormalizedBuffer(chunks: Float32Array[], totalSamples: number): AudioBuffer | null {
    const ctx = animalSoundSynth.ensureContext();
    const merged = new Float32Array(totalSamples);
    let offset = 0;
    let peak = 0;

    for (const c of chunks) {
      merged.set(c, offset);
      for (let i = 0; i < c.length; i++) {
        const a = Math.abs(c[i]);
        if (a > peak) peak = a;
      }
      offset += c.length;
    }

    // Reject completely silent captures
    if (peak < 0.008) return null;

    // Trim leading & trailing silence relative to peak
    const trimThresh = Math.max(0.008, peak * 0.09);
    let start = 0;
    let end = merged.length - 1;
    while (start < end && Math.abs(merged[start]) < trimThresh) start++;
    while (end > start && Math.abs(merged[end]) < trimThresh) end--;

    const padPre = Math.floor(this.captureSampleRate * 0.06);
    const padPost = Math.floor(this.captureSampleRate * 0.09);
    start = Math.max(0, start - padPre);
    end = Math.min(merged.length - 1, end + padPost);

    const trimmedLen = end - start + 1;
    if (trimmedLen < this.captureSampleRate * 0.14) return null;

    const audioBuffer = ctx.createBuffer(1, trimmedLen, this.captureSampleRate);
    const out = audioBuffer.getChannelData(0);

    // Automatic clean gain normalization so even soft-spoken kids come back loud & crystal clear!
    const targetPeak = 0.86;
    const gain = Math.min(6.5, targetPeak / peak);
    const fadeLen = Math.min(Math.floor(this.captureSampleRate * 0.012), Math.floor(trimmedLen / 4));

    for (let i = 0; i < trimmedLen; i++) {
      let sample = merged[start + i] * gain;
      // Gentle soft limiter so sudden loud claps never clip harshly
      if (sample > 0.92 || sample < -0.92) {
        sample = Math.tanh(sample);
      }
      // Smooth fade-in/fade-out ramps for zero click
      if (i < fadeLen) {
        sample *= i / fadeLen;
      } else if (i >= trimmedLen - fadeLen) {
        sample *= (trimmedLen - 1 - i) / fadeLen;
      }
      out[i] = sample;
    }

    return audioBuffer;
  }

  /**
   * Plays back the child's EXACT recorded words in the animal's hilarious, crystal-clear voice
   * with tight real-time 3D jaw/beak lip-sync & Talking-Cactus rhythm bounce!
   */
  private playRepeatedVoice(buffer: AudioBuffer, transcript: string): void {
    if (this.disposed) return;
    const ctx = animalSoundSynth.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const session = ++this.playbackSessionId;
    this.stopPlayback(false);
    this.updateState('speaking');

    const profile = this.creature.voiceProfile;
    const tuning = CLEAR_SPECIES_PITCH[this.creature.id];
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(tuning.rate, now);

    // Clean rumble highpass (removes laptop desk thumps without thinning voice)
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(95, now);

    // Gentle species vocal-character EQ (keeps 100% speech intelligibility!)
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.setValueAtTime(tuning.presenceHz, now);
    presence.Q.setValueAtTime(1.1, now);
    presence.gain.setValueAtTime(tuning.presenceDb, now);

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.setValueAtTime(240, now);
    lowShelf.gain.setValueAtTime(tuning.lowShelfDb, now);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.setValueAtTime(3400, now);
    highShelf.gain.setValueAtTime(tuning.highShelfDb, now);

    // AnalyserNode drives tight real-time jaw/beak lip-sync + Talking Cactus body bounce!
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.35;

    const playbackDurationMs = Math.ceil((buffer.duration / tuning.rate) * 1000);
    const outBus = animalSoundSynth.getBus(1.08, tuning.wet, playbackDurationMs + 1500);

    src
      .connect(hp)
      .connect(lowShelf)
      .connect(presence)
      .connect(highShelf)
      .connect(analyser)
      .connect(outBus);

    this.playbackSource = src;
    this.playbackAnalyser = analyser;

    src.onended = () => {
      if (session !== this.playbackSessionId) return;
      this.playbackSource = null;
      this.stopLipSyncLoop();

      if (this.liveChatEnabled) {
        const reply = buildLiveReply(this.creature, transcript, this.language);
        this.callbacks.onLiveReply?.(transcript, reply);

        const callDelay = this.mixAnimalSound ? 420 : 80;
        if (this.mixAnimalSound) {
          animalSoundSynth.playAnimalCall(reply.callId, 0.58);
        }
        this.scheduleTimer(() => {
          if (session !== this.playbackSessionId) return;
          this.speakTextWithLipSync(reply.addition, reply.lang, session, () => {
            if (session !== this.playbackSessionId) return;
            this.callbacks.onSpokeComplete?.();
            this.finishTurn();
          });
        }, callDelay);
      } else {
        // Pure Instant Talking-Cactus / Talking-Tom Mode: optional cute animal call sign-off!
        if (this.mixAnimalSound) {
          animalSoundSynth.playAnimalCall(profile.tagCallId, 0.52);
          this.scheduleTimer(() => {
            if (session !== this.playbackSessionId) return;
            this.callbacks.onSpokeComplete?.();
            this.finishTurn();
          }, 420);
        } else {
          this.callbacks.onSpokeComplete?.();
          this.finishTurn();
        }
      }
    };

    src.start(now);
    this.startLipSyncLoop();
  }

  private startRecognition(): void {
    this.abortRecognition();
    this.latestTranscript = '';
    this.finalTranscript = '';
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = this.language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (ev) => {
        let finalStr = '';
        let interimStr = '';
        for (let i = 0; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) finalStr += `${text} `;
          else interimStr += text;
        }
        this.finalTranscript = finalStr.trim();
        const combined = `${finalStr}${interimStr}`.trim();
        this.latestTranscript = combined;
        if (combined) {
          this.callbacks.onTranscript?.(combined, !interimStr && finalStr.length > 0);
        }
      };

      rec.onerror = () => {
        // Ignore recognition errors — PCM voice repeat always works!
      };

      rec.onend = () => {
        if (this.recognitionEndedResolve) {
          const resolve = this.recognitionEndedResolve;
          this.recognitionEndedResolve = null;
          resolve();
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.recognition = null;
    }
  }

  private async stopRecognitionAndCollect(): Promise<string> {
    if (!this.recognition) return (this.finalTranscript || this.latestTranscript).trim();
    const rec = this.recognition;

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this.recognitionEndedResolve = null;
        resolve();
      };
      this.recognitionEndedResolve = done;
      try {
        rec.stop();
      } catch {
        done();
      }
      window.setTimeout(done, 480);
    });

    this.recognition = null;
    const collected = (this.finalTranscript || this.latestTranscript).trim();
    if (collected) {
      this.callbacks.onTranscript?.(collected, true);
    }
    return collected;
  }

  private abortRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.recognitionEndedResolve) {
      const resolve = this.recognitionEndedResolve;
      this.recognitionEndedResolve = null;
      resolve();
    }
  }

  private finishTurn(): void {
    this.stopLipSyncLoop();
    this.preRollChunks = [];
    this.consecutiveSpeechFrames = 0;
    // Brief echo-safety cooldown so laptop speakers never re-trigger the mic!
    this.cooldownUntil = performance.now() + 450;
    if (!this.autoMode) {
      animalSoundSynth.duckAmbience(false);
    }
    this.updateState(this.autoMode ? 'armed' : 'idle');
  }

  /** Speak text using species-tuned browser TTS (English or Hindi) with smooth organic 3D lip-sync */
  private speakTextWithLipSync(
    text: string,
    lang: Language,
    session: number,
    onDone: () => void
  ): void {
    const profile = this.creature.voiceProfile;
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      this.stopLipSyncLoop();
      onDone();
    };

    const startTime = performance.now();
    const fallbackDurationMs = Math.max(1100, Math.min(3400, text.length * 68));

    const spoke = animalSoundSynth.speak(text, {
      lang,
      pitch: profile.speechPitch,
      rate: profile.speechRate,
      onEnd: () => {
        if (session === this.playbackSessionId) finishOnce();
      },
    });

    const animateLip = () => {
      if (finished || session !== this.playbackSessionId || this.state !== 'speaking') {
        this.callbacks.onLipSyncLevel(0);
        return;
      }
      const elapsed = performance.now() - startTime;
      if (!spoke && elapsed >= fallbackDurationMs) {
        finishOnce();
        return;
      }
      const syllableWave =
        Math.abs(Math.sin(elapsed * 0.017)) * 0.65 +
        Math.abs(Math.sin(elapsed * 0.031 + 0.6)) * 0.35;
      this.callbacks.onLipSyncLevel(syllableWave);
      this.lipSyncRaf = requestAnimationFrame(animateLip);
    };

    this.lipSyncRaf = requestAnimationFrame(animateLip);

    if (!spoke) {
      this.scheduleTimer(() => {
        if (session === this.playbackSessionId) finishOnce();
      }, fallbackDurationMs + 100);
    }
  }

  /**
   * Typed Sentence / Quick-Talk Fallback:
   * Repeats the sentence in the animal's pitched voice, punctuates with its authentic call,
   * and (if liveChatEnabled) adds a custom English/Hindi reply!
   */
  public interactWithSentence(sentence: string, repeatFirst = true): LiveReply {
    this.stopPlayback(true);
    const session = ++this.playbackSessionId;
    const profile = this.creature.voiceProfile;
    const reply = buildLiveReply(this.creature, sentence, this.language);

    this.updateState('speaking');
    this.callbacks.onTranscript?.(sentence, true);
    this.callbacks.onLiveReply?.(sentence, reply);

    const playReplyAddition = () => {
      if (session !== this.playbackSessionId) return;
      const callDelay = this.mixAnimalSound ? 420 : 60;
      if (this.mixAnimalSound) {
        animalSoundSynth.playAnimalCall(reply.callId, 0.58);
      }
      this.scheduleTimer(() => {
        if (session !== this.playbackSessionId) return;
        this.speakTextWithLipSync(reply.addition, reply.lang, session, () => {
          if (session !== this.playbackSessionId) return;
          this.callbacks.onSpokeComplete?.();
          this.finishTurn();
        });
      }, callDelay);
    };

    if (repeatFirst && sentence.trim().length > 0) {
      if (this.mixAnimalSound) {
        animalSoundSynth.playAnimalCall(profile.tagCallId, 0.48);
      }
      this.scheduleTimer(() => {
        if (session !== this.playbackSessionId) return;
        this.speakTextWithLipSync(sentence, reply.lang, session, () => {
          if (session !== this.playbackSessionId) return;
          this.scheduleTimer(playReplyAddition, 200);
        });
      }, this.mixAnimalSound ? 300 : 40);
    } else {
      playReplyAddition();
    }

    return reply;
  }

  public speakQuickPhrase(phrase: string): void {
    this.interactWithSentence(phrase, true);
  }

  private startLipSyncLoop(): void {
    this.stopLipSyncLoop();
    const data = new Uint8Array(this.playbackAnalyser?.frequencyBinCount ?? 128);

    const tick = () => {
      if (!this.playbackAnalyser || this.state !== 'speaking') {
        this.callbacks.onLipSyncLevel(0);
        return;
      }
      this.playbackAnalyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const n = (data[i] - 128) / 128;
        sum += n * n;
      }
      const rms = Math.sqrt(sum / data.length);
      // Responsive lip-sync & Talking Cactus groove amplitude (0..1)
      this.callbacks.onLipSyncLevel(Math.min(1, rms * 5.8));
      this.lipSyncRaf = requestAnimationFrame(tick);
    };
    this.lipSyncRaf = requestAnimationFrame(tick);
  }

  private stopLipSyncLoop(): void {
    if (this.lipSyncRaf !== null) {
      cancelAnimationFrame(this.lipSyncRaf);
      this.lipSyncRaf = null;
    }
    this.callbacks.onLipSyncLevel(0);
  }

  public stopPlayback(bumpSession = true): void {
    if (bumpSession) {
      this.playbackSessionId++;
    }
    this.clearTimers();
    animalSoundSynth.cancelSpeech();
    if (this.playbackSource) {
      try {
        this.playbackSource.onended = null;
        this.playbackSource.stop();
      } catch {
        // ignore
      }
      this.playbackSource = null;
    }
    this.playbackAnalyser = null;
    this.stopLipSyncLoop();
  }

  public dispose(): void {
    this.disposed = true;
    this.autoMode = false;
    this.holdRecording = false;
    this.abortRecognition();
    this.stopPlayback(true);
    this.teardownCaptureNodes();
    animalSoundSynth.duckAmbience(false);
    // Keep sharedMicStream live if user is just switching to another friend!
    this.stream = null;
  }
}
