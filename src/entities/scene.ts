import { ResourceHandle } from '../core/resources/resource-cache';
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import type { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Color, Colors, ObjectInstanciator, SceneFog } from '../core';
import { RenderPipeline } from '../core/render';
import { SceneIndex } from '../core/render/scene-index';
import { RenderQuality, TerrainQuality } from '../core/render/engine-quality';
import { EntityType } from '../enums/entity-type.enum';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { SceneEntityBehaviour } from '../interfaces/scene-behaviour';
import { ScenePhysicsSettings } from '../physics/scene-physics-settings';
import { CubemapTexture, Texture } from '../textures';
import { Camera } from './camera';
import { SceneEntity } from './entity';
import { Light } from './lights/light';

/**
 * Represents a scene in the 3D world, acting as a container for entities and managing the main game loop operations like update and draw.
 * @augments {SceneEntity}
 */
export class Scene extends SceneEntity {
  /** The longest step (s) a running scene takes in one frame: a longer frame is played slower. */
  static MAX_STEP = 0.1;

  protected override _className = 'Scene';

  /**
   * Gets the shadow map associated with the scene's render pipeline.
   * @returns {any} The shadow map object.
   */
  public get shadowmap() {
    return this._renderPipeline.shadowMap;
  }
  /**
   * Gets the render pipeline managing rendering operations for this scene.
   * @returns {RenderPipeline} The render pipeline instance.
   */
  public get renderPipeline() {
    return this._renderPipeline;
  }

  /**
   * The fog settings applied to the scene.
   * @type {SceneFog}
   */
  public sceneFog: SceneFog;

  /** Finds what each view sees without testing every entity. Off unless its `mode` is set. */
  public readonly spatialIndex = new SceneIndex();

  /** The gravity and steps of this scene, when it does not take the game's. Whoever makes its `PhysicsWorld` reads them. */
  public readonly physics = new ScenePhysicsSettings();

  protected _renderPipeline: RenderPipeline;

  /**
   * A flag indicating whether the scene's update loop is running.
   * @type {boolean}
   */
  public isRunning: boolean = false;
  /**
   * A flag indicating whether the scene is in edit mode (inside editor).
  * @type {boolean}
  */
  public inEditMode: boolean = false;
  /**
    The background color of the scene, in RGB format.
   * @type {vec3}
   */
  public clearColor: Color = Colors.aliceBlue;
  /**
    The tag for the scene entity.
   * @override
   * @type {string}
   */
  public override tag: string = 'Scene';
  /**
    A collection of behaviours specific to the scene.
   * @type {SceneEntityBehaviour[]}
   */
  public override behaviours: SceneEntityBehaviour[];
  /**
    The type of the entity, specifically set to SCENE.
   * @override
   * @type {number}
   */
  override entityType: number = EntityType.SCENE;
  /**
    An array of all entities within the scene.
   * @protected
   * @type {SceneEntity[]}
   */
  protected _objects: SceneEntity[];
  /**
    The WebGL2 rendering context.
   * @protected
   * @type {WebGL2RenderingContext}
   */
  protected gl!: WebGL2RenderingContext;
  /**
    The total elapsed time since the scene started.
   * @protected
   * @type {number}
   */
  protected ellapsedTime: number = 0;
  /**
    Gets the list of all entities in the scene.
   * @readonly
   * @type {SceneEntity[]}
   */
  public get objects(): SceneEntity[] {
    return this._objects;
  }
  /**
    Gets all light entities in the scene.
   * @readonly
   * @type {Light[]}
   */
  public get lights(): Light[] {
    return this._objects.filter((o) => o instanceof Light) as Light[];
  }

  /**
    Creates an instance of Scene.
   */
  constructor() {
    super('Scene');
    this._objects = [];
    this.behaviours = [];
    // Read by its own fromJson.
    this._serializationIgnoreKeys.push('physics');
    this.sceneFog = new SceneFog();
    this._renderPipeline = new RenderPipeline();
    this._renderPipeline.initialize(this);
  }

