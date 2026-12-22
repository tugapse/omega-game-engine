import { EntityType } from '../../enums';
import { Light } from '../../entities/lights/light';
import { MAX_POINT_LIGHTS, MAX_SPOT_LIGHTS } from '../../core/render/lights-ubo';
import { ShadowLight2D } from './shadows-2d-area';

/** How much each point and spot light is blocked by 2D casters, in the lights block's order. */
export interface ShadowStrengths2D {
  point: Float32Array;
  spot: Float32Array;
  /** The lights that cast 2D shadows, for the mask's area. */
  casting: ShadowLight2D[];
}

/**
 * Which lights cast 2D shadows, and how dark: a point or spot light with
 * `castShadows`, at its `shadowStrength`. The arrays follow the order the
 * lights block packs them in (LightsUbo), so index i is the shader's light i. Pure.
 */
export class Shadows2DLights {
  static strengths(lights: readonly Light[]): ShadowStrengths2D {
    const point = new Float32Array(MAX_POINT_LIGHTS), spot = new Float32Array(MAX_SPOT_LIGHTS);
    const casting: ShadowLight2D[] = [];
    const fill = (type: EntityType, into: Float32Array) => {
      lights.filter((l) => l.entityType === type).slice(0, into.length).forEach((light, i) => {
        if (!light.castShadows || light.shadowStrength <= 0) return;
        into[i] = Math.min(1, light.shadowStrength);
        const p = light.transform.worldPosition;
        casting.push({ x: p[0], y: p[1], range: (light as Light & { range?: number }).range ?? 0 });
      });
    };
    fill(EntityType.LIGHT_POINT, point);
    fill(EntityType.LIGHT_SPOT, spot);
    return { point, spot, casting };
  }
}
