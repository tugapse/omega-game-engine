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
import { Point2, ShapePath } from './shape-path';
import { SortingLayers } from './sorting-layers';
import { SpriteShapeMesh } from './sprite-shape-mesh';
import { defineInspector } from '../core/inspector/inspector-spec';

/** The fields a sprite shape saves, besides its colour and points. */
const SHAPE_FIELDS = ['fillUri', 'edgeUri', 'closed', 'fill', 'smooth', 'smoothSteps', 'fillScale', 'edgeWidth',
  'pixelArt', 'lit', 'castShadows2D', 'solid', 'sortingLayer', 'orderInLayer'] as const;

/**
 * A shape drawn through points in the XY plane: closed, its inside is filled
 * with a repeating image; with an edge image, a strip of it follows the
 * outline (grass on a hill, a road on a slope). With `solid`, it collides
 * while the game runs: its inside, or a strip along an open line.
 */
export class SpriteShapeBehaviour extends MeshRendererBehaviour {
  /** Its sorting layer says when it is drawn. */
  static readonly inspector = defineInspector<SpriteShapeBehaviour>({ namespace: 'renderer', fields: { sortOrder: { hidden: true } } });

  static override instanciate(gl: WebGL2RenderingContext): SpriteShapeBehaviour {
    return new SpriteShapeBehaviour(gl);
  }
  protected override _className = 'SpriteShapeBehaviour';

  /** The points, in the entity's space, in order. Call `refresh` after changing them in place. */
  public points: Point2[] = [[-2, -1], [2, -1], [2, 1], [-2, 1]];
  /** The last point joins the first. */
  public closed = true;
  /** Fill the inside of a closed shape. */
  public fill = true;
  /** A curve through the points instead of straight lines. */
  public smooth = false;
  /** Segments of the curve between two points. */
  public smoothSteps = 8;
  /** The image repeated inside (an asset url); empty fills with the colour. */
  public fillUri = '';
  /** World units one repeat of the fill image covers. */
  public fillScale = 2;
  /** The image along the outline (an asset url); empty draws no edge. */
  public edgeUri = '';
  /** The edge strip's width in world units. */
  public edgeWidth = 0.5;
  public pixelArt = false;
  /** Lit by the scene's lights in the XY plane. */
  public lit = false;
  /** Its shape block the light of 2D lights that cast shadows (see Shadows2DPass). */
  public castShadows2D = false;
  /** It collides while the game runs. */
  public solid = true;
  public sortingLayer: string = SortingLayers.DEFAULT;
  public orderInLayer = 0;

