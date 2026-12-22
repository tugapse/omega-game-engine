/**
 * @fileoverview Implements the logic for capturing the sky environment into a cubemap texture.
 * This class handles the rendering process required to photograph the environment from multiple faces.
 */
// Draws the sky alone into the faces of a cubemap.
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { CameraUBO } from '../core/camera-ubo';
import { SkyboxShader } from '../shaders/skybox-shader';
import { CubeTarget } from './cube-target';
import { CubeViews } from './cube-views';

/**
 * Photographs the sky.
 * @class
 */
export class SkyCapture {
  private camera: CameraUBO | null = null;

  /**
   * Creates an instance of SkyCapture.
   * @param gl The WebGL2RenderingContext to use for rendering operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Draws one face of the cubemap. The sun's disc is left out: the lights' own glint draws it.
   * Blending, culling and the depth test have to be off.
   * @param to The CubeTarget to render the face into.
   * @param face The index of the face to draw (0-5).
   * @param sky The RendererBehaviour responsible for drawing the sky, or null to fill the face with `background`.
   * @param background An array-like structure containing the background color [r, g, b].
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

  /**
   * Releases resources held by the SkyCapture instance, specifically the camera.
   */
  dispose(): void {
    this.camera?.dispose();
    this.camera = null;
  }
}