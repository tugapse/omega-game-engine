import { mat4, vec3 } from "gl-matrix";
import { EntityType } from "../../enums/entity-type.enum";
import { DirectionalLight } from "../../entities/lights/directional-light";
import { Light } from "../../entities/lights/light";
import { PointLight } from "../../entities/lights/point-light";
import { SpotLight } from "../../entities/lights/spot-light";
import { ShadowMatrices } from "./shadow-matrices";

/**
 * Shadow atlas planning: which lights get a shadow this frame, where their
 * depth views go in the atlas, and the light matrices. No GL here; the
 * ShadowAtlasPass draws the views and the ShadowsUBO uploads the result.
 */

/** The total size of the shadow atlas in pixels (e.g., 4096x4096). */
export const SHADOW_ATLAS_SIZE = 4096;
/** The most lights with a shadow per frame, by type. Scenes and quality settings choose how many of them. */
export const SHADOW_BUDGET = { directional: 1, spot: 10, point: 2 } as const;
/** Maximum number of shadow slots across all light types. */
export const MAX_SHADOW_SLOTS = SHADOW_BUDGET.directional + SHADOW_BUDGET.spot + SHADOW_BUDGET.point;
/** Maximum number of shadow views (faces/slices) across all light types. */
export const MAX_SHADOW_VIEWS = SHADOW_BUDGET.directional + SHADOW_BUDGET.spot + 6 * SHADOW_BUDGET.point;
/** Point-light faces render a little wider than 90° so the PCF has margin at the edges. */
export const POINT_FACE_FOV_DEGREES = 95;

/** A rectangle in atlas pixels, origin bottom-left (GL viewport convention). */
export interface AtlasRect {
  x: number;
  y: number;
  size: number;
}

/**
 * Fixed tile layout for the whole budget, in pixels: directional 2048² bottom-left,
 * 8 spot 1024² in the right half, 12 point 512² above the directional, and over
 * them the last 2 spot, 512².
 */
export const ATLAS_TILES = {
  directional: [{ x: 0, y: 0, size: 2048 }] as AtlasRect[],
  spot: Array.from({ length: SHADOW_BUDGET.spot }, (_, i): AtlasRect => i < 8
    ? { x: 2048 + (i % 2) * 1024, y: Math.floor(i / 2) * 1024, size: 1024 }
    : { x: (i - 8) * 512, y: 3584, size: 512 }),
  point: Array.from({ length: 12 }, (_, i) => ({ x: (i % 4) * 512, y: 2048 + Math.floor(i / 4) * 512, size: 512 })),
};

/** One depth view in the atlas. */
export interface ShadowView {
  light: Light;
  /** World → light clip space. */
  matrix: mat4;
  rect: AtlasRect;
}

/** One shadowed light: its views are views[firstView .. firstView + viewCount). */
export interface ShadowSlot {
  light: Light;
  firstView: number;
  viewCount: number;
  /**
   * World size of one shadow-map texel: constant for an orthographic view, per
   * unit of distance from the light for a perspective one.
   */
  texelSize: number;
  perspective: boolean;
}

/** The complete plan for shadow rendering for the current frame. */
export interface ShadowPlan {
  /** Side of the atlas the rectangles are in, in pixels. */
  atlasSize: number;
  slots: ShadowSlot[];
  views: ShadowView[];
  /** Light → slot index, for the LightsBlock w components. */
  slotOf: Map<Light, number>;
}

/** Options used to configure the shadow planning process. */
export interface ShadowPlanOptions {
  /** Half-size of the directional light's orthographic box, in world units. */
  directionalDistance: number;
  /** Side of the atlas in pixels (default 4096); the tiles scale with it. */
  atlasSize?: number;
  /** Shadowed lights per type, capped by SHADOW_BUDGET. */
  budget?: { spot?: number; point?: number };
}

