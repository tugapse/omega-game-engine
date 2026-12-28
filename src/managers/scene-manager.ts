import { EntityBehaviour } from '../behaviours';
import { JsonSerializable } from '../core';
import { EntityRefs } from '../core/entity-refs';
import { ResourceManager } from '../core/resources/resource-manager';
import { Resources } from '../core/resources/resources';
import { MeshData } from '../core/mesh';
import { ObjectInstanciator } from '../core/object-instanciator';
import { Transform } from '../core/transform';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { CubemapTexture, Texture } from '../textures';
import { SceneEntity } from '../entities/entity';
import { Scene } from '../entities/scene';

/**
  A static class responsible for managing the loading, instantiation, and serialization of scenes and their components.
 */
export class SceneManager {
  /**
    Loads a scene from a JSON data object.

   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {JsonSerializedData} jsonData - The JSON data representing the scene.
   * @param {Scene} [scene] - An optional existing Scene instance to load into.
   * @returns {Promise<Scene>} - The loaded or newly created Scene instance.
   */
  public static async loadScene(
    gl: WebGL2RenderingContext,
    jsonData: JsonSerializedData,
    scene?: Scene,
  ): Promise<Scene> {
    // No cache clear() here any more: it threw away every cached
    // resource (and leaked their GPU memory) on each load. Cached textures are
    // reused; the scene holds the ones it uses and releases them on destroy.
    scene = scene || new Scene();
    scene.setGlRenderingContext(gl);

    const { meshMaps, objects, textureMaps } = jsonData;
    const meshes: { [key: string]: MeshData } =
      SceneManager.instaciateSceneMeshes(meshMaps);
    await SceneManager.instaciateAndLoadSceneTextures(textureMaps, gl, scene);

    jsonData['objects'] = SceneManager.instaciateSceneObjects(
      scene,
      objects,
      meshes,
      gl,
    );
    scene.fromJson(jsonData);

    return scene;
  }

  /**
  Instantiates mesh data objects from the scene JSON data.
 * @private

 * @param {any} meshMaps - The raw mesh data from the JSON.
 * @returns {{ [key: string]: MeshData }} - A map of mesh UUIDs to MeshData instances.
 */
  /** @internal Also used by prefabs: loads the textures a textureMaps object lists and has the scene hold them. */
  static async instaciateAndLoadSceneTextures(
    texturesMaps: any,
    gl: WebGL2RenderingContext,
    scene: Scene,
  ): Promise<void> {
    const resources = Resources.for(gl);
    // All at once: one after the other they take as many trips to the server.
    await Promise.all((Object.values(texturesMaps ?? {}) as any[]).map(async (textureJsonData) => {
      if (textureJsonData.url) {
        scene.holdResource(await resources.textures.acquire(textureJsonData.url));
      } else if (textureJsonData.uris) {
        const keys = textureJsonData.uris;
        const key = ResourceManager.cubemapKey({
          right: keys[0],
          left: keys[1],
          up: keys[2],
          bottom: keys[3],
          front: keys[4],
          back: keys[5],
        });
        scene.holdResource(await resources.cubemaps.acquire(key));
      }
    }));
  }
  /**
    Instantiates mesh data objects from the scene JSON data.
   * @private

   * @param {any} meshMaps - The raw mesh data from the JSON.
   * @returns {{ [key: string]: MeshData }} - A map of mesh UUIDs to MeshData instances.
   */
  /** @internal Also used by prefabs. */
  static instaciateSceneMeshes(meshMaps: any): {
    [key: string]: MeshData;
  } {
    const meshes: { [key: string]: MeshData } = {};

    for (const data of Object.values(meshMaps) as any[]) {
      const mData = new MeshData([]);
      mData.fromJson(data);
      meshes[data['uuid']] = mData;
    }
    return meshes;
  }

