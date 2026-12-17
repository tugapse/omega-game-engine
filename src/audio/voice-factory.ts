import { AudioCache } from './audio-cache';

/**
 * @interface VoiceTriggerOptions
 * @description Defines the parameters for triggering a synthesized voice.
 */
export interface VoiceTriggerOptions {
  /** @property {number} frequency - The fundamental frequency of the voice. */
  frequency: number;
  /** @property {number} duration - The total duration the voice should play. */
  duration: number;
  /** @property {number} startTime - The time point when the voice should begin playback. */
  startTime: number;
  /** @property {number} [volume] - The volume multiplier for the voice (0.0 to 1.0). */
  volume?: number;
  /** @property {number} [pan] - The stereo panning position (-1.0 for left, 1.0 for right). */
  pan?: number;
  /** @property {number} [cutoff] - The cutoff frequency for the filter. */
  cutoff?: number;
  /** @property {number} [reverbMix] - The mix level for the reverb effect. */
  reverbMix?: number;
  /** @property {number} [delayMix] - The mix level for the delay effect. */
  delayMix?: number;
  /** @property {number} [distortionMix] - The mix level for the distortion effect. */
  distortionMix?: number;
  /** @property {number} [chorusMix] - The mix level for the chorus effect. */
  chorusMix?: number;
  /** @property {number} [glideTime] - The time over which frequency modulation occurs (glide). */
  glideTime?: number;
  /** @property {number} [lfoRate] - The rate (frequency) of the Low-Frequency Oscillator. */
  lfoRate?: number;
  /** @property {number} [lfoDepth] - The depth (modulation amount) of the Low-Frequency Oscillator. */
  lfoDepth?: number;
}

/**
 * @interface EnvelopeTiming
 * @description Holds the calculated timestamps for the ADSR envelope stages.
 */
export interface EnvelopeTiming {
  /** @property {number} attackEnd - The time when the attack phase completes. */
  attackEnd: number;
  /** @property {number} sustainEnd - The time when the sustain phase ends. */
  sustainEnd: number;
  /** @property {number} noteEnd - The time when the main note duration ends. */
  noteEnd: number;
  /** @property {number} stopTime - The final time when the voice should be fully stopped. */
  stopTime: number;
}

/**
 * @class VoiceFactory
 * @description Manages the creation and triggering of various types of synthesized audio voices (sine, noise, sampler)
 * using the Web Audio API, handling envelope shaping and effects routing.
 */
export class VoiceFactory {
  private noiseBuffer: AudioBuffer | null = null;
  private distortionCurves = new Map<number, Float32Array<ArrayBuffer>>();

  /**
   * @constructor
   * @param {AudioContext} audioContext - The main Web Audio API context.
   * @param {AudioCache} audioCache - Cache for loaded audio samples.
   * @param {AudioNode} routingDestination - The final destination node for all processed audio.
   * @param {AudioNode} [reverbBus] - Optional bus for reverb effects.
   * @param {AudioNode} [delayBus] - Optional bus for delay effects.
   */
  constructor(
    private audioContext: AudioContext,
    private audioCache: AudioCache,
    private routingDestination: AudioNode,
    private reverbBus?: AudioNode,
    private delayBus?: AudioNode
  ) {}

  /**
   * Triggers a standard oscillator voice (e.g., sine, square).
   * @param {OscillatorType} waveform - The type of oscillator to use ('sine', 'square', etc.).
   * @param {any} note - The note object containing frequency, duration, and modulation parameters.
   * @param {number} startTime - The time to start the voice.
   * @param {number} [prevFrequency] - The frequency of the previous note for glide calculation.
   * @returns {OscillatorNode} The created oscillator node.
   */
  public triggerSynthVoice(
    waveform: OscillatorType,
    note: any,
    startTime: number,
    prevFrequency?: number
  ): OscillatorNode {
    const ctx = this.audioContext;
    const safeStart = Math.max(startTime, ctx.currentTime);
    const { dest, ownedNodes, stopTime } = this.createSubGraph(note, safeStart, note.duration, false);

    const osc = ctx.createOscillator();
    osc.type = waveform;
    ownedNodes.push(osc);

    const freq = Math.max(20, note.frequency || 440);
    if (note.glideTime > 0 && prevFrequency !== undefined && prevFrequency > 0) {
      osc.frequency.setValueAtTime(prevFrequency, safeStart);
      osc.frequency.exponentialRampToValueAtTime(
        freq,
        safeStart + Math.min(note.glideTime, Math.max(0.015, note.duration || 0.1)),
      );
    } else {
      osc.frequency.setValueAtTime(freq, safeStart);
    }

    if (note.lfoDepth > 0 && note.lfoRate > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(note.lfoRate, safeStart);
      lfoGain.gain.setValueAtTime(note.lfoDepth, safeStart);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(safeStart);
      lfo.stop(stopTime);
      ownedNodes.push(lfo, lfoGain);
    }

    osc.connect(dest);
    this.attachCleanup(osc, ownedNodes);
    osc.start(safeStart);
    osc.stop(stopTime);

    return osc;
  }