  private loadedFill: string | null = null;
  private loadedEdge: string | null = null;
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
    this.mesh.meshData = this.buildMesh();
    this.shader = new SpriteShader(gl, new UnlitMaterial());
    this._serializationIgnoreKeys.push('loadedFill', 'loadedEdge', 'builtKey', 'version', 'colliders', 'points');
  }

  get material(): UnlitMaterial {
    return (this.shader as SpriteShader).material;
  }

  get spriteShader(): SpriteShader {
    return this.shader as SpriteShader;
  }

  /** The outline as drawn: the points, or the curve through them. */
  get outline(): Point2[] {
    return ShapePath.outline(this.points, this.closed, this.smooth, Math.max(1, Math.round(this.smoothSteps)));
  }

  override get drawOrder(): number {
    return SortingLayers.drawOrder(this.sortingLayer, this.orderInLayer);
  }

  override get serializesMesh(): boolean {
    return false;
  }

  override get isEmpty(): boolean {
    return !this.mesh?.meshData?.indices?.length;
  }

  /** Rebuilds the mesh after the points were changed in place. */
  refresh(): void {
    this.version++;
  }

  // Called before the frame drops empty renderers: a shape with no mesh yet builds it here.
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
    // The world may still be loading its backend: wait for it, or the collider would never join.
    if (this.solid && !this.colliders.length && PhysicsWorld.main && this.points.length >= 2) this.buildColliders();
  }

  override destroy(): void {
    this.dropColliders();
    super.destroy();
  }

  /** Brings the textures, the shader's switches and the mesh up to date. */
  sync(): void {
    const shader = this.spriteShader;
    if (shader instanceof SpriteShader) shader.lit = this.lit;
    if (this.loadedFill !== this.fillUri) this.loadFill();
    if (this.loadedEdge !== this.edgeUri) this.loadEdge();
    const fill = this.material?.mainTex, edge = shader?.edgeTex;
    if (fill?.isImageLoaded) this.applyFilter(fill);
    if (edge?.isImageLoaded) this.applyFilter(edge);
    const key = [this.version, JSON.stringify(this.points), this.closed, this.fill, this.smooth, this.smoothSteps,
      this.fillScale, this.edgeUri ? this.edgeWidth : 0, this.edgeLength].join('|');
    if (key !== this.builtKey) this.rebuildMesh(key);
  }

  /** World units one repeat of the edge image covers along the outline: its width keeps the image's proportions. */
  private get edgeLength(): number {
    const edge = this.spriteShader?.edgeTex;
    const aspect = edge?.isImageLoaded && edge.height > 0 ? edge.width / edge.height : 1;
    return this.edgeWidth * aspect;
  }

  private buildMesh() {
    return SpriteShapeMesh.build(this.outline, {
      closed: this.closed, fill: this.fill, fillScale: this.fillScale,
      edgeWidth: this.edgeUri ? this.edgeWidth : 0, edgeLength: this.edgeLength,
    });
  }

  private loadFill(): void {
    const uri = this.fillUri;
    this.loadedFill = uri;
    if (!this._gl) return;
    if (!uri) {
      (this.material as { mainTex: Texture | undefined }).mainTex = undefined;
      return;
    }
    Resources.for(this._gl).getTexture(uri).then((tex) => {
      if (this.fillUri === uri) this.material.mainTex = tex;
    }).catch((error) => console.error(`SpriteShape: cannot load ${uri}`, error));
  }

  private loadEdge(): void {
    const uri = this.edgeUri;
    this.loadedEdge = uri;
    if (!this._gl) return;
    if (!uri) {
      this.spriteShader.edgeTex = null;
      return;
    }
    Resources.for(this._gl).getTexture(uri).then((tex) => {
      if (this.edgeUri === uri) this.spriteShader.edgeTex = tex;
    }).catch((error) => console.error(`SpriteShape: cannot load ${uri}`, error));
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
    this.mesh.meshData = this.buildMesh();
    if (!this._initialized || !this.shader?._shaderProgram) return;
    const old = this.shader.buffers;
    for (const name of ['position', 'normal', 'uv', 'tangent', 'bitangent', 'indices'] as const) {
      const buffer = old[name];
      if (buffer) this._gl.deleteBuffer(buffer);
    }
    if (this.mesh.meshData.indices.length) this.shader.initBuffers(this._gl, this.mesh.meshData);
  }

  /** Colliders of the running game only: they are not behaviours of the entity, so they are never saved. */
  private buildColliders(): void {
    const { vertices, indices } = SpriteShapeMesh.collider(this.outline, this.closed && this.fill, this.edgeUri ? this.edgeWidth : 0);
    if (!indices.length) return;
    const collider = new ColliderBehaviour({ type: 'trimesh', vertices, indices });
    collider.parent = this.parent;
    collider.initialize();
    this.colliders.push(collider);
  }

  private dropColliders(): void {
    for (const c of this.colliders) c.destroy();
    this.colliders = [];
  }

  override toJsonObject(): JsonSerializedData {
    const json = super.toJsonObject();
    for (const key of SHAPE_FIELDS) json[key] = this[key];
    json['points'] = this.points.map((p) => [p[0], p[1]]);
    return json;
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    if (!(this.shader instanceof SpriteShader)) this.shader = new SpriteShader(this._gl, (this.shader?.material as UnlitMaterial) ?? new UnlitMaterial());
    const self = this as Record<string, unknown>;
    for (const key of SHAPE_FIELDS) if (jsonObject[key] !== undefined && jsonObject[key] !== null) self[key] = jsonObject[key];
    const points = jsonObject['points'];
    if (Array.isArray(points)) this.points = points.filter(Array.isArray).map((p: unknown[]) => [Number(p[0]) || 0, Number(p[1]) || 0]);
    this.mesh = new Mesh();
    this.mesh.meshData = this.buildMesh();
    this.builtKey = '';
    this.loadedFill = this.loadedEdge = null;
  }
}
