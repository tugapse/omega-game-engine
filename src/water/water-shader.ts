// The water's shader: the lights and shadows of LitShader, the copy of the
// scene behind it (SceneCopy) and the settings of its WaterBehaviour.
import { SCENE_COPY_UNITS } from '../core/render/scene-copy';
import { EngineQuality } from '../core/render/engine-quality';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { ShaderSources } from '../shaders/shader-sources';
import type { WaterBehaviour } from './water-behaviour';

export class WaterShader extends LitShader {
  protected override _className = 'WaterShader';

  constructor(gl: WebGL2RenderingContext, private readonly water: WaterBehaviour) {
    super(gl, new LitMaterial());
    this.vertexUri = ShaderSources.vertex.water;
    this.fragUri = ShaderSources.frag.water;
    this.shareProgram = true;
  }

  override loadDataIntoShader(): void {
    super.loadDataIntoShader();
    const w = this.water;
    this.setInt('u_sceneColor', SCENE_COPY_UNITS.color);
    this.setInt('u_sceneDepth', SCENE_COPY_UNITS.depth);
    this.setInt('u_smallDepth', SCENE_COPY_UNITS.smallDepth);
    this.setInt('u_mirrorSteps', w.reflectionSource === 'scene' ? EngineQuality.mirrorSteps : 0);
    this.setInt('u_reflectsSky', w.reflectsSky ? 1 : 0);
    const waves = this.programState.uniform('u_waves[0]') ?? this.programState.uniform('u_waves');
    if (waves) this.gl.uniform4fv(waves, w.waves.packed);
    this.setFloat('u_waveCrest', w.waves.crest);
    this.setFloat('u_cell', w.cell);
    this.setVec3('u_shallowColor', w.shallowColor.toVec3());
    this.setVec3('u_deepColor', w.deepColor.toVec3());
    this.setVec4('u_body', [w.colorDepth, w.clarity, w.refraction, w.ripples]);
    this.setVec3('u_reflectionColor', w.reflectionColor.toVec3());
    this.setVec2('u_shine', [w.reflection, w.glint]);
    this.setVec3('u_foamColor', w.foamColor.toVec3());
    this.setVec4('u_foam', [w.foam, w.foamDepth, w.foamSize, w.foamSpeed]);
    this.setVec2('u_crestFoam', [w.crestFoam, w.waveHeight]);
  }
}
