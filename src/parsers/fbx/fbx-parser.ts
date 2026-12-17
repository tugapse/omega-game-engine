import { mat4, quat, vec2, vec3 } from 'gl-matrix';
import { AnimationChannel, AnimationClip } from '../../animation/animation-clip';
import { MeshData } from '../../core/mesh';
import { ModelData, ModelImage, ModelMaterial, ModelNode, ModelSkin, SkinnedMeshData } from '../../core/model/model-data';
import { FbxNode, FbxProp, FbxReader } from './fbx-reader';

/** FBX time unit: ticks per second. */
const TICKS_PER_SECOND = 46186158000;

/**
 * @interface FbxObject
 * @description Represents a generic object parsed from the FBX file structure.
 */
interface FbxObject {
  id: number;
  name: string;
  /** The node name: Model, Geometry, Deformer, Material, Texture, Video, AnimationCurve... */
  kind: string;
  /** The subtype: Mesh, LimbNode, Null, Skin, Cluster... */
  type: string;
  node: FbxNode;
}

/**
 * @interface Connection
 * @description Represents a relationship or connection between two FBX objects (parent/child).
 */
interface Connection {
  type: string;
  child: number;
  parent: number;
  property?: string;
}

/**
 * @interface FbxParseOptions
 * @description Options available during the FBX parsing process.
 */
export interface FbxParseOptions {
  /** Frames per second animations are resampled at. Default 30. */
  fps?: number;
}

/** Turns an FBX file into a model. */
export class FbxParser {
  /**
   * Reads an FBX 7.x file (binary or ASCII), as exported by Mixamo, Blender or Maya, into
   * a ModelData: the node hierarchy, meshes with skin weights, bones with
   * their inverse bind matrices, materials, embedded textures and animations.
   *
   * Supported: polygons (triangulated), normals and UVs by polygon vertex or
   * by control point, one skin per mesh, Lcl/Pre/Post rotations with any
   * Euler order. Animations are resampled at a fixed frame rate into LINEAR
   * clips. Not supported: rotation/scaling pivots and offsets, geometric
   * transforms, blend shapes.
   *
   * @param buffer The ArrayBuffer containing the FBX file data.
   * @param options Parsing options, including target FPS.
   * @returns A promise that resolves to the fully constructed ModelData object.
   */
  static async parse(buffer: ArrayBuffer, options: FbxParseOptions = {}): Promise<ModelData> {
    const { nodes } = await FbxReader.read(buffer);
    return new FbxConverter(nodes, options.fps ?? 30).convert();
  }

  /**
   * Converts Euler angles (in degrees) to a quaternion based on a specified rotation order.
   * @param degrees A vec3 containing the Euler angles (X, Y, Z).
   * @param order An index corresponding to the desired Euler order (0-6).
   * @returns The resulting quaternion.
   */
  static eulerToQuat(degrees: vec3, order: number): quat {
    const out = quat.create();
    const step = quat.create();
    for (const axis of EULER_ORDERS[order] ?? 'XYZ') {
      const angle = degrees['XYZ'.indexOf(axis)] * (Math.PI / 180);
      quat.setAxisAngle(step, AXES[axis], angle);
      quat.multiply(out, step, out); // later rotations multiply from the left
    }
    return out;
  }
}

/**
 * @class FbxConverter
 * @description Handles the conversion logic from raw FBX node data structures into the structured ModelData format.
 */
class FbxConverter {
  private readonly objects = new Map<number, FbxObject>();
  private readonly connections: Connection[] = [];
  private readonly nodeIndexById = new Map<number, number>();
  private readonly model: ModelData = { nodes: [], meshes: [], skins: [], clips: [], materials: [], images: [], unitScale: 0.01 };
  private readonly imageIndexById = new Map<number, number>();
  private readonly materialIndexById = new Map<number, number>();

  /**
   * @param root The root nodes parsed from the FBX file.
   * @param fps The target frames per second for animation resampling.
   */
  constructor(private readonly root: FbxNode[], private readonly fps: number) {}

  /**
   * Executes the full conversion pipeline: reading settings, building hierarchy, meshes, animations, etc.
   * @returns The resulting ModelData structure.
   */
  convert(): ModelData {
    this.readSettings();
    for (const node of this.root.find((n) => n.name === 'Objects')?.children ?? []) {
      const [id, fullName, type] = node.props as [number, string, string];
      this.objects.set(id, { id, name: FbxConverter.cleanName(fullName), kind: node.name, type: type ?? '', node });
    }
    for (const c of this.root.find((n) => n.name === 'Connections')?.children ?? []) {
      const [type, child, parent, property] = c.props as [string, number, number, string?];
      this.connections.push({ type, child, parent, property });
    }
    this.readNodes();
    this.readMeshes();
    this.readAnimations();
    return this.model;
  }

