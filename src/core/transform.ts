import { mat3, mat4, quat, vec3 } from 'gl-matrix';
import { v4 as uuidv4 } from 'uuid';
import { SceneEntity } from '../entities';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { JsonSerializable } from './json-serializable';
import { Vector3 } from './vector';

/**
 * Represents a transformable entity within the scene graph, managing position, rotation, and scale.
 * Implements JsonSerializable for persistence.
 * @extends JsonSerializable
 */
export class Transform extends JsonSerializable {
  /**
   * Static getter for the class name used during serialization.
   * @returns {string} The class name.
   */
  public static get className() {
    return 'Transform';
  }

  private _position: vec3;
  private _rotationInDegrees: vec3;
  private _rotation: quat;
  private _scale: vec3;

  private _modelMatrix: mat4;
  private _localMatrix: mat4;

  private _parent: Transform | null = null;
  private _children: Transform[] = [];
  private _dirty: boolean = true;

  public parentEntity: SceneEntity | null = null;

  /**
   * Creates an instance of Transform. Initializes all internal state variables.
   */
  constructor() {
    super('Transform');
    this._position = vec3.create();
    this._rotation = quat.create();
    this._rotationInDegrees = vec3.create();
    this._scale = vec3.fromValues(1, 1, 1);
    this._modelMatrix = mat4.create();
    this._localMatrix = mat4.create();
    this._uuid = uuidv4();
    this._dirty = true;
  }

  private _version = 0;

  /**
   * Gets the current version number of the transform state.
   * @returns {number} The version number.
   */
  public get version(): number {
    return this._version;
  }

  /**
   * Gets the model matrix of the transform. This matrix is recomputed only when the transform state changes.
   * @returns {mat4} The current model matrix.
   */
  public get modelMatrix(): mat4 {
    return this.current;
  }

  /**
   * The model matrix, recomputed first when the transform changed since the
   * last update. Entities that are never drawn (cameras, lights in edit mode)
   * are not updated every frame, and their position, directions and lookAt
   * must still be right.
   * @returns {mat4} The current model matrix.
   */
  private get current(): mat4 {
    if (this._dirty) this.updateMatrices();
    return this._modelMatrix;
  }

  // --- Local Space ---
  /**
   * Gets the local position vector.
   * @returns {vec3} The local position.
   */
  public get localPosition(): vec3 {
    return this._position;
  }
  /**
   * Gets the local rotation in degrees (Euler angles).
   * @returns {vec3} The local rotation in degrees.
   */
  public get localRotation(): vec3 {
    return this._rotationInDegrees;
  }
  /**
   * Gets the local rotation as a quaternion.
   * @returns {quat} The local rotation quaternion.
   */
  public get localRotationQuat(): quat {
    return this._rotation;
  }
  /**
   * Gets the local scale vector.
   * @returns {vec3} The local scale.
   */
  public get localScale(): vec3 {
    return this._scale;
  }

  // --- World Space Getters/Setters ---
  /**
   * Gets the world position of the transform.
   * @returns {vec3} The world position.
   */
  public get worldPosition(): vec3 {
    const out = vec3.create();
    mat4.getTranslation(out, this.current);
    return out;
  }

  /**
   * Sets the world position of the transform. This calculates the new local position based on the parent's world matrix.
   * @param {vec3} newWorldPosition The desired world position.
   */
  public set worldPosition(newWorldPosition: vec3) {
    if (this._parent) {
      const invParentWorld = mat4.create();
      mat4.invert(invParentWorld, this._parent.modelMatrix);
      vec3.transformMat4(this._position, newWorldPosition, invParentWorld);
    } else {
      vec3.copy(this._position, newWorldPosition);
    }
    this._dirty = true;
  }

  /**
   * Gets the world rotation as a quaternion.
   * @returns {quat} The world rotation quaternion.
   */
  public get worldRotationQuat(): quat {
    return Transform.rotationOf(quat.create(), this.current);
  }

