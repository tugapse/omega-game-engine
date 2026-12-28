import { LoadingWork } from '../loading/loading-work';

/**
 * A keyed cache of loaded resources with reference counting.
 *
 * This class manages the loading and caching of various resources (like textures or models).
 * It ensures that if multiple parts of the application request the same resource,
 * it is only loaded once. It uses reference counting to automatically free resources
 * when no part of the application is actively using them, or when explicitly told to.
 */
/**
 * A reference to a cached resource. Call `release()` when you stop using it;
 * calling it more than once has no further effect.
 * @template V The type of the resource value.
 */
export interface ResourceHandle<V> {
  readonly key: string;
  readonly value: V;
  /**
   * Decrements the internal reference count for this resource handle.
   * If the count reaches zero, the resource becomes eligible for trimming/disposal.
   */
  release(): void;
}

/**
 * Configuration options for the ResourceCache.
 * @template V The type of the resource value.
 */
export interface ResourceCacheOptions<V> {
  /**
   * Function responsible for asynchronously loading the resource for a given key.
   * This is called once per key while it is cached.
   * @param key The unique identifier for the resource.
   * @returns A Promise that resolves with the loaded resource value.
   */
  load: (key: string) => Promise<V>;
  /**
   * Optional function responsible for cleaning up the resource when it leaves the cache.
   * @param value The resource value being disposed.
   */
  dispose?: (value: V) => void;
}

/**
 * Statistics about the current state of the ResourceCache.
 * @interface
 */
export interface ResourceCacheStats {
  /** Loaded resources held by the cache (excluding those currently loading). */
  entries: number;
  /** Resources currently in the process of loading. */
  loading: number;
  /** Loaded resources that are currently not held by any active handle (eligible for trimming). */
  unused: number;
  /** Total number of active references held across all cached entries. */
  references: number;
}

/**
 * Internal structure representing a single cached resource entry.
 * @template V The type of the resource value.
 */
interface Entry<V> {
  refs: number;
  promise: Promise<V>;
  value?: V;
  loaded: boolean;
}

/**
 * A keyed cache of loaded resources with reference counting.
 *
 * - Requests for a key that is already loading share the same load.
 * - A failed load is not cached: the next request tries again.
 * - Each `acquire` returns a handle; the entry is in use while any handle is
 *   held. An unused entry stays cached for reuse until `trim()` or `clear()`
 *   disposes it.
 * @template V The type of the resource being cached.
 */
export class ResourceCache<V> {
  private readonly entries = new Map<string, Entry<V>>();

  /**
   * Creates an instance of ResourceCache.
   * @param options The configuration defining how resources should be loaded and disposed.
   */
  constructor(private readonly options: ResourceCacheOptions<V>) {}

  /**
   * Loads (or reuses) the resource for `key` and holds a reference to it.
   * If the resource is not loaded, it initiates the loading process.
   * @param key The unique identifier of the resource to acquire.
   * @returns A Promise that resolves to a ResourceHandle for the acquired resource.
   * @throws The error returned by the underlying load function if loading fails.
   */
  async acquire(key: string): Promise<ResourceHandle<V>> {
    let entry = this.entries.get(key);
    if (!entry) {
      entry = this.startLoad(key);
    }
    entry.refs++;
    try {
      const value = await entry.promise;
      return this.createHandle(key, entry, value);
    } catch (error) {
      entry.refs--;
      throw error;
    }
  }

  /**
   * Retrieves the loaded value for `key` without incrementing the reference count.
   * @param key The unique identifier of the resource.
   * @returns The resource value if it is loaded, otherwise undefined.
   */
  peek(key: string): V | undefined {
    const entry = this.entries.get(key);
    return entry?.loaded ? entry.value : undefined;
  }

  /**
   * Checks if the cache currently holds an entry for the given key.
   * @param key The unique identifier to check.
   * @returns True if an entry exists for the key, false otherwise.
   */
  has(key: string): boolean {
    return this.entries.has(key);
  }

  /**
   * Forgets the entry for `key` from the cache.
   * If `value` is provided, the entry is only removed if it currently holds that exact value.
   * @param key The key of the entry to remove.
   * @param value Optional. The expected value; if provided, removal only occurs if the entry matches this value.
   * @returns True if the entry was successfully removed, false otherwise.
   */
  remove(key: string, value?: V): boolean {
    const entry = this.entries.get(key);
    if (!entry || (value !== undefined && entry.value !== value)) return false;
    this.entries.delete(key);
    return true;
  }

  /**
   * Disposes every loaded entry that nobody holds a reference to (i.e., refs === 0).
   * This cleans up unused resources while keeping actively referenced ones cached.
   * @returns The number of entries that were successfully freed.
   */
  trim(): number {
    let freed = 0;
    for (const [key, entry] of this.entries) {
      if (entry.loaded && entry.refs === 0) {
        this.entries.delete(key);
        this.disposeValue(entry.value as V);
        freed++;
      }
    }
    return freed;
  }

  /**
   * Disposes every loaded entry, regardless of whether it is currently referenced or not,
   * and clears the entire cache map.
   * Note: Handles still held by external code will retain their value but will no longer be tracked by the cache.
   */
  clear(): void {
    const entries = [...this.entries.values()];
    this.entries.clear();
    for (const entry of entries) {
      if (entry.loaded) this.disposeValue(entry.value as V);
    }
  }

  /**
   * Calculates and returns the current operational statistics of the cache.
   * @returns An object conforming to ResourceCacheStats.
   */
  stats(): ResourceCacheStats {
    let loading = 0;
    let unused = 0;
    let references = 0;
    for (const entry of this.entries.values()) {
      if (!entry.loaded) loading++;
      else if (entry.refs === 0) unused++;
      references += entry.refs;
    }
    return { entries: this.entries.size - loading, loading, unused, references };
  }

  /**
   * Initiates the loading process for a resource key.
   * If an entry already exists for this key, it returns that existing entry.
   * @param key The key for the resource to load.
   * @returns The Entry object associated with the loading promise.
   * @private
   */
  private startLoad(key: string): Entry<V> {
    const entry: Entry<V> = { refs: 0, loaded: false, promise: undefined as unknown as Promise<V> };
    entry.promise = LoadingWork.track(this.options.load(key)).then(
      (value) => {
        if (this.entries.get(key) === entry) {
          entry.value = value;
          entry.loaded = true;
        } else {
          // Cleared while loading: nobody will find it in the cache again.
          this.disposeValue(value);
        }
        return value;
      },
      (error) => {
        if (this.entries.get(key) === entry) this.entries.delete(key);
        throw error;
      },
    );
    this.entries.set(key, entry);
    return entry;
  }

  /**
   * Creates a ResourceHandle wrapping the loaded value and managing its reference count.
   * @param key The key associated with the resource.
   * @param entry The internal cache entry.
   * @param value The loaded resource value.
   * @returns A ResourceHandle object.
   * @private
   */
  private createHandle(key: string, entry: Entry<V>, value: V): ResourceHandle<V> {
    let released = false;
    return {
      key,
      value,
      release: () => {
        if (released) return;
        released = true;
        // Only count it against the entry it came from (not one reloaded after a clear).
        if (this.entries.get(key) === entry && entry.refs > 0) entry.refs--;
      },
    };
  }

  /**
   * Executes the disposal function provided in the cache options for a given value.
   * Logs an error if the disposal process itself fails.
   * @param value The resource value to dispose of.
   * @private
   */
  private disposeValue(value: V): void {
    try {
      this.options.dispose?.(value);
    } catch (error) {
      console.error('[ResourceCache] dispose failed', error);
    }
  }
}