  /**
   * Reads global settings from the 'GlobalSettings' node, primarily determining the unit scale.
   */
  private readSettings(): void {
    const settings = FbxConverter.props70(this.root.find((n) => n.name === 'GlobalSettings'));
    const unit = settings.get('UnitScaleFactor')?.[0];
    // UnitScaleFactor is in centimetres: 1 means cm, 100 means m.
    if (typeof unit === 'number' && unit > 0) this.model.unitScale = unit / 100;
    const up = settings.get('UpAxis')?.[0];
    if (typeof up === 'number' && up !== 1) {
      console.warn(`FBX: up axis ${'XYZ'[up]} is not converted; the model may lie on its side.`);
    }
  }

  // --- Hierarchy -----------------------------------------------------------

  /**
   * Builds the node hierarchy by traversing from the root objects, establishing parent-child relationships
   * and assigning indices to each object.
   */
  private readNodes(): void {
    const models = [...this.objects.values()].filter((o) => o.kind === 'Model');
    const modelIds = new Set(models.map((m) => m.id));
    const parentOf = new Map<number, number>();
    for (const c of this.connections) {
      if (c.type === 'OO' && modelIds.has(c.child) && modelIds.has(c.parent)) parentOf.set(c.child, c.parent);
    }
    // Parents before children, so a node's parent index is always known.
    const visit = (model: FbxObject) => {
      if (this.nodeIndexById.has(model.id)) return;
      const parentId = parentOf.get(model.id);
      if (parentId !== undefined) visit(this.objects.get(parentId)!);
      const parent = parentId !== undefined ? this.nodeIndexById.get(parentId)! : -1;
      this.nodeIndexById.set(model.id, this.model.nodes.length);
      this.model.nodes.push({ name: model.name, parent, ...FbxConverter.localTransform(model.node) });
    };
    models.forEach(visit);
  }

  // --- Meshes, skins, materials ------------------------------------------

  /**
   * Iterates through all Model objects to build corresponding MeshData, including skinning information and materials.
   */
  private readMeshes(): void {
    for (const model of this.objects.values()) {
      if (model.kind !== 'Model' || model.type !== 'Mesh') continue;
      const geometry = this.childrenOf(model.id).find((o) => o.kind === 'Geometry');
      if (!geometry) continue;
      const node = this.model.nodes[this.nodeIndexById.get(model.id)!];
      const skinDeformer = this.childrenOf(geometry.id).find((o) => o.kind === 'Deformer' && o.type === 'Skin');
      const clusters = skinDeformer
        ? this.childrenOf(skinDeformer.id).filter((o) => o.kind === 'Deformer' && o.type === 'Cluster')
        : [];

      const mesh = FbxConverter.buildMesh(geometry.node, clusters.map((c) => c.node));
      node.mesh = this.model.meshes.length;
      this.model.meshes.push(mesh);

      if (clusters.length) {
        const skin: ModelSkin = { joints: [], inverseBindMatrices: [] };
        const meshAtBind = this.bindPose().get(model.id) ?? this.globalMatrix(this.nodeIndexById.get(model.id)!);
        for (const cluster of clusters) {
          const bone = this.childrenOf(cluster.id).find((o) => o.kind === 'Model');
          skin.joints.push(bone ? this.nodeIndexById.get(bone.id)! : 0);
          // TransformLink is the bone's global matrix at bind time. (Cluster
          // "Transform" means different things to different exporters, so the
          // mesh's bind matrix comes from the BindPose, or its node.)
          const link = FbxConverter.matrixOf(FbxReader.value<Float64Array>(cluster.node, 'TransformLink'));
          const inverseBind = mat4.invert(mat4.create(), link) ?? mat4.create();
          skin.inverseBindMatrices.push(mat4.multiply(inverseBind, inverseBind, meshAtBind));
        }
        node.skin = this.model.skins.length;
        this.model.skins.push(skin);
      }

      const material = this.childrenOf(model.id).find((o) => o.kind === 'Material');
      if (material) node.material = this.readMaterial(material);
    }
  }

