/**
 * Web Audio Engine Core.
 * Handles the master graph, sub-mix routing, and global effects return buses.
 * Configured for early-load graph construction with deferred gesture activation.
 */

import { glide } from './audio-param';
import { reverbImpulse } from './impulse';

/** The categories of sound with a volume of their own. */
export type AudioBus = 'synth' | 'sfx' | 'music';

/**
 * @interface AudioEngineConfig
 * @description Configuration options for the AudioEngine.
 */
export interface AudioEngineConfig {
  /**
   * Optional sample rate for the AudioContext.
   * @type {number}
   */
  sampleRate?: number;
  /**
   * Hint for the desired latency of the AudioContext.
   * @type {AudioContextLatencyCategory}
   */
  latencyHint?: AudioContextLatencyCategory;
  /** A context to use instead of making one (an OfflineAudioContext to render to a buffer). */
  context?: BaseAudioContext;
  /** The overall volume to start with, 0 to 1. Default 0.8. */
  masterVolume?: number;
  /** Settings of the compressor on the output. The default one squeezes a lot, for synthesized music. */
  compressor?: Partial<Record<'threshold' | 'knee' | 'ratio' | 'attack' | 'release', number>>;
}

/**
 * @class AudioEngine
 * @description Manages the entire Web Audio API graph, including master processing,
 * sub-mix routing for different sound categories (synth, SFX, music), and
 * parallel return effects like reverb and delay.
 */
export class AudioEngine {
  private ctx: AudioContext;
  
  // Master Chain Nodes
  private masterVolumeNode!: GainNode;
  private dynamicsCompressor!: DynamicsCompressorNode;
  private masterAnalyser!: AnalyserNode;

  // Sub-mix Group Buses
  private synthSubBus!: GainNode;
  private sfxSubBus!: GainNode;
  private musicSubBus!: GainNode;

  /** Where the buses and the effect returns meet, before the master. */
  private mixBus!: GainNode;
  /** What the mix goes through on its way to the master, if anything. */
  private mixInsert: { input: AudioNode; output: AudioNode } | null = null;

  // Global Return FX Buses
  private reverbReturnBus!: ConvolverNode;
  private delayReturnBus!: DelayNode;
  private delayFeedbackGain!: GainNode;

  /**
   * Creates an instance of AudioEngine.
   * @param {AudioEngineConfig} config - Configuration settings for the engine.
   */
  constructor(private config: AudioEngineConfig = {}) {
    // Instantiate AudioContext immediately on class load.
    // The browser automatically initializes this in a "suspended" state
    // to comply with autoplay security policies, allowing safe graph setup.
    const options: AudioContextOptions = {
      latencyHint: this.config.latencyHint || 'interactive'
    };
    if (this.config.sampleRate) {
      options.sampleRate = this.config.sampleRate;
    }

    this.ctx = (this.config.context as AudioContext | undefined)
      ?? new (window.AudioContext || (window as any).webkitAudioContext)(options);
    
    // Construct the permanent routing topology so components can bind safely on load
    this.buildMasterGraph();
    this.buildFXReturnBuses();
    this.buildSubMixBuses();
  }

