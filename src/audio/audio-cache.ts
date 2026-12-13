/**
 * Framework-agnostic Audio Cache and Streaming Manager.
 * Handles RAM caching of short audio assets with toggleable LRU eviction and background streaming.
 */

/**
 * @interface CacheConfig
 * @description Configuration settings for the AudioCache.
 */
export interface CacheConfig {
  /**
   * @property {boolean} useLRU - Whether to enable Least Recently Used (LRU) eviction policy.
   */
  useLRU: boolean;
  /**
   * @property {number} maxCacheBytes - Maximum RAM ceiling for cached uncompressed PCM buffers in bytes.
   */
  maxCacheBytes: number; // Maximum RAM ceiling for cached uncompressed PCM buffers
}

/**
 * @class AudioCache
 * @description Manages the loading, caching, and streaming of audio assets using the Web Audio API.
 * Implements LRU eviction when configured.
 */
export class AudioCache {
  private cache = new Map<string, AudioBuffer>();
  private activeStreams = new Map<string, HTMLAudioElement>();
  
  // LRU Tracking Properties
  private lruQueue: string[] = [];
  private currentCacheBytes = 0;

  /**
   * @constructor
   * @param {AudioContext} audioContext - The Web Audio API AudioContext instance.
   * @param {CacheConfig} [config={ useLRU: true, maxCacheBytes: 50 * 1024 * 1024 }] - Configuration object for the cache.
   */
  constructor(
    private audioContext: AudioContext,
    private config: CacheConfig = { useLRU: true, maxCacheBytes: 50 * 1024 * 1024 } // 50MB Default
  ) {}

  /**
   * Fetches an audio asset using a relative URL, decodes it off-thread, and caches it in RAM.
   * @param {string} id - A unique identifier for the asset.
   * @param {string} relativeUrl - The URL path to the audio file.
   * @returns {Promise<AudioBuffer>} A promise that resolves with the decoded AudioBuffer.
   * @throws {Error} If fetching or decoding fails.
   */
  public async load(id: string, relativeUrl: string): Promise<AudioBuffer> {
    if (this.cache.has(id)) {
      this.updateAccess(id);
      return this.cache.get(id)!;
    }

    try {
      const response = await fetch(relativeUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch asset from "${relativeUrl}": ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      const estimatedBytes = this.estimateBufferSize(audioBuffer);
      if (this.config.useLRU) {
        this.evictToFit(estimatedBytes);
      }

      this.cache.set(id, audioBuffer);
      this.currentCacheBytes += estimatedBytes;
      this.lruQueue.push(id);

      return audioBuffer;
    } catch (error) {
      throw new Error(`Asset load failed for "${id}": ${(error as Error).message}`);
    }
  }

  /**
   * Retrieves a cached audio asset by its ID.
   * @param {string} id - The unique identifier of the asset.
   * @returns {AudioBuffer} The cached AudioBuffer.
   * @throws {Error} If the asset ID is not found in the cache.
   */
  public get(id: string): AudioBuffer {
    const buffer = this.cache.get(id);
    if (!buffer) {
      throw new Error(`Asset "${id}" is not loaded in the memory cache.`);
    }
    this.updateAccess(id);
    return buffer;
  }

  /**
   * Registers an already decoded audio buffer into the cache.
   * @param {string} id - A unique identifier for the asset.
   * @param {AudioBuffer} buffer - The pre-decoded AudioBuffer to cache.
   */
  public register(id: string, buffer: AudioBuffer): void {
    const bytes = this.estimateBufferSize(buffer);
    if (this.config.useLRU) {
      this.evictToFit(bytes);
    }
    this.cache.set(id, buffer);
    this.currentCacheBytes += bytes;
    this.lruQueue.push(id);
  }

  /**
   * Checks if a specific asset ID is currently held in the cache.
   * @param {string} id - The unique identifier to check.
   * @returns {boolean} True if the asset is cached, false otherwise.
   */
  public has(id: string): boolean {
    return this.cache.has(id);
  }

  /**
   * Removes an asset from the cache by its ID, freeing up memory.
   * @param {string} id - The unique identifier of the asset to unload.
   */
  public unload(id: string): void {
    const buffer = this.cache.get(id);
    if (buffer) {
      this.currentCacheBytes -= this.estimateBufferSize(buffer);
      this.cache.delete(id);
      this.lruQueue = this.lruQueue.filter(item => item !== id);
    }
  }

  /**
   * Clears all cached assets and resets the cache state.
   */
  public clear(): void {
    this.cache.clear();
    this.lruQueue = [];
    this.currentCacheBytes = 0;
  }

  /**
   * Toggles the LRU eviction policy on or off.
   * @param {boolean} enabled - True to enable LRU, false to disable.
   */
  public setLRU(enabled: boolean): void {
    this.config.useLRU = enabled;
    if (enabled) {
      this.evictToFit(0);
    }
  }

  /**
   * HTML5 Audio streaming element connection for long-form backing tracks.
   * @param {string} id - A unique identifier for the stream.
   * @param {string} relativeUrl - The URL path for the streaming audio.
   * @param {AudioNode} outputNode - The destination AudioNode to connect the stream to.
   * @returns {HTMLAudioElement} The created or existing HTMLAudioElement instance.
   */
  public createStream(id: string, relativeUrl: string, outputNode: AudioNode): HTMLAudioElement {
    if (this.activeStreams.has(id)) {
      return this.activeStreams.get(id)!;
    }

    const audio = new Audio();
    audio.src = relativeUrl;
    audio.crossOrigin = 'anonymous';
    audio.loop = true;
    audio.autoplay = false;

    const source = this.audioContext.createMediaElementSource(audio);
    source.connect(outputNode);

    this.activeStreams.set(id, audio);
    return audio;
  }

  /**
   * Stops and cleans up an active audio stream associated with the given ID.
   * @param {string} id - The unique identifier of the stream to destroy.
   */
  public destroyStream(id: string): void {
    const audio = this.activeStreams.get(id);
    if (audio) {
      audio.pause();
      audio.src = '';
      audio.load(); // Forces allocation cleanup of stream packets
      this.activeStreams.delete(id);
    }
  }

  // --- LRU Internals ---

  /**
   * Updates the access order for an asset in the LRU queue, moving it to the most recently used position.
   * @param {string} id - The ID of the asset accessed.
   */
  private updateAccess(id: string): void {
    if (this.config.useLRU) {
      this.lruQueue = this.lruQueue.filter(item => item !== id);
      this.lruQueue.push(id);
    }
  }

  /**
   * Evicts the least recently used items from the cache until the current usage plus the incoming size fits within the maximum cache limit.
   * @param {number} incomingBytes - The estimated size of the asset being added.
   */
  private evictToFit(incomingBytes: number): void {
    while (
      this.currentCacheBytes + incomingBytes > this.config.maxCacheBytes && 
      this.lruQueue.length > 0
    ) {
      const oldestId = this.lruQueue.shift();
      if (oldestId) {
        const buffer = this.cache.get(oldestId);
        if (buffer) {
          this.currentCacheBytes -= this.estimateBufferSize(buffer);
          this.cache.delete(oldestId);
        }
      }
    }
  }

  /**
   * Estimates the memory footprint of an AudioBuffer in bytes based on uncompressed PCM data.
   * @param {AudioBuffer} buffer - The audio buffer to estimate size for.
   * @returns {number} The estimated size in bytes.
   */
  private estimateBufferSize(buffer: AudioBuffer): number {
    // Uncompressed PCM byte size estimate: channels * length * 4 (32-bit floats)
    return buffer.numberOfChannels * buffer.length * 4;
  }
}