  /**
   * Sets the world rotation as a quaternion. This calculates the new local rotation based on the parent's world rotation.
   * @param {quat} newWorldRotation The desired world rotation quaternion.
   */
  public set worldRotationQuat(newWorldRotation: quat) {
    if (this._parent) {
      const invParentWorldRot = quat.create();
      quat.invert(invParentWorldRot, this._parent.worldRotationQuat);
      quat.multiply(this._rotation, invParentWorldRot, newWorldRotation);
    } else {
      quat.copy(this._rotation, newWorldRotation);
    }
    quat.normalize(this._rotation, this._rotation);
    this.updateEulerFromQuat();
    this._dirty = true;
  }

  /**
   * Gets the world rotation as Euler angles in degrees.
   * @returns {vec3} The world rotation in degrees.
   */
  public get worldRotation(): vec3 {
    const euler = vec3.create();
    Transform.toEuler(euler, this.worldRotationQuat);
    vec3.scale(euler, euler, 180 / Math.PI);
    return euler;
  }

  /**
   * Sets the world rotation using Euler angles in degrees.
   * @param {vec3} newWorldRotation The desired world rotation in degrees.
   */
  public set worldRotation(newWorldRotation: vec3) {
    const q = quat.create();
    quat.fromEuler(
      q,
      newWorldRotation[0],
      newWorldRotation[1],
      newWorldRotation[2],
    );
    this.worldRotationQuat = q;
  }

  /**
   * Gets the world scale vector.
   * @returns {vec3} The world scale.
   */
  public get worldScale(): vec3 {
    const out = vec3.create();
    mat4.getScaling(out, this.current);
    return out;
  }

  /**
   * Sets the world scale. This calculates the new local scale based on the parent's world scale.
   * @param {vec3} newWorldScale The desired world scale.
   */
  public set worldScale(newWorldScale: vec3) {
    if (this._parent) {
      const parentWorldScale = this._parent.worldScale;
      this._scale[0] = newWorldScale[0] / parentWorldScale[0];
      this._scale[1] = newWorldScale[1] / parentWorldScale[1];
      this._scale[2] = newWorldScale[2] / parentWorldScale[2];
    } else {
      vec3.copy(this._scale, newWorldScale);
    }
    this._dirty = true;
  }

  /**
   * Gets the parent Transform.
   * @returns {Transform | null} The parent Transform, or null if none exists.
   */
  public get parent(): Transform | null {
    return this._parent;
  }

  /**
   * The child transforms (read only: use `setParent` to change them).
   * @returns {readonly Transform[]} A read-only array of child Transforms.
   */
  public get children(): readonly Transform[] {
    return this._children;
  }

  // --- Mutators ---
  /**
   * Sets the local position.
   * @param {number} x The new X coordinate.
   * @param {number} y The new Y coordinate.
   * @param {number} z The new Z coordinate.
   */
  public setLocalPosition(x = 0, y = 0, z = 0): void {
    vec3.set(this._position, x, y, z);
    this._dirty = true;
  }

  /**
   * Sets the local rotation using Euler angles in degrees.
   * @param {number} xDegrees The rotation around X axis in degrees.
   * @param {number} yDegrees The rotation around Y axis in degrees.
   * @param {number} zDegrees The rotation around Z axis in degrees.
   */
  public setLocalRotation(xDegrees = 0, yDegrees = 0, zDegrees = 0): void {
    vec3.set(this._rotationInDegrees, xDegrees, yDegrees, zDegrees);
    quat.fromEuler(this._rotation, xDegrees, yDegrees, zDegrees);
    this._dirty = true;
  }

  /**
   * Sets the local scale.
   * @param {number} x The new X scale factor.
   * @param {number} y The new Y scale factor.
   * @param {number} z The new Z scale factor.
   */
  public setLocalScale(x = 1, y = 1, z = 1): void {
    vec3.set(this._scale, x, y, z);
    this._dirty = true;
  }