  /**
   * Sets a quality preset on the whole scene: the render pipeline's settings,
   * and the terrain part on every behaviour that takes it (terrains, grass,
   * trees: those with `applyTerrainQuality`). Saved with the scene.
   * @param {RenderQuality} quality - The quality preset to apply.
   * @returns {TerrainQuality} The resulting terrain quality settings.
   */
  public applyQuality(quality: RenderQuality): TerrainQuality {
    const terrain = this._renderPipeline.settings.applyQuality(quality);
    this.applyTerrainQuality(terrain);
    return terrain;
  }

  /** Sets the terrain part of a preset on every behaviour that takes it. */
  public applyTerrainQuality(terrain: TerrainQuality): void {
    for (const entity of this.objects) {
      for (const b of entity.behaviours) {
        const target = b as unknown as { applyTerrainQuality?: (q: TerrainQuality) => void };
        if (typeof target.applyTerrainQuality === 'function') target.applyTerrainQuality(terrain);
      }
    }
  }

  /**
    Initializes all entities within the scene.
   * @override
   * @returns {void}
   */
  public override initialize(): void {
    for (const object of this.objects) {
      object.initialize();
    }
    super.initialize();
  }

  /**
    Updates the state of the scene and all its active entities.
   * @override
   * @param {number} ellapsed - The elapsed time in seconds since the last update.
   * @returns {void}
   */
  public override update(ellapsed: number): void {
    if (this.destroyed) return;
    
    // Behaviours start before anything updates, the main camera included.
    if (this.isRunning) this.startBehaviours();
    const camera = Camera.mainCamera;
    // In the game, the scene's own camera updates with the other entities below: here it only gets its matrices.
    if (this.isRunning && camera && this.objects.includes(camera)) camera.refreshMatrices();
    else camera?.update(ellapsed);

    this.behaviours.forEach((behaviour) => behaviour.beforeUpdate(ellapsed));

    if (!this.isRunning && this.inEditMode && this.objects?.length) {
      // An entity set to update in the editor runs all its behaviours; the others only those
      // that preview in the editor (an animator playing in the editor).
      for (const entity of this.objects) {
        if (entity.updateInEditor) entity.update(ellapsed);
        else entity.updateInEditMode(ellapsed);
      }
      this.behaviours.forEach((behaviour) => behaviour.update(ellapsed));
    }

    if (!this.isRunning) return;

    // After a hiccup (a slow frame, a hidden tab) the game slows down instead of jumping.
    const step = Math.min(ellapsed, Scene.MAX_STEP);
    this.ellapsedTime += step;
    for (const object of this.objects.filter((e) => e.active)) {
      object.update(step);
    }
    this.behaviours.forEach((behaviour) => behaviour.afterUpdate());
  }

  /**
   * Starts the behaviours that are new to the game: every `onStart` first,
   * then every `onReady`, before this frame's updates. A behaviour added
   * later, or made active later, starts on its next frame.
   */
  private startBehaviours(): void {
    const fresh: EntityBehaviour[] = [];
    for (const entity of this.objects) {
      if (!entity.active) continue;
      for (const behaviour of entity.behaviours) {
        if (behaviour.active && behaviour.playPhase === 'idle') fresh.push(behaviour);
      }
    }
    for (const behaviour of fresh) behaviour.startPlay();
    for (const behaviour of fresh) if (behaviour.playPhase === 'started') behaviour.readyPlay();
  }

  /**
    Draws the scene, including clearing the buffer and rendering all visible entities.
   * @override
   * @returns {void}
   */
  public override draw(): void {
    if (this.destroyed || !this.gl || !Camera.mainCamera) return;

    this._renderPipeline.draw();
  }

  /**
   * The first behaviour of this class (or a class made from it) on any of the scene's entities.
   * @param type The behaviour's class.
   */
  public findBehaviour<T extends EntityBehaviour>(type: abstract new (...args: any[]) => T): T | undefined {
    for (const entity of this._objects) {
      const found = entity.getBehaviour(type);
      if (found) return found;
    }
    return undefined;
  }

  /**
   * Every behaviour of this class (or a class made from it) on the scene's entities, in their order.
   * @param type The behaviour's class.
   */
  public findBehaviours<T extends EntityBehaviour>(type: abstract new (...args: any[]) => T): T[] {
    return this._objects.flatMap((entity) => entity.getBehaviours(type));
  }

