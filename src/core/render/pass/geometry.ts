import { JsonSerializable } from "../../json-serializable";
import { CameraUBO } from "../../camera-ubo";
import { RendererBehaviour } from "../../../behaviours/renderer/renderer-behaviour";
import { Scene } from "../../../entities";
import { JsonSerializedData } from "../../../interfaces";
import { RenderLayer } from "../../../enums";
import { IRenderPass, RenderContext } from "../render-pass.interface";

/**
 * Draws the frame's entities into the bound target: opaque (nearest first),
 * then the skybox and what the view draws over them, then transparent (farthest first). The lists come sorted
 * in the FrameData.
 * @extends JsonSerializable
 * @implements IRenderPass
 */
export class GeometryPass extends JsonSerializable implements IRenderPass {
  private gl: WebGL2RenderingContext;
  private ubo: CameraUBO;

  /**
   * Creates an instance of GeometryPass.
   * @param gl The WebGL2RenderingContext to use for rendering operations.
   */
  constructor(gl: WebGL2RenderingContext) {
    super("GeometryPass");
    this.gl = gl;
    this.ubo = new CameraUBO(gl);
  }

  /**
   * Initializes the render pass.
   * @returns {void}
   */
  public initialize(): void {}

  /**
   * Executes the geometry rendering pass.
   * @param scene The scene containing the entities to render.
   * @param ctx The render context containing frame data and camera information.
   * @returns {void}
   */
  public execute(_scene: Scene, ctx?: RenderContext): void {
    if (!ctx) return;
    const { frame } = ctx;
    this.ubo.update(frame.camera.viewMatrix, frame.camera.projectionMatrix);
    for (const entity of frame.opaque) entity.draw();
    for (const entity of frame.skybox) entity.draw();
    ctx.afterSolid?.();
    let copied = false;
    for (const entity of frame.transparent) {
      const renderer = entity.getBehaviour(RendererBehaviour);
      if (renderer?.renderLayer === RenderLayer.OPAQUE) {
        // It was drawn already, with the solid ones.
        renderer.drawOverlay();
        continue;
      }
      if (!copied && renderer?.readsScene) {
        ctx.sceneCopy?.capture(ctx.target);
        copied = true;
      }
      entity.draw();
    }
  }

  /**
   * Cleans up resources associated with the render pass.
   * @returns {void}
   */
  public cleanup(): void {}

  /**
   * Handles resizing of the rendering viewport.
   * @param width The new width of the viewport.
   * @param height The new height of the viewport.
   * @returns {void}
   */
  public resize(_width: number, _height: number): void {}

  /**
   * Sets or updates the WebGL2RenderingContext and reinitializes the CameraUBO.
   * @param gl The new WebGL2RenderingContext.
   * @returns {void}
   */
  setGl(gl: WebGL2RenderingContext): void {
    this.gl = gl;
    this.ubo = new CameraUBO(gl);
  }

  /**
   * Serializes the current instance into a JSON structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.getBaseJsonInfo();
  }

  /**
   * Deserializes the instance from a JSON structure.
   * @param jsonObject The JSON data to load from.
   * @returns {void}
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
  }
}