  /**
   * Triggers a white noise voice.
   * @param {any} note - The note object containing duration and modulation parameters.
   * @param {number} startTime - The time to start the voice.
   * @returns {AudioBufferSourceNode} The created noise source node.
   */
  public triggerNoiseVoice(note: any, startTime: number): AudioBufferSourceNode {
    const ctx = this.audioContext;
    const safeStart = Math.max(startTime, ctx.currentTime);
    const { dest, ownedNodes, stopTime } = this.createSubGraph(note, safeStart, note.duration, true);

    const source = ctx.createBufferSource();
    source.buffer = this.getWhiteNoiseBuffer();
    source.loop = true;
    ownedNodes.push(source);

    source.connect(dest);
    this.attachCleanup(source, ownedNodes);
    source.start(safeStart);
    source.stop(stopTime);

    return source;
  }

  /**
   * Triggers a sampler voice using a pre-loaded audio buffer.
   * @param {string} sampleId - The identifier for the sample in the audio cache.
   * @param {any} note - The note object containing frequency and duration.
   * @param {number} startTime - The time to start the voice.
   * @param {number} [rootFrequency] - The base frequency used for pitch calculation if note frequency is missing.
   * @returns {AudioBufferSourceNode} The created buffer source node.
   */
  public triggerSamplerVoice(
    sampleId: string,
    note: any,
    startTime: number,
    rootFrequency = 261.63
  ): AudioBufferSourceNode {
    const ctx = this.audioContext;
    const safeStart = Math.max(startTime, ctx.currentTime);
    const sampleBuffer = this.audioCache.get(sampleId);
    const { dest, ownedNodes, stopTime } = this.createSubGraph(note, safeStart, note.duration, false);

    const source = ctx.createBufferSource();
    source.buffer = sampleBuffer;
    ownedNodes.push(source);

    const targetPlaybackRate = (note.frequency || rootFrequency) / rootFrequency;
    source.playbackRate.setValueAtTime(targetPlaybackRate, safeStart);

    source.connect(dest);
    this.attachCleanup(source, ownedNodes);
    source.start(safeStart);
    source.stop(stopTime);

    return source;
  }

