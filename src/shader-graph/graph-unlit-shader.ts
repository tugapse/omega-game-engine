import { ShaderSources } from '../shaders/shader-sources';
import { Shader, ShadowShader } from '../shaders/shader';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { Camera } from '../entities/camera';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { GraphMaterial } from './graph-material';
import { GraphSurface } from './graph-surface';
import type { ShaderVariant } from '../shaders/shader-variant';

/**
 * Draws an unlit surface made by a shader graph: only its colour, emission
 * and alpha count; no light and no fog.
 * @augments {Shader}
 */
export class GraphUnlitShader extends Shader {
  protected override _className = 'GraphUnlitShader';
  private readonly surface: GraphSurface;

  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphUnlitShader {
    return new GraphUnlitShader(gl, material);
  }

  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material, ShaderSources.frag.graph_unlit, ShaderSources.vertex.default);
    this.shareProgram = true;
    this.surface = new GraphSurface(gl, material, 'GraphUnlitShader');
    this._serializationIgnoreKeys.push('surface');
  }

  protected override prepare(variant: ShaderVariant): Promise<boolean> {
    return this.surface.prepare(variant);
  }

  /** Its graph moves the vertices: as far as its vertex stage says they go. */
  public override get boundsMargin(): number {
    return this.surface.reach;
  }

  /** Its graph reads what is drawn behind it: its renderer asks for a copy of the scene. */
  public override get readsScene(): boolean {
    return this.surface.readsScene;
  }

  /** Its shadow, moved as its graph moves the mesh. */
  public override get shadowShader(): ShadowShader | null {
    return this.surface.shadow;
  }

  public override destroy(): void {
    this.surface.destroy();
    super.destroy();
  }

  /**
   * Compiles the material's graph again, after it changed (the editor).
   * @returns Whether the new program compiled.
   */
  public rebuild(): Promise<boolean> {
    this.surface.forget();
    return this.initialized ? this.rebuildPrograms() : this.initialize();
  }

  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    return this.surface.fill(source, stage);
  }

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
    this.surface.binding?.apply(this, this.material);
  }

  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    if (jsonObject['material']) await this.material.fromJson(jsonObject['material']);
  }
}
