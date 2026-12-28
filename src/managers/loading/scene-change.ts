// One change of scene: the loading screen (another scene) goes up, the new
// scene gets ready behind it, and takes its place.
import { ProgramQueue } from '../../core/loading/program-queue';
import type { Scene } from '../../entities/scene';
import type { SceneHost } from '../scenes';
import { SceneReadiness } from './scene-readiness';

/** The least time (ms) a loading screen is up: less is a flash. */
const SHORTEST = 500;
/** The longest wait (ms) for a scene, and for the loading screen itself. */
const LONGEST = 30_000;
const LONGEST_SCREEN = 5_000;

/** What a change needs to know of the others. */
export interface SceneChangeState {
  /** A newer request came. */
  replaced(): boolean;
  /** The loading screen that is up, if one is. */
  screen: string | null;
  /** How far it is, 0 to 1. */
  progress(part: number): void;
}

/** Changes the scene with a loading screen in between. */
export class SceneChange {
  constructor(private readonly host: SceneHost, private readonly state: SceneChangeState) {}

  /**
   * Puts the loading screen up, whole. One that cannot be shown is left out.
   * @param name The scene that is the loading screen.
   */
  async showScreen(name: string): Promise<void> {
    if (this.state.screen === name) return;
    let scene: Scene;
    const ready = new SceneReadiness({ limit: LONGEST_SCREEN, cancelled: () => this.state.replaced() });
    try {
      scene = await this.host.prepare(name);
    } catch (error) {
      console.warn(`The loading screen '${name}' could not be loaded; the scene loads without it.`, error);
      return;
    }
    await ready.wait(scene);
    if (this.state.replaced()) return scene.destroy();
    this.host.activate(name, scene);
    this.state.screen = name;
  }

  /**
   * Prepares a scene until it can be seen whole, behind the loading screen.
   * @param name The scene.
   * @returns It, or null when a newer request came.
   */
  async prepareBehind(name: string): Promise<Scene | null> {
    const { state } = this, shown = performance.now();
    const ready = new SceneReadiness({ limit: LONGEST, cancelled: () => state.replaced(), progress: (part) => state.progress(part) });
    ProgramQueue.begin();
    try {
      const scene = await ready.during(this.host.prepare(name, { behindScreen: true }));
      await ready.wait(scene);
      if (!state.replaced()) {
        state.progress(1);
        await SceneChange.pause(SHORTEST - (performance.now() - shown));
      }
      if (!state.replaced()) return scene;
      scene.destroy();
      return null;
    } finally {
      ProgramQueue.end();
    }
  }

  private static pause(ms: number): Promise<void> {
    return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
  }
}