  /**
    Adds a new entity to the scene.
   * @param {SceneEntity} entity - The entity to add.
   * @returns {void}
   */
  public addEntity(entity: SceneEntity): void {
    if (this.destroyed) return;
    entity.scene = this;
    this._objects.push(entity);
    entity.initialize();
  }

  /**
    Removes an entity from the scene.
   * @param {SceneEntity} entity - The entity to remove.
   * @returns {void}
   */
  public removeEntity(entity: SceneEntity): void {
    if (this.destroyed) return;
    const index = this._objects.indexOf(entity);
    if (index !== -1) {
      this._objects.splice(index, 1);
      entity.destroy();
    }
  }

  /**
   * Takes an entity and everything under it out of the scene (the running
   * game's `onStop` runs for each), and off its parent.
   * @param entity The entity to remove, with its children.
   */
  public removeTree(entity: SceneEntity): void {
    for (const child of entity.descendants().reverse()) this.removeEntity(child);
    entity.transform.setParent(null);
    this.removeEntity(entity);
  }

  /** The WebGL context the scene draws with, once it has one. */
  public get glContext(): WebGL2RenderingContext | undefined {
    return this.gl;
  }

  /**
    Adds a new scene-specific behaviour.
   * @override
   * @param {SceneEntityBehaviour} behaviour - The behaviour to add.
   * @returns {void}
   */
  override addBehaviour(behaviour: SceneEntityBehaviour): void {
    behaviour.parent = this;
    this.behaviours.push(behaviour);
    behaviour.initialize();
  }

  /**
    Sets the WebGL2 rendering context for the scene and its rendering behaviours.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @returns {void}
   */
  public setGlRenderingContext(gl: WebGL2RenderingContext): void {
    this.gl = gl;
    this.behaviours.forEach((behaviour) => {
      if (behaviour['setGl']) behaviour['setGl'](gl);
    });
    this._renderPipeline.setGlRenderingContext(gl);
  }

  /**
    Destroys the scene and all entities and behaviours within it.
   * @override
   * @returns {void}
   */
  /** Resources this scene uses (textures, cubemaps), released on destroy. */
  private resourceHandles: ResourceHandle<unknown>[] = [];

  /** Keeps a resource alive while this scene exists. */
  public holdResource(handle: ResourceHandle<unknown>): void {
    this.resourceHandles.push(handle);
  }

  public override destroy(): void {
    for (const child of this.objects) {
      child.destroy();
    }
    this._objects = [];
    for (const handle of this.resourceHandles) handle.release();
    this.resourceHandles = [];
    this._renderPipeline.destroy();
    super.destroy();
  }

  /**
    Deserializes the scene's state from a JSON object.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   * @returns {void}
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);

    const before = this._renderPipeline;
    if (jsonObject['renderPipeline']) {
      const renderpipeline =
        ObjectInstanciator.instanciateObjectFromJsonData<RenderPipeline>(
          jsonObject['renderPipeline'].className,
        );
      this._renderPipeline = renderpipeline || new RenderPipeline();
      this._renderPipeline.fromJson(jsonObject['renderPipeline']);
    } else {
      this._renderPipeline = new RenderPipeline();
    }
    this._renderPipeline.initialize(this);
    // The context was given to the pipeline this one takes the place of.
    if (this.gl) {
      before.destroy();
      this._renderPipeline.setGlRenderingContext(this.gl);
    }

    this.sceneFog.fromJson(jsonObject);
    this.spatialIndex.fromJson(jsonObject['spatialIndex']);
    this.physics.fromJson(jsonObject['physics']);
    for (const entity of jsonObject['objects']) {
      this.addEntity(entity);
    }
  }

  /**
    Serializes the scene's state, including all entities and their mesh data, to a JSON object.
   * @override
   * @returns {JsonSerializedData} - The JSON object representation.
   */
  public override toJsonObject(): JsonSerializedData {
    const meshMaps: { [key: string]: any } = {};
    const textureMaps: { [key: string]: any } = {};

    const renderers = this.objects
      .filter((e) => e.getBehaviours(RendererBehaviour))
      .map((o) => o.getBehaviour(RendererBehaviour) as RendererBehaviour);
    Object.assign(textureMaps, Scene.textureMapsOf(renderers));

    for (const renderer of renderers) {
      if (!renderer || renderer.parent?.transient) continue;
      if (!renderer.serializesMesh) continue;
      if (renderer.mesh?.meshData) {
        meshMaps[renderer.mesh.meshData.uuid] =
          renderer.mesh.meshData.toJsonObject();
      } else {
        console.debug('No mesh for renderer', renderer);
      }
    }
    const physics = this.physics.toJson();
    return {
      ...this.getBaseJsonInfo(),
      renderPipeline: this._renderPipeline.toJsonObject(),
      sceneFog: this.sceneFog.toJsonObject(),
      // Only when there is one: other scenes are saved as they always were.
      ...(this.spatialIndex.enabled ? { spatialIndex: this.spatialIndex.toJson() } : {}),
      ...(physics ? { physics } : {}),
      objects: this.objects.filter((o) => !o.transient).map((o) => o.toJsonObject()),
      meshMaps,
      textureMaps,
    };
  }

