// What a mesh is lit and hazed by besides its material: the scene's fog, the
// shadow of the clouds, the shadows it receives and its reflection probe. Any
// shader that has these uniforms gets them; the others lose nothing. Most of
// it is the same for all that is drawn in a view: a program gets that once.
import type { vec3 } from 'gl-matrix';
import { ShaderUniformsEnum } from '../../enums/shader-uniforms.enum';
import { ActiveProbes } from '../../reflections/active-probes';
import type { Shader } from '../../shaders/shader';
import { CloudShadows } from '../../sky/cloud-shadow-map';
import { FOG_SKY_UNITS, FogSkies } from '../../sky/fog-sky';
import type { SceneFog } from '../scene-fog';
import { Camera } from '../../entities/camera';
import type { UniformKind } from './program-state';
import { SHADOW_ATLAS_UNIT } from './shadow-units';

const NO_CLOUDS = [0, 0, 0, 0] as const, NO_SUN = [0, 1, 0, 0] as const;

type Send = (name: string, kind: UniformKind, value: number | ArrayLike<number>) => void;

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
  /** Which view is being drawn; 0 outside of any, where nothing is taken to be as it was. */
  private static view = 0;
  private static views = 0;

  /**
   * Draws a view: until it ends its camera, its fog and its clouds stay as they are.
   * @param draw Draws it.
   */
  static during(draw: () => void): void {
    const before = SceneUniforms.view;
    SceneUniforms.view = ++SceneUniforms.views;
    try {
      draw();
    } finally {
      SceneUniforms.view = before;
    }
  }

  static send(gl: WebGL2RenderingContext, shader: Shader, drawn: SceneLit): void {
    const state = shader.programState, lit = !!state.uniform('u_receiveShadows');
    if (lit) {
      shader.setInt('u_receiveShadows', drawn.receiveShadows ? 1 : 0);
      ActiveProbes.bind(gl, shader, ActiveProbes.any ? drawn.reflectionPoint() : null);
    }
    const { fog, readsScene } = drawn;
    if (state.hasCommon(SceneUniforms.view, fog, readsScene)) return;
    const use = () => shader.use(), send: Send = (name, kind, value) => state.sendCommon(name, kind, value, use);
    send(ShaderUniformsEnum.U_VIEW_MATRIX, 'mat4', Camera.mainCamera.viewMatrix);
    if (lit) SceneUniforms.shade(send, fog);
    SceneUniforms.haze(send, fog, readsScene);
  }

  private static shade(send: Send, fog: SceneFog): void {
    send('u_shadowAtlasMap', 'int', SHADOW_ATLAS_UNIT);
    const clouds = CloudShadows.of(fog);
    send('u_cloudShadow', 'vec4', clouds?.place ?? NO_CLOUDS);
    if (clouds) send('u_cloudShadowSun', 'vec3', clouds.sun);
  }

  private static haze(send: Send, fog: SceneFog, readsScene: boolean): void {
    send(ShaderUniformsEnum.U_FOG_ENABLED, 'int', fog.enabled ? 1 : 0);
    // Always, as every sampler of another kind needs its own unit.
    send('u_fogSky', 'int', readsScene ? FOG_SKY_UNITS.sceneReaders : FOG_SKY_UNITS.common);
    if (!fog.enabled) return;
    const sky = FogSkies.of(fog);
    send('u_fogSun', 'vec4', sky ? [sky.sun[0], sky.sun[1], sky.sun[2], 1] : NO_SUN);
    if (sky) {
      send('u_fogAirTint', 'vec3', sky.tint);
      send('u_fogNight', 'vec3', sky.night);
    }
    send(ShaderUniformsEnum.U_FOG_COLOR, 'vec3', fog.color.toVec3());
    send(ShaderUniformsEnum.U_FOG_DENSITY, 'float', fog.density);
    send(ShaderUniformsEnum.U_FOG_DISTANCE, 'float', fog.distance);
    send(ShaderUniformsEnum.U_FOG_TYPE, 'int', fog.fogType);
    send(ShaderUniformsEnum.U_FOG_HEIGHT_FALLOFF, 'float', fog.heightFalloff);
    send(ShaderUniformsEnum.U_FOG_BASE_HEIGHT, 'float', fog.baseHeight);
  }
}
