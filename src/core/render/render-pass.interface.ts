import { Scene } from "../../entities";
import { FrameData } from "./frame-data";
import { RenderTarget } from "./render-target";
import { SceneCopy } from "./scene-copy";

/**
 * @description What a pass gets each frame.
 * @interface
 */
export interface RenderContext {
  /** The WebGL2 rendering context. */
  gl: WebGL2RenderingContext;
  /** Data pertaining to the current frame. */
  frame: FrameData;
  /** Where the pass draws (already bound for scene passes). */
  target: RenderTarget;
  /** What a full-screen pass reads (the previous result), if any. */
  source?: RenderTarget;
  /** Where the view is copied for transparent meshes that read what is behind them. */
  sceneCopy?: SceneCopy;
  /** Runs once what is solid and the sky are drawn, before what is transparent; it leaves `target` bound. */
  afterSolid?: () => void;
  /** The sky's light (`AmbientHarmonics`), when it lights the scene. */
  skyLight?: Float32Array | null;
  /** The view's depth, for full-screen passes. */
  depth?: WebGLTexture | null;
}

/**
 * @description Defines the interface for a rendering pass.
 * @interface
 */
export interface IRenderPass {
  /** The unique name of the rendering pass. */
  name: string;
  /**
   * Initializes the rendering pass with the provided WebGL context.
   * @param {WebGL2RenderingContext} gl The WebGL context to use.
   */
  initialize(gl: WebGL2RenderingContext): void;
  /**
   * Executes the rendering logic for the pass.
   * @param {Scene} scene The scene data to render from.
   * @param {RenderContext} [ctx] The context containing frame data and targets, optional for some passes.
   */
  execute(scene: Scene, ctx?: RenderContext): void;
  /**
   * Cleans up any resources held by the rendering pass.
   */
  cleanup(): void;
  /**
   * Adjusts the pass's rendering dimensions when the viewport changes.
   * @param {number} width The new width of the rendering area.
   * @param {number} height The new height of the rendering area.
   */
  resize(width: number, height: number): void;
  /**
   * Sets the underlying WebGL context for the pass.
   * @param {WebGL2RenderingContext} gl The WebGL context.
   */
  setGl(gl: WebGL2RenderingContext): void;
}