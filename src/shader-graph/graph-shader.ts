import { ShaderSources } from '../shaders/shader-sources';
import type { ShadowShader } from '../shaders/shader';
import { LitShader } from '../shaders/lit-shader';
import { GraphMaterial } from './graph-material';
import { GraphSurface } from './graph-surface';
import type { ShaderVariant } from '../shaders/shader-variant';

/**
 * Draws a lit surface made by a shader graph: the graph fills the surface,
 * then it is lit as LitShader lights its materials (shadows, reflections, fog).
 * Renderers with the same graph and defines share one program.
 * @augments {LitShader}
 */
export class GraphShader extends LitShader {
  protected override _className = 'GraphShader';
  private readonly surface: GraphSurface;

  public static override instanciate(gl: WebGL2RenderingContext, material: GraphMaterial): GraphShader {
    return new GraphShader(gl, material);
  }

  constructor(override gl: WebGL2RenderingContext, override material: GraphMaterial) {
    super(gl, material);
    this.fragUri = ShaderSources.frag.graph_lit;
    this.shareProgram = true;
    this.surface = new GraphSurface(gl, material, 'GraphShader');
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

  /** A graph binds its own textures, not the lit maps. */
  protected override bindMaps(): void {}

  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.surface.binding?.apply(this, this.material);
  }
}
