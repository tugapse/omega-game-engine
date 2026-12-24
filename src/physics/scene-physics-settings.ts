import type { JsonSerializedData } from '../interfaces/json-serialized-data';
import type { PhysicsWorldOptions } from './physics-world';

/** The physics a scene sets for itself, in place of the game's. All off: the scene takes the game's. */
export class ScenePhysicsSettings {
  static readonly STEPS_PER_SECOND: readonly [min: number, max: number] = [20, 240];
  static readonly STEPS_PER_FRAME: readonly [min: number, max: number] = [1, 20];

  /** The scene has a gravity of its own. */
  ownGravity = false;
  /** m/s²; 2D physics has no use for the z. */
  gravity = { x: 0, y: -9.81, z: 0 };
  /** The scene has steps of its own. */
  ownSteps = false;
  stepsPerSecond = 60;
  /** Steps at most in a frame. */
  maxStepsPerFrame = 5;

  /**
   * The options of the scene's world: the game's, with what the scene sets in their place.
   * @param game The options every scene of the game has.
   */
  over(game: PhysicsWorldOptions = {}): PhysicsWorldOptions {
    const options = { ...game };
    if (this.ownGravity) options.gravity = [this.gravity.x, this.gravity.y, this.gravity.z];
    if (this.ownSteps) {
      options.fixedTimeStep = 1 / this.stepsPerSecond;
      options.maxSubSteps = this.maxStepsPerFrame;
    }
    return options;
  }

  /** What is saved; undefined when the scene sets nothing. */
  toJson(): JsonSerializedData | undefined {
    if (!this.ownGravity && !this.ownSteps) return undefined;
    const { ownGravity, gravity, ownSteps, stepsPerSecond, maxStepsPerFrame } = this;
    return { ownGravity, gravity: { ...gravity }, ownSteps, stepsPerSecond, maxStepsPerFrame };
  }

  /** Reads what was saved; what is missing or wrong takes its default. */
  fromJson(json: JsonSerializedData | undefined): void {
    const base = new ScenePhysicsSettings();
    const number = (value: unknown, fallback: number, [min, max]: readonly [number, number] = [-Infinity, Infinity]) =>
      typeof value === 'number' && Number.isFinite(value) ? Math.min(Math.max(value, min), max) : fallback;
    this.ownGravity = json?.['ownGravity'] === true;
    this.ownSteps = json?.['ownSteps'] === true;
    const g = json?.['gravity'];
    this.gravity = { x: number(g?.x, base.gravity.x), y: number(g?.y, base.gravity.y), z: number(g?.z, base.gravity.z) };
    this.stepsPerSecond = number(json?.['stepsPerSecond'], base.stepsPerSecond, ScenePhysicsSettings.STEPS_PER_SECOND);
    this.maxStepsPerFrame = Math.round(number(json?.['maxStepsPerFrame'], base.maxStepsPerFrame, ScenePhysicsSettings.STEPS_PER_FRAME));
  }
}
