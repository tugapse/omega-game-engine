import { vec3 } from 'gl-matrix';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Mesh } from '../core/mesh';
import { Resources } from '../core/resources/resources';
import { RenderLayer } from '../enums';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { UnlitMaterial } from '../materials/unlit-material';
import { ColliderBehaviour } from '../physics/collider-behaviour';
import { PhysicsWorld } from '../physics/physics-world';
import { SpriteShader } from '../shaders/sprite-shader';
import { Texture, TextureFilterMode } from '../textures/texture';
import { SortingLayers } from './sorting-layers';
import { TileGrid } from './tile-grid';
import { defineInspector } from '../core/inspector/inspector-spec';

const TILEMAP_FIELDS = ['tilesetUri', 'columns', 'rows', 'tileSize', 'pixelArt', 'lit', 'castShadows2D', 'solid', 'sortingLayer', 'orderInLayer'] as const;

/**
 * A grid of tiles from a tile set (an image cut into `columns` × `rows`
 * tiles), drawn as one mesh in the XY plane from the entity's position up and
 * to the right. With `solid`, its filled cells collide while the game runs.
 */
export class TilemapBehaviour extends MeshRendererBehaviour {
  /** Its sorting layer says when it is drawn. */
  static readonly inspector = defineInspector<TilemapBehaviour>({ namespace: 'renderer', fields: { sortOrder: { hidden: true } } });

  static override instanciate(gl: WebGL2RenderingContext): TilemapBehaviour {
    return new TilemapBehaviour(gl);
  }
  protected override _className = 'TilemapBehaviour';

  /** The tile set image (an asset url). */
  public tilesetUri = '';
  public columns = 8;
  public rows = 8;
  /** The size of one tile in world units. */
  public tileSize = 1;
  public pixelArt = true;
  /** Lit by the scene's lights in the XY plane (SpriteShader); off, it shows its colours as they are. */
  public lit = false;
  /** Its opaque pixels block the light of 2D lights that cast shadows (see Shadows2DPass). */
  public castShadows2D = false;
  /** Its tiles collide (as few boxes as cover them) while the game runs. */
  public solid = true;
  public sortingLayer: string = SortingLayers.DEFAULT;
  public orderInLayer = 0;
  /** The cells. Change them with `setTile` (or call `refresh` after changing it directly). */
  public grid = new TileGrid();

  private loadedUri: string | null = null;
  private builtKey = '';
  private version = 0;
  private colliders: ColliderBehaviour[] = [];

  constructor(gl: WebGL2RenderingContext) {
    super(gl);
    this.renderLayer = RenderLayer.TRANSPARENT;
    this.enableCullFace = false;
    this.writeToDephBuffer = false;
    this.castShadows = false;
    this.receiveShadows = false;
    this.inReflections = false;
    this.mesh = new Mesh();
    this.mesh.meshData = this.grid.mesh(this.tileSize, this.columns, this.rows);
    this.shader = new SpriteShader(gl, new UnlitMaterial());
    this._serializationIgnoreKeys.push('loadedUri', 'builtKey', 'version', 'colliders', 'grid');
  }

  get material(): UnlitMaterial {
    return (this.shader as SpriteShader).material;
  }

  get texture(): Texture | null {
    return this.material?.mainTex ?? null;
  }

  override get drawOrder(): number {
    return SortingLayers.drawOrder(this.sortingLayer, this.orderInLayer);
  }

  override get serializesMesh(): boolean {
    return false;
  }

  /** Puts a tile (a frame of the tile set) in a cell, or clears it with -1. */
  setTile(x: number, y: number, tile: number): boolean {
    const changed = this.grid.set(x, y, tile);
    if (changed) this.version++;
    return changed;
  }

  getTile(x: number, y: number): number {
    return this.grid.get(x, y);
  }

  /** Rebuilds the mesh after the grid was changed directly. */
  refresh(): void {
    this.version++;
  }

  /** The cell under a point in the entity's local space, or null when outside the grid. */
  cellAt(localX: number, localY: number): [number, number] | null {
    const x = Math.floor(localX / this.tileSize), y = Math.floor(localY / this.tileSize);
    return this.grid.inside(x, y) ? [x, y] : null;
  }

  // Called before the frame drops empty renderers: an empty grid builds its mesh here.
  override prepareView(planes: Float32Array, eye: vec3): void {
    super.prepareView(planes, eye);
    this.sync();
  }

