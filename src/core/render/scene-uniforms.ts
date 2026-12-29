// What a mesh is lit and hazed by besides its material: the scene's fog, the
// shadow of the clouds, the shadows it receives and its reflection probe. Any
// shader that has these uniforms gets them; the others lose nothing.
import type { vec3 } from 'gl-matrix';
import { ShaderUniformsEnum } from '../../enums/shader-uniforms.enum';
import { ActiveProbes } from '../../reflections/active-probes';
import type { Shader } from '../../shaders/shader';
import { CloudShadows } from '../../sky/cloud-shadow-map';
import { FOG_SKY_UNITS, FogSkies } from '../../sky/fog-sky';
import type { SceneFog } from '../scene-fog';
import { SHADOW_ATLAS_UNIT } from './shadow-units';

const NO_CLOUDS = [0, 0, 0, 0] as const, NO_SUN = [0, 1, 0, 0] as const;

/** What the scene's uniforms need to know of who draws. */
export interface SceneLit {
  readonly fog: SceneFog;
  readonly receiveShadows: boolean;
  /** Its shader reads the copy of the scene, which takes the usual unit of the fog's sky. */
  readonly readsScene: boolean;
  /** The point whose reflection probe it uses; asked only when there are probes. */
  reflectionPoint(): vec3;
}

/** Gives a shader in use the scene's part of its uniforms. */
export class SceneUniforms {
  static send(gl: WebGL2RenderingContext, shader: Shader, drawn: SceneLit): void {
    if (shader.programState.uniform('u_receiveShadows')) SceneUniforms.light(gl, shader, drawn);
    SceneUniforms.haze(shader, drawn);
  }

  private static light(gl: WebGL2RenderingContext, shader: Shader, drawn: SceneLit): void {
    shader.setInt('u_receiveShadows', drawn.receiveShadows ? 1 : 0);
    shader.setInt('u_shadowAtlasMap', SHADOW_ATLAS_UNIT);
    const clouds = CloudShadows.of(drawn.fog);
    shader.setVec4('u_cloudShadow', clouds?.place ?? (NO_CLOUDS as unknown as [number, number, number, number]));
    if (clouds) shader.setVec3('u_cloudShadowSun', clouds.sun);
    ActiveProbes.bind(gl, shader, ActiveProbes.any ? drawn.reflectionPoint() : null);
  }

  private static haze(shader: Shader, { fog, readsScene }: SceneLit): void {
    shader.setInt(ShaderUniformsEnum.U_FOG_ENABLED, fog.enabled ? 1 : 0);
    // Always, as every sampler of another kind needs its own unit.
    shader.setInt('u_fogSky', readsScene ? FOG_SKY_UNITS.sceneReaders : FOG_SKY_UNITS.common);
    if (!fog.enabled) return;
    const sky = FogSkies.of(fog);
    shader.setVec4('u_fogSun', sky ? [sky.sun[0], sky.sun[1], sky.sun[2], 1] : (NO_SUN as unknown as [number, number, number, number]));
    if (sky) {
      shader.setVec3('u_fogAirTint', sky.tint);
      shader.setVec3('u_fogNight', sky.night);
    }
    shader.setVec3(ShaderUniformsEnum.U_FOG_COLOR, fog.color.toVec3());
    shader.setFloat(ShaderUniformsEnum.U_FOG_DENSITY, fog.density);
    shader.setFloat(ShaderUniformsEnum.U_FOG_DISTANCE, fog.distance);
    shader.setInt(ShaderUniformsEnum.U_FOG_TYPE, fog.fogType);
    shader.setFloat(ShaderUniformsEnum.U_FOG_HEIGHT_FALLOFF, fog.heightFalloff);
    shader.setFloat(ShaderUniformsEnum.U_FOG_BASE_HEIGHT, fog.baseHeight);
  }
}
