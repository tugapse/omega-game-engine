/**
 * @fileoverview The shadow of a mesh whose vertices a shader graph moves: the
 * same vertex shader as the mesh's own, seen from the light, writing depth only.
 */
import { mat3, mat4 } from 'gl-matrix';
import type { GpuMesh } from '../core/render/gpu-mesh';
import type { InstanceSource } from '../core/render/instancing';
import { Camera } from '../entities/camera';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { ShaderSources } from '../shaders/shader-sources';
import { Shader, ShadowShader } from '../shaders/shader';
import type { ShaderVariant } from '../shaders/shader-variant';
import { JOINT_TEXTURE_UNIT } from '../core/render/shadow-units';
import { GraphBinding, graphTime } from './graph-binding';
import { GraphMaterial } from './graph-material';
import { fillGraphVertex, graphMovesVertices } from './graph-source';

/** Draws the depth of a graph's meshes as the graph moves them. */
export class GraphShadowShader extends Shader implements ShadowShader {
  protected override _className = 'GraphShadowShader';
  private readonly moves: boolean;
  private readonly normalMatrix = mat3.create();

  constructor(gl: WebGL2RenderingContext, private readonly graphMaterial: GraphMaterial, private readonly binding: GraphBinding) {
    super(gl, graphMaterial, ShaderSources.frag.depth_only, ShaderSources.vertex.default);
    this.defines = ['GRAPH_SHADOW'];
    this.shareProgram = true;
    this.moves = /\bi\.time\b/.test(binding.graph.vertex?.body ?? '');
  }

  /** The shadow shader of a graph; null when it does not move the vertices. */
  static for(gl: WebGL2RenderingContext, material: GraphMaterial, binding: GraphBinding): GraphShadowShader | null {
    return graphMovesVertices(binding.graph) ? new GraphShadowShader(gl, material, binding) : null;
  }

  /** What it is compiled with for a renderer that asks `variant` of the mesh's own shader. */
  static variantOf(variant: ShaderVariant): ShaderVariant {
    return variant.without('ALPHA_CUT');
  }

  get version(): string {
    return `${this.programsReady}|${this.moves ? graphTime() : ''}|${this.binding.valuesKey(this.graphMaterial)}`;
  }

  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    return stage === 'vertex' ? fillGraphVertex(source, this.binding.graph) : source;
  }

  begin(variant: ShaderVariant, mesh: GpuMesh, world: mat4, light: mat4, skin: WebGLTexture | null, instances: InstanceSource | null): Shader | null {
    if (!this.select(GraphShadowShader.variantOf(variant))) return null;
    this.use();
    this.setMat4('u_lightMatrix', light);
    this.setMat4(ShaderUniformsEnum.U_WORLD_MATRIX, world);
    this.setMat3(ShaderUniformsEnum.U_WORLD_INVERSE_TRANSPOSE_MATRIX, mat3.normalFromMat4(this.normalMatrix, world) ?? mat3.identity(this.normalMatrix));
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
    this.binding.apply(this, this.graphMaterial);
    this.describeMesh(mesh.buffers);
    if (skin) {
      this.gl.activeTexture(this.gl.TEXTURE0 + JOINT_TEXTURE_UNIT);
      this.gl.bindTexture(this.gl.TEXTURE_2D, skin);
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.setInt(ShaderUniformsEnum.U_JOINT_TEXTURE, JOINT_TEXTURE_UNIT);
    }
    mesh.bind(this.shaderProgram!, instances);
    return this;
  }
}