  /**
   * Creates the core processing subgraph for a voice, including envelope generation, filtering, and panning.
   * @param {any} note - The note object containing parameters.
   * @param {number} startTime - The start time for scheduling.
   * @param {number} duration - The duration of the note.
   * @param {boolean} isNoise - Whether the voice is noise-based.
   * @returns {{dest: AudioNode, ownedNodes: AudioNode[], stopTime: number}} An object containing the output destination, all created nodes, and the final stop time.
   */
  private createSubGraph(
    note: any,
    startTime: number,
    duration: number,
    isNoise = false
  ): { dest: AudioNode; ownedNodes: AudioNode[]; stopTime: number } {
    const ctx = this.audioContext;
    const env = VoiceFactory.envelopeTiming(startTime, duration, isNoise);
    const ownedNodes: AudioNode[] = [];

    const envelopeGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner();
    ownedNodes.push(envelopeGain, filter, panner);

    filter.type = isNoise ? 'highpass' : 'lowpass';
    const maxCutoff = ctx.sampleRate ? ctx.sampleRate * 0.45 : 20000;
    const safeCutoff = Math.max(20, Math.min(maxCutoff, note.cutoff || 2000));
    filter.frequency.setValueAtTime(safeCutoff, startTime);
    filter.Q.setValueAtTime(isNoise ? 1 : 2, startTime);

    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, note.pan || 0)), startTime);

    const peakVolume = note.volume !== undefined ? note.volume * 0.8 : 0.8;

    envelopeGain.gain.setValueAtTime(0, startTime);
    envelopeGain.gain.linearRampToValueAtTime(peakVolume, env.attackEnd);
    envelopeGain.gain.setValueAtTime(peakVolume, env.sustainEnd);
    envelopeGain.gain.linearRampToValueAtTime(0, env.noteEnd);

    envelopeGain.connect(filter);
    filter.connect(panner);
    panner.connect(this.routingDestination);

    this.routeParallelSends(note, panner, startTime, ownedNodes);

    return { dest: envelopeGain, ownedNodes, stopTime: env.stopTime };
  }

  /**
   * Routes parallel audio sends for effects like reverb, delay, and distortion.
   * @param {any} note - The note object containing effect mix parameters.
   * @param {AudioNode} sourceNode - The node from which effects are sent (usually the panner/envelope output).
   * @param {number} startTime - The start time for scheduling effect gains.
   * @param {AudioNode[]} ownedNodes - Array to accumulate newly created effect nodes.
   */
  private routeParallelSends(
    note: any,
    sourceNode: AudioNode,
    startTime: number,
    ownedNodes: AudioNode[],
  ): void {
    const ctx = this.audioContext;

    if (note.reverbMix > 0 && this.reverbBus) {
      const revSend = ctx.createGain();
      revSend.gain.setValueAtTime(note.reverbMix * 0.7, startTime);
      sourceNode.connect(revSend);
      revSend.connect(this.reverbBus);
      ownedNodes.push(revSend);
    }

    if (note.delayMix > 0 && this.delayBus) {
      const delSend = ctx.createGain();
      delSend.gain.setValueAtTime(note.delayMix * 0.6, startTime);
      sourceNode.connect(delSend);
      delSend.connect(this.delayBus);
      ownedNodes.push(delSend);
    }

    if (note.distortionMix > 0) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeDistortionCurve(note.distortionMix);
      shaper.oversample = '2x';

      const distSend = ctx.createGain();
      distSend.gain.setValueAtTime(note.distortionMix * 0.5, startTime);

      sourceNode.connect(shaper);
      shaper.connect(distSend);
      distSend.connect(this.routingDestination);
      ownedNodes.push(shaper, distSend);
    }
  }

  /**
   * Disconnects every node belonging to a voice when its source finishes so
   * downstream filters, waveshapers, and FX sends never leak on global buses.
   * Uses addEventListener so caller-assigned `node.onended` handlers still run.
   * @param {AudioScheduledSourceNode} source - The source node that triggers cleanup.
   * @param {AudioNode[]} ownedNodes - All nodes associated with this voice instance.
   */
  private attachCleanup(source: AudioScheduledSourceNode, ownedNodes: AudioNode[]): void {
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      for (const node of ownedNodes) {
        try {
          node.disconnect();
        } catch {
          // Node may already be disconnected by the caller.
        }
      }
      ownedNodes.length = 0;
    };

    if (typeof source.addEventListener === 'function') {
      source.addEventListener('ended', cleanup, { once: true });
    } else {
      const prev = source.onended;
      source.onended = (ev) => {
        cleanup();
        prev?.call(source, ev);
      };
    }
  }

  /**
   * Generates a buffer containing white noise if one is not already cached.
   * @returns {AudioBuffer} The white noise buffer.
   */
  private getWhiteNoiseBuffer(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;

    const sampleRate = this.audioContext.sampleRate;
    const bufferSize = sampleRate * 2.0;
    const buffer = this.audioContext.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Generates or retrieves a distortion curve for a given distortion amount.
   * @param {number} amount - The distortion intensity level.
   * @returns {Float32Array<ArrayBuffer>} The calculated distortion curve.
   */
  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    if (this.distortionCurves.has(amount)) {
      return this.distortionCurves.get(amount)!;
    }

    const k = amount * 100;
    const n_samples = 2048; // Optimized resolution
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;

    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }

    this.distortionCurves.set(amount, curve);
    return curve;
  }

  /**
   * Computes click-free attack/sustain/release timestamps that never invert even
   * for very short notes, stopping slightly after the gain envelope hits exact 0.
   * @param {number} startTime - The starting time of the note.
   * @param {number} rawDuration - The raw duration of the note.
   * @param {boolean} isNoise - Flag indicating if the voice is noise-based.
   * @returns {EnvelopeTiming} The calculated envelope timing structure.
   */
  static envelopeTiming(
    startTime: number,
    rawDuration: number,
    isNoise: boolean,
  ): EnvelopeTiming {
    const duration = Math.max(0.015, rawDuration || 0.1);
    const attack = Math.min(isNoise ? 0.004 : 0.012, duration * 0.25);
    const release = Math.min(isNoise ? 0.03 : 0.06, duration * 0.45);
    const attackEnd = startTime + attack;
    const noteEnd = startTime + duration;
    const sustainEnd = Math.max(attackEnd, noteEnd - release);
    const stopTime = noteEnd + 0.015;
    return { attackEnd, sustainEnd, noteEnd, stopTime };
  }
}