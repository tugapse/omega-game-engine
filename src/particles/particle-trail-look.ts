// What draws the ribbons behind particles: their shader, their image and the points sent to the GPU.
import { GpuMesh } from '../core/render/gpu-mesh';
import { InstanceSource } from '../core/render/instancing';
import { Resources } from '../core/resources/resources';
import { UnlitMaterial } from '../materials/unlit-material';
import { ShaderSources } from '../shaders/shader-sources';
import { SpriteMesh } from '../sprites/sprite-mesh';
import { Texture } from '../textures/texture';
import { ParticleImageLook, ParticleShader } from './particle-shader';
import type { ParticleTrailSettings } from './particle-settings';
import { ParticleTrails, TRAIL_PIECES } from './particle-trails';

/** Ribbons turned to the camera. */
export class ParticleTrailShader extends ParticleShader {
  protected override _className = 'ParticleTrailShader';

  constructor(gl: WebGL2RenderingContext, material: UnlitMaterial) {
    super(gl, material);
    this.vertexUri = ShaderSources.vertex.particle_trail;
  }

  protected override get isBuiltIn(): boolean {
    return this.constructor === ParticleTrailShader && this.fragUri === ShaderSources.frag.particle && this.vertexUri === ShaderSources.vertex.particle_trail;
  }

  override loadDataIntoShader(): void {
    super.loadDataIntoShader();
    this.setInt('u_dot', this.material?.mainTex ? 0 : 2);
  }
}

export class ParticleTrailLook {
  private _shader: ParticleTrailShader | null = null;
  private _buffer: WebGLBuffer | null = null;
  private _loadedUri = '';
  private _count = 0;

  /** The flat piece every ribbon is made of. */
  readonly mesh: GpuMesh;

  constructor(private readonly _gl: WebGL2RenderingContext) {
    this.mesh = new GpuMesh(_gl);
  }

  /** The shader, made the first time it is asked for. */
  shader(settings: ParticleTrailSettings, look: Pick<ParticleImageLook, 'fadeDistance' | 'frames'>): ParticleTrailShader {
    if (!this._shader) {
      const shader = (this._shader = new ParticleTrailShader(this._gl, new UnlitMaterial()));
      shader.initialize();
      this.mesh.fill(new SpriteMesh());
    }
    this._shader.look = { facing: 0, stretch: 0, frames: look.frames, brightness: settings.brightness, fadeDistance: look.fadeDistance, adds: settings.additive };
    this.load(settings.textureUri, this._shader.material);
    return this._shader;
  }

  /** Sends the points to the GPU. */
  upload(trails: ParticleTrails): void {
    const gl = this._gl;
    this._count = Math.max(trails.points - 1, 0);
    if (!this._count) return;
    this._buffer ??= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._buffer);
    gl.bufferData(gl.ARRAY_BUFFER, trails.data.subarray(0, trails.points * TRAIL_PIECES.floats) as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW);
  }

  /** The pieces to draw, or null for none. */
  get pieces(): InstanceSource | null {
    return this._buffer && this._count ? { buffer: this._buffer, count: this._count, layout: TRAIL_PIECES } : null;
  }

  get triangles(): number {
    return this._count * 2;
  }

  private load(uri: string, material: UnlitMaterial): void {
    if (this._loadedUri === uri) return;
    this._loadedUri = uri;
    material.mainTex = undefined as unknown as Texture;
    if (uri) Resources.for(this._gl).getTexture(uri).then((texture) => {
      if (this._loadedUri === uri) material.mainTex = texture;
    }).catch((error) => console.error(`ParticleSystem: cannot load ${uri}`, error));
  }

  destroy(): void {
    if (this._buffer) this._gl.deleteBuffer(this._buffer);
    this._buffer = null;
    this.mesh.destroy();
    this._shader?.destroy();
    this._shader = null;
    this._loadedUri = '';
    this._count = 0;
  }
}
