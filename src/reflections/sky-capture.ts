// Draws the sky alone into the faces of a cubemap.
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { CameraUBO } from '../core/camera-ubo';
import { SkyboxShader } from '../shaders/skybox-shader';
import { CubeTarget } from './cube-target';
import { CubeViews } from './cube-views';

/** Photographs the sky. */
export class SkyCapture {
  private camera: CameraUBO | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Draws one face. The sun's disc is left out: the lights' own glint draws it.
   * Blending, culling and the depth test have to be off.
   * @param sky Its renderer, or null to fill the face with `background`.
   */
  draw(to: CubeTarget, face: number, sky: RendererBehaviour | null, background: ArrayLike<number>): void {
    const gl = this.gl;
    to.bindFace(face);
    gl.clearColor(background[0], background[1], background[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!sky) return;
    const inUse = gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING, 0) as WebGLBuffer | null;
    this.camera ??= new CameraUBO(gl);
    this.camera.bind();
    this.camera.update(CubeViews.view(face), CubeViews.projection());
    const shader = sky.shader instanceof SkyboxShader ? sky.shader : null;
    if (shader) shader.withoutSunDisc = true;
    try {
      sky.draw();
    } finally {
      if (shader) shader.withoutSunDisc = false;
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, inUse);
    }
  }

  dispose(): void {
    this.camera?.dispose();
    this.camera = null;
  }
}