/** Gives each light its part of the shadow atlas. */
export class ShadowPlanner {
  /**
   * Picks the shadowed lights (castShadows, active, within budget, the nearest
   * to the camera) and lays their views out in the atlas in scene order.
   * @param lights Array of all lights in the scene.
   * @param eye The camera position (eye vector).
   * @param options Configuration options for shadow planning.
   * @returns A ShadowPlan containing the layout data.
   */
  static plan(lights: Light[], eye: vec3, options: ShadowPlanOptions): ShadowPlan {
    const casters = lights.filter((l) => l.castShadows);
    const nearest = <T extends Light>(type: EntityType, n: number) =>
      (casters.filter((l) => l.entityType === type) as T[])
        .map((l) => ({ l, d: vec3.distance(l.transform.worldPosition, eye) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, n)
        // Tiles go in scene order, not distance order: cameras at different
        // places then share the same layout and the shadow cache stays valid.
        .sort((a, b) => lights.indexOf(a.l) - lights.indexOf(b.l))
        .map((e) => e.l);

    const atlasSize = options.atlasSize ?? SHADOW_ATLAS_SIZE;
    const spotBudget = Math.min(SHADOW_BUDGET.spot, Math.max(0, options.budget?.spot ?? SHADOW_BUDGET.spot));
    const pointBudget = Math.min(SHADOW_BUDGET.point, Math.max(0, options.budget?.point ?? SHADOW_BUDGET.point));
    const tile = (rect: AtlasRect) => ShadowPlanner.scaledTile(rect, atlasSize);
    const plan: ShadowPlan = { atlasSize, slots: [], views: [], slotOf: new Map() };
    const addSlot = (light: Light, views: { matrix: mat4; rect: AtlasRect }[], texelSize: number, perspective: boolean) => {
      plan.slotOf.set(light, plan.slots.length);
      plan.slots.push({ light, firstView: plan.views.length, viewCount: views.length, texelSize, perspective });
      for (const v of views) plan.views.push({ light, ...v });
    };

    nearest<DirectionalLight>(EntityType.LIGHT_DIRECTIONAL, SHADOW_BUDGET.directional).forEach((l, i) => {
      const rect = tile(ATLAS_TILES.directional[i]);
      const matrix = ShadowMatrices.directional(l.direction, eye, options.directionalDistance, rect.size);
      addSlot(l, [{ rect, matrix }], (2 * options.directionalDistance) / rect.size, false);
    });
    nearest<SpotLight>(EntityType.LIGHT_SPOT, spotBudget).forEach((l, i) => {
      const rect = tile(ATLAS_TILES.spot[i]);
      addSlot(l, [{ rect, matrix: ShadowMatrices.spot(l) }], (2 * Math.tan(ShadowMatrices.spotFov(l) / 2)) / rect.size, true);
    });
    nearest<PointLight>(EntityType.LIGHT_POINT, pointBudget).forEach((l, i) => {
      const size = tile(ATLAS_TILES.point[i * 6]).size;
      const texel = (2 * Math.tan((POINT_FACE_FOV_DEGREES * Math.PI) / 360)) / size;
      addSlot(l, ShadowMatrices.point(l).map((matrix, face) => ({ matrix, rect: tile(ATLAS_TILES.point[i * 6 + face]) })), texel, true);
    });
    return plan;
  }

  /**
   * Packs a plan into the std140 floats of ShadowsBlock.
   * @param plan The calculated ShadowPlan.
   * @param enabled Whether shadow mapping is enabled globally.
   * @param out Optional Float32Array buffer to write data into.
   * @param filter The PCF filter to use (e.g., Soft, Softer).
   * @returns The populated Float32Array representing the ShadowsBlock data.
   */
  static pack(plan: ShadowPlan, enabled: boolean, out?: Float32Array, filter = ShadowFilter.Softer): Float32Array {
    const atlasSize = plan.atlasSize ?? SHADOW_ATLAS_SIZE;
    const S = SHADOWS_LAYOUT;
    const data = out ?? new Float32Array(S.slots * 4);
    data.fill(0);
    plan.views.forEach((v, i) => {
      data.set(v.matrix as Float32Array, (S.matrices + i * 4) * 4);
      const k = 1 / atlasSize;
      data.set([v.rect.x * k, v.rect.y * k, v.rect.size * k, v.rect.size * k], (S.rects + i) * 4);
    });
    // The biases are in texels: the shader turns them into world units with the
    // texel size (times the distance to the light for a perspective view), so
    // they stay as small as the shadow map allows at any distance.
    plan.slots.forEach((s, i) => {
      data.set([s.texelSize, s.perspective ? 1 : 0, 0, s.firstView], (S.params + i) * 4);
      const strength = Math.min(1, Math.max(0, s.light.shadowStrength ?? 1));
      data.set([strength, Math.max(0, s.light.shadowDepthBias), Math.max(0, s.light.shadowNormalBias), 0], (S.extra + i) * 4);
    });
    data.set([1 / atlasSize, filter, enabled ? 1 : 0, 0], S.atlas * 4);
    return data;
  }

  /**
   * The default tile layout scaled to an atlas of `atlasSize` pixels.
   * @param rect The original tile rectangle definition.
   * @param atlasSize The target size of the atlas.
   * @returns The scaled AtlasRect.
   */
  private static scaledTile(rect: AtlasRect, atlasSize: number): AtlasRect {
    if (atlasSize === SHADOW_ATLAS_SIZE) return rect;
    const k = atlasSize / SHADOW_ATLAS_SIZE;
    return { x: rect.x * k, y: rect.y * k, size: rect.size * k };
  }
}

/** Cube faces in the order the shader picks them: +X, -X, +Y, -Y, +Z, -Z. */
export const CUBE_FACES: { dir: vec3; up: vec3 }[] = [
  { dir: [1, 0, 0], up: [0, -1, 0] },
  { dir: [-1, 0, 0], up: [0, -1, 0] },
  { dir: [0, 1, 0], up: [0, 0, 1] },
  { dir: [0, -1, 0], up: [0, 0, -1] },
  { dir: [0, 0, 1], up: [0, -1, 0] },
  { dir: [0, 0, -1], up: [0, -1, 0] },
];

/** std140 layout of ShadowsBlock (functions/light.frag), in vec4 slots. */
export const SHADOWS_LAYOUT = {
  matrices: 0, // MAX_SHADOW_VIEWS mat4 (4 slots each)
  rects: 4 * MAX_SHADOW_VIEWS, // atlas uv: x, y, size, size
  params: 5 * MAX_SHADOW_VIEWS, // per slot: texel size, perspective (1/0), 0, first view
  extra: 5 * MAX_SHADOW_VIEWS + MAX_SHADOW_SLOTS, // per slot: strength, depth bias, normal bias (texels), 0
  atlas: 5 * MAX_SHADOW_VIEWS + 2 * MAX_SHADOW_SLOTS, // 1/size, filter taps, enabled, 0
  slots: 5 * MAX_SHADOW_VIEWS + 2 * MAX_SHADOW_SLOTS + 1,
};

/** Shadow filter: taps of the PCF in the lit shader (each tap is a hardware 2×2 comparison). */
export enum ShadowFilter {
  Hard = 1,
  Soft = 4,
  Softer = 16,
}

