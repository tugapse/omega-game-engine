import type { Background } from './core/render/render-pipeline';
import { Scene } from './entities';
import { DependencyManager, EngineEventManager } from './managers';
import { InputFrame } from './core/input';
import { Input } from './input/input-system';

/**
 * The main entry point for the engine. This class handles the initialization of core components and dependency registration.
 */
export class Engine {
  public isFocused: boolean = false;
  public isTabActive: boolean = true;
  public isWindowFocused: boolean = true;
  /**
   * When true (default), `Engine.update()` automatically calls `Input.update()` before
   * updating the scene and clears transient frame inputs afterwards.
   * Set to false if your game loop updates `Input` manually.
   */
  public autoUpdateInput: boolean = true;

  private eventManager!: EngineEventManager;
  private dependencyManager!: DependencyManager;
  private scene!: Scene;

  /**
   * Gets the currently active scene.
   * @returns {Scene} The current scene instance.
   */
  public get currentScene(): Scene {
    return this.scene;
  }

  /**
   * Creates an instance of Engine.
   * Initializes the DependencyManager.
   */
  constructor() {
    this.dependencyManager = new DependencyManager();
  }

  /**
   * Initializes the engine by registering all core dependencies.
   * @param {HTMLCanvasElement} canvas The canvas element to be used by the event manager.
   * @returns {void}
   */
  public initialize(canvas: HTMLCanvasElement): void {
    this.eventManager = new EngineEventManager(this, canvas);

    this.eventManager.initialize();
  }

  /**
   * Registers all necessary dependencies within the dependency manager.
   * @returns {void}
   */
  public registerDependencies(): void {
    this.dependencyManager.registerDependencies();
  }

  /**
   * Loads a new scene into the engine.
   * @param {Scene} scene The scene instance to load.
   * @returns {void}
   */
  public loadScene(scene: Scene): void {
    this.scene = scene;
    this.scene.initialize();
  }

  /**
   * Updates the current scene based on the time elapsed since the last frame.
   * @param {number} deltaTime The time elapsed since the last frame in seconds.
   * @returns {void}
   */
  public update(deltaTime: number): void {
    if (this.autoUpdateInput) {
      Input.update();
    }
    this.scene?.update(deltaTime);
    if (this.autoUpdateInput) {
      InputFrame.clear();
    }
  }

  /**
   * Renders the current scene to the display surface.
   * @param background What shows where nothing is drawn (linear r, g, b, a), as in `gl.clearColor`.
   * Without it the scene takes the colour of the last `gl.clearColor`, which the browser has to ask the
   * GPU's process for: every frame waits for that, up to half of its time on a fast GPU.
   * @returns {void}
   */
  public render(background?: Background): void {
    if (!this.scene) return;
    if (background) this.scene.renderPipeline.background = background;
    this.scene.draw();
  }

  /**
   * Destroys the current scene, cleaning up resources.
   * @returns {void}
   */
  public destroy(): void {
    this.eventManager?.destroy();
    this.scene?.destroy();
  }

  /**
   * Handles changes in the focus state of the application window or tab.
   * @param {boolean} isFocused Whether the window/tab is currently focused.
   * @returns {void}
   */
  public handleFocusChange(isFocused: boolean): void {
    this.isFocused = isFocused;
    this.isTabActive = document.visibilityState === 'visible';
    this.isWindowFocused = isFocused;
  }
}