  /**
   * Reads material properties, including color and texture assignments, for a given material object.
   * @param material The FbxObject representing the material.
   * @returns The index of the created ModelMaterial in the model's materials array.
   */
  private readMaterial(material: FbxObject): number {
    const known = this.materialIndexById.get(material.id);
    if (known !== undefined) return known;
    const p = FbxConverter.props70(material.node);
    const diffuse = (p.get('DiffuseColor') ?? p.get('Diffuse') ?? [0.8, 0.8, 0.8]) as number[];
    const result: ModelMaterial = { name: material.name, color: [diffuse[0], diffuse[1], diffuse[2], 1] };
    for (const c of this.connections) {
      if (c.type !== 'OP' || c.parent !== material.id) continue;
      const texture = this.objects.get(c.child);
      if (texture?.kind !== 'Texture') continue;
      const image = this.readTextureImage(texture);
      if (image === undefined) continue;
      const slot = c.property ?? '';
      if (/^Diffuse/.test(slot)) result.albedo = image;
      else if (/Normal|Bump/.test(slot)) result.normal = image;
      else if (/^Specular|Reflection/.test(slot)) result.specular = image;
      else if (/^Emissive|Glow/.test(slot)) result.emissive = image;
    }
    if (result.albedo !== undefined) result.color = [1, 1, 1, 1];
    this.materialIndexById.set(material.id, this.model.materials.length);
    this.model.materials.push(result);
    return this.model.materials.length - 1;
  }

  /**
   * Reads embedded texture data from a Texture object, creating a ModelImage if found.
   * @param texture The FbxObject representing the texture.
   * @returns The index of the created ModelImage, or undefined if no embedded image is found.
   */
  private readTextureImage(texture: FbxObject): number | undefined {
    const video = this.childrenOf(texture.id).find((o) => o.kind === 'Video');
    if (!video) return undefined;
    const known = this.imageIndexById.get(video.id);
    if (known !== undefined) return known;
    const content = FbxReader.value<Uint8Array>(video.node, 'Content');
    if (!(content instanceof Uint8Array) || content.length === 0) return undefined; // not embedded
    const file = String(FbxReader.value(video.node, 'RelativeFilename') ?? FbxReader.value(video.node, 'Filename') ?? video.name);
    const name = file.split(/[\\/]/).pop() ?? file;
    const image: ModelImage = { name, mimeType: FbxConverter.mimeOf(content, name), data: content };
    this.imageIndexById.set(video.id, this.model.images.length);
    this.model.images.push(image);
    return this.model.images.length - 1;
  }

  // --- Animation ------------------------------------------------------------

  /**
   * Scans all objects to find AnimationStack nodes and initiates the reading of animation clips.
   */
  private readAnimations(): void {
    for (const stack of this.objects.values()) {
      if (stack.kind !== 'AnimationStack') continue;
      const clip = this.readStack(stack);
      if (clip) this.model.clips.push(clip);
    }
  }

