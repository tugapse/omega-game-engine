import { vec3 } from "gl-matrix";
import { DrawableBehaviour } from "../../behaviours/renderer/drawable-behaviour";
import { Camera, Scene, SceneEntity } from "../../entities";
import { Light } from "../../entities/lights/light";
import { RenderLayer } from "../../enums";
import { mat4 } from "gl-matrix";
import { Culling } from "./culling";

/**
 * What one frame draws, worked out once and shared by every pass: the camera,
 * the visible entities by layer (already sorted) and the lights.
 * @interface
 */
export interface FrameData {
  camera: Camera;
  /** Opaque entities, nearest first (less overdraw). */
  opaque: SceneEntity[];
  skybox: SceneEntity[];
  /** Transparent entities, farthest first (correct blending). */
  transparent: SceneEntity[];
  /** Active, shown lights. */
  lights: Light[];
  /**
   * Entities whose renderer casts shadows; when the scene has a spatial index,
   * only those seen by the camera until the pipeline adds the rest the lights reach.
   */
  shadowCasters: SceneEntity[];
  /** Seconds since the pipeline started, for animated effects. */
  time: number;
  /** Whether something in sight reflects the sky (`DrawableBehaviour.reflectsSky`). */
  reflectsSky?: boolean;
}

/** An entity to draw and what orders it. */
interface Drawable {
  entity: SceneEntity;
  /** What is drawn after the others: 1 for cut-out leaves and the like, after the solid meshes that may hide them. */
  late: number;
  /** Transparent ones only: `DrawableBehaviour.drawOrder`, lower first. */
  order?: number;
  /** From the camera (m). */
  distance: number;
}

const viewProjection = mat4.create();
const planes = new Float32Array(24);
const bounds = Culling.sphere();

/** Gathers a frame's lights and meshes. */
export class FrameDataBuilder {
  /**
   * Sorts the scene's visible entities into the frame's lists. With `cull`,
   * opaque and transparent entities outside the camera's frustum are left out
   * (shadow casters are kept: the shadow pass culls them per light view).
   * @param {Scene} scene The scene containing all objects.
   * @param {Camera} camera The active camera defining the view.
   * @param {number} time The current time in seconds.
   * @param {boolean} [cull=true] Whether to perform frustum culling.
   * @returns {FrameData} The structured data for the current frame.
   */
  static build(scene: Scene, camera: Camera, time: number, cull = true, forProbe = false): FrameData {
    const eye = camera.transform.worldPosition;
    mat4.multiply(viewProjection, camera.projectionMatrix, camera.viewMatrix);
    Culling.frustumPlanes(viewProjection, planes);
    const opaque: Drawable[] = [], transparent: Drawable[] = [], levels = new Map<SceneEntity, number>();
    const skybox: SceneEntity[] = [], shadowCasters: SceneEntity[] = [];
    let reflectsSky = false;
    const index = scene.spatialIndex;
    index.sync(scene.objects);
    for (const entity of cull && index.enabled ? index.query([planes]) : scene.objects) {
      if (!entity.active || !entity.show) continue;
      const renderer = entity.getBehaviour(DrawableBehaviour);
      if (!renderer || (forProbe && !renderer.inReflections)) continue;
      const layer = renderer.renderLayer;
      if (layer === RenderLayer.SKYBOX) {
        if (camera.drawSkybox) skybox.push(entity);
        continue;
      }
      if (renderer.hasShadow) shadowCasters.push(entity);
      if (renderer.shadowOnly) continue;
      if (layer !== RenderLayer.OPAQUE && layer !== RenderLayer.TRANSPARENT) continue;
      renderer.prepareView(planes, eye);
      if (renderer.isEmpty) continue;
      const bounded = renderer.worldBounds(bounds);
      if (cull && bounded && !Culling.sphereInFrustum(planes, bounds.center, bounds.radius)) continue;
      reflectsSky ||= renderer.reflectsSky;
      if (layer === RenderLayer.TRANSPARENT) {
        transparent.push({ entity, late: 0, order: renderer.drawOrder, distance: vec3.distance(entity.transform.worldPosition, eye) });
        if (renderer.levelHeight !== null) levels.set(entity, renderer.levelHeight);
      } else {
        // By where the mesh is: a terrain's plants all have the terrain's position.
        const distance = vec3.distance(bounded ? bounds.center : entity.transform.worldPosition, eye);
        opaque.push({ entity, late: renderer.alphaCutoutDraw ? 1 : 0, distance });
        if (renderer.hasOverlay) transparent.push({ entity, late: 0, order: renderer.drawOrder, distance });
      }
    }
    opaque.sort((a, b) => a.late - b.late || a.distance - b.distance);
    if (levels.size) FrameDataBuilder.splitByLevels(transparent, levels, eye[1]);
    transparent.sort((a, b) => a.late - b.late || (a.order ?? 0) - (b.order ?? 0) || b.distance - a.distance);
    return {
      camera,
      opaque: opaque.map((d) => d.entity),
      skybox,
      transparent: transparent.map((d) => d.entity),
      lights: scene.lights.filter((l) => l.active && l.show),
      shadowCasters,
      time,
      reflectsSky,
    };
  }

  /** What is on the other side of a level surface is drawn before it, and what is on the camera's side after it. */
  private static splitByLevels(drawables: Drawable[], levels: ReadonlyMap<SceneEntity, number>, eye: number): void {
    const heights = [...levels.values()];
    for (const d of drawables) {
      if (levels.has(d.entity)) {
        d.late = 1;
        continue;
      }
      const y = d.entity.transform.worldPosition[1];
      d.late = heights.some((h) => y < h !== eye < h) ? 0 : 2;
    }
  }
}
