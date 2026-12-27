// The other meshes of a system of models: each particle is one of them, by
// chance, so stones or leaves are not all alike. One draw for each mesh, all
// with the same material.
import { MeshData } from '../core/mesh';
import { ModelPartUri } from '../core/model/model-part-uri';
import { Culling } from '../core/render/culling';
import { FULL_INSTANCES, InstanceBatch } from '../core/render/instancing';
import { Resources } from '../core/resources/resources';
import { Shader } from '../shaders/shader';
import { VertexArray } from '../shaders/vertex-array';
import { ParticleBuffer } from './particle-buffer';
import { ParticleInstances } from './particle-instances';
import { vec3 } from 'gl-matrix';

/** Another mesh some of the particles are. */
export interface ParticleVariant {
  /** A mesh of a model file: `<model>#mesh/<n>`. */
  mesh: string;
  /** How many are this one, for each one that is the system's own mesh. */
  weight: number;
}

/** A variant that is loaded, with what it needs to be drawn. */
interface Loaded {
  uri: string;
  mesh: MeshData | null;
  weight: number;
  instances: ParticleInstances;
  buffer: WebGLBuffer | null;
  array: VertexArray;
  order: Uint32Array;
  count: number;
}

export class ParticleVariants {
  private _all: Loaded[] = [];
  private _own = new Uint32Array(0);
  /** How many particles are the system's own mesh. */
  ownCount = 0;

  constructor(private readonly _gl: WebGL2RenderingContext, private readonly _loaded: () => void) {}

  /** Whether any other mesh is ready. */
  get any(): boolean {
    return this._all.some((v) => v.mesh && v.weight > 0);
  }

  /** How far the largest of them goes from its origin, at a size of 1. */
  get reach(): number {
    return this._all.reduce((most, v) => {
      const sphere = v.mesh && Culling.localSphere(v.mesh);
      return sphere ? Math.max(most, vec3.length(sphere.center) + sphere.radius) : most;
    }, 0);
  }

  /** Triangles of those that are not the system's own mesh. */
  get triangles(): number {
    return this._all.reduce((sum, v) => sum + ((v.mesh?.indexCount ?? 0) / 3) * v.count, 0);
  }

  /** Follows the system's list: loads what is new and forgets what went. */
  sync(list: readonly ParticleVariant[]): void {
    const same = list.length === this._all.length && list.every((v, i) => v.mesh === this._all[i].uri);
    if (!same) {
      for (const old of this._all) this.free(old);
      this._all = list.map(({ mesh, weight }) => this.start(mesh, weight));
    }
    list.forEach((v, i) => (this._all[i].weight = Math.max(v.weight, 0)));
  }

  /** Which particles are which mesh. Those whose mesh is still loading are the system's own meanwhile. */
  split(b: ParticleBuffer): Uint32Array {
    if (this._own.length < b.count) this._own = new Uint32Array(b.capacity);
    const ready = this._all.filter((v) => v.mesh), whole = ready.reduce((sum, v) => sum + v.weight, 1);
    this.ownCount = 0;
    for (const v of this._all) {
      v.count = 0;
      if (v.order.length < b.count) v.order = new Uint32Array(b.capacity);
    }
    for (let i = 0; i < b.count; i++) {
      let at = b.pick[i] * whole - 1, chosen: Loaded | null = null;
      for (let n = 0; at >= 0 && n < ready.length; n++) {
        chosen = ready[n];
        at -= chosen.weight;
      }
      if (chosen) chosen.order[chosen.count++] = i;
      else this._own[this.ownCount++] = i;
    }
    return this._own;
  }

  /** Sends the instances of each mesh, written by `write`. */
  upload(write: (to: ParticleInstances, order: Uint32Array, count: number) => void): void {
    const gl = this._gl;
    for (const v of this._all) {
      if (!v.count) continue;
      write(v.instances, v.order, v.count);
      v.buffer ??= gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, v.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, v.instances.data.subarray(0, v.count * FULL_INSTANCES.floats) as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
    }
  }

  /** What there is to draw besides the system's own mesh, with the buffers a shader made of each. */
  batches(shader: Shader): InstanceBatch[] {
    return this._all.filter((v) => v.mesh && v.count && v.buffer).map((v) => ({
      buffer: v.buffer!, count: v.count, mesh: shader.sharedBuffersOf(v.mesh!), indexCount: v.mesh!.indexCount, array: v.array,
    }));
  }

  destroy(): void {
    for (const v of this._all) this.free(v);
    this._all = [];
  }

  private start(uri: string, weight: number): Loaded {
    const v: Loaded = {
      uri, weight, mesh: null, instances: new ParticleInstances(), buffer: null, array: new VertexArray(this._gl), order: new Uint32Array(0), count: 0,
    };
    // A row the user has not filled in yet.
    if (uri) this.load(v).catch((error) => console.error(`ParticleSystem: cannot load ${uri}`, error));
    return v;
  }

  private async load(v: Loaded): Promise<void> {
    const part = ModelPartUri.parse(v.uri);
    if (!part || part.kind !== 'mesh') throw new Error(`"${v.uri}" is not <model>#mesh/<n>`);
    const model = await Resources.for(this._gl).getModel(part.modelUri), mesh = model.meshes[part.index];
    if (!mesh) throw new Error(`the model has no mesh ${part.index}`);
    if (!this._all.includes(v)) return;
    v.mesh = mesh;
    this._loaded();
  }

  private free(v: Loaded): void {
    if (v.buffer) this._gl.deleteBuffer(v.buffer);
    v.array.destroy();
  }
}
