import { FallbackTextures } from '../core/render/fallback-textures';
import { UnlitMaterial } from '../materials/unlit-material';
import { Texture } from '../textures/texture';
import { ShaderSources } from './shader-sources';
import { UnlitShader } from './unlit-shader';
import { SHADOWS_2D_UNIT, Shadows2DState } from '../sprites/shadows-2d/shadows-2d-state';

/**
 * The shader of sprites, tilemaps and sprite shapes: an unlit material's
 * colour and image, lit by the scene's lights in the XY plane when `lit`, and
 * with a second image for a sprite shape's edge.
 * @augments {UnlitShader}
 */
export class SpriteShader extends UnlitShader {
  protected override _className = 'SpriteShader';

  /** Lit by the scene's ambient, point, spot and directional lights. */
  public lit = false;
  /** The image of a sprite shape's edge; null draws the main image there too. */
  public edgeTex: Texture | null = null;

  public static override instanciate(gl: WebGL2RenderingContext, material: UnlitMaterial): SpriteShader {
    return new SpriteShader(gl, material);
  }

  constructor(gl: WebGL2RenderingContext, material: UnlitMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.sprite;
    this._serializationIgnoreKeys.push('lit', 'edgeTex');
  }

  protected override get isBuiltIn(): boolean {
    return this.constructor === SpriteShader && this.fragUri === ShaderSources.frag.sprite && this.vertexUri === ShaderSources.vertex.default;
  }

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setInt('u_lit', this.lit ? 1 : 0);
    const edge = this.edgeTex?.isImageLoaded ? this.edgeTex : null;
    this.setInt('u_hasEdge', edge ? 1 : 0);
    this.loadShadows2D();
    // Unit 1 always holds something: an unbound sampler may read a render target.
    const location = this.programState.uniform('u_edgeTex');
    if (!location) return;
    this.use();
    this.gl.activeTexture(this.gl.TEXTURE1);
    this.gl.bindTexture(this.gl.TEXTURE_2D, edge ? edge.glTexture : FallbackTextures.get(this.gl, 'white'));
    this.gl.uniform1i(location, 1);
  }

  /** The frame's occlusion mask, for lit pictures (Shadows2DPass). */
  private loadShadows2D(): void {
    const on = this.lit && Shadows2DState.on && !!Shadows2DState.texture;
    this.setInt('u_shadow2DOn', on ? 1 : 0);
    if (!on) return;
    const state = this.programState, gl = this.gl, area = Shadows2DState.area;
    const mask = state.uniform('u_shadow2D');
    if (mask) {
      gl.activeTexture(gl.TEXTURE0 + SHADOWS_2D_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, Shadows2DState.texture);
      gl.uniform1i(mask, SHADOWS_2D_UNIT);
    }
    const where = state.uniform('u_shadow2DArea');
    if (where) gl.uniform4f(where, area.x, area.y, area.width, area.height);
    const point = state.uniform('u_pointShadow2D');
    if (point) gl.uniform1fv(point, Shadows2DState.point);
    const spot = state.uniform('u_spotShadow2D');
    if (spot) gl.uniform1fv(spot, Shadows2DState.spot);
  }
}
