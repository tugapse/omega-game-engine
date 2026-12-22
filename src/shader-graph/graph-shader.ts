import { ShaderSources } from '../shaders/shader-sources';
import { LitShader } from '../shaders/lit-shader';
import { GraphBinding } from './graph-binding';
import { GraphMaterial } from './graph-material';
import { fillGraphTemplate, fillGraphVertex } from './graph-source';

/**
 * Draws a lit surface made by a shader graph: the graph fills the surface,
 * then it is lit as LitShader lights its materials (shadows, reflections, fog).
 * Renderers with the same graph and defines share one program.
 * @augments {LitShader}
 */
export class GraphShader extends LitShader {
  protected override _className = 'GraphShader';
  private binding: GraphBinding | null = null;

  /**
   * Creates an instance of GraphShader.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @param {GraphMaterial} material The material containing the shader graph definition.
   * @returns {GraphShader} A new instance of GraphShader.
   */
  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphShader {
    return new GraphShader(gl, material);
  }

  /**
   * Constructs a GraphShader.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @param {GraphMaterial} material The material containing the shader graph definition.
   */
  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.graph_lit;
    this.shareProgram = true;
  }

  /**
   * Initializes the shader by loading and binding the graph structure.
   * @returns {Promise<boolean>} True if initialization was successful, false otherwise.
   */
  public override async initialize(): Promise<boolean> {
    if (this._initialized) return true;
    try {
      this.binding = new GraphBinding(this.gl, await this.material.loadGraph());
    } catch (error) {
      console.error('[GraphShader]', error);
      return false;
    }
    return super.initialize();
  }

  /**
   * Gets the margin for the graph's vertex stage, indicating how far the graph extends.
   * @returns {number} The vertex reach margin, or 0 if not bound.
   */
  public override get boundsMargin(): number {
    return this.binding?.graph.vertex?.reach ?? 0;
  }

  /**
   * Checks if the shader graph requires reading data from the scene behind it.
   * @returns {boolean} True if the graph reads the scene, false otherwise.
   */
  public override get readsScene(): boolean {
    return !!this.binding?.graph.readsScene;
  }

  /**
   * Compiles the material's graph again, typically after an edit in the editor.
   * Resets initialization state and re-runs the initialization process.
   * @returns {Promise<boolean>} Whether the new program compiled successfully.
   */
  public async rebuild(): Promise<boolean> {
    this.binding = null;
    this._initialized = false;
    return this.initialize();
  }

  /**
   * Edits the source code strings by injecting the graph logic into the appropriate stage.
   * @param {string} source The original shader source code.
   * @param {'vertex' | 'fragment'} stage The shader stage being edited.
   * @returns {string} The source code with graph logic injected.
   */
  protected override editSource(source: string, stage: 'vertex' | 'fragment'): string {
    if (!this.binding) return source;
    return stage === 'fragment' ? fillGraphTemplate(source, this.binding.graph) : fillGraphVertex(source, this.binding.graph);
  }

  /**
   * Overrides the default map binding behavior because a graph binds its own textures, not the lit maps.
   */
  protected override bindMaps(): void {}

  /**
   * Loads data from the material and applies it to the shader program.
   * Calls the super implementation first, then applies graph-specific bindings.
   */
  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.binding?.apply(this, this.material);
  }
}