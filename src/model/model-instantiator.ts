import { mat4, quat, vec3 } from 'gl-matrix';
import { Animator } from '../animation/animator';
import { ColliderBehaviour } from '../physics/collider-behaviour';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { SkinnedMeshRendererBehaviour } from '../behaviours/renderer/skinned-mesh-renderer-behaviour';
import { Color } from '../core/color';
import { Mesh } from '../core/mesh';
import { BuiltinTextures } from '../core/resources/builtin-textures';
import { Resources } from '../core/resources/resources';
import { ModelData, ModelImage, ModelMaterial } from '../core/model/model-data';
import { SceneEntity } from '../entities/entity';
import type { Scene } from '../entities/scene';
import { Texture } from '../textures/texture';
import { AlphaCutout } from '../textures/alpha-cutout';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { ModelPartUri } from '../core/model/model-part-uri';

/**
 * @interface InstantiateModelOptions
 * @description Options governing how a model file is instantiated into a scene.
 */
export interface InstantiateModelOptions {
  /** Name of the root entity. Default: "Model". */
  name?: string;
  /** Add the entities to this scene (otherwise only return them). */
  scene?: Scene;
  /**
   * The texture URI of an image that is a separate file (COLLADA), from its
   * path relative to the model (e.g. "textures/body.png"). Return undefined
   * when it can't be found: the material then has no such texture.
   * @param path The relative path to the texture.
   * @param image The model image data associated with the texture.
   * @returns The resolved texture URI or undefined.
   */
  resolveImage?: (path: string, image: ModelImage) => string | undefined;
  /** Multiplies the model's own unit scale (1 = as the file says, in metres). */
  scale?: number;
  /**
   * A collider on the root that fits the model (in its bind pose): a box
   * around it, or the convex hull of its vertices. Default: none.
   * @type {ModelColliderKind}
   */
  collider?: ModelColliderKind;
}

/**
 * @type {ModelColliderKind}
 * @description Defines the type of collider to attach to the model root.
 */
export type ModelColliderKind = 'none' | 'box' | 'convexHull';

/**
 * @interface InstantiatedModel
 * @description Contains all necessary components after a model has been successfully instantiated.
 */
export interface InstantiatedModel {
  /** The root entity of the instantiated model hierarchy. */
  root: SceneEntity;
  /** Every entity created, root first, in parent order. */
  entities: SceneEntity[];
  /** Paths of separate texture files (COLLADA) that resolveImage could not find. */
  missingTextures: string[];
  /** Total number of meshes loaded from the model data. */
  meshCount: number;
  /** Total number of materials loaded from the model data. */
  materialCount: number;
  /** Total number of animation clips loaded from the model data. */
  clipCount: number;
}

/** Most points a convex hull collider is built from (the vertices are sampled down to this). */
const MAX_HULL_POINTS = 1024;