  /**
    Instantiates and initializes all entities and their behaviours in the scene.
   * @private

   * @param {Scene} scene - The scene instance.
   * @param {any} objects - The raw entity data from the JSON.
   * @param {{ [key: string]: MeshData }} meshes - A map of instantiated meshes.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @returns {any[]} - An array of instantiated entity objects.
   */
  /** @internal Also used by prefabs: builds entities (behaviours, parent links) from entity JSON. */
  static instaciateSceneObjects(
    scene: Scene,
    objects: JsonSerializable[],
    meshes: { [key: string]: MeshData },
    gl: WebGL2RenderingContext,
  ): any[] {
    const instanciatedTransforms: { [key: string]: Transform } = {};

    objects.forEach((ob: JsonSerializable) => {
      this.instanciateEntity(ob, instanciatedTransforms);
      this.instanciateBehaviours(ob, scene, meshes, gl);
    });
    // Parents are linked once every transform exists (a child can come first).
    SceneManager.prepareTransforms(instanciatedTransforms, objects);
    SceneManager.resolveEntityRefs(scene, objects.map((e: any) => e.entity));

    return objects.map((e: any) => e.entity);
  }

  /**
   * Gives the behaviours' entity fields their entities: those just made first, then the
   * scene's (a prefab placed in a scene may point at it).
   */
  private static resolveEntityRefs(scene: Scene, entities: SceneEntity[]): void {
    const made = new Map(entities.map((e) => [e.uuid, e]));
    const missing = EntityRefs.resolve(entities.flatMap((e) => e.behaviours), (id) => made.get(id) ?? scene.getEntitieByUuid(id));
    if (missing.length) console.warn(`Entities not found for: ${missing.join(', ')}. The fields stay empty.`);
  }

  /**
    Links parent and child transforms based on their UUIDs.

   * @param {{ [key: string]: Transform }} transforms - A map of all instantiated transforms.
   * @param {any} entities - An array of raw entity data.
   * @returns {void}
   */
  static prepareTransforms(
    transforms: { [key: string]: Transform },
    entities: any,
  ): void {
    for (const ent of entities) {
      const parentUuid = ent.transform?.parent;
      const parent = parentUuid ? transforms[parentUuid] : undefined;
      if (parent && ent.entity.transform.parent !== parent) {
        ent.entity.transform.setParent(parent);
      }
    }
  }

  /**
    Creates a snapshot of the current scene state in a serializable format.

   * @param {Scene} scene - The scene to snapshot.
   * @returns {JsonSerializedData} - A JSON data object representing the scene.
   */
  public static creatSceneSnapshot(scene: Scene): JsonSerializedData {
    return scene.toJsonObject();
  }

  private static instanciateBehaviours(
    jsonObject: JsonSerializedData,
    scene: Scene,
    meshes: { [key: string]: MeshData },
    gl: WebGL2RenderingContext,
  ) {
    jsonObject['entity'].scene = scene;
    jsonObject['entity'].behaviours = [];

    if (!jsonObject['behaviours']) {
      jsonObject['behaviours'] = [];
      console.debug('No behaviours found in scene JSON data', jsonObject);
      // throw new Error('No behaviours found in scene JSON data',jsonObject)
    }

    jsonObject['behaviours'].forEach((behaviourJsonData: any) => {
      if (behaviourJsonData.mesh) {
        behaviourJsonData['meshData'] =
          meshes[behaviourJsonData.mesh.meshDataId];
      }
      const newBehaviour =
        ObjectInstanciator.instanciateObjectFromJsonData<EntityBehaviour>(
          behaviourJsonData.className || behaviourJsonData.type,
          [gl],
        );
      if (newBehaviour) {
        // newBehaviour.parent = jsonObject["entity"];
        newBehaviour.fromJson(behaviourJsonData);
        jsonObject['entity'].addBehaviour(newBehaviour);
      }
    });
  }

  private static instanciateEntity(
    jsonObject: JsonSerializedData,
    instanciatedTransforms: { [key: string]: Transform },
  ): void {
    const entity =
      ObjectInstanciator.instanciateObjectFromJsonData<SceneEntity>(
        jsonObject['className'],
      ) || new SceneEntity(jsonObject['name']);
    entity.fromJson(jsonObject);
    instanciatedTransforms[entity.transform.uuid] = entity.transform;
    jsonObject['entity'] = entity;
  }
}