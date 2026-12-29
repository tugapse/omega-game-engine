import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh, MeshData } from '../core/mesh';
import { SceneEntity } from '../entities/entity';
import { PackedMeshData } from '../core/packed-mesh';
import { ImpostorPlanes } from '../props/impostor/impostor-planes';
import { PlantGroup } from './plants/plant-group';
import { IMPOSTOR_CUTOFF, ImpostorBaker, PropImpostor } from '../props/impostor/impostor-baker';
import { PropSet, PropSets } from '../props/prop-set';
import { LitShader } from '../shaders/lit-shader';
import { PropDraw, PropDrawOptions } from './terrain-prop-entries';

/** How a prop's look is drawn. */
export interface PropLookOptions {
  /** Wind for props baked with wind, or null. */
  wind: PropDrawOptions['wind'];
  /** Replace it with planes far away. */
  impostors: boolean;
  /** Light it as a ball, not by its own normals. */
  roundLight: boolean;
}

/** How a terrain's props are drawn. */
export class PropDraws {
  /**
   * A transient entity under `parent` with an instanced renderer drawing a prop's variant.
   * @param gl The context.
   * @param parent The behaviour's entity (the instances are in its space).
   * @param set The prop.
   * @param variant Its variant.
   * @param data Packed instances (instancing.ts).
   * @param count How many.
   * @param o How to draw.
   * @returns The draw, not added to a scene yet.
   */
  static create(gl: WebGL2RenderingContext, parent: SceneEntity, set: PropSet, variant: number, data: Float32Array, count: number, o: PropDrawOptions): PropDraw {
    const h = set.header;
    const e = new SceneEntity(o.name);
    e.transient = true;
    e.transform.setParent(parent.transform);
    const r = new InstancedMeshRendererBehaviour(gl);
    r.mesh = new Mesh();
    r.mesh.meshData = PropSets.mesh(set, variant, o.lod)!;
    PropDraws.dress(gl, r, set, o.wind);
    r.castShadows = o.shadows && h.shadows;
    r.setInstances(data, count);
    e.addBehaviour(r);
    return { entity: e, renderer: r, set, variant, lod: o.lod, count };
  }

  /**
   * Gives a renderer a prop's material and how it is drawn.
   * @param gl The context.
   * @param r The renderer, not initialised yet.
   * @param set The prop.
   * @param wind Wind for props baked with wind, or null.
   */
  static dress(gl: WebGL2RenderingContext, r: InstancedMeshRendererBehaviour, set: PropSet, wind: PropDrawOptions['wind']): void {
    const h = set.header;
    r.prop = true;
    r.propNormalMap = !!set.normal;
    r.alphaCutoff = h.alphaCutoff ?? 0;
    if (h.wind !== 'none' && wind) r.wind = wind;
    r.enableCullFace = !h.doubleSided;
    const shader = new LitShader(gl, set.material);
    // One program for every renderer of the same kind: compiled once.
    shader.shareProgram = true;
    r.shader = shader;
  }

  /** The ball a prop is lit as: around where most of it is. */
  private static round(mesh: MeshData | undefined): InstancedMeshRendererBehaviour['roundLight'] {
    if (!(mesh instanceof PackedMeshData)) return null;
    const f = ImpostorPlanes.frame(mesh);
    return { center: f.middle, radius: Math.max(f.radius, 1e-3), height: Math.max(f.top - f.middle, 1e-3) };
  }

  /** Gives a renderer a prop's impostor: still, cut out, and seen from both sides. */
  private static dressImpostor(gl: WebGL2RenderingContext, r: InstancedMeshRendererBehaviour, impostor: PropImpostor): void {
    r.prop = true;
    r.impostor = true;
    r.alphaCutoff = IMPOSTOR_CUTOFF;
    r.enableCullFace = false;
    const shader = new LitShader(gl, impostor.material);
    shader.shareProgram = true;
    r.shader = shader;
  }

  /**
   * A prop's variant as a look of plants.
   * @param gl The context.
   * @param key The look's key.
   * @param set The prop, loaded.
   * @param variant Which variant.
   * @param o How it is drawn.
   */
  static group(gl: WebGL2RenderingContext, key: string, set: PropSet, variant: number, o: PropLookOptions): PlantGroup {
    const h = set.header, levels: MeshData[] = [], distances: number[] = [], far = o.impostors ? ImpostorBaker.of(gl, set) : null;
    for (let l = 0; l < Math.max(h.levels, 1); l++) {
      const from = l ? h.lod[l - 1] ?? Infinity : 0;
      // One mesh past the impostor's start: what is dissolving, and the shadows, can do with less than the finest.
      if (far && l > 1 && h.lod[l - 2] >= far.start) break;
      const mesh = PropSets.mesh(set, variant, l);
      // A level the prop has no mesh for is drawn with the one before.
      if (!mesh || mesh === levels[levels.length - 1]) continue;
      if (levels.length) distances.push(from);
      levels.push(mesh);
    }
    const planes = far?.meshes[variant], round = o.roundLight ? PropDraws.round(levels[0]) : null;
    const mesh = (r: InstancedMeshRendererBehaviour) => { PropDraws.dress(gl, r, set, o.wind); r.roundLight = round; };
    if (!far || !planes) return { key, levels, distances, shadows: h.shadows, dress: mesh };
    levels.push(planes);
    return {
      key, levels, distances, shadows: h.shadows, impostor: { start: far.start, end: far.end },
      dress: (r, level) => {
        if (level < levels.length - 1) return mesh(r);
        PropDraws.dressImpostor(gl, r, far);
        r.roundLight = round;
      },
    };
  }

  /**
   * Moves a draw to the level of detail for a distance (swaps its mesh; the GPU buffers are shared).
   * @param gl The context.
   * @param draw The draw.
   * @param distance Metres from the camera to the nearest of its instances' area.
   * @returns Whether the level changed.
   */
  static setLod(gl: WebGL2RenderingContext, draw: PropDraw, distance: number): boolean {
    const lod = PropSets.lodAt(draw.set.header, distance);
    if (lod === draw.lod) return false;
    const mesh = PropSets.mesh(draw.set, draw.variant, lod);
    if (!mesh) return false;
    draw.lod = lod;
    draw.renderer.mesh.meshData = mesh;
    // The program may still be compiling, but the buffers are there since the
    // renderer was made: with the old ones the new count would cut the mesh.
    if (draw.renderer.gpuMesh.ready) draw.renderer.gpuMesh.fill(mesh);
    return true;
  }
}
