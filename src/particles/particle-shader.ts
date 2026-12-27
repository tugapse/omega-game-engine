import { UnlitMaterial } from '../materials/unlit-material';
import { ShaderSources } from '../shaders/shader-sources';
import { UnlitShader } from '../shaders/unlit-shader';

/** Images that face the camera, a colour each: the shader of particle systems that draw no model. */
export class ParticleShader extends UnlitShader {
  protected override _className = 'ParticleShader';

  /** How bright they are: above 1 they glow, with bloom. */
  brightness = 1;

  static override instanciate(gl: WebGL2RenderingContext, material: UnlitMaterial): ParticleShader {
    return new ParticleShader(gl, material);
  }

  constructor(gl: WebGL2RenderingContext, material: UnlitMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.particle;
    this.vertexUri = ShaderSources.vertex.particle;
    this._serializationIgnoreKeys.push('brightness');
  }

  override loadDataIntoShader(): void {
    super.loadDataIntoShader();
    // Without an image they are soft round dots.
    this.setInt('u_dot', this.material?.mainTex ? 0 : 1);
    this.setFloat('u_brightness', this.brightness);
  }
}