  /**
   * Sets the world position by calling the worldPosition setter.
   * @param {number} x The desired world X coordinate.
   * @param {number} y The desired world Y coordinate.
   * @param {number} z The desired world Z coordinate.
   */
  public setWorldPosition(x = 0, y = 0, z = 0): void {
    this.worldPosition = vec3.fromValues(x, y, z);
  }

  /**
   * Sets the world rotation using Euler angles in degrees.
   * @param {number} xDegrees The desired world rotation around X axis in degrees.
   * @param {number} yDegrees The desired world rotation around Y axis in degrees.
   * @param {number} zDegrees The desired world rotation around Z axis in degrees.
   */
  public setWorldRotation(xDegrees = 0, yDegrees = 0, zDegrees = 0): void {
    this.worldRotation = vec3.fromValues(xDegrees, yDegrees, zDegrees);
  }

  /**
   * Sets the world scale.
   * @param {number} x The desired world X scale factor.
   * @param {number} y The desired world Y scale factor.
   * @param {number} z The desired world Z scale factor.
   */
  public setWorldScale(x = 1, y = 1, z = 1): void {
    this.worldScale = vec3.fromValues(x, y, z);
  }

  /**
   * Translates the transform in its local space.
   * @param {number} x The translation amount on X.
   * @param {number} y The translation amount on Y.
   * @param {number} z The translation amount on Z.
   */
  public translate(x = 0, y = 0, z = 0): void {
    vec3.add(this._position, this._position, vec3.fromValues(x, y, z));
    this._dirty = true;
  }

  /**
   * Rotates the transform in local space by the given Euler angles (degrees).
   * @param {number} xDegrees The rotation amount around X axis in degrees.
   * @param {number} yDegrees The rotation amount around Y axis in degrees.
   * @param {number} zDegrees The rotation amount around Z axis in degrees.
   */
  public rotate(xDegrees = 0, yDegrees = 0, zDegrees = 0): void {
    const rotationToAdd = quat.create();
    quat.fromEuler(rotationToAdd, xDegrees, yDegrees, zDegrees);
    quat.multiply(this._rotation, this._rotation, rotationToAdd);
    quat.normalize(this._rotation, this._rotation);
    // The saved angles come from the quaternion: adding the angles is only
    // right when rotating about a single axis.
    this.updateEulerFromQuat();
    this._dirty = true;
  }

  /**
   * Scales the transform in its local space.
   * @param {number} x The scaling factor on X.
   * @param {number} y The scaling factor on Y.
   * @param {number} z The scaling factor on Z.
   */
  public scale(x = 1, y = 1, z = 1): void {
    vec3.multiply(this._scale, this._scale, vec3.fromValues(x, y, z));
    this._dirty = true;
  }

  /**
   * Recalculates the local and model matrices, and propagates the dirty state to children.
   */
  public updateMatrices(): void {
    const changed = this._dirty;
    if (changed) {
      mat4.fromRotationTranslationScale(
        this._localMatrix,
        this._rotation,
        this._position,
        this._scale,
      );
      if (this._parent) {
        mat4.multiply(this._modelMatrix, this._parent.current, this._localMatrix);
      } else {
        mat4.copy(this._modelMatrix, this._localMatrix);
      }
      this._version++;
      // Clean before the children run: they read this matrix through `current`.
      this._dirty = false;
    }
    for (const child of this._children) {
      child.setDirty(changed || child._dirty);
      child.updateMatrices();
    }
  }

  /**
   * Changes the parent of this transform.
   * @param {Transform | null} parent The new parent Transform, or null to become root.
   */
  public setParent(parent: Transform | null): void {
    if (this._parent) {
      const index = this._parent._children.indexOf(this);
      if (index > -1) this._parent._children.splice(index, 1);
    }
    this._parent = parent;
    if (this._parent) this._parent._children.push(this);
    this._dirty = true;
  }

  /**
   * Gets the right direction vector derived from the model matrix.
   * @returns {vec3} The right vector.
   */
  public get right(): vec3 {
    const m = this.current;
    return vec3.fromValues(
      m[0],
      m[1],
      m[2],
    );
  }
  /**
   * Gets the left direction vector derived from the model matrix.
   * @returns {vec3} The left vector.
   */
  public get left(): vec3 {
    return vec3.negate(vec3.create(), this.right);
  }
  /**
   * Gets the up direction vector derived from the model matrix.
   * @returns {vec3} The up vector.
   */
  public get up(): vec3 {
    const m = this.current;
    return vec3.fromValues(
      m[4],
      m[5],
      m[6],
    );
  }
  /**
   * Gets the down direction vector derived from the model matrix.
   * @returns {vec3} The down vector.
   */
  public get down(): vec3 {
    return vec3.negate(vec3.create(), this.up);
  }
  /**
   * Gets the forward direction vector derived from the model matrix.
   * @returns {vec3} The forward vector.
   */
  public get forward(): vec3 {
    const m = this.current;
    return vec3.fromValues(
      m[8],
      m[9],
      m[10],
    );
  }
  /**
   * Gets the back direction vector derived from the model matrix.
   * @returns {vec3} The back vector.
   */
  public get back(): vec3 {
    return vec3.negate(vec3.create(), this.forward);
  }

  /**
   * Calculates the rotation required to look from the current position towards a target point,
   * respecting a world up vector.
   * @param {vec3 | Vector3} target The target position.
   * @param {vec3 | Vector3} [worldUp] The world up vector, defaults to [0, 1, 0].
   */
  public lookAt(target: vec3 | Vector3, worldUp?: vec3 | Vector3): void {
    const targetVec3 = target instanceof Vector3 ? target.vector : target;
    const worldUpVec3 =
      worldUp instanceof Vector3
        ? worldUp.vector
        : worldUp || vec3.fromValues(0, 1, 0);
    const position = this.worldPosition;

    const zAxis = vec3.normalize(
      vec3.create(),
      vec3.sub(vec3.create(), targetVec3, position),
    );
    const xAxis = vec3.normalize(
      vec3.create(),
      vec3.cross(vec3.create(), worldUpVec3, zAxis),
    );
    const yAxis = vec3.cross(vec3.create(), zAxis, xAxis);

    const lookAtMatrix = mat4.fromValues(
      xAxis[0],
      xAxis[1],
      xAxis[2],
      0,
      yAxis[0],
      yAxis[1],
      yAxis[2],
      0,
      zAxis[0],
      zAxis[1],
      zAxis[2],
      0,
      position[0],
      position[1],
      position[2],
      1,
    );

    const worldRotation = quat.create();
    mat4.getRotation(worldRotation, lookAtMatrix);

    this.worldRotationQuat = worldRotation;
    this._dirty = true;
  }

