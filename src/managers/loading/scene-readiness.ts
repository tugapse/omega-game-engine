// A scene that was read is not ready to be seen: its images, models and
// shaders are still coming, its terrain has no grass, and what is made at the
// first draw was not made. This does all of that before the scene is shown.
import { betweenFrames } from '../../core/loading/between-frames';
import { LoadingCount, LoadingWork } from '../../core/loading/loading-work';
import { Camera } from '../../entities/camera';
import type { Scene } from '../../entities/scene';
import { TextPreparation } from '../../text/text-preparation';

/** Time (ms) spent a frame on what behaviours prepare. */
const FRAME_BUDGET = 12;
/** Draws in a row with nothing left to do that make a scene ready. */
const SETTLED = 2;
/** Draws at most: a sky that never stops changing is not waited for. */
const MOST_DRAWS = 90;
/** What a scene is taken to need at least, so that the first file is not half of it. */
const FEWEST = 20;
/** The part of the progress that is files and shaders; the rest is the first draws. */
const FILES_PART = 0.9;

/** How to wait. */
export interface ReadinessOptions {
  /** The longest wait (ms). */
  limit: number;
  /** Told how far it is, 0 to 1. It never goes back. */
  progress?: (part: number) => void;
  /** Asked every frame; true stops the wait. */
  cancelled?: () => boolean;
}

/** Follows the loading of one scene, from before it is read. */
export class SceneReadiness {
  private readonly from: LoadingCount = LoadingWork.count();
  private part = 0;

  constructor(private readonly options: ReadinessOptions) {}

  /** Works out how far it is and tells it. */
  report(drawn = 0): void {
    const { started, done } = LoadingWork.count();
    const files = (done - this.from.done) / Math.max(FEWEST, started - this.from.started);
    const part = Math.min(1, files) * FILES_PART + drawn * (1 - FILES_PART);
    if (part <= this.part) return;
    this.part = part;
    this.options.progress?.(part);
  }

  /** Reports every frame while something else goes on. */
  async during<T>(work: Promise<T>): Promise<T> {
    let going = true;
    const end = () => { going = false; };
    work.then(end, end);
    while (going) {
      this.report();
      await Promise.race([betweenFrames(), work]);
    }
    return work;
  }

  /**
   * Waits until a scene has all it needs to be seen, drawing it unseen.
   * @param scene The scene, read but not shown.
   * @returns False when it was cancelled, or was not ready within the limit.
   */
  async wait(scene: Scene): Promise<boolean> {
    const { limit, cancelled } = this.options, end = performance.now() + limit;
    let settled = 0, draws = 0;
    while (settled < SETTLED && draws < MOST_DRAWS) {
      await betweenFrames();
      if (cancelled?.()) return false;
      if (performance.now() > end) {
        console.warn(`The scene '${scene.name}' was not ready after ${Math.round(limit / 1000)} s and is shown as it is (${LoadingWork.pending} files or shaders missing).`);
        return false;
      }
      if (LoadingWork.pending > 0) {
        settled = 0;
        this.report();
        continue;
      }
      draws++;
      settled = SceneReadiness.step(scene) && LoadingWork.pending === 0 ? settled + 1 : 0;
      // How many it takes is not known: each goes part of the way left.
      this.report(settled === SETTLED ? 1 : 1 - 0.85 ** draws);
    }
    return true;
  }

  /** Prepares and draws a scene once, unseen. Returns whether there was nothing left to do. */
  static step(scene: Scene): boolean {
    const camera = Camera.findMain(scene.objects), gl = scene.glContext;
    if (!camera || !gl) return true;
    const main = Camera.mainCamera, before = LoadingWork.unfinished;
    if (gl.drawingBufferHeight) camera.aspectRatio = gl.drawingBufferWidth / gl.drawingBufferHeight;
    camera.refreshMatrices();
    Camera.setMainCamera(camera);
    try {
      const prepared = SceneReadiness.prepare(scene) && TextPreparation.step(scene.objects);
      scene.draw();
      return prepared && LoadingWork.unfinished === before;
    } catch (error) {
      // It will fail where everyone sees it too: no reason to wait.
      console.error(`The scene '${scene.name}' could not be drawn while it loaded.`, error);
      return true;
    } finally {
      Camera.setMainCamera(main);
    }
  }

  /** Lets every behaviour prepare for a while. */
  private static prepare(scene: Scene): boolean {
    const start = performance.now();
    let left = scene.objects.filter((e) => e.active).flatMap((e) => e.behaviours.filter((b) => b.active));
    do {
      left = left.filter((b) => !b.prepareToShow());
    } while (left.length && performance.now() - start < FRAME_BUDGET);
    return !left.length;
  }
}
