import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Mesh } from '../core/mesh';
import { Resources } from '../core/resources/resources';
import { RenderLayer } from '../enums';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { UnlitMaterial } from '../materials/unlit-material';
import { SpriteShader } from '../shaders/sprite-shader';
import { Texture, TextureFilterMode } from '../textures/texture';
import { SortingLayers } from './sorting-layers';
import { SpriteMesh } from './sprite-mesh';
import { SpriteSheet } from './sprite-sheet';
import { defineInspector } from '../core/inspector/inspector-spec';

/** The fields a sprite saves, besides its colour. */
const SPRITE_FIELDS = ['textureUri', 'pixelsPerUnit', 'columns', 'rows', 'frame', 'flipX', 'flipY', 'pixelArt', 'lit', 'castShadows2D', 'sortingLayer', 'orderInLayer'] as const;

/**
 * A picture in the XY plane, facing the camera of a 2D scene: an image or one
 * frame of a sprite sheet (a grid of frames), as big as its pixels divided by
 * `pixelsPerUnit`, drawn with transparency in its sorting layer and order.
 */
export class SpriteRendererBehaviour extends MeshRendererBehaviour {
  /** Its sorting layer says when it is drawn. */
  static readonly inspector = defineInspector<SpriteRendererBehaviour>({ namespace: 'renderer', fields: { sortOrder: { hidden: true } } });

  static override instanciate(gl: WebGL2RenderingContext): SpriteRendererBehaviour {
    return new SpriteRendererBehaviour(gl);
  }
  protected override _className = 'SpriteRendererBehaviour';

  /** The image (an asset url); empty draws a white square. */
  public textureUri = '';
  /** How many pixels of the image make one world unit. */
  public pixelsPerUnit = 100;
  /** The point of the sprite at the entity's position, 0..1 from its bottom left. */
  public pivot: [number, number] = [0.5, 0.5];
  /** The sprite sheet's grid: 1 × 1 is the whole image. */
  public columns = 1;
  public rows = 1;
  /** The frame shown, numbered left to right and top to bottom from 0. */
  public frame = 0;
  public flipX = false;
  public flipY = false;
  /** Sharp pixels (nearest filtering) instead of smooth ones: for pixel art. */
  public pixelArt = false;
  /** Lit by the scene's lights in the XY plane (SpriteShader); off, it shows its colours as they are. */
  public lit = false;
  /** Its opaque pixels block the light of 2D lights that cast shadows (see Shadows2DPass). */
  public castShadows2D = false;
  /** The sorting layer, by name (`SortingLayers`). */
  public sortingLayer: string = SortingLayers.DEFAULT;
  /** The order inside the layer: higher is drawn on top. */
  public orderInLayer = 0;

  private loadedUri: string | null = null;
  private meshKey = '';

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
    this.enableCullFace = false;
    this.writeToDephBuffer = false;
    this.castShadows = false;
    this.receiveShadows = false;
    this.inReflections = false;
    this.mesh = new Mesh();
    this.mesh.meshData = new SpriteMesh();
    this.shader = new SpriteShader(gl, new UnlitMaterial());
    this._serializationIgnoreKeys.push('loadedUri', 'meshKey');
  }

  /** The material the sprite is drawn with: its colour tints the image. */
  get material(): UnlitMaterial {
    return (this.shader as SpriteShader).material;
  }

  /** The texture shown, once loaded. */
  get texture(): Texture | null {
    return this.material?.mainTex ?? null;
  }

  /** How many frames the sprite sheet has. */
  get frameCount(): number {
    return SpriteSheet.frameCount(this.columns, this.rows);
  }

  /** The sprite's size in world units (one frame), or 1 × 1 until the image is loaded. */
  get size(): [number, number] {
    const tex = this.texture;
    if (!tex?.isImageLoaded || !tex.width) return [1, 1];
    const [w, h] = SpriteSheet.frameSize(tex.width, tex.height, this.columns, this.rows);
    const ppu = this.pixelsPerUnit > 0 ? this.pixelsPerUnit : 100;
    return [w / ppu, h / ppu];
  }

  override get drawOrder(): number {
    return SortingLayers.drawOrder(this.sortingLayer, this.orderInLayer);
  }

  override get serializesMesh(): boolean {
    return false;
  }

  override beforeRender(): void {
    super.beforeRender();
    this.sync();
  }

  override draw(): void {
    this.sync();
    super.draw();
  }

  /** Brings the texture, the quad and the frame up to date with the fields (done before each draw). */
  sync(): void {
    if (this.shader instanceof SpriteShader) this.shader.lit = this.lit;
    if (this.loadedUri !== this.textureUri) this.loadTexture();
    const tex = this.texture;
    if (tex?.isImageLoaded) this.applyFilter(tex);
    const [w, h] = this.size;
    const key = `${w}|${h}|${this.pivot[0]}|${this.pivot[1]}`;
    if (key !== this.meshKey) this.rebuildMesh(w, h, key);
    const uv = SpriteSheet.frameUv(this.columns, this.rows, this.frame, this.flipX, this.flipY, SpriteSheet.EDGE_INSET);
    this.material.uvScale.set(uv.scale[0], uv.scale[1]);
    this.material.uvOffset.set(uv.offset[0], uv.offset[1]);
  }

  private loadTexture(): void {
    const uri = this.textureUri;
    this.loadedUri = uri;
    if (!this._gl) return;
    if (!uri) {
      this.material.mainTex = undefined as unknown as Texture;
      return;
    }
    Resources.for(this._gl).getTexture(uri).then((tex) => {
      if (this.textureUri === uri) this.material.mainTex = tex;
    }).catch((error) => console.error(`SpriteRenderer: cannot load ${uri}`, error));
  }

  private applyFilter(tex: Texture): void {
    const mag = this.pixelArt ? TextureFilterMode.NEAREST : TextureFilterMode.LINEAR;
    const min = this.pixelArt ? TextureFilterMode.NEAREST : TextureFilterMode.LINEAR_MIPMAP_LINEAR;
    if (tex.magFilter === mag && tex.minFilter === min) return;
    tex.minFilter = min;
    tex.magFilter = mag;
    tex.setTextureParameters();
  }

  private rebuildMesh(width: number, height: number, key: string): void {
    this.meshKey = key;
    this.mesh.meshData = new SpriteMesh(width, height, this.pivot);
    if (!this._initialized || !this.shader?._shaderProgram) return;
    const old = this.shader.buffers;
    for (const name of ['position', 'normal', 'uv', 'tangent', 'bitangent', 'indices'] as const) {
      const buffer = old[name];
      if (buffer) this._gl.deleteBuffer(buffer);
    }
    this.shader.initBuffers(this._gl, this.mesh.meshData);
  }

  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    for (const key of SPRITE_FIELDS) json[key] = this[key];
    json['pivot'] = [...this.pivot];
    return json;
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    // Saved before the sprite shader: the same material, drawn by it.
    if (!(this.shader instanceof SpriteShader)) this.shader = new SpriteShader(this._gl, (this.shader?.material as UnlitMaterial) ?? new UnlitMaterial());
    const self = this as Record<string, unknown>;
    for (const key of SPRITE_FIELDS) if (jsonObject[key] !== undefined && jsonObject[key] !== null) self[key] = jsonObject[key];
    if (Array.isArray(jsonObject['pivot'])) this.pivot = [Number(jsonObject['pivot'][0]), Number(jsonObject['pivot'][1])];
    this.mesh = new Mesh();
    this.mesh.meshData = new SpriteMesh();
    this.meshKey = '';
    this.loadedUri = null;
  }
}