  /**
    Retrieves an entity by its name.
   * @param {string} name - The name of the entity to find.
   * @returns {SceneEntity | undefined} - The found entity, or undefined.
   */
  public getEntitieByName(name: string): SceneEntity | undefined {
    return this.objects.find((o) => o.name === name);
  }

  /**
    Retrieves an entity by Classname.
   * @param {string} name - The name of the entity class to find.
   * @returns {SceneEntity | undefined} - The found entity, or undefined.
   */
  public getEntitieClassByName(className: string): SceneEntity | undefined {
    return this.objects.find((o) => o.className === className);
  }

  /**
    Retrieves all entity by its Classname.
   * @param {string} className - The name of the entity class to find.
   * @returns {SceneEntity[]} - The found entity, or undefined.
   */
  public getEntitiesClassByName(className: string): SceneEntity[] {
    return this.objects.filter((o) => o.className === className);
  }

  /**
    Retrieves an entity by its unique identifier.
   * @param {string} uuid - The UUID of the entity to find.
   * @returns {SceneEntity | undefined} - The found entity, or undefined.
   */
  public getEntitieByUuid(uuid: string): SceneEntity | undefined {
    return this.objects.find((o) => o.uuid === uuid);
  }

  /**
    Retrieves all entities with a specific tag.
   * @param {string} tag - The tag to filter by.
   * @returns {SceneEntity[]} - An array of entities with the given tag.
   */
  public getEntitiesByTag(tag: string): SceneEntity[] {
    return this.objects.filter((o) => o.tag === tag);
  }

  /**
    Retrieves entities of a specific type from the collection.
   * @template T
   * @param {new (...args: any[]) => T} constructor - The constructor function of the type to filter by.
   * @returns {T[]} - An array of entities of the specified type.
   */
  public getEntities<T extends SceneEntity>(
    constructor: new (...args: any[]) => T,
  ): T[] {
    return this._objects.filter((o): o is T => o instanceof constructor);
  }

  /**
   * The textures the renderers' materials use, keyed by URI, as a scene's or
   * prefab's `textureMaps` (loaded before the entities are built).
   * @param {(RendererBehaviour | undefined)[]} renderers - An array of renderer behaviours.
   * @returns {{ [key: string]: JsonSerializedData }} A map of texture data serialized for JSON storage.
   */
  static textureMapsOf(renderers: (RendererBehaviour | undefined)[]): { [key: string]: JsonSerializedData } {
    const textureMaps: { [key: string]: JsonSerializedData } = {};
    for (const renderer of renderers) {
      if (!renderer || renderer.parent?.transient || !renderer.serializesShader || !renderer.shader?.material) continue;
      for (const key of Object.keys(renderer.shader.material)) {
        const property = (renderer.shader.material as any)[key];
        if (property instanceof CubemapTexture) {
          textureMaps[property.textureUris?.join('|') || property.name] = property.toJsonObject();
        } else if (property instanceof Texture) {
          textureMaps[property.textureUri || property.name] = property.toJsonObject();
        }
      }
    }
    return textureMaps;
  }
}

