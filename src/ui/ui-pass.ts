/**
 * @fileoverview Implements the final rendering pass for UI elements, drawing canvases over the main scene render.
 * This pass ensures UI elements are rendered sharply regardless of scene resolution,
 * and their colors are unaffected by tone mapping or scene effects.
 */
// The last step of a frame: the canvases of the screen, over the finished
// picture. They are sharp whatever the scene's resolution, and tone mapping and
// effects do not change their colours.
import type { Scene } from '../entities/scene';
import type { RenderStats } from '../core/render/render-stats';
import { UiCanvas, UiViewport } from './ui-canvas';
import { UiInteraction } from './ui-interaction';
import { UiSolver } from './ui-solver';

/**
 * Manages the rendering of UI canvases on top of the primary scene output.
 */
export class UiPass {
  /** Off, the screen canvases are not drawn (the editor's Scene view). */
  enabled = true;
  /** The screen, when it is not the whole buffer (the editor's UI view). */
  view: UiViewport | null = null;

  /**
   * Retrieves all screen canvases associated with a given scene, sorted by drawing order.
   * @param scene The scene whose canvases are to be retrieved.
   * @returns An array of UiCanvas objects ready to be rendered.
   */
  static screenCanvases(scene: Scene): UiCanvas[] {
    return UiInteraction.canvases
      .filter((c) => c.mode === 'screen' && c.parent?.scene === scene && c.shown && scene.objects.includes(c.parent))
      .sort((a, b) => a.order - b.order);
  }

  /**
   * Executes the UI rendering pass for the current frame.
   * @param gl The WebGL2 rendering context.
   * @param scene The scene context for which UI is being drawn.
   * @param stats The statistics object to record rendering data.
   */
  render(gl: WebGL2RenderingContext, scene: Scene, stats: RenderStats): void {
    UiSolver.frame++;
    if (!this.enabled || !UiInteraction.canvases.length) return;
    const canvases = UiPass.screenCanvases(scene);
    if (!canvases.length) return;
    this.draw(gl, canvases, stats);
  }

  /**
   * Draws the specified canvases over the existing frame buffer content.
   * @param gl The WebGL2 rendering context.
   * @param canvases The array of UiCanvas instances to draw.
   * @param stats Optional statistics object to record drawing metrics.
   */
  draw(gl: WebGL2RenderingContext, canvases: readonly UiCanvas[], stats?: RenderStats): void {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    const css = (gl.canvas as HTMLCanvasElement)?.clientWidth;
    const view = this.view ?? { width, height, density: css ? width / css : 1, x: 0, y: 0, zoom: 1 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    for (const canvas of canvases) {
      const draws = canvas.drawScreen(view, width, height);
      stats?.add('ui', draws, canvas.trianglesDrawn);
    }
    gl.enable(gl.DEPTH_TEST);
  }
}