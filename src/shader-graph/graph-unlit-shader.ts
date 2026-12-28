import { ShaderSources } from '../shaders/shader-sources';
import { Shader, ShadowShader } from '../shaders/shader';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { Camera } from '../entities/camera';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { GraphBinding } from './graph-binding';
import { GraphMaterial } from './graph-material';
import { GraphShadowShader } from './graph-shadow-shader';
import { fillGraphTemplate, fillGraphVertex } from './graph-source';

/**
 * Draws an unlit surface made by a shader graph: only its colour, emission
 * and alpha count; no light and no fog.
 * @augments {Shader}
 */
export class GraphUnlitShader extends Shader {
  protected override _className = 'GraphUnlitShader';
  private binding: GraphBinding | null = null;
  private shadow: GraphShadowShader | null = null;

  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphUnlitShader {
    return new GraphUnlitShader(gl, material);
  }

  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material, ShaderSources.frag.graph_unlit, ShaderSources.vertex.default);
    this.shareProgram = true;
  }

  public override async initialize(): Promise<boolean> {
    if (this._initialized) return true;
    try {
      this.binding = new GraphBinding(this.gl, await this.material.loadGraph());
      this.dropShadow();
      this.shadow = GraphShadowShader.for(this.gl, this.material, this.binding, this.defines);
    } catch (error) {
      console.error('[GraphUnlitShader]', error);
      return false;
    }
    return super.initialize();
  }

  /** Its graph moves the vertices: as far as its vertex stage says they go. */
  public override get boundsMargin(): number {
    return this.binding?.graph.vertex?.reach ?? 0;
  }

  /** Its graph reads what is drawn behind it: its renderer asks for a copy of the scene. */
  public override get readsScene(): boolean {
    return !!this.binding?.graph.readsScene;
  }

  /** Its shadow, moved as its graph moves the mesh. */
  public override get shadowShader(): ShadowShader | null {
    return this.shadow;
  }

  private dropShadow(): void {
    this.shadow?.destroy();
    this.shadow = null;
  }

  public override destroy(): void {
    this.dropShadow();
    super.destroy();
  }

  /**
   * Compiles the material's graph again, after it changed (the editor).
   * @returns Whether the new program compiled.
   */
  public async rebuild(): Promise<boolean> {
    this.binding = null;
    this._initialized = false;
    return this.initialize();
  }

  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    if (!this.binding) return source;
    return stage === 'fragment' ? fillGraphTemplate(source, this.binding.graph) : fillGraphVertex(source, this.binding.graph);
  }

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
    this.binding?.apply(this, this.material);
  }

  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    if (jsonObject['material']) await this.material.fromJson(jsonObject['material']);
  }
}