  /**
   * Reads a single AnimationStack to generate one or more AnimationClip objects.
   * @param stack The FbxObject representing the animation stack.
   * @returns The resulting AnimationClip, or null if no animation data is found.
   */
  private readStack(stack: FbxObject): AnimationClip | null {
    interface Curves { T: (FbxCurve | number)[]; R: (FbxCurve | number)[]; S: (FbxCurve | number)[] }
    const perNode = new Map<number, Curves>();
    let start = Infinity, end = -Infinity;

    for (const layer of this.childrenOf(stack.id).filter((o) => o.kind === 'AnimationLayer')) {
      for (const curveNode of this.childrenOf(layer.id).filter((o) => o.kind === 'AnimationCurveNode')) {
        const target = this.connections.find((c) => c.type === 'OP' && c.child === curveNode.id && this.objects.get(c.parent)?.kind === 'Model');
        if (!target) continue;
        const channel = target.property === 'Lcl Translation' ? 'T' : target.property === 'Lcl Rotation' ? 'R' : target.property === 'Lcl Scaling' ? 'S' : null;
        const nodeIndex = this.nodeIndexById.get(target.parent);
        if (!channel || nodeIndex === undefined) continue;
        const defaults = FbxConverter.props70(curveNode.node);
        const node = this.model.nodes[nodeIndex];
        const entry = perNode.get(nodeIndex) ?? { T: [], R: [], S: [] };
        const lcl = channel === 'T' ? node.translation : channel === 'S' ? node.scale : null;
        ['X', 'Y', 'Z'].forEach((axis, k) => {
          const link = this.connections.find((c) => c.type === 'OP' && c.parent === curveNode.id && c.property === `d|${axis}`);
          const curve = link && this.objects.get(link.child);
          if (curve?.kind === 'AnimationCurve') {
            const times = FbxReader.value<Float64Array>(curve.node, 'KeyTime');
            const values = FbxReader.value<Float32Array | Float64Array>(curve.node, 'KeyValueFloat');
            if (times && values && times.length) {
              entry[channel][k] = { times, values };
              start = Math.min(start, times[0]);
              end = Math.max(end, times[times.length - 1]);
              return;
            }
          }
          const fallback = defaults.get(`d|${axis}`)?.[0];
          entry[channel][k] = typeof fallback === 'number' ? fallback : lcl ? lcl[k] : 0;
        });
        perNode.set(nodeIndex, entry);
      }
    }
    if (!perNode.size || !isFinite(start)) return null;

    const frames = Math.max(1, Math.round(((end - start) / TICKS_PER_SECOND) * this.fps)) + 1;
    const times = new Float32Array(frames);
    for (let f = 0; f < frames; f++) times[f] = f / this.fps;
    const tick = (f: number) => start + (f / this.fps) * TICKS_PER_SECOND;

    const channels: AnimationChannel[] = [];
    for (const [nodeIndex, curves] of perNode) {
      const node = this.model.nodes[nodeIndex];
      const fbxNode = this.fbxNodeOf(nodeIndex);
      if (curves.T.length) {
        const values = new Float32Array(frames * 3);
        for (let f = 0; f < frames; f++) for (let k = 0; k < 3; k++) values[f * 3 + k] = FbxConverter.evaluate(curves.T[k], tick(f));
        channels.push({ target: node.name, property: 'translation', times, values, interpolation: 'LINEAR' });
      }
      if (curves.R.length) {
        const p = FbxConverter.props70(fbxNode);
        const order = Number(p.get('RotationOrder')?.[0] ?? 0);
        const pre = FbxParser.eulerToQuat(FbxConverter.vec3Of(p.get('PreRotation')), 0);
        const postInv = quat.invert(quat.create(), FbxParser.eulerToQuat(FbxConverter.vec3Of(p.get('PostRotation')), 0));
        const values = new Float32Array(frames * 4);
        const q = quat.create();
        for (let f = 0; f < frames; f++) {
          const euler = vec3.fromValues(FbxConverter.evaluate(curves.R[0], tick(f)), FbxConverter.evaluate(curves.R[1], tick(f)), FbxConverter.evaluate(curves.R[2], tick(f)));
          quat.multiply(q, pre, FbxParser.eulerToQuat(euler, order));
          quat.multiply(q, q, postInv);
          quat.normalize(q, q);
          // Keep neighbouring keys in the same hemisphere so LINEAR blends the short way.
          if (f > 0 && q[0] * values[f * 4 - 4] + q[1] * values[f * 4 - 3] + q[2] * values[f * 4 - 2] + q[3] * values[f * 4 - 1] < 0) {
            quat.scale(q, q, -1);
          }
          values.set(q, f * 4);
        }
        channels.push({ target: node.name, property: 'rotation', times, values, interpolation: 'LINEAR' });
      }
      if (curves.S.length) {
        const values = new Float32Array(frames * 3);
        for (let f = 0; f < frames; f++) for (let k = 0; k < 3; k++) values[f * 3 + k] = FbxConverter.evaluate(curves.S[k], tick(f));
        channels.push({ target: node.name, property: 'scale', times, values, interpolation: 'LINEAR' });
      }
    }
    // Mixamo calls every take "mixamo.com": number them when they repeat.
    return new AnimationClip(stack.name || `Clip ${this.model.clips.length}`, channels);
  }

  // --- Helpers ------------------------------------------------------------------

  /**
   * Retrieves all FbxObjects connected to `parentId` where the connection type is 'OO' (Object-Object) or 'OP' (Object-Property).
   * @param parentId The ID of the parent object.
   * @returns An array of connected FbxObjects.
   */
  private childrenOf(parentId: number): FbxObject[] {
    const out: FbxObject[] = [];
    for (const c of this.connections) {
      if (c.parent !== parentId) continue;
      const o = this.objects.get(c.child);
      if (o) out.push(o);
    }
    return out;
  }

