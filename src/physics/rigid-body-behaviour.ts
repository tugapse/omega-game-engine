import { quat, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { AxisFlags, RigidBodyType } from './physics-backend';
import { PhysicsWorld } from './physics-world';

/**
 * Makes an entity a rigid body of a {@link PhysicsWorld}. Its shape comes from
 * the {@link ColliderBehaviour}s on the entity and on its children.
 *
 * - Dynamic: the world moves the entity; move it yourself only with {@link teleport}.
 * - Kinematic: you move the entity's transform; the body follows and pushes dynamic bodies.
 * - Fixed: placed once, never moves.
 *
 * Change the settings before the body is created (the next step); later changes need a new body,
 * except for the frozen axes: {@link freeze} changes them at any time.
 * @extends EntityBehaviour
 */
export class RigidBodyBehaviour extends EntityBehaviour {
  /**
   * Creates an instance of RigidBodyBehaviour.
   * @returns {RigidBodyBehaviour} A new instance of RigidBodyBehaviour.
   */
  static override instanciate(): RigidBodyBehaviour {
    return new RigidBodyBehaviour();
  }
  protected override _className = 'RigidBodyBehaviour';

  bodyType: RigidBodyType = RigidBodyType.Dynamic;
  /** Total mass in kg, shared by its colliders; 0 = from the colliders' density. */
  mass = 0;
  linearDamping = 0;
  angularDamping = 0.05;
  /** Continuous collision detection, for fast bodies. */
  ccd = false;
  gravityScale = 1;
  canSleep = true;
  /** Axes of the world (x, y, z) that forces and contacts do not move it along. */
  freezePosition: AxisFlags = [false, false, false];
  /** Axes of the world (x, y, z) that forces and contacts do not turn it around: all three keep a character upright. */
  freezeRotation: AxisFlags = [false, false, false];
  /** The world to join; null = PhysicsWorld.main when initialised. */
  world: PhysicsWorld | null = null;

  /** @internal Handle assigned by the physics backend. */
  _handle = -1;
  /** @internal Cached world position of the body. */
  _position = vec3.create();
  /** @internal Cached world rotation of the body. */
  _rotation = quat.create();
  /** @internal Previous world position used for velocity calculation. */
  _prevPosition = vec3.create();
  /** @internal Previous world rotation used for velocity calculation. */
  _prevRotation = quat.create();

  constructor() {
    super();
    this._serializationIgnoreKeys.push('world', '_handle', '_position', '_rotation', '_prevPosition', '_prevRotation');
  }

  /**
   * Initializes the rigid body by joining it to the physics world.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    this.world ??= PhysicsWorld.main;
    // A scene being edited (not running, or not yet joined) has no world yet: it joins one when it runs.
    if (!this.world && this.parent?.scene?.isRunning) console.warn('RigidBodyBehaviour: no PhysicsWorld; create one before adding bodies.');
    this.world?._addBody(this);
    return super.initialize();
  }

  /**
   * Removes the rigid body from the physics world upon destruction.
   */
  override destroy(): void {
    this.world?._removeBody(this);
  }

  /**
   * Checks if the body has been successfully created and registered in the physics simulation.
   * @returns {boolean} True if the body handle is valid.
   */
  get created(): boolean {
    return this._handle >= 0;
  }

  /**
   * Checks if the physics body is currently sleeping (inactive).
   * @returns {boolean} True if the body is sleeping.
   */
  get isSleeping(): boolean {
    return this.backend() ? this.backend()!.isSleeping(this._handle) : false;
  }

  /**
   * Wakes up the physics body, forcing it to become active in the simulation.
   */
  wakeUp(): void {
    this.backend()?.wakeUp(this._handle);
  }

  /**
   * Retrieves the linear velocity of the body.
   * @param {vec3} out - The vector to store the resulting velocity.
   * @returns {vec3} The linear velocity vector.
   */
  getLinearVelocity(out = vec3.create()): vec3 {
    return this.backend()?.getLinearVelocity(this._handle, out) ?? vec3.zero(out);
  }

  /**
   * Sets the linear velocity of the body.
   * @param {vec3} velocity - The desired linear velocity.
   */
  setLinearVelocity(velocity: vec3): void {
    this.backend()?.setLinearVelocity(this._handle, velocity);
  }

  /**
   * Retrieves the angular velocity of the body.
   * @param {vec3} out - The vector to store the resulting angular velocity.
   * @returns {vec3} The angular velocity vector.
   */
  getAngularVelocity(out = vec3.create()): vec3 {
    return this.backend()?.getAngularVelocity(this._handle, out) ?? vec3.zero(out);
  }

  /**
   * Sets the angular velocity of the body.
   * @param {vec3} velocity - The desired angular velocity in radians per second.
   */
  setAngularVelocity(velocity: vec3): void {
    this.backend()?.setAngularVelocity(this._handle, velocity);
  }

  /**
   * Changes the frozen axes, also of a body that is moving: it stops along the ones that freeze.
   * @param {AxisFlags} position - The axes of the world it does not move along.
   * @param {AxisFlags} rotation - The axes of the world it does not turn around.
   */
  freeze(position: AxisFlags, rotation: AxisFlags): void {
    this.freezePosition = [...position];
    this.freezeRotation = [...rotation];
    const world = this.backend();
    if (!world) return;
    const still = (velocity: vec3, frozen: AxisFlags) =>
      vec3.fromValues(frozen[0] ? 0 : velocity[0], frozen[1] ? 0 : velocity[1], frozen[2] ? 0 : velocity[2]);
    world.setFrozenAxes(this._handle, position, rotation);
    if (this.bodyType !== RigidBodyType.Dynamic) return;
    world.setLinearVelocity(this._handle, still(this.getLinearVelocity(), position));
    world.setAngularVelocity(this._handle, still(this.getAngularVelocity(), rotation));
  }

  /**
   * Applies an instantaneous impulse to the body.
   * @param {vec3} impulse - The impulse vector (change in momentum).
   * @param {vec3} [point] - Optional world point where the impulse is applied.
   */
  applyImpulse(impulse: vec3, point?: vec3): void {
    this.backend()?.applyImpulse(this._handle, impulse, point);
  }

  /**
   * Applies an instantaneous torque impulse to the body.
   * @param {vec3} impulse - The torque impulse vector.
   */
  applyTorqueImpulse(impulse: vec3): void {
    this.backend()?.applyTorqueImpulse(this._handle, impulse);
  }

  /**
   * Adds a continuous force (in Newtons) to be applied every physics step until forces are reset.
   * @param {vec3} force - The force vector.
   */
  addForce(force: vec3): void {
    this.backend()?.addForce(this._handle, force);
  }

  /**
   * Resets all accumulated forces applied to the body for the current physics step.
   */
  resetForces(): void {
    this.backend()?.resetForces(this._handle);
  }

  /**
   * Moves the body and its entity instantly to a new position and rotation, preserving current velocities.
   * @param {vec3} position - The target world position.
   * @param {quat} [rotation] - The target world rotation quaternion. Defaults to the current rotation.
   */
  teleport(position: vec3, rotation: quat = this.transform.worldRotationQuat): void {
    this.transform.worldPosition = position;
    this.transform.worldRotationQuat = rotation;
    const world = this.backend();
    if (!world) return;
    world.setBodyPose(this._handle, position, rotation);
    this._resetPose(position, rotation);
  }

  /**
   * @internal Resets the internal cached pose variables (_position, _prevPosition, _rotation, _prevRotation)
   * to match the provided world pose.
   * @param {vec3} position - The new world position.
   * @param {quat} rotation - The new world rotation.
   */
  _resetPose(position: vec3, rotation: quat): void {
    vec3.copy(this._position, position);
    vec3.copy(this._prevPosition, position);
    quat.copy(this._rotation, rotation);
    quat.copy(this._prevRotation, rotation);
  }

  /**
   * Retrieves the active physics backend instance associated with this body.
   * Flushes pending body additions if the handle is invalid.
   * @returns {PhysicsWorld['_backendWorld']} The backend world instance, or null if not initialized.
   */
  private backend() {
    if (!this.world) return null;
    if (this._handle < 0) this.world.flush();
    return this._handle >= 0 ? this.world._backendWorld() : null;
  }

  /**
   * Serializes the rigid body state into a JSON structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      ...this.serializeAutomatically(),
      freezePosition: [...this.freezePosition],
      freezeRotation: [...this.freezeRotation],
    };
  }

  /**
   * Deserializes the rigid body state from a JSON structure.
   * @param {JsonSerializedData} jsonObject - The data to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { freezePosition, freezeRotation, ...rest } = jsonObject;
    this.deserializeAutomatically(rest as JsonSerializedData);
    this.freezePosition = RigidBodyBehaviour.readAxes(freezePosition);
    this.freezeRotation = RigidBodyBehaviour.readAxes(freezeRotation);
  }

  /** Scenes saved before there were frozen axes have none. */
  private static readAxes(value: unknown): AxisFlags {
    const axes = Array.isArray(value) ? value : [];
    return [axes[0] === true, axes[1] === true, axes[2] === true];
  }
}