  /**
   * Activates the audio context. 
   * Must be called inside a user gesture handler to unmute the suspended audio thread.
   * @returns {Promise<void>} A promise that resolves when the context is running.
   */
  public async initialize(): Promise<void> {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Suspends the audio context thread to free up system CPU/audio hardware resources.
   * @returns {Promise<void>} A promise that resolves when the context is suspended.
   */
  public async suspend(): Promise<void> {
    if (this.ctx.state === 'running') {
      await this.ctx.suspend();
    }
  }

  /**
   * Resumes the suspended audio context thread.
   * @returns {Promise<void>} A promise that resolves when the context is resumed.
   */
  public async resume(): Promise<void> {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Builds the main master output block:
   * Master Gain -> Dynamics Compressor -> Analyser -> Physical Audio Output
   * @private
   */
  private buildMasterGraph(): void {
    this.masterVolumeNode = this.ctx.createGain();
    this.masterVolumeNode.gain.setValueAtTime(this.config.masterVolume ?? 0.8, this.ctx.currentTime);

    const compressor = this.config.compressor;
    this.dynamicsCompressor = this.ctx.createDynamicsCompressor();
    this.dynamicsCompressor.threshold.setValueAtTime(compressor?.threshold ?? -12, this.ctx.currentTime);
    this.dynamicsCompressor.knee.setValueAtTime(compressor?.knee ?? 30, this.ctx.currentTime);
    this.dynamicsCompressor.ratio.setValueAtTime(compressor?.ratio ?? 12, this.ctx.currentTime);
    this.dynamicsCompressor.attack.setValueAtTime(compressor?.attack ?? 0.003, this.ctx.currentTime);
    this.dynamicsCompressor.release.setValueAtTime(compressor?.release ?? 0.25, this.ctx.currentTime);

    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 1024;

    this.masterVolumeNode.connect(this.dynamicsCompressor);
    this.dynamicsCompressor.connect(this.masterAnalyser);
    this.masterAnalyser.connect(this.ctx.destination);

    this.mixBus = this.ctx.createGain();
    this.mixBus.connect(this.masterVolumeNode);
  }

  /**
   * Configures shared Return FX buses (Reverb and Feedback Delay).
   * Note voices send percentages of their signals to these parallel chains.
   * @private
   */
  private buildFXReturnBuses(): void {
    const masterDest = this.mixBus;

    // Reverb Return Bus
    this.reverbReturnBus = this.ctx.createConvolver();
    this.reverbReturnBus.buffer = reverbImpulse(this.ctx, 2.0, 2.0);
    this.reverbReturnBus.connect(masterDest);

    // Feedback Delay Return Bus
    this.delayReturnBus = this.ctx.createDelay(1.0);
    this.delayReturnBus.delayTime.setValueAtTime(0.25, this.ctx.currentTime);

    this.delayFeedbackGain = this.ctx.createGain();
    this.delayFeedbackGain.gain.setValueAtTime(0.4, this.ctx.currentTime);

    this.delayReturnBus.connect(this.delayFeedbackGain);
    this.delayFeedbackGain.connect(this.delayReturnBus); 
    this.delayReturnBus.connect(masterDest);
  }

  /**
   * Constructs isolated summing channels for categorization.
   * @private
   */
  private buildSubMixBuses(): void {
    const masterDest = this.mixBus;

    this.synthSubBus = this.ctx.createGain();
    this.synthSubBus.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.synthSubBus.connect(masterDest);

    this.sfxSubBus = this.ctx.createGain();
    this.sfxSubBus.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.sfxSubBus.connect(masterDest);

    this.musicSubBus = this.ctx.createGain();
    this.musicSubBus.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.musicSubBus.connect(masterDest);
  }

  // --- Utility Getters for Graph Routing ---

  /**
   * @returns {AudioContext} The underlying Web Audio API context.
   */
  public getContext(): AudioContext {
    return this.ctx;
  }

  /**
   * @returns {AnalyserNode} The master analyser node for frequency/time domain analysis.
   */
  public getAnalyser(): AnalyserNode {
    return this.masterAnalyser;
  }

  /**
   * @returns {GainNode} The gain node for the synthesizer sub-mix bus.
   */
  public getSynthBus(): GainNode {
    return this.synthSubBus;
  }

  /**
   * @returns {GainNode} The gain node for the sound effects sub-mix bus.
   */
  public getSfxBus(): GainNode {
    return this.sfxSubBus;
  }

  /**
   * @returns {GainNode} The gain node for the music sub-mix bus.
   */
  public getMusicBus(): GainNode {
    return this.musicSubBus;
  }

  /**
   * @returns {ConvolverNode} The convolver node used for the reverb return bus.
   */
  public getReverbBus(): ConvolverNode {
    return this.reverbReturnBus;
  }

  /**
   * @returns {DelayNode} The delay node used for the feedback delay return bus.
   */
  public getDelayBus(): DelayNode {
    return this.delayReturnBus;
  }

  /** The sub-mix bus of a category. */
  public getBus(category: AudioBus): GainNode {
    return category === 'synth' ? this.synthSubBus : category === 'music' ? this.musicSubBus : this.sfxSubBus;
  }

  /**
   * Sends everything heard through an effect before the master volume, in
   * place of the one before; null for none.
   */
  public setMixInsert(insert: { input: AudioNode; output: AudioNode } | null): void {
    this.mixBus.disconnect();
    this.mixInsert?.output.disconnect();
    this.mixInsert = insert;
    this.mixBus.connect(insert ? insert.input : this.masterVolumeNode);
    insert?.output.connect(this.masterVolumeNode);
  }

  /** The effect set with {@link setMixInsert}, or null. */
  public getMixInsert(): { input: AudioNode; output: AudioNode } | null {
    return this.mixInsert;
  }

  // --- Dynamic Level Controls ---

  /**
   * Sets the overall master volume level.
   * @param {number} value - The volume level, clamped between 0 and 1.
   */
  public setMasterVolume(value: number): void {
    glide(this.masterVolumeNode.gain, Math.max(0, Math.min(1, value)), this.ctx.currentTime);
  }

  /**
   * Sets the volume for a specific sound category sub-mix bus.
   * @param {'synth' | 'sfx' | 'music'} category - The category of the bus to adjust.
   * @param {number} value - The volume level, clamped between 0 and 2.
   */
  public setBusVolume(category: AudioBus, value: number): void {
    glide(this.getBus(category).gain, Math.max(0, Math.min(2, value)), this.ctx.currentTime);
  }
}