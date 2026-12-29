import type { GraphMaterial } from './graph-material';
import { GraphBinding } from './graph-binding';
import { GraphShadowShader } from './graph-shadow-shader';
import { fillGraphTemplate, fillGraphVertex } from './graph-source';
import type { ShaderVariant } from '../shaders/shader-variant';

/** What the shaders of a graph have in common, lit or not: its graph, its values and its shadow. */
export class GraphSurface {
  private _binding: GraphBinding | null = null;
  private _shadow: GraphShadowShader | null = null;
  private loading: Promise<boolean> | null = null;

  /** @param name The shader's, for the errors. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly material: GraphMaterial, private readonly name: string) {}

  get binding(): GraphBinding | null {
    return this._binding;
  }

  get shadow(): GraphShadowShader | null {
    return this._shadow;
  }

  /** How far (m) its vertex stage may move the mesh. */
  get reach(): number {
    return this._binding?.graph.vertex?.reach ?? 0;
  }

  get readsScene(): boolean {
    return !!this._binding?.graph.readsScene;
  }

  /** Loads the graph, once, and gets its shadow ready for a variant. */
  async prepare(variant: ShaderVariant): Promise<boolean> {
    if (!(await (this.loading ??= this.load()))) return false;
    void this._shadow?.initialize(GraphShadowShader.variantOf(variant));
    return true;
  }

  /** The graph changed: it is read again the next time it is prepared. */
  forget(): void {
    this.loading = null;
  }

  /** Puts the graph into a stage's template. */
  fill(source: string, stage: 'vertex' | 'fragment'): string {
    if (!this._binding) return source;
    return stage === 'fragment' ? fillGraphTemplate(source, this._binding.graph) : fillGraphVertex(source, this._binding.graph);
  }

  destroy(): void {
    this._shadow?.destroy();
    this._shadow = null;
    this.loading = null;
  }

  private async load(): Promise<boolean> {
    try {
      const binding = new GraphBinding(this.gl, await this.material.loadGraph());
      this._shadow?.destroy();
      this._binding = binding;
      this._shadow = GraphShadowShader.for(this.gl, this.material, binding);
      return true;
    } catch (error) {
      console.error(`[${this.name}]`, error);
      return false;
    }
  }
}
