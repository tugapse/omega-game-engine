// The last step of a frame: the canvases of the screen, over the finished
// picture. They are sharp whatever the scene's resolution, and tone mapping and
// effects do not change their colours.
import type { Scene } from '../entities/scene';
import type { RenderStats } from '../core/render/render-stats';
import { UiCanvas, UiViewport } from './ui-canvas';
import { UiInteraction } from './ui-interaction';
import { UiSolver } from './ui-solver';

export class UiPass {
  /** Off, the screen canvases are not drawn (the editor's Scene view). */
  enabled = true;
  /** The screen, when it is not the whole buffer (the editor's UI view). */
  view: UiViewport | null = null;

  /** The scene's screen canvases that are shown, the first drawn first. */
  static screenCanvases(scene: Scene): UiCanvas[] {
    return UiInteraction.canvases
      .filter((c) => c.mode === 'screen' && c.parent?.scene === scene && c.shown && scene.objects.includes(c.parent))
      .sort((a, b) => a.order - b.order);
  }

  /** Draws them on the canvas. */
  render(gl: WebGL2RenderingContext, scene: Scene, stats: RenderStats): void {
    UiSolver.frame++;
    if (!this.enabled || !UiInteraction.canvases.length) return;
    const canvases = UiPass.screenCanvases(scene);
    if (!canvases.length) return;
    this.draw(gl, canvases, stats);
  }

  /** Draws some canvases over what there is (the editor draws those it shows). */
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
