// Which shadow casters matter this frame: those that reach into a light's view.
// The rest are not updated, compared nor drawn.
import { mat4, vec3 } from 'gl-matrix';
import { RendererBehaviour } from '../../behaviours/renderer/renderer-behaviour';
import { SceneEntity } from '../../entities/entity';
import { RenderLayer } from '../../enums/render-layer.enum';
import { Culling } from './culling';

const bounds = Culling.sphere();

/**
 * Choosing a frame's shadow casters.
 * @class
 */
export class ShadowCasters {
  /**
   * The entities that cast shadows.
   * @param entities Where to look.
   * @returns {SceneEntity[]} The entities that are active, visible, and configured to cast shadows, excluding skyboxes.
   */
  static among(entities: readonly SceneEntity[]): SceneEntity[] {
    return entities.filter((e) => {
      const r = e.active && e.show ? e.getBehaviour(RendererBehaviour) : undefined;
      return !!r && r.castShadows && r.renderLayer !== RenderLayer.SKYBOX;
    });
  }

  /**
   * The casters within any of the lights' views (and those of unknown size).
   * @param casters The entities that cast shadows.
   * @param views The shadow views to be drawn.
   * @param eye Where the camera is: levels of detail go by it.
   * @returns {SceneEntity[]} The entities that are potentially visible within the light frustums.
   */
  static reaching(casters: readonly SceneEntity[], views: readonly { matrix: mat4 }[], eye: vec3): SceneEntity[] {
    const frustums = views.map((v) => {
      const planes = new Float32Array(24);
      Culling.frustumPlanes(v.matrix, planes);
      return planes;
    });
    return casters.filter((entity) => {
      const renderer = entity.getBehaviour(RendererBehaviour);
      if (!renderer) return false;
      renderer.prepareShadows(frustums, eye);
      if (renderer.isEmpty) return false;
      return !renderer.worldBounds(bounds) || frustums.some((p) => Culling.sphereInFrustum(p, bounds.center, bounds.radius));
    });
  }
}