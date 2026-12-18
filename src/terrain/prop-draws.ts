import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh } from '../core/mesh';
import { SceneEntity } from '../entities/entity';
import { PropSet, PropSets } from '../props/prop-set';
import { LitShader } from '../shaders/lit-shader';
import { PropDraw, PropDrawOptions } from './terrain-prop-entries';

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
    r.prop = true;
    r.propNormalMap = !!set.normal;
    r.alphaCutoff = h.alphaCutoff ?? 0;
    if (h.wind !== 'none' && o.wind) r.wind = o.wind;
    const shader = new LitShader(gl, set.material);
    // One program for every renderer of the same kind: compiled once.
    shader.shareProgram = true;
    r.shader = shader;
    r.castShadows = o.shadows && h.shadows;
    r.enableCullFace = !h.doubleSided;
    r.setInstances(data, count);
    e.addBehaviour(r);
    return { entity: e, renderer: r, set, variant, lod: o.lod, count };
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
    if (draw.renderer.shader?.buffers.position) draw.renderer.shader.initBuffers(gl, mesh);
    return true;
  }
}
