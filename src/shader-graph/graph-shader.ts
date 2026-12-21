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

  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphShader {
    return new GraphShader(gl, material);
  }

  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.graph_lit;
    this.shareProgram = true;
  }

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

  /** Its graph reads what is drawn behind it: its renderer asks for a copy of the scene. */
  /** Its graph moves the vertices: as far as its vertex stage says they go. */
  public override get boundsMargin(): number {
    return this.binding?.graph.vertex?.reach ?? 0;
  }

  public override get readsScene(): boolean {
    return !!this.binding?.graph.readsScene;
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

  /** A graph binds its own textures, not the lit maps. */
  protected override bindMaps(): void {}

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.binding?.apply(this, this.material);
  }
}
