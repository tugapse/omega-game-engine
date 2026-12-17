import { Resources } from '../core/resources/resources';

/** What a {@link ClipLibrary} needs from outside. */
export interface ClipLibraryOptions {
  /** Reads a file's bytes. Default: the engine's resource loader, so any URI it knows works. */
  load?: (uri: string) => Promise<ArrayBuffer>;
  /** Turns a file into samples. Default: the browser's decoder. */
  decode?: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
  /** Decoded sound kept in memory, in bytes. Default 256 MB. */
  maxBytes?: number;
}

/**
 * The decoded audio files of a game. Each is read and decoded once, however
 * many ask for it; the ones unused for longest leave when memory runs over.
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

  constructor(options: ClipLibraryOptions = {}) {
    this.load = options.load ?? ((uri) => Resources.for().loadBinary(uri));
    this.decode = options.decode ?? ClipLibrary.decode;
    this.maxBytes = options.maxBytes ?? 256 * 1024 * 1024;
  }

  /** A clip already decoded, or null. */
  peek(uri: string): AudioBuffer | null {
    const clip = this.clips.get(uri);
    if (!clip) return null;
    // Last in the map = used last.
    this.clips.delete(uri);
    this.clips.set(uri, clip);
    return clip;
  }

  /**
   * A clip, read and decoded when it has not been yet.
   * @returns The samples, or null when the file cannot be read (warned about once).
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

  /** Forgets every clip (files may have changed). Sounds that are playing go on. */
  clear(): void {
    this.generation++;
    this.clips.clear();
    this.loading.clear();
    this.failed.clear();
    this.bytes = 0;
  }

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

  private keep(uri: string, clip: AudioBuffer): void {
    this.clips.set(uri, clip);
    this.bytes += ClipLibrary.sizeOf(clip);
    for (const [other, buffer] of this.clips) {
      if (this.bytes <= this.maxBytes || other === uri) break;
      this.clips.delete(other);
      this.bytes -= ClipLibrary.sizeOf(buffer);
    }
  }

  /** Decodes a file without a live AudioContext, which browsers only give after a click. */
  static decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
    decoder ??= new OfflineAudioContext(2, 1, 48000);
    return decoder.decodeAudioData(bytes);
  }

  private static sizeOf(clip: AudioBuffer) {
    return clip.numberOfChannels * clip.length * 4;
  }
}

let decoder: BaseAudioContext | null = null;