/** Puts a model in a scene. */
export class ModelInstantiator {
  /**
   * Places a model file in a scene as a tree of entities, like dropping it in
   * the editor: a root entity (scaled to metres, with an Animator when the file
   * has animations), one entity per node, and renderers on the mesh nodes.
   *
   * Bones are ordinary entities. The scene stores only the tree and the
   * references (`meshUri`, `boneIds`, `clipUris`), never the vertices: static
   * and skinned meshes alike are read from the model file.
   *
   * @param gl The WebGL2 rendering context.
   * @param modelUri The URI pointing to the model file.
   * @param options Configuration options for instantiation.
   * @returns A promise that resolves to the InstantiatedModel structure.
   */
  static async instantiate(
    gl: WebGL2RenderingContext,
    modelUri: string,
    options: InstantiateModelOptions = {},
  ): Promise<InstantiatedModel> {
    const resources = Resources.for(gl);
    const model: ModelData = await resources.getModel(modelUri);
    const missingTextures: string[] = [];

    const root = SceneEntity.instanciate(options.name ?? 'Model');
    const scale = model.unitScale * (options.scale ?? 1);
    root.transform.setLocalScale(scale, scale, scale);

    const nodes = model.nodes.map((node) => {
      const entity = SceneEntity.instanciate(node.name);
      const t = entity.transform;
      t.setLocalPosition(node.translation[0], node.translation[1], node.translation[2]);
      t.setLocalRotationQuat(node.rotation);
      t.setLocalScale(node.scale[0], node.scale[1], node.scale[2]);
      return entity;
    });
    model.nodes.forEach((node, i) => {
      nodes[i].transform.setParent(node.parent >= 0 ? nodes[node.parent].transform : root.transform);
    });

    const materials = await Promise.all(model.materials.map((m) => ModelInstantiator.createMaterial(gl, modelUri, model, m, options.resolveImage, missingTextures)));

    for (const [i, node] of model.nodes.entries()) {
      if (node.mesh === undefined) continue;
      const material = node.material !== undefined ? materials[node.material] : await ModelInstantiator.createMaterial(gl, modelUri, model, undefined, undefined, missingTextures);
      let renderer: MeshRendererBehaviour;
      if (node.skin !== undefined) {
        const skinned = new SkinnedMeshRendererBehaviour(gl);
        skinned.meshUri = ModelPartUri.of(modelUri, 'mesh', node.mesh);
        skinned.skinUri = ModelPartUri.of(modelUri, 'skin', node.skin);
        skinned.boneIds = model.skins[node.skin].joints.map((j) => nodes[j].uuid);
        renderer = skinned;
      } else {
        renderer = new MeshRendererBehaviour(gl);
        renderer.mesh = new Mesh();
        renderer.mesh.meshData = model.meshes[node.mesh];
        // Saved as a reference to the model file, not as vertices.
        renderer.meshUri = ModelPartUri.of(modelUri, 'mesh', node.mesh);
      }
      renderer.shader = new LitShader(gl, material);
      if (node.material !== undefined && model.materials[node.material]?.doubleSided) {
        renderer.enableCullFace = false;
      }
      nodes[i].addBehaviour(renderer);
    }

    if (model.clips.length) {
      const animator = new Animator();
      animator.clipUris = model.clips.map((_, i) => ModelPartUri.of(modelUri, 'anim', i));
      root.addBehaviour(animator);
    }

    if (options.collider && options.collider !== 'none') {
      const collider = ModelInstantiator.fitCollider(model, options.collider);
      if (collider) root.addBehaviour(collider);
    }

    const entities = [root, ...nodes];
    if (options.scene) for (const e of entities) options.scene.addEntity(e);
    return {
      root,
      entities,
      missingTextures: [...new Set(missingTextures)],
      meshCount: model.meshes.length,
      materialCount: model.materials.length,
      clipCount: model.clips.length,
    };
  }

  /**
   * @description Calculates a bounding box or convex hull collider around the model in its root's local units.
   * @param model The ModelData containing the geometry.
   * @param kind The desired type of collider ('box' or 'convexHull').
   * @returns A ColliderBehaviour instance if a collider can be created, otherwise null.
   */
  static fitCollider(model: ModelData, kind: Exclude<ModelColliderKind, 'none'>): ColliderBehaviour | null {
    const total = model.nodes.reduce((n, node) => n + (node.mesh !== undefined ? model.meshes[node.mesh]?.vertices.length ?? 0 : 0), 0);
    if (!total) return null;
    if (kind === 'convexHull') {
      const points = ModelInstantiator.points(model, Math.max(1, Math.ceil(total / MAX_HULL_POINTS)));
      return new ColliderBehaviour({ type: 'convexHull', points: points.flatMap((p) => [p[0], p[1], p[2]]) });
    }
    const points = ModelInstantiator.points(model);
    const min = vec3.fromValues(Infinity, Infinity, Infinity);
    const max = vec3.fromValues(-Infinity, -Infinity, -Infinity);
    for (const p of points) {
      vec3.min(min, min, p);
      vec3.max(max, max, p);
    }
    const half: [number, number, number] = [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2];
    const collider = new ColliderBehaviour({ type: 'box', halfExtents: half });
    collider.offset = [(max[0] + min[0]) / 2, (max[1] + min[1]) / 2, (max[2] + min[2]) / 2];
    return collider;
  }

  /**
   * @function nodeMatrices
   * @description Calculates the transformation matrix for every node in the model hierarchy relative to the root.
   * @param model The ModelData containing the node structure.
   * @returns An array of mat4 representing the world matrix for each node.
   */
  private static nodeMatrices(model: ModelData): mat4[] {
    const out: (mat4 | undefined)[] = [];
    const matrixOf = (i: number): mat4 => {
      const cached = out[i];
      if (cached) return cached;
      const node = model.nodes[i];
      const local = mat4.fromRotationTranslationScale(
        mat4.create(),
        quat.fromValues(node.rotation[0], node.rotation[1], node.rotation[2], node.rotation[3]),
        vec3.fromValues(node.translation[0], node.translation[1], node.translation[2]),
        vec3.fromValues(node.scale[0], node.scale[1], node.scale[2]),
      );
      const world = node.parent >= 0 ? mat4.multiply(mat4.create(), matrixOf(node.parent), local) : local;
      out[i] = world;
      return world;
    };
    return model.nodes.map((_, i) => matrixOf(i));
  }