  private bindPoseMatrices?: Map<number, mat4>;

  /**
   * Reads and caches the global transformation matrices for all nodes defined in the BindPose.
   * @returns A Map where keys are node IDs and values are their bind pose matrices.
   */
  private bindPose(): Map<number, mat4> {
    if (this.bindPoseMatrices) return this.bindPoseMatrices;
    this.bindPoseMatrices = new Map();
    for (const pose of this.objects.values()) {
      if (pose.kind !== 'Pose' || pose.type !== 'BindPose') continue;
      for (const poseNode of pose.node.children.filter((c) => c.name === 'PoseNode')) {
        const id = FbxReader.value<number>(poseNode, 'Node');
        const matrix = FbxReader.value<Float64Array>(poseNode, 'Matrix');
        if (typeof id === 'number' && matrix) this.bindPoseMatrices.set(id, FbxConverter.matrixOf(matrix));
      }
    }
    return this.bindPoseMatrices;
  }

  /**
   * Calculates the global transformation matrix for a specific node by multiplying its local transform
   * by the global transform of its parent recursively.
   * @param nodeIndex The index of the node in the model's node array.
   * @returns The resulting global transformation matrix (mat4).
   */
  private globalMatrix(nodeIndex: number): mat4 {
    const node = this.model.nodes[nodeIndex];
    const local = mat4.fromRotationTranslationScale(mat4.create(), node.rotation, node.translation, node.scale);
    return node.parent >= 0 ? mat4.multiply(local, this.globalMatrix(node.parent), local) : local;
  }

  /**
   * Finds the FbxNode object associated with a given node index in the ModelData.
   * @param nodeIndex The index of the node.
   * @returns The corresponding FbxNode, or undefined if not found.
   */
  private fbxNodeOf(nodeIndex: number): FbxNode | undefined {
    for (const [id, index] of this.nodeIndexById) if (index === nodeIndex) return this.objects.get(id)?.node;
    return undefined;
  }

  /**
   * Creates a LayerReader instance from FBX node properties.
   * @param element The FBX node containing the layer data.
   * @param dataName The name of the data array (e.g., 'Normals').
   * @param indexName The name of the index array (e.g., 'NormalsIndex').
   * @returns A LayerReader instance, or null if data is missing.
   */
  private static layer(element: FbxNode | undefined, dataName: string, indexName: string): LayerReader | null {
    const data = FbxReader.value<Float64Array | Float32Array>(element, dataName);
    if (!element || !data) return null;
    const mapping = String(FbxReader.value(element, 'MappingInformationType') ?? 'ByPolygonVertex');
    const reference = String(FbxReader.value(element, 'ReferenceInformationType') ?? 'Direct');
    const indices = FbxReader.value<Int32Array>(element, indexName);
    const byIndex = reference !== 'Direct' && indices instanceof Int32Array;
    return {
      data,
      index(pv, cp, polygon) {
        const i = mapping === 'ByPolygonVertex' ? pv
          : mapping === 'ByPolygon' ? polygon
          : mapping === 'AllSame' ? 0
          : cp; // ByVertice / ByVertex / ByControlPoint
        return byIndex ? indices![i] : i;
      },
    };
  }