  override beforeRender(): void {
    super.beforeRender();
    this.sync();
  }

  override draw(): void {
    this.sync();
    super.draw();
  }

  override update(elapsed: number): void {
    super.update(elapsed);
    // The world may still be loading its backend: wait for it, or the colliders would never join.
    if (this.solid && !this.colliders.length && PhysicsWorld.main && this.grid.tiles.some((t) => t >= 0)) this.buildColliders();
  }

  override destroy(): void {
    this.dropColliders();
    super.destroy();
  }

  /** Brings the texture and the mesh up to date. */
  sync(): void {
    if (this.shader instanceof SpriteShader) this.shader.lit = this.lit;
    if (this.loadedUri !== this.tilesetUri) this.loadTexture();
    const tex = this.texture;
    if (tex?.isImageLoaded) this.applyFilter(tex);
    const key = `${this.version}|${this.tileSize}|${this.columns}|${this.rows}|${this.grid.width}|${this.grid.height}`;
    if (key !== this.builtKey) this.rebuildMesh(key);
  }

  private loadTexture(): void {
    const uri = this.tilesetUri;
    this.loadedUri = uri;
    if (!this._gl || !uri) return;
    Resources.for(this._gl).getTexture(uri).then((tex) => {
      if (this.tilesetUri === uri) this.material.mainTex = tex;
    }).catch((error) => console.error(`Tilemap: cannot load ${uri}`, error));
  }

  private applyFilter(tex: Texture): void {
    const mag = this.pixelArt ? TextureFilterMode.NEAREST : TextureFilterMode.LINEAR;
    const min = this.pixelArt ? TextureFilterMode.NEAREST : TextureFilterMode.LINEAR_MIPMAP_LINEAR;
    if (tex.magFilter === mag && tex.minFilter === min) return;
    tex.minFilter = min;
    tex.magFilter = mag;
    tex.setTextureParameters();
  }

  private rebuildMesh(key: string): void {
    this.builtKey = key;
    this.mesh.meshData = this.grid.mesh(this.tileSize, this.columns, this.rows);
    if (!this._initialized || !this.shader?._shaderProgram) return;
    const old = this.shader.buffers;
    for (const name of ['position', 'normal', 'uv', 'tangent', 'bitangent', 'indices'] as const) {
      const buffer = old[name];
      if (buffer) this._gl.deleteBuffer(buffer);
    }
    this.shader.initBuffers(this._gl, this.mesh.meshData);
  }

  override get isEmpty(): boolean {
    return !this.mesh?.meshData?.indices?.length;
  }

  /** Colliders of the running game only: they are not behaviours of the entity, so they are never saved. */
  private buildColliders(): void {
    const s = this.tileSize;
    for (const r of this.grid.solidRects()) {
      const collider = new ColliderBehaviour({ type: 'box', halfExtents: [r.width * s / 2, r.height * s / 2, s / 2] });
      collider.offset = [(r.x + r.width / 2) * s, (r.y + r.height / 2) * s, 0];
      collider.parent = this.parent;
      collider.initialize();
      this.colliders.push(collider);
    }
  }

  private dropColliders(): void {
    for (const c of this.colliders) c.destroy();
    this.colliders = [];
  }

  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    for (const key of TILEMAP_FIELDS) json[key] = this[key];
    json['grid'] = { width: this.grid.width, height: this.grid.height, tiles: [...this.grid.tiles] };
    return json;
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    // Saved before the sprite shader: the same material, drawn by it.
    if (!(this.shader instanceof SpriteShader)) this.shader = new SpriteShader(this._gl, (this.shader?.material as UnlitMaterial) ?? new UnlitMaterial());
    const self = this as Record<string, unknown>;
    for (const key of TILEMAP_FIELDS) if (jsonObject[key] !== undefined && jsonObject[key] !== null) self[key] = jsonObject[key];
    const g = jsonObject['grid'];
    if (g && typeof g === 'object') this.grid = new TileGrid(Number(g.width) || 16, Number(g.height) || 16, Array.isArray(g.tiles) ? g.tiles.map(Number) : undefined);
    this.mesh = new Mesh();
    this.mesh.meshData = this.grid.mesh(this.tileSize, this.columns, this.rows);
    this.builtKey = '';
    this.loadedUri = null;
  }
}
