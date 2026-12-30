import type { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { LitShader } from '../shaders/lit-shader';
import { PropSet, PropSets } from './prop-set';

/** Makes a renderer draw a prop. */
export class PropDress {
  /**
   * Gives a renderer a prop's material and how it is drawn.
   * @param gl The context.
   * @param r The renderer.
   * @param set The prop.
   * @param wind Wind for props baked with wind (direction x, z, strength, speed), or null.
   */
  static dress(gl: WebGL2RenderingContext, r: InstancedMeshRendererBehaviour, set: PropSet, wind: [number, number, number, number] | null): void {
    const h = set.header;
    r.prop = true;
    r.propNormalMap = !!set.normal;
    r.alphaCutoff = h.alphaCutoff ?? 0;
    r.wind = h.wind !== 'none' ? wind : null;
    r.enableCullFace = !h.doubleSided;
    const shader = new LitShader(gl, set.material);
    // One program for every renderer of the same kind: compiled once.
    shader.shareProgram = true;
    r.shader = shader;
  }

  /**
   * Swaps a renderer's mesh for a prop's variant at a level of detail (the GPU buffers are shared).
   * @returns Whether the prop has it.
   */
  static show(r: InstancedMeshRendererBehaviour, set: PropSet, variant: number, lod: number): boolean {
    const mesh = PropSets.mesh(set, variant, lod);
    if (!mesh) return false;
    r.mesh.meshData = mesh;
    // The program may still be compiling, but the buffers are there since the
    // renderer was made: with the old ones the new count would cut the mesh.
    if (r.gpuMesh.ready) r.gpuMesh.fill(mesh);
    return true;
  }
}
