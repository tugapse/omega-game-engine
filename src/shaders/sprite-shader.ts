import { FallbackTextures } from '../core/render/fallback-textures';
import { UnlitMaterial } from '../materials/unlit-material';
import { Texture } from '../textures/texture';
import { ShaderSources } from './shader-sources';
import { UnlitShader } from './unlit-shader';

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

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setInt('u_lit', this.lit ? 1 : 0);
    const edge = this.edgeTex?.isImageLoaded ? this.edgeTex : null;
    this.setInt('u_hasEdge', edge ? 1 : 0);
    // Unit 1 always holds something: an unbound sampler may read a render target.
    const location = this.programState.uniform('u_edgeTex');
    if (!location) return;
    this.use();
    this.gl.activeTexture(this.gl.TEXTURE1);
    this.gl.bindTexture(this.gl.TEXTURE_2D, edge ? edge.glTexture : FallbackTextures.get(this.gl, 'white'));
    this.gl.uniform1i(location, 1);
  }
}
