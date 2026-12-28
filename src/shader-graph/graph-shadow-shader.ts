/**
 * @fileoverview The shadow of a mesh whose vertices a shader graph moves: the
 * same vertex shader as the mesh's own, seen from the light, writing depth only.
 */
import { mat3, mat4 } from 'gl-matrix';
import type { InstanceSource } from '../core/render/instancing';
import { Camera } from '../entities/camera';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { ShaderSources } from '../shaders/shader-sources';
import { Shader, ShadowShader, WebGLBuffers } from '../shaders/shader';
import { GraphBinding, graphTime } from './graph-binding';
import { GraphMaterial } from './graph-material';
import { fillGraphVertex, graphMovesVertices } from './graph-source';

/** The unit of a skinned mesh's joint matrices (the shadow pass's JOINT_TEXTURE_UNIT). */
const JOINT_UNIT = 7;

/** Draws the depth of a graph's meshes as the graph moves them. */
export class GraphShadowShader extends Shader implements ShadowShader {
  protected override _className = 'GraphShadowShader';
  private readonly moves: boolean;
  private readonly normalMatrix = mat3.create();

  constructor(gl: WebGL2RenderingContext, private readonly graphMaterial: GraphMaterial, private readonly binding: GraphBinding, defines: readonly string[]) {
    super(gl, graphMaterial, ShaderSources.frag.depth_only, ShaderSources.vertex.default);
    this.defines = [...defines.filter((d) => d !== 'ALPHA_CUT'), 'GRAPH_SHADOW'];
    this.shareProgram = true;
    this.moves = /\bi\.time\b/.test(binding.graph.vertex?.body ?? '');
    void this.initialize();
  }

  /**
   * The shadow shader of a graph; null when it does not move the vertices.
   * @param defines The mesh shader's defines (SKINNED, INSTANCED...).
   */
  static for(gl: WebGL2RenderingContext, material: GraphMaterial, binding: GraphBinding, defines: readonly string[]): GraphShadowShader | null {
    return graphMovesVertices(binding.graph) ? new GraphShadowShader(gl, material, binding, defines) : null;
  }

  get version(): string {
    return `${this._initialized}|${this.moves ? graphTime() : ''}|${this.binding.valuesKey(this.graphMaterial)}`;
  }

  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    return stage === 'vertex' ? fillGraphVertex(source, this.binding.graph) : source;
  }

  begin(buffers: WebGLBuffers, world: mat4, light: mat4, skin: WebGLTexture | null, instances: InstanceSource | null): Shader | null {
    if (!this._initialized || !this._shaderProgram) return null;
    this._buffers = buffers;
    this.use();
    this.setMat4('u_lightMatrix', light);
    this.setMat4(ShaderUniformsEnum.U_WORLD_MATRIX, world);
    this.setMat3(ShaderUniformsEnum.U_WORLD_INVERSE_TRANSPOSE_MATRIX, mat3.normalFromMat4(this.normalMatrix, world) ?? mat3.identity(this.normalMatrix));
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
    this.binding.apply(this, this.graphMaterial);
    if (skin) {
      this.gl.activeTexture(this.gl.TEXTURE0 + JOINT_UNIT);
      this.gl.bindTexture(this.gl.TEXTURE_2D, skin);
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.setInt(ShaderUniformsEnum.U_JOINT_TEXTURE, JOINT_UNIT);
    }
    this.bindVertexArray(instances?.buffer ?? null, instances?.layout);
    return this;
  }

  /** The buffers are the mesh shader's: only its own things go. */
  override destroy(): void {
    this._buffers = { position: null, normal: null, uv: null, tangent: null, bitangent: null, indices: null };
    super.destroy();
  }
}