  /**
   * @function modelPoints
   * @description Extracts sampled vertices from all meshes, transformed into the root's space (bind pose).
   * @param model The ModelData containing the mesh and node structure.
   * @param step The sampling step size for vertices. Defaults to 1.
   * @returns An array of vec3 representing the transformed points.
   */
  private static points(model: ModelData, step = 1): vec3[] {
    const matrices = ModelInstantiator.nodeMatrices(model);
    const points: vec3[] = [];
    model.nodes.forEach((node, i) => {
      if (node.mesh === undefined) return;
      const vertices = model.meshes[node.mesh]?.vertices ?? [];
      for (let v = 0; v < vertices.length; v += step) {
        const p = vertices[v];
        points.push(vec3.transformMat4(vec3.create(), vec3.fromValues(p[0], p[1], p[2]), matrices[i]));
      }
    });
    return points;
  }

  /**
   * @async
   * @function createMaterial
   * @description Creates a LitMaterial instance by loading textures based on the model data and options.
   * @param gl The WebGL2 rendering context.
   * @param modelUri The URI of the model file.
   * @param model The ModelData object.
   * @param source Optional ModelMaterial data from the model file.
   * @param resolveImage Optional function to resolve external texture paths.
   * @param missing Array to accumulate paths of missing textures.
   * @returns A promise that resolves to the configured LitMaterial.
   */
  private static async createMaterial(
    gl: WebGL2RenderingContext,
    modelUri: string,
    model: ModelData,
    source?: ModelMaterial,
    resolveImage?: InstantiateModelOptions['resolveImage'],
    missing: string[] = [],
  ): Promise<LitMaterial> {
    const resources = Resources.for(gl);
    const material = new LitMaterial();
    material.name = source?.name ?? 'Material';
    const c = source?.color ?? [1, 1, 1, 1];
    material.color = new Color(c[0], c[1], c[2], c[3]);
    const wrapped = (texture: Texture, { wrap }: ModelImage) => {
      if (wrap && texture.wrapS !== wrap[0]) texture.setWrapS(wrap[0]);
      if (wrap && texture.wrapT !== wrap[1]) texture.setWrapT(wrap[1]);
      return texture;
    };
    const image = async (index: number | undefined) => {
      const img = index === undefined ? undefined : model.images[index];
      if (!img) return undefined;
      if (img.data) return wrapped(await resources.getTexture(ModelPartUri.of(modelUri, 'image', index!)), img);
      const uri = img.path ? resolveImage?.(img.path, img) : undefined;
      if (!uri) {
        if (img.path) missing.push(img.path);
        console.warn(`instantiateModel: texture "${img.path}" not found next to ${modelUri}.`);
        return undefined;
      }
      return wrapped(await resources.getTexture(uri), img);
    };
    const albedo = await image(source?.albedo);
    material.mainTex = albedo ?? (await resources.getTexture(BuiltinTextures.white));
    if (source?.alphaCutoff !== undefined) {
      material.alphaCutoff = source.alphaCutoff;
    } else if (albedo) {
      material.alphaCutoff = await AlphaCutout.cutoffFor(albedo);
    }
    const normal = await image(source?.normal);
    if (normal) { material.normalTex = normal; material.normalMapStrength = 1; }
    const specular = await image(source?.specular);
    if (specular) material.specularTex = specular;
    const metallicRoughness = await image(source?.metallicRoughness);
    if (metallicRoughness) {
      material.metallicRoughnessTex = metallicRoughness;
    } else {
      const roughnessMap = await image(source?.roughnessTex);
      if (roughnessMap) material.roughnessTex = roughnessMap;
    }
    const ao = await image(source?.ao);
    if (ao) material.aoTex = ao;
    const emissive = await image(source?.emissive);
    if (emissive) material.emissiveTex = emissive;
    ModelInstantiator.ownLight(material, source?.emissiveFactor, !!emissive);
    material.roughness = source?.roughness ?? 0.6;
    material.metallic = source?.metallic ?? 0;
    return material;
  }

  /** A file's own light is linear and can be over 1: here it is a colour and how strong it is. */
  private static ownLight(material: LitMaterial, factor: [number, number, number] | undefined, mapped: boolean): void {
    const most = Math.max(...(factor ?? [0]));
    if (!factor || most <= 0) return;
    material.emissiveStrength = most;
    // With a map its colours are the map's.
    if (!mapped) material.emissiveColor = new Color(...(factor.map((c) => (c / most) ** (1 / 2.2)) as [number, number, number]), 1);
  }
}
