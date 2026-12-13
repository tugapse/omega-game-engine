import { ShaderSources } from "../../shaders/shader-sources";
import { FullscreenProgram } from "./fullscreen-program";
import { RenderContext } from "./render-pass.interface";

/**
 * A full-screen effect in the post-processing stack: reads `ctx.source`'s
 * colour (sampler `u_screenTexture`) and writes every pixel of `ctx.target`.
 * Subclasses name their fragment shader and set their own uniforms.
 * @abstract
 */
export abstract class PostEffect {
  /** Whether the effect is currently active in the rendering pipeline. */
  public enabled = true;
  private program: FullscreenProgram | null = null;

  /** The unique name identifier for this effect. */
  abstract readonly name: string;
  /** The URI pointing to the fragment shader source for this effect. */
  protected abstract readonly fragUri: string;
  /**
   * Sets the necessary uniforms on the rendering program.
   * @param program The fullscreen program instance.
   * @param ctx The current rendering context containing necessary data.
   */
  protected setUniforms(_program: FullscreenProgram, _ctx: RenderContext): void {}

  /**
   * Renders the effect by drawing the fullscreen quad, applying the shader logic.
   * @param ctx The render context containing the source texture and target buffer.
   */
  render(ctx: RenderContext): void {
    if (!ctx.source) return;
    const gl = ctx.gl;
    this.program ??= new FullscreenProgram(gl, this.fragUri);
    ctx.target.bind();
    this.program.use();
    this.program.bindTexture("u_screenTexture", ctx.source.colorTexture, 0);
    this.setUniforms(this.program, ctx);
    this.program.draw();
  }

  /**
   * Releases GPU resources associated with this effect's shader program.
   */
  dispose(): void {
    this.program?.dispose();
    this.program = null;
  }
}

/** CRT look: barrel distortion, chromatic aberration and scanlines. */
export class RetroEffect extends PostEffect {
  readonly name = "Retro";
  protected readonly fragUri = ShaderSources.frag.retro;
  public distortion = 0.15;
  public aberration = 0.008;

  /**
   * Sets the specific uniforms required for the Retro effect.
   * @param program The fullscreen program instance.
   * @param ctx The current rendering context.
   */
  protected override setUniforms(program: FullscreenProgram, ctx: RenderContext): void {
    ctx.gl.uniform1f(program.uniform("u_time"), ctx.frame.time);
    ctx.gl.uniform1f(program.uniform("u_distortionStrength"), this.distortion);
    ctx.gl.uniform1f(program.uniform("u_aberrationSpread"), this.aberration);
  }
}