  /**
   * Builds the mesh data structure from FBX Geometry node properties.
   * Polygons are triangulated (fan method), and vertices are duplicated if normals or UVs differ.
   * @param geometry The FbxNode containing geometry data.
   * @param clusters An array of FbxNodes representing skin clusters (bones).
   * @returns The resulting MeshData (either MeshData or SkinnedMeshData).
   */
  private static buildMesh(geometry: FbxNode, clusters: FbxNode[]): MeshData {
    const points = FbxReader.value<Float64Array>(geometry, 'Vertices') ?? new Float64Array(0);
    const polygons = FbxReader.value<Int32Array>(geometry, 'PolygonVertexIndex') ?? new Int32Array(0);
    const normals = FbxConverter.layer(FbxReader.child(geometry, 'LayerElementNormal'), 'Normals', 'NormalsIndex');
    const uvs = FbxConverter.layer(FbxReader.child(geometry, 'LayerElementUV'), 'UV', 'UVIndex');

    // Skin weights per control point, from the clusters (cluster index = joint index).
    const influences: [number, number][][] = Array.from({ length: points.length / 3 }, () => []);
    clusters.forEach((cluster, joint) => {
      const indexes = FbxReader.value<Int32Array>(cluster, 'Indexes');
      const weights = FbxReader.value<Float64Array>(cluster, 'Weights');
      if (!indexes || !weights) return;
      for (let i = 0; i < indexes.length; i++) influences[indexes[i]]?.push([joint, weights[i]]);
    });
    const skinned = clusters.length > 0;
    const mesh = skinned ? new SkinnedMeshData([]) : new MeshData([]);
    mesh.providedNormals = !!normals;
    const joints: number[] = [];
    const weights: number[] = [];
    const vertexByKey = new Map<string, number>();
    let missingWeights = 0;

    /**
     * Adds a unique vertex to the mesh based on its geometric properties (CP, Normal Index, UV Index).
     * @param pv Polygon Vertex index.
     * @param cp Control Point index.
     * @param polygon Polygon index.
     * @returns The index of the newly created or retrieved vertex.
     */
    const addVertex = (pv: number, cp: number, polygon: number): number => {
      const ni = normals ? normals.index(pv, cp, polygon) : -1;
      const ui = uvs ? uvs.index(pv, cp, polygon) : -1;
      const key = `${cp}/${ni}/${ui}`;
      let index = vertexByKey.get(key);
      if (index !== undefined) return index;
      index = mesh.vertices.length;
      vertexByKey.set(key, index);
      mesh.vertices.push(vec3.fromValues(points[cp * 3], points[cp * 3 + 1], points[cp * 3 + 2]));
      if (normals) mesh.normals.push(vec3.fromValues(normals.data[ni * 3], normals.data[ni * 3 + 1], normals.data[ni * 3 + 2]));
      // FBX UVs start at the bottom of the image; textures here are uploaded top row first.
      mesh.uvs.push(uvs ? vec2.fromValues(uvs.data[ui * 2], 1 - uvs.data[ui * 2 + 1]) : vec2.create());
      if (skinned) {
        const top = influences[cp].slice().sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = top.reduce((s, w) => s + w[1], 0);
        if (sum <= 0) missingWeights++;
        for (let k = 0; k < 4; k++) {
          joints.push(top[k]?.[0] ?? 0);
          weights.push(sum > 0 ? (top[k]?.[1] ?? 0) / sum : k === 0 ? 1 : 0);
        }
      }
      return index;
    };

    let corners: number[] = [];
    let polygon = 0;
    for (let pv = 0; pv < polygons.length; pv++) {
      const raw = polygons[pv];
      const cp = raw < 0 ? ~raw : raw;
      corners.push(addVertex(pv, cp, polygon));
      if (raw < 0) {
        for (let k = 1; k + 1 < corners.length; k++) mesh.indices.push(corners[0], corners[k], corners[k + 1]);
        corners = [];
        polygon++;
      }
    }
    if (mesh instanceof SkinnedMeshData) {
      mesh.joints = Uint16Array.from(joints);
      mesh.weights = Float32Array.from(weights);
      if (missingWeights) console.warn(`FBX: ${missingWeights} skinned vertices had no weights; bound to the first bone.`);
    }
    return mesh;
  }

  /**
   * Calculates a node's local transformation matrix, accounting for pre/post rotations and ignoring pivots.
   * @param node The FbxNode representing the node.
   * @returns An object containing the local translation, rotation (quat), and scale (vec3).
   */
  private static localTransform(node: FbxNode): Pick<ModelNode, 'translation' | 'rotation' | 'scale'> {
    const p = FbxConverter.props70(node);
    const order = Number(p.get('RotationOrder')?.[0] ?? 0);
    const rotation = quat.multiply(quat.create(), FbxParser.eulerToQuat(FbxConverter.vec3Of(p.get('PreRotation')), 0), FbxParser.eulerToQuat(FbxConverter.vec3Of(p.get('Lcl Rotation')), order));
    const post = FbxParser.eulerToQuat(FbxConverter.vec3Of(p.get('PostRotation')), 0);
    quat.multiply(rotation, rotation, quat.invert(post, post));
    quat.normalize(rotation, rotation);
    const scale = p.has('Lcl Scaling') ? FbxConverter.vec3Of(p.get('Lcl Scaling')) : vec3.fromValues(1, 1, 1);
    for (const pivot of ['RotationPivot', 'ScalingPivot', 'RotationOffset', 'ScalingOffset']) {
      const v = p.get(pivot);
      if (v && (v[0] || v[1] || v[2])) {
        console.warn(`FBX: ${pivot} of "${FbxConverter.cleanName(String(node.props[1]))}" is ignored.`);
        break;
      }
    }
    return { translation: FbxConverter.vec3Of(p.get('Lcl Translation')), rotation, scale };
  }