  /**
   * Converts the transform state to a serializable JSON object.
   * @returns {JsonSerializedData} A JsonSerializedData object containing local position, rotation (degrees), and scale.
   */
  public override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      uuid: this.uuid,
      parent: this.parent?.uuid,
      position: [
        this.localPosition[0],
        this.localPosition[1],
        this.localPosition[2],
      ],
      rotation: [
        this.localRotation[0],
        this.localRotation[1],
        this.localRotation[2],
      ],
      scale: [this.localScale[0], this.localScale[1], this.localScale[2]],
    };
  }

  /**
   * Populates the transform state from a serialized JSON object.
   * @param {JsonSerializedData} jsonObject The JsonSerializedData object to load from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.setLocalPosition(
      jsonObject['position'][0],
      jsonObject['position'][1],
      jsonObject['position'][2],
    );
    this.setLocalRotation(
      jsonObject['rotation'][0],
      jsonObject['rotation'][1],
      jsonObject['rotation'][2],
    );
    this.setLocalScale(
      jsonObject['scale'][0],
      jsonObject['scale'][1],
      jsonObject['scale'][2],
    );
    this._dirty = true;
  }

  /**
   * Applies a rotation defined by a quaternion relative to the current local rotation.
   * @param {quat} q The quaternion representing the rotation to apply.
   */
  public rotateByQuat(q: quat): void {
    quat.multiply(this._rotation, q, this._rotation);
    quat.normalize(this._rotation, this._rotation);
    this.updateEulerFromQuat();
    this._dirty = true;
  }

  /**
   * Manually sets the dirty flag to true, forcing matrix recalculation on next access.
   * @param {boolean} dirty Whether the transform state has changed.
   */
  public setDirty(dirty: boolean): void {
    this._dirty = dirty;
  }

  /**
   * Sets the local rotation directly using a quaternion.
   * @param {quat} newRotation The new rotation quaternion.
   */
  public setLocalRotationQuat(newRotation: quat): void {
    quat.copy(this._rotation, newRotation);
    quat.normalize(this._rotation, this._rotation);
    this.updateEulerFromQuat();
    this._dirty = true;
  }

  /**
   * Converts the internal rotation quaternion to Euler angles (degrees).
   * Updates the internal _rotationInDegrees state.
   */
  private updateEulerFromQuat(): void {
    const euler = vec3.create();
    Transform.toEuler(euler, this._rotation);
    vec3.scale(this._rotationInDegrees, euler, 180 / Math.PI);
  }

  /**
   * Converts an external quaternion to Euler angles in degrees.
   * @param {quat} q The input quaternion.
   * @returns {vec3} The Euler angles in degrees.
   */
  public getEulerFromQuat(q: quat): vec3 {
    const eulerRadians = vec3.create();
    Transform.toEuler(eulerRadians, q);
    vec3.scale(eulerRadians, eulerRadians, 180 / Math.PI);
    return eulerRadians;
  }

  /**
   * The rotation of a transform matrix, right with any scale. gl-matrix 3.4's
   * `mat4.getRotation` is wrong when the scale is not the same on every axis
   * (it returns a quaternion that is not even unit length).
   * @param {quat} out The output quaternion.
   * @param {mat4} m The input transformation matrix.
   * @returns {quat} The normalized quaternion representing the rotation.
   */
  static rotationOf(out: quat, m: mat4): quat {
    const sx = Math.hypot(m[0], m[1], m[2]) || 1, sy = Math.hypot(m[4], m[5], m[6]) || 1, sz = Math.hypot(m[8], m[9], m[10]) || 1;
    // A mirrored matrix (negative determinant): take the mirror as a negative x scale.
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
    const kx = det < 0 ? -1 / sx : 1 / sx;
    const r = mat3.fromValues(m[0] * kx, m[1] * kx, m[2] * kx, m[4] / sy, m[5] / sy, m[6] / sy, m[8] / sz, m[9] / sz, m[10] / sz);
    return quat.normalize(out, quat.fromMat3(out, r));
  }

  /**
   * A helper function to convert a quaternion to Euler angles in radians.
   * @param {vec3} out The output vector to store Euler angles (in radians).
   * @param {quat} q The input quaternion.
   */
  private static toEuler(out: vec3, q: quat): void {
    const x = q[0],
      y = q[1],
      z = q[2],
      w = q[3];
    const sinPitch = Math.max(-1, Math.min(1, 2 * (w * y - z * x)));
    out[0] = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y));
    out[1] = Math.asin(sinPitch);
    out[2] = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z));
  }
}

Object.defineProperty(Transform.prototype, 'position', {
  get: function () {
    return this.localPosition;
  },
});
Object.defineProperty(Transform.prototype, 'rotation', {
  get: function () {
    return this.localRotation;
  },
});
Object.defineProperty(Transform.prototype, 'rotationQuat', {
  get: function () {
    return this.localRotationQuat;
  },
});