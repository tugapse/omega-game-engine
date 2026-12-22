import { Resources } from '../core/resources/resources';

/**
 * Defines the configuration options required for the ClipLibrary.
 * @interface
 */
export interface ClipLibraryOptions {
  /**
   * Reads a file's bytes. Default: the engine's resource loader, so any URI it knows works.
   * @param uri The URI of the file to load.
   * @returns A promise that resolves with the file's bytes as an ArrayBuffer.
   */
  load?: (uri: string) => Promise<ArrayBuffer>;
  /**
   * Turns a file into samples. Default: the browser's decoder.
   * @param bytes The raw bytes of the audio file.
   * @returns A promise that resolves with the decoded AudioBuffer.
   */
  decode?: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
  /**
   * Decoded sound kept in memory, in bytes. Default 256 MB.
   * @param maxBytes The maximum memory allowed for stored audio clips in bytes.
   */
  maxBytes?: number;
}

/**
 * The decoded audio files of a game. Each is read and decoded once, however
 * many ask for it; the ones unused for longest leave when memory runs over.
 * This class manages the loading, decoding, and caching of audio clips.
 * @class
 */
export class ClipLibrary {
  private readonly clips = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
  private readonly failed = new Set<string>();
  private readonly load: (uri: string) => Promise<ArrayBuffer>;
  private readonly decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
  private readonly maxBytes: number;
  private bytes = 0;
  /** Grows with `clear`, so a file still loading is not put in the emptied library. */
  private generation = 0;

  /**
   * Creates an instance of ClipLibrary.
   * @param options Configuration options for the library, including custom loaders/decoders.
   */
  constructor(options: ClipLibraryOptions = {}) {
    this.load = options.load ?? ((uri) => Resources.for().loadBinary(uri));
    this.decode = options.decode ?? ClipLibrary.decode;
    this.maxBytes = options.maxBytes ?? 256 * 1024 * 1024;
  }

  /**
   * Retrieves a clip if it is already decoded, and updates its usage order (moves it to the most recently used position).
   * @param uri The URI of the clip to retrieve.
   * @returns The AudioBuffer if found, otherwise null.
   */
  peek(uri: string): AudioBuffer | null {
    const clip = this.clips.get(uri);
    if (!clip) return null;
    // Last in the map = used last.
    this.clips.delete(uri);
    this.clips.set(uri, clip);
    return clip;
  }

  /**
   * Retrieves a clip, triggering loading and decoding if it has not been yet.
   * @param uri The URI of the clip to retrieve.
   * @returns A Promise that resolves to the AudioBuffer, or null if loading/decoding fails.
   */
  get(uri: string): Promise<AudioBuffer | null> {
    const ready = this.peek(uri);
    if (ready) return Promise.resolve(ready);
    if (this.failed.has(uri)) return Promise.resolve(null);
    let pending = this.loading.get(uri);
    if (!pending) {
      pending = this.read(uri, this.generation);
      this.loading.set(uri, pending);
    }
    return pending;
  }

  /**
   * Forgets every clip, clearing the cache and resetting the loading state.
   * Note: Sounds that are currently playing will continue to play.
   */
  clear(): void {
    this.generation++;
    this.clips.clear();
    this.loading.clear();
    this.failed.clear();
    this.bytes = 0;
  }

  /**
   * Reads and decodes a single audio clip from its URI.
   * @param uri The URI of the audio file.
   * @param generation The current generation number, used to check for stale promises.
   * @returns A Promise resolving to the decoded AudioBuffer or null on failure.
   */
  private async read(uri: string, generation: number): Promise<AudioBuffer | null> {
    let clip: AudioBuffer | null = null;
    try {
      const bytes = await this.load(uri);
      // Decoding empties the bytes it is given, and a loader may keep them.
      clip = await this.decode(bytes.slice(0));
    } catch (error) {
      console.warn(`Audio: '${uri}' cannot be played: ${(error as Error)?.message || error}`);
    }
    if (generation !== this.generation) return clip;
    this.loading.delete(uri);
    if (clip) this.keep(uri, clip);
    else this.failed.add(uri);
    return clip;
  }

  /**
   * Stores the clip in the cache, managing memory constraints by evicting the least recently used clips if the memory limit is exceeded.
   * @param uri The URI associated with the clip.
   * @param clip The decoded AudioBuffer to store.
   */
  private keep(uri: string, clip: AudioBuffer): void {
    this.clips.set(uri, clip);
    this.bytes += ClipLibrary.sizeOf(clip);
    for (const [other, buffer] of this.clips) {
      if (this.bytes <= this.maxBytes || other === uri) break;
      this.clips.delete(other);
      this.bytes -= ClipLibrary.sizeOf(buffer);
    }
  }

  /**
   * Decodes a file without a live AudioContext, which browsers only give after a click.
   * @param bytes The raw bytes of the audio file.
   * @returns A Promise resolving to the decoded AudioBuffer.
   */
  static decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
    decoder ??= new OfflineAudioContext(2, 1, 48000);
    return decoder.decodeAudioData(bytes);
  }

  /**
   * Calculates the size of an AudioBuffer in bytes.
   * @param clip The AudioBuffer.
   * @returns The size in bytes.
   */
  private static sizeOf(clip: AudioBuffer) {
    return clip.numberOfChannels * clip.length * 4;
  }
}

let decoder: BaseAudioContext | null = null;