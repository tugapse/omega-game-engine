import { BuiltinTextures } from '../core/resources/builtin-textures';
import { Resources } from '../core/resources/resources';
import { FallbackTexture, FallbackTextures } from '../core/render/fallback-textures';
import { Shader } from '../shaders/shader';
import { Texture } from '../textures/texture';
import { CompiledShaderGraph, GraphGlobal, GraphProperty } from './compiled-shader-graph';
import { ShaderGlobals } from './shader-globals';
import { GraphMaterial } from './graph-material';
import { graphTextureUnits } from './graph-source';
import { SCENE_COPY_UNITS } from '../core/render/scene-copy';
import { EngineQuality } from '../core/render/engine-quality';

/** The clock graphs read (`GraphInput.time`): seconds, wrapping every hour so floats keep their precision. */
export function graphTime(): number {
  return (performance.now() / 1000) % 3600;
}

/** A global's value as its uniform takes it: the game's, sized to its type, or the graph's default. */
export function globalValue(global: GraphGlobal): number[] {
  const set = ShaderGlobals.get(global.name);
  if (!set) return global.default;
  return global.default.map((d, i) => set[i] ?? (i === 3 ? 1 : 0));
}

/**
 * Sends a graph material's properties to its shader for a draw: the numbers,
 * and each texture on its unit. Shared by the lit and unlit graph shaders.
 */
export class GraphBinding {
  private readonly units: Map<string, number>;
  /** The graph's default textures, loaded once (not stored in the material, so not saved). */
  private readonly defaults = new Map<string, Texture | null>();

  constructor(private readonly gl: WebGL2RenderingContext, public readonly graph: CompiledShaderGraph) {
    this.units = graphTextureUnits(graph.properties);
  }

  /**
   * Sends every property of the graph for this draw.
   * @param shader The graph shader, its program in use.
   * @param material The material drawn.
   */
  public apply(shader: Shader, material: GraphMaterial): void {
    shader.setFloat('u_time', graphTime());
    for (const input of this.graph.inputs ?? []) {
      if (input === 'color') shader.setFloat('u_vertexColors', shader.buffers.color ? 1 : 0);
      if (input === 'uv2') shader.setFloat('u_vertexUv2', shader.buffers.uv2 ? 1 : 0);
    }
    if (this.graph.readsScene) {
      shader.setInt('u_sceneColor', SCENE_COPY_UNITS.color);
      shader.setInt('u_sceneDepth', SCENE_COPY_UNITS.depth);
      // The scene reflection node: its ray goes through the small depth, as the quality allows.
      shader.setInt('u_smallDepth', SCENE_COPY_UNITS.smallDepth);
      shader.setInt('u_mirrorSteps', EngineQuality.mirrorSteps);
    }
    for (const property of this.graph.properties) {
      if (property.type === 'texture') this.bindTexture(shader, material, property);
      else this.sendNumbers(shader, property, material.numbersOf(property));
    }
    for (const global of this.graph.globals ?? []) this.sendNumbers(shader, global, globalValue(global));
    this.gl.activeTexture(this.gl.TEXTURE0);
  }

  /** The numbers its next draw would send, as text: it changes when they do. */
  public valuesKey(material: GraphMaterial): string {
    const properties = this.graph.properties.map((p) => (p.type === 'texture' ? material.textures[p.name]?.uuid ?? '' : material.numbersOf(p).join()));
    return [...properties, ...(this.graph.globals ?? []).map((g) => globalValue(g).join())].join(';');
  }

  private sendNumbers(shader: Shader, property: Pick<GraphProperty, 'uniform' | 'type'>, n: number[]): void {
    switch (property.type) {
      case 'float': shader.setFloat(property.uniform, n[0]!); break;
      case 'vec2': shader.setVec2(property.uniform, n as unknown as Float32Array); break;
      case 'vec3': shader.setVec3(property.uniform, n as unknown as Float32Array); break;
      default: shader.setVec4(property.uniform, n as unknown as Float32Array);
    }
  }

  private bindTexture(shader: Shader, material: GraphMaterial, property: GraphProperty): void {
    const unit = this.units.get(property.uniform)!;
    const location = shader.programState.uniform(property.uniform);
    if (location === null) return;
    const texture = this.ready(material.textures[property.name]) ?? this.ready(this.defaultOf(property));
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    if (texture?.glTexture) this.gl.bindTexture(this.gl.TEXTURE_2D, texture.glTexture);
    else if (texture) texture.bind();
    else this.gl.bindTexture(this.gl.TEXTURE_2D, FallbackTextures.get(this.gl, fallbackOf(property)));
    shader.setInt(property.uniform, unit);
  }

  /** The texture when it can be drawn; otherwise null, and it starts to load. */
  private ready(texture: Texture | null | undefined): Texture | null {
    if (!texture) return null;
    if (texture.isImageLoaded) return texture;
    texture.setGL(this.gl);
    void texture.load();
    return null;
  }

  private defaultOf(property: GraphProperty): Texture | null {
    const uri = property.default as string;
    if (!uri) return null;
    if (!this.defaults.has(property.uniform)) {
      this.defaults.set(property.uniform, null);
      void Promise.resolve(Resources.for(this.gl).getTexture(uri)).then(
        (texture) => this.defaults.set(property.uniform, texture),
        () => undefined,
      );
    }
    return this.defaults.get(property.uniform) ?? null;
  }
}

/** What a texture property shows while its texture loads. */
function fallbackOf(property: GraphProperty): FallbackTexture {
  if (property.default === BuiltinTextures.normal) return 'normal';
  if (property.default === BuiltinTextures.black) return 'black';
  return 'white';
}
