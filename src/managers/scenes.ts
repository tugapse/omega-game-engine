import type { Scene } from '../entities/scene';

/**
 * What runs the game (a player page, the editor's Play) and knows where its
 * scenes are. Set once with `Scenes.setHost`.
 * @interface SceneHost
 */
export interface SceneHost {
  /** The names `Scenes.load` takes. */
  readonly names: readonly string[];
  /**
   * Builds the scene called `name` without showing it. The scene on screen
   * stays there meanwhile.
   * @param name One of `names`.
   * @returns A promise that resolves to the scene, ready for `activate`.
   */
  prepare(name: string): Promise<Scene>;
  /**
   * Makes a prepared scene the one that runs, and destroys the one before.
   * @param name The scene's name.
   * @param scene What `prepare` returned.
   */
  activate(name: string, scene: Scene): void;
  /**
   * Called when a scene could not be prepared: the one before goes on.
   * Not called for a scene replaced by a newer request.
   * @param name The scene's name.
   * @param error What went wrong.
   */
  failed?(name: string, error: unknown): void;
}

/**
 * Changes the scene while the game runs, by name:
 *
 * ```ts
 * await Scenes.load('Level 2');
 * ```
 *
 * The new scene loads while the old one stays on screen, and takes its place
 * between two frames, never in the middle of an update.
 * @class Scenes
 */
export class Scenes {
  private static host: SceneHost | null = null;
  private static currentName: string | null = null;
  /** Grows with each request, so an older one still loading knows it was replaced. */
  private static request = 0;
  /** One scene is prepared at a time: hosts share state (the physics world) while they build one. */
  private static queue: Promise<unknown> = Promise.resolve();

  /**
   * Sets what loads the scenes; `null` when the game ends. Requests still
   * loading for the host before are dropped.
   * @param host The host, or null.
   * @param current The name of the scene already running, if any.
   */
  static setHost(host: SceneHost | null, current: string | null = null): void {
    Scenes.host = host;
    Scenes.currentName = host ? current : null;
    Scenes.request++;
  }

  /** The names of the scenes the game can load (empty without a host). */
  static get names(): readonly string[] {
    return Scenes.host?.names ?? [];
  }

  /** The name of the scene that is running, or null. */
  static get current(): string | null {
    return Scenes.currentName;
  }

  /**
   * Loads a scene and changes to it. Loading the current scene again restarts it.
   * @param name The scene's name.
   * @returns A promise that resolves to true once the scene is the current one,
   * or false when a later request replaced this one.
   * @throws {Error} When there is no host, no scene has that name, or it cannot be loaded.
   */
  static async load(name: string): Promise<boolean> {
    const host = Scenes.host;
    if (!host) throw new Error(`Scenes.load('${name}'): nothing is running the game (no scene host).`);
    if (!host.names.includes(name)) {
      throw new Error(`There is no scene called '${name}'. Scenes: ${host.names.join(', ') || 'none'}.`);
    }
    const request = ++Scenes.request;
    const turn = Scenes.queue.then(() => Scenes.change(host, name, request));
    Scenes.queue = turn.catch(() => undefined);
    return turn;
  }

  /** Prepares and activates one scene, unless a newer request came. */
  private static async change(host: SceneHost, name: string, request: number): Promise<boolean> {
    if (request !== Scenes.request) return false;
    let scene: Scene;
    try {
      scene = await host.prepare(name);
    } catch (error) {
      if (request !== Scenes.request) return false;
      host.failed?.(name, error);
      throw error;
    }
    if (request !== Scenes.request) {
      scene.destroy();
      return false;
    }
    host.activate(name, scene);
    Scenes.currentName = name;
    return true;
  }
}
