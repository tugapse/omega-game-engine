import { SHADOW_ATLAS_UNIT } from '../core/render/pass/shadow-atlas-pass';
import { SCENE_COPY_UNITS } from '../core/render/scene-copy';
import { Camera } from '../entities/camera';
import { UnlitMaterial } from '../materials/unlit-material';
import { ShaderSources } from '../shaders/shader-sources';
import { UnlitShader } from '../shaders/unlit-shader';
import type { ParticleFrames } from './particle-settings';

/** How the images of a system are drawn: its behaviour, as its shader sees it. */
export interface ParticleImageLook {
  /** As `ParticleFacing`. */
  facing: number;
  stretch: number;
  frames: ParticleFrames;
  brightness: number;
  /** Metres they fade over, 0 when they do not. */
  fadeDistance: number;
  adds: boolean;
}

/** Images with a colour each: the shader of particle systems that draw no model. */
export class ParticleShader extends UnlitShader {
  protected override _className = 'ParticleShader';

  /** Set by the system it draws for. */
  look: ParticleImageLook | null = null;

  static override instanciate(gl: WebGL2RenderingContext, material: UnlitMaterial): ParticleShader {
    return new ParticleShader(gl, material);
  }

  constructor(gl: WebGL2RenderingContext, material: UnlitMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.particle;
    this.vertexUri = ShaderSources.vertex.particle;
    this._serializationIgnoreKeys.push('look');
  }

  protected override get isBuiltIn(): boolean {
    return this.constructor === ParticleShader && this.fragUri === ShaderSources.frag.particle && this.vertexUri === ShaderSources.vertex.particle;
  }

  override loadDataIntoShader(): void {
    super.loadDataIntoShader();
    const { look } = this, frames = look?.frames;
    // Without an image they are soft round dots.
    this.setInt('u_dot', this.material?.mainTex ? 0 : 1);
    this.setFloat('u_brightness', look?.brightness ?? 1);
    this.setInt('u_facing', look?.facing ?? 0);
    this.setFloat('u_stretch', look?.stretch ?? 0);
    this.setVec3('u_sheet', [Math.max(Math.floor(frames?.columns ?? 1), 1), Math.max(Math.floor(frames?.rows ?? 1), 1), frames?.blend ? 1 : 0]);
    this.setFloat('u_softness', look?.fadeDistance ?? 0);
    this.setInt('u_adds', look?.adds ? 1 : 0);
    this.setVec3('u_eye', Camera.mainCamera.transform.worldPosition);
    // Always: a sampler left on unit 0 would clash with the image there.
    this.setInt('u_sceneDepth', SCENE_COPY_UNITS.depth);
    this.setInt('u_shadowAtlasMap', SHADOW_ATLAS_UNIT);
  }
}
