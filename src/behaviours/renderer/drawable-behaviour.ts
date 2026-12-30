import type { vec3 } from 'gl-matrix';
import type { Sphere } from '../../core/render/culling';
import { defineInspector } from '../../core/inspector/inspector-spec';
import { IRendererBehaviour } from '../../interfaces/renderer-behaviour';
import { EntityBehaviour } from '../entity-behaviour';

/**
 * Something the pipeline draws: what it asks before and while it draws a view,
 * whatever it is drawn with. Meshes are `RendererBehaviour`s; text and
 * interfaces draw in their own way.
 */
export abstract class DrawableBehaviour extends EntityBehaviour implements IRendererBehaviour {
  static readonly inspector = defineInspector<DrawableBehaviour>({
    namespace: 'renderer',
    fields: {
      statsGroup: { hidden: true },
      inReflections: { header: 'Shadows and reflections', order: 2, label: 'Shows in reflections' },
    },
  });

  /** What its draws are counted as in the pipeline's `stats`. */
  public statsGroup = 'objects';

  /** Whether the reflection probes see it. */
  public inReflections: boolean = true;

  constructor(public _gl: WebGL2RenderingContext) {
    super();
  }

  /** Changes the context it draws with. */
  public setGl(gl: WebGL2RenderingContext): void {
    this._gl = gl;
  }

  /** Where it is drawn among the transparent ones: lower first, and those that tie farthest first. */
  public get drawOrder(): number {
    return 0;
  }

  /** Triangles (or other primitives) it draws now. */
  public get trianglesDrawn(): number {
    return 0;
  }

  /** Nothing to draw now: not a caster either. */
  public get isEmpty(): boolean {
    return false;
  }

  /** Whether it casts a shadow. */
  public get hasShadow(): boolean {
    return false;
  }

  /** Only casts shadows: never drawn itself. */
  public get shadowOnly(): boolean {
    return false;
  }

  /**
   * It throws texels away (leaf cards): the GPU cannot skip its hidden
   * pixels early, so the opaque pass draws it last.
   */
  public get alphaCutoutDraw(): boolean {
    return false;
  }

  /** Something opaque that also draws something transparent, after all that is solid (`drawOverlay`). */
  public get hasOverlay(): boolean {
    return false;
  }

  /** Draws the transparent part of something opaque that has one (`hasOverlay`). */
  public drawOverlay(): void {}

  /**
   * The height of a level surface that everything transparent is either above or
   * below (water); null for the others. How far its middle is says nothing of
   * what is in front of it.
   */
  public get levelHeight(): number | null {
    return null;
  }

  /**
   * Something transparent that reads the scene behind it, from the textures
   * at SCENE_COPY_UNITS: views that draw one copy their colour and depth first.
   */
  public get readsScene(): boolean {
    return false;
  }

  /**
   * It reads the sky's cubemap, at REFLECTION_UNITS.sky, which is
   * kept up to date while one of them is in sight.
   */
  public get reflectsSky(): boolean {
    return false;
  }

  /**
   * Called before a view is culled, for those that choose what to draw by
   * what the view sees.
   * @param _planes The view's six frustum planes, in world space.
   * @param _eye Where the camera is.
   */
  public prepareView(_planes: Float32Array, _eye: vec3): void {}

  /**
   * Called by the render pipeline once per camera, before the shadow and
   * geometry passes. Skinned renderers update their joint matrices here.
   */
  public beforeRender(): void {}

  /**
   * The world bounding sphere of what it draws, written to `out`,
   * for frustum culling. False when unknown (never culled).
   */
  public worldBounds(_out: Sphere): boolean {
    return false;
  }
}