  /**
   * Converts an array of 16 float values (representing a matrix) into a mat4 object.
   * @param values The array of 16 floats.
   * @returns A mat4 object, or an identity matrix if values are invalid.
   */
  private static matrixOf(values: Float64Array | undefined): mat4 {
    return values && values.length === 16 ? mat4.clone(Array.from(values) as unknown as mat4) : mat4.create();
  }

  /**
   * Converts FbxProp array values into a vec3.
   * @param values The FbxProp array containing the three components.
   * @returns A vec3 object, defaulting to [0, 0, 0] if values are missing or invalid.
   */
  private static vec3Of(values: FbxProp[] | undefined): vec3 {
    return values ? vec3.fromValues(Number(values[0]) || 0, Number(values[1]) || 0, Number(values[2]) || 0) : vec3.create();
  }

  /**
   * Evaluates a curve's value at a specific time point, performing linear interpolation between keys.
   * @param curve The FbxCurve object or a constant number.
   * @param time The time point at which to evaluate the curve.
   * @returns The interpolated or constant value.
   */
  private static evaluate(curve: FbxCurve | number, time: number): number {
    if (typeof curve === 'number') return curve;
    const { times, values } = curve;
    const n = times.length;
    if (time <= times[0]) return values[0];
    if (time >= times[n - 1]) return values[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= time) lo = mid; else hi = mid;
    }
    const s = (time - times[lo]) / (times[hi] - times[lo]);
    return values[lo] + (values[hi] - values[lo]) * s;
  }

  /**
   * Retrieves the 'Properties70' map from an FBX node, where keys are property names and values are arrays of FbxProp.
   * @param node The FBX node to inspect.
   * @returns A Map where keys are property names and values are arrays of FbxProp.
   */
  private static props70(node: FbxNode | undefined): Map<string, FbxProp[]> {
    const map = new Map<string, FbxProp[]>();
    for (const p of FbxReader.child(node, 'Properties70')?.children ?? []) {
      map.set(String(p.props[0]), p.props.slice(4));
    }
    return map;
  }

  /**
   * Cleans up FBX names by removing null terminators or stripping namespace prefixes.
   * @param name The raw name string from the FBX file.
   * @returns The cleaned, usable name string.
   */
  private static cleanName(name: string): string {
    const n = name ?? '';
    // Binary FBX writes "Name\u0000\u0001Class", ASCII writes "Class::Name".
    if (n.includes('\u0000')) return n.split('\u0000')[0];
    const sep = n.indexOf('::');
    return sep >= 0 ? n.slice(sep + 2) : n;
  }

  /**
   * Determines the MIME type of an image based on its raw byte content or filename extension.
   * @param data The raw byte data of the image.
   * @param name The filename associated with the data.
   * @returns The determined MIME type string.
   */
  private static mimeOf(data: Uint8Array, name: string): string {
    if (data[0] === 0x89 && data[1] === 0x50) return 'image/png';
    if (data[0] === 0xff && data[1] === 0xd8) return 'image/jpeg';
    return /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'image/png';
  }
}

// --- Geometry -------------------------------------------------------------------

/**
 * @interface LayerReader
 * @description Provides indexed access to geometric data (Normals, UVs) based on how FBX maps them.
 */
interface LayerReader {
  /**
   * @param polygonVertex The index of the polygon vertex.
   * @param controlPoint The index of the control point.
   * @param polygon The index of the polygon.
   * @returns The index into the layer's data array.
   */
  index(polygonVertex: number, controlPoint: number, polygon: number): number;
  data: Float64Array | Float32Array;
}

// --- Transforms -------------------------------------------------------------------

/** FBX Euler orders, in the order the axes are applied. */
const EULER_ORDERS = ['XYZ', 'XZY', 'YZX', 'YXZ', 'ZXY', 'ZYX', 'XYZ'];
const AXES: Record<string, vec3> = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };

// --- Curves -------------------------------------------------------------------------

/**
 * @interface FbxCurve
 * @description Defines a single keyframe curve for animation data.
 */
interface FbxCurve {
  times: Float64Array;
  values: Float32Array | Float64Array;
}

// --- Small helpers ------------------------------------------------------------------

