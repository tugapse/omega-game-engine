import { ShaderSources } from '../shaders/shader-sources';
import { Shader } from '../shaders/shader';
import { ShaderUniformsEnum } from '../enums/shader-uniforms.enum';
import { Camera } from '../entities/camera';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { GraphBinding } from './graph-binding';
import { GraphMaterial } from './graph-material';
import { fillGraphTemplate, fillGraphVertex } from './graph-source';

/**
 * Draws an unlit surface made by a shader graph: only its colour, emission
 * and alpha count; no light and no fog.
 * @augments {Shader}
 */
export class GraphUnlitShader extends Shader {
  protected override _className = 'GraphUnlitShader';
  private binding: GraphBinding | null = null;

  /**
   * Creates an instance of GraphUnlitShader.
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {GraphMaterial} material The material associated with the shader graph.
   * @returns {GraphUnlitShader} A new instance of GraphUnlitShader.
   */
  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphUnlitShader {
    return new GraphUnlitShader(gl, material);
  }

  /**
   * Constructs a GraphUnlitShader.
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {GraphMaterial} material The material to use for this shader.
   */
  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material, ShaderSources.frag.graph_unlit, ShaderSources.vertex.default);
    this.shareProgram = true;
  }

  /**
   * Initializes the shader by loading and binding the graph data.
   * @returns {Promise<boolean>} True if initialization was successful, false otherwise.
   */
  public override async initialize(): Promise<boolean> {
    if (this._initialized) return true;
    try {
      this.binding = new GraphBinding(this.gl, await this.material.loadGraph());
    } catch (error) {
      console.error('[GraphUnlitShader]', error);
      return false;
    }
    return super.initialize();
  }

  /**
   * Gets the margin required by the graph for vertex transformations.
   * @returns {number} The vertex reach margin, or 0 if not bound.
   */
  public override get boundsMargin(): number {
    return this.binding?.graph.vertex?.reach ?? 0;
  }

  /**
   * Checks if the shader graph requires reading scene data.
   * @returns {boolean} True if the graph reads the scene.
   */
  public override get readsScene(): boolean {
    return !!this.binding?.graph.readsScene;
  }

  /**
   * Compiles the material's graph again after it has been modified (e.g., in the editor).
   * Resets initialization state and re-runs initialization.
   * @returns {Promise<boolean>} Whether the new program compiled successfully.
   */
  public async rebuild(): Promise<boolean> {
    this.binding = null;
    this._initialized = false;
    return this.initialize();
  }

  /**
   * Edits the shader source code by injecting graph logic based on the binding.
   * @param {string} source The original shader source code.
   * @param {'vertex' | 'fragment'} stage The shader stage being edited.
   * @returns {string} The modified shader source code.
   */
  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    if (!this.binding) return source;
    return stage === 'fragment' ? fillGraphTemplate(source, this.binding.graph) : fillGraphVertex(source, this.binding.graph);
  }

  /**
   * Loads necessary data from the material and camera into the shader uniforms.
   */
  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
    this.binding?.apply(this, this.material);
  }

  /**
   * Loads the shader state from a serialized JSON object.
   * @param {JsonSerializedData} jsonObject The data structure containing serialized shader information.
   * @returns {Promise<void>} A promise that resolves when loading is complete.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    if (jsonObject['material']) await this.material.fromJson(jsonObject['material']);
  }
}