import type { Scene } from '../entities/scene';
import { SceneChange } from './loading/scene-change';

/** How a scene is prepared. */
export interface PrepareOptions {
  /** The loading screen is up and goes on running meanwhile; otherwise the scene on screen stops. */
  behindScreen?: boolean;
}

/** How `Scenes.load` changes the scene. */
export interface SceneLoadOptions {
  /**
   * False: without the loading screen. True: with it, also for a scene that
   * does without, or that is starting again (which goes without it). A name:
   * with that scene as the loading screen.
   */
  loadingScreen?: boolean | string;
}

/**
 * What runs the game (a player page, the editor's Play) and knows where its
 * scenes are. Set once with `Scenes.setHost`.
 * @interface SceneHost
 */
export interface SceneHost {
  /** The names `Scenes.load` takes. */
  readonly names: readonly string[];
  /** The scene shown while others load, if the game has one. */
  readonly loadingScreen?: string | null;
  /**
   * Whether a scene loads without the loading screen (when `Scenes.load` does not say).
   * @param name The scene's name.
   */
  loadsPlainly?(name: string): boolean;
  /**
   * Builds the scene called `name` without showing it. The scene on screen
   * stays there meanwhile.
   * @param name One of `names`.
   * @param options How. Without them the scene on screen stops while this one is built.
   * @returns A promise that resolves to the scene, ready for `activate`.
   */
  prepare(name: string, options?: PrepareOptions): Promise<Scene>;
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
 *
 * A game may have a loading screen: a scene like any other, shown while the new
 * one gets ready behind it (its files, shaders and terrain), until it can be
 * seen whole. `Scenes.progress` says how far it is.
 * @class Scenes
 */
export class Scenes {
  private static host: SceneHost | null = null;
  private static currentName: string | null = null;
  /** Grows with each request, so an older one still loading knows it was replaced. */
  private static request = 0;
  /** The scene being loaded, how far it is, and the loading screen that is up. */
  private static target: string | null = null;
  private static part = 1;
  private static screen: string | null = null;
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
    Scenes.target = Scenes.screen = null;
    Scenes.part = 1;
  }

  /** The names of the scenes the game can load (empty without a host). */
  static get names(): readonly string[] {
    return Scenes.host?.names ?? [];
  }

  /** The name of the scene being loaded, or null. */
  static get loading(): string | null {
    return Scenes.target;
  }

  /** How far the scene being loaded is, from 0 to 1. It never goes back; 1 when none is. */
  static get progress(): number {
    return Scenes.part;
  }

  /** The name of the scene that is running, or null. While a loading screen is up, the one before it. */
  static get current(): string | null {
    return Scenes.currentName;
  }

  /**
   * Loads a scene and changes to it. Loading the current scene again restarts it.
   * @param name The scene's name.
   * @param options Whether the loading screen is shown.
   * @returns A promise that resolves to true once the scene is the current one,
   * or false when a later request replaced this one.
   * @throws {Error} When there is no host, no scene has that name, or it cannot be loaded.
   */
  static async load(name: string, options: SceneLoadOptions = {}): Promise<boolean> {
    const host = Scenes.host;
    if (!host) throw new Error(`Scenes.load('${name}'): nothing is running the game (no scene host).`);
    if (!host.names.includes(name)) {
      throw new Error(`There is no scene called '${name}'. Scenes: ${host.names.join(', ') || 'none'}.`);
    }
    const screen = Scenes.screenFor(host, name, options);
    const request = ++Scenes.request;
    Scenes.target = name;
    Scenes.part = 0;
    const turn = Scenes.queue.then(() => Scenes.change(host, name, request, screen)).finally(() => {
      if (request !== Scenes.request) return;
      Scenes.target = null;
      Scenes.part = 1;
    });
    Scenes.queue = turn.catch(() => undefined);
    return turn;
  }

  /** The loading screen a scene is loaded with, or null. */
  private static screenFor(host: SceneHost, name: string, { loadingScreen }: SceneLoadOptions): string | null {
    if (loadingScreen === false) return null;
    if (typeof loadingScreen === 'string') {
      if (!host.names.includes(loadingScreen)) throw new Error(`There is no scene called '${loadingScreen}' to be the loading screen.`);
      return loadingScreen === name ? null : loadingScreen;
    }
    const screen = host.loadingScreen ?? null;
    if (!screen || screen === name || !host.names.includes(screen)) return null;
    if (loadingScreen) return screen;
    // Starting again is quick: everything is here already.
    return name === Scenes.currentName || host.loadsPlainly?.(name) ? null : screen;
  }

  /** Prepares and activates one scene, unless a newer request came. */
  private static async change(host: SceneHost, name: string, request: number, screen: string | null): Promise<boolean> {
    const replaced = () => request !== Scenes.request;
    if (replaced()) return false;
    const before = Scenes.currentName;
    const change = new SceneChange(host, {
      replaced,
      get screen() { return Scenes.screen; },
      set screen(up) { Scenes.screen = up; },
      progress: (part) => { if (!replaced()) Scenes.part = Math.max(Scenes.part, part); },
    });
    let scene: Scene | null;
    try {
      if (screen) await change.showScreen(screen);
      if (replaced()) return false;
      // One that is up already (a newer request while loading) goes on.
      scene = Scenes.screen ? await change.prepareBehind(name) : await host.prepare(name);
    } catch (error) {
      if (replaced()) return false;
      host.failed?.(name, error);
      if (Scenes.screen) await Scenes.goBack(host, before, name, replaced);
      throw error;
    }
    if (!scene) return false;
    if (replaced()) {
      scene.destroy();
      return false;
    }
    Scenes.show(host, name, scene);
    return true;
  }

  private static show(host: SceneHost, name: string, scene: Scene): void {
    host.activate(name, scene);
    Scenes.currentName = name;
    Scenes.screen = null;
  }

  /** The scene behind the loading screen failed, and the one before is gone: it starts again. */
  private static async goBack(host: SceneHost, before: string | null, failed: string, replaced: () => boolean): Promise<void> {
    if (!before || before === failed) return;
    try {
      const scene = await host.prepare(before, { behindScreen: true });
      if (replaced()) scene.destroy();
      else Scenes.show(host, before, scene);
    } catch (error) {
      host.failed?.(before, error);
    }
  }
}
