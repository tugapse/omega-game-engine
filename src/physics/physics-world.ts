import { quat, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { SceneEntity } from '../entities/entity';
import { SceneEntityBehaviour } from '../interfaces/scene-behaviour';
import { ColliderBehaviour } from './collider-behaviour';
import { BackendColliderDesc, ColliderShape, PhysicsBackend, PhysicsBackendWorld, RigidBodyType } from './physics-backend';
import { RigidBodyBehaviour } from './rigid-body-behaviour';

/**
 * @interface PhysicsWorldOptions
 * @description Configuration options for initializing the physics world.
 */
export interface PhysicsWorldOptions {
  /** Default 0, -9.81, 0. */
  gravity?: ArrayLike<number>;
  /** Seconds per physics step. Default 1/60. */
  fixedTimeStep?: number;
  /** Steps at most per call to step(), so a slow frame does not snowball. Default 5. */
  maxSubSteps?: number;
  /** Draw dynamic bodies between the last two steps, for smooth motion. Default true. */
  interpolate?: boolean;
}

/**
 * @interface ContactEvent
 * @description Data structure representing a contact event between two colliders.
 */
export interface ContactEvent {
  a: ColliderBehaviour;
  b: ColliderBehaviour;
  /** True when the contact starts, false when it ends. */
  started: boolean;
}

/**
 * @interface ContactForceEvent
 * @description Data structure representing a contact force event between two colliders.
 */
export interface ContactForceEvent {
  a: ColliderBehaviour;
  b: ColliderBehaviour;
  /** Total contact force in newtons, above the colliders' threshold. */
  force: number;
}

/**
 * @interface RaycastHit
 * @description Information returned when a raycast successfully intersects a collider.
 */
export interface RaycastHit {
  collider: ColliderBehaviour;
  entity: SceneEntity;
  distance: number;
  point: vec3;
  normal: vec3;
}

/**
 * A physics simulation driven by a {@link PhysicsBackend}. Add it to a scene
 * (`scene.addBehaviour(world)`) to step it every frame, or call
 * {@link step} yourself. Entities take part through
 * {@link RigidBodyBehaviour} and {@link ColliderBehaviour}, which join the
 * world given to them, or else {@link PhysicsWorld.main}.
 *
 * Bodies and colliders are created at the start of the next step (or by
 * {@link flush}), so set an entity's transform before then.
 * @class PhysicsWorld
 */
export class PhysicsWorld extends EntityBehaviour implements SceneEntityBehaviour {
  /** The world bodies and colliders join when none is given. The first world created. */
  static main: PhysicsWorld | null = null;

  protected override _className = 'PhysicsWorld';

  readonly backend: PhysicsBackend;
  fixedTimeStep: number;
  maxSubSteps: number;
  interpolate: boolean;
  /** Multiplies the time given to step(); 0.25 = slow motion. */
  timeScale = 1;
  paused = false;

  private readonly world: PhysicsBackendWorld;
  private readonly _gravity: vec3;
  private accumulator = 0;
  private readonly bodies = new Set<RigidBodyBehaviour>();
  private readonly pendingBodies = new Set<RigidBodyBehaviour>();
  private readonly pendingColliders = new Set<ColliderBehaviour>();
  private readonly colliders = new Map<number, ColliderBehaviour>();
  private readonly contactListeners = new Set<(e: ContactEvent) => void>();
  private readonly forceListeners = new Set<(e: ContactForceEvent) => void>();
  private readonly stepListeners = new Set<(dt: number) => void>();

  /**
   * Creates an instance of PhysicsWorld.
   * @param backend The physics backend implementation to use.
   * @param options Configuration options for the physics world.
   */
  constructor(backend: PhysicsBackend, options: PhysicsWorldOptions = {}) {
    super();
    this.backend = backend;
    this._gravity = vec3.fromValues(...((options.gravity ?? [0, -9.81, 0]) as [number, number, number]));
    this.fixedTimeStep = options.fixedTimeStep ?? 1 / 60;
    this.maxSubSteps = options.maxSubSteps ?? 5;
    this.interpolate = options.interpolate ?? true;
    this.world = backend.createWorld(this._gravity);
    PhysicsWorld.main ??= this;
    this._serializationIgnoreKeys.push('backend', 'world', 'bodies', 'pendingBodies', 'pendingColliders',
      'colliders', 'contactListeners', 'forceListeners', 'stepListeners', 'accumulator', 'gone');
  }

  /**
   * Gets the current gravity vector of the world.
   * @returns {vec3} A clone of the gravity vector.
   */
  get gravity(): vec3 {
    return vec3.clone(this._gravity);
  }

  /**
   * Sets the gravity vector for the physics world.
   * @param {vec3} value The new gravity vector.
   */
  set gravity(value: vec3) {
    vec3.copy(this._gravity, value);
    this.world.setGravity(this._gravity);
  }

  /**
   * Registers a listener for contact events.
   * @param {(e: ContactEvent) => void} listener The function to call on contact start/end.
   * @returns {() => void} A function to unsubscribe the listener.
   */
  onContact(listener: (e: ContactEvent) => void): () => void {
    this.contactListeners.add(listener);
    return () => this.contactListeners.delete(listener);
  }

  /**
   * Registers a listener for contact force events.
   * @param {(e: ContactForceEvent) => void} listener The function to call when contact force exceeds the threshold.
   * @returns {() => void} A function to unsubscribe the listener.
   */
  onContactForce(listener: (e: ContactForceEvent) => void): () => void {
    this.forceListeners.add(listener);
    return () => this.forceListeners.delete(listener);
  }

  /**
   * Registers a listener to be called before every fixed step.
   * @param {(dt: number) => void} listener The function to call with the fixed time step duration.
   * @returns {() => void} A function to unsubscribe the listener.
   */
  onBeforeStep(listener: (dt: number) => void): () => void {
    this.stepListeners.add(listener);
    return () => this.stepListeners.delete(listener);
  }

  /**
   * Advances the simulation by `elapsed` seconds (times {@link timeScale}) in
   * fixed steps, then writes the bodies' poses to their entities.
   * @param {number} elapsed The time elapsed since the last update.
   */
  step(elapsed: number): void {
    const dt = this.fixedTimeStep;
    this.accumulator += Math.max(0, elapsed) * this.timeScale;
    let steps = 0;
    // The epsilon absorbs float error, so 0.25 + 0.05 makes 3 steps of 0.1.
    while (this.accumulator >= dt - 1e-9 && steps < this.maxSubSteps) {
      this.stepOnce();
      this.accumulator = Math.max(0, this.accumulator - dt);
      steps++;
    }
    // Too far behind: drop the rest instead of catching up next frame.
    if (steps === this.maxSubSteps) this.accumulator = Math.min(this.accumulator, dt);
    this.writeTransforms(this.interpolate ? this.accumulator / dt : 1);
  }

  /**
   * Executes exactly one fixed physics step, without interpolation. Useful for testing or replays.
   */
  stepOnce(): void {
    this.flush();
    for (const listener of this.stepListeners) listener(this.fixedTimeStep);
    for (const body of this.bodies) {
      if (body.bodyType === RigidBodyType.Kinematic && body.transform) {
        this.world.setKinematicTarget(body._handle, body.transform.worldPosition, body.transform.worldRotationQuat);
      }
    }
    this.world.step(this.fixedTimeStep);
    for (const body of this.bodies) {
      if (body.bodyType !== RigidBodyType.Dynamic) continue;
      vec3.copy(body._prevPosition, body._position);
      quat.copy(body._prevRotation, body._rotation);
      this.world.getBodyPose(body._handle, body._position, body._rotation);
    }
    this.dispatchEvents();
    this.writeTransforms(1);
  }

  /**
   * Processes all bodies and colliders added or modified since the last step,
   * creating or updating them in the physics backend.
   */
  flush(): void {
    for (const body of this.pendingBodies) this.createBody(body);
    this.pendingBodies.clear();
    if (!this.pendingColliders.size) return;
    const groups = new Map<RigidBodyBehaviour | null, ColliderBehaviour[]>();
    for (const collider of this.pendingColliders) {
      const body = PhysicsWorld.findBody(collider.parent);
      const key = body && body._handle >= 0 ? body : null;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(collider);
    }
    this.pendingColliders.clear();
    for (const [body, list] of groups) {
      for (const collider of list) this.createCollider(collider, body, body && body.mass > 0 ? body.mass / list.length : 0);
    }
  }

  /**
   * Performs a raycast against the physics world.
   * @param {vec3} origin The starting point of the ray.
   * @param {vec3} direction The direction vector of the ray.
   * @param {number} [maxDistance=1000] The maximum distance to check.
   * @param {boolean} [solid=true] Whether to only check solid colliders.
   * @param {SceneEntity | null} [ignore=null] An entity whose colliders the ray passes through: a character
   *   looking for the ground or a wall from inside its own body.
   * @param {boolean} [sensors=true] Whether it also hits sensors, which nothing bumps into.
   * @returns {RaycastHit | null} The hit information, or null if no intersection occurs.
   */
  raycast(origin: vec3, direction: vec3, maxDistance = 1000, solid = true, ignore: SceneEntity | null = null, sensors = true): RaycastHit | null {
    const skip = ignore ? [...this.colliders].filter(([, c]) => c.parent === ignore).map(([handle]) => handle) : undefined;
    const hit = this.world.raycast(origin, direction, maxDistance, solid, skip, sensors);
    const collider = hit && this.colliders.get(hit.collider);
    if (!hit || !collider) return null;
    return { collider, entity: collider.parent, distance: hit.distance, point: hit.point, normal: hit.normal };
  }

  // --- scene behaviour hooks ---

  /**
   * Called before the scene updates. Steps the physics simulation if not paused.
   * @param {number} elapsed The time elapsed since the last update.
   */
  beforeUpdate(elapsed: number): void {
    if (!this.paused) this.step(elapsed);
  }
  /**
   * Called after the scene updates.
   */
  afterUpdate(): void {}
  /**
   * Called before the scene draws.
   */
  beforeDraw(): void {}
  /**
   * Called after the scene draws.
   */
  afterDraw(): void {}

  /** Destroying again does nothing (a scene can be destroyed twice, and the backend world must be freed once). */
  private gone = false;

  /**
   * Cleans up all physics resources associated with this world, including
   * destroying the backend world instance.
   */
  override destroy(): void {
    if (this.gone) return;
    this.gone = true;
    for (const body of this.bodies) body._handle = -1;
    for (const collider of this.colliders.values()) collider._handle = -1;
    this.bodies.clear();
    this.colliders.clear();
    this.pendingBodies.clear();
    this.pendingColliders.clear();
    this.world.destroy();
    if (PhysicsWorld.main === this) PhysicsWorld.main = null;
  }

  // --- used by the behaviours ---

  /** @internal @returns {PhysicsBackendWorld} The underlying physics world instance. */
  _backendWorld(): PhysicsBackendWorld {
    return this.world;
  }

  /** @internal Adds a body to the pending list if it hasn't been initialized. */
  _addBody(body: RigidBodyBehaviour): void {
    // initialize() can run twice (addBehaviour, then the entity's initialize).
    if (body._handle < 0) this.pendingBodies.add(body);
  }

  /** @internal Removes a body from the pending list and cleans up its associated colliders. */
  _removeBody(body: RigidBodyBehaviour): void {
    this.pendingBodies.delete(body);
    if (body._handle < 0) return;
    // The backend removes the body's colliders with it.
    for (const [handle, collider] of this.colliders) {
      if (collider._body === body) {
        this.colliders.delete(handle);
        collider._handle = -1;
        collider._body = null;
      }
    }
    this.world.removeBody(body._handle);
    this.bodies.delete(body);
    body._handle = -1;
  }

  /** @internal Adds a collider to the pending list if it hasn't been initialized. */
  _addCollider(collider: ColliderBehaviour): void {
    if (collider._handle < 0) this.pendingColliders.add(collider);
  }

  /** @internal Removes a collider from the pending list and cleans up its backend handle. */
  _removeCollider(collider: ColliderBehaviour): void {
    this.pendingColliders.delete(collider);
    if (collider._handle < 0) return;
    this.world.removeCollider(collider._handle);
    this.colliders.delete(collider._handle);
    collider._handle = -1;
    collider._body = null;
  }

  /**
   * Creates a physics body in the backend world from a RigidBodyBehaviour.
   * @param {RigidBodyBehaviour} body The body to create.
   */
  private createBody(body: RigidBodyBehaviour): void {
    const t = body.transform;
    if (!t) return;
    const position = t.worldPosition, rotation = t.worldRotationQuat;
    body._handle = this.world.createBody({
      type: body.bodyType, position, rotation,
      linearDamping: body.linearDamping, angularDamping: body.angularDamping,
      ccd: body.ccd, gravityScale: body.gravityScale, canSleep: body.canSleep,
      freezePosition: body.freezePosition, freezeRotation: body.freezeRotation,
    });
    body._resetPose(position, rotation);
    this.bodies.add(body);
  }

  /**
   * Creates a collider in the backend world from a ColliderBehaviour, linking it to a body if provided.
   * @param {ColliderBehaviour} collider The collider to create.
   * @param {RigidBodyBehaviour | null} body The associated rigid body, or null if static.
   * @param {number} shareOfMass The mass to use if the body is null.
   */
  private createCollider(collider: ColliderBehaviour, body: RigidBodyBehaviour | null, shareOfMass: number): void {
    const t = collider.transform;
    if (!t) return;
    const scale = t.worldScale;
    const colliderRotation = t.worldRotationQuat;
    // The offset is in the entity's local space, so it scales and turns with it.
    const offset = vec3.transformQuat(vec3.create(), vec3.mul(vec3.create(), vec3.fromValues(collider.offset[0], collider.offset[1], collider.offset[2]), scale), colliderRotation);
    const worldPosition = vec3.add(vec3.create(), t.worldPosition, offset);
    let position = worldPosition, rotation = colliderRotation;
    if (body) {
      // Relative to the body's pose.
      const inv = quat.invert(quat.create(), body._rotation);
      position = vec3.transformQuat(vec3.create(), vec3.sub(vec3.create(), worldPosition, body._position), inv);
      rotation = quat.mul(quat.create(), inv, colliderRotation);
    }
    const desc: BackendColliderDesc = {
      shape: PhysicsWorld.scaleShape(collider.shape, scale), position, rotation,
      friction: collider.friction, restitution: collider.restitution,
      density: collider.density, mass: collider.mass > 0 ? collider.mass : shareOfMass,
      sensor: collider.sensor, contactEvents: collider.contactEvents,
      contactForceThreshold: collider.contactForceThreshold,
    };
    collider._handle = this.world.createCollider(desc, body ? body._handle : null);
    collider._body = body;
    this.colliders.set(collider._handle, collider);
  }

  /**
   * Updates the world positions and rotations of dynamic bodies based on the simulation state.
   * @param {number} alpha The interpolation factor (1 for full step, 0 for previous step).
   */
  private writeTransforms(alpha: number): void {
    const p = vec3.create(), r = quat.create();
    for (const body of this.bodies) {
      if (body.bodyType !== RigidBodyType.Dynamic || !body.transform) continue;
      if (alpha >= 1) {
        vec3.copy(p, body._position);
        quat.copy(r, body._rotation);
      } else {
        vec3.lerp(p, body._prevPosition, body._position, alpha);
        quat.slerp(r, body._prevRotation, body._rotation, alpha);
      }
      body.transform.worldPosition = p;
      body.transform.worldRotationQuat = r;
    }
  }

  /**
   * Dispatches contact and force events gathered from the physics backend to registered listeners.
   */
  private dispatchEvents(): void {
    this.world.drainEvents(
      (ha, hb, started) => {
        const a = this.colliders.get(ha), b = this.colliders.get(hb);
        if (!a || !b) return;
        const e: ContactEvent = { a, b, started };
        a.onContact?.(e, b);
        b.onContact?.(e, a);
        for (const listener of this.contactListeners) listener(e);
      },
      (ha, hb, force) => {
        const a = this.colliders.get(ha), b = this.colliders.get(hb);
        if (!a || !b) return;
        const e: ContactForceEvent = { a, b, force };
        for (const listener of this.forceListeners) listener(e);
      },
    );
  }

  /**
   * The rigid body on the entity, or else on its nearest ancestor.
   * @param {SceneEntity | undefined} entity The entity to start the search from.
   * @returns {RigidBodyBehaviour | null} The found RigidBodyBehaviour, or null.
   */
  private static findBody(entity: SceneEntity | undefined): RigidBodyBehaviour | null {
    for (let t = entity?.transform; t; t = t.parent ?? undefined) {
      const body = t.parentEntity?.getBehaviour(RigidBodyBehaviour);
      if (body) return body;
    }
    return null;
  }

  /**
   * Scales a base collider shape according to the entity's world scale.
   * @param {ColliderShape} shape The original collider shape.
   * @param {vec3} s The world scale vector of the entity.
   * @returns {ColliderShape} The scaled collider shape.
   */
  private static scaleShape(shape: ColliderShape, s: vec3): ColliderShape {
    const sx = Math.abs(s[0]), sy = Math.abs(s[1]), sz = Math.abs(s[2]);
    switch (shape.type) {
      case 'sphere': return { type: 'sphere', radius: shape.radius * Math.max(sx, sy, sz) };
      case 'box': return { type: 'box', halfExtents: [shape.halfExtents[0] * sx, shape.halfExtents[1] * sy, shape.halfExtents[2] * sz] };
      case 'capsule':
      case 'cylinder': return { type: shape.type, halfHeight: shape.halfHeight * sy, radius: shape.radius * Math.max(sx, sz) };
      case 'convexHull': return { type: 'convexHull', points: shape.points.map((x, i) => x * [sx, sy, sz][i % 3]) };
      case 'trimesh': return { type: 'trimesh', vertices: shape.vertices.map((x, i) => x * [sx, sy, sz][i % 3]), indices: shape.indices };
      case 'heightfield': return {
        type: 'heightfield', rows: shape.rows, cols: shape.cols, size: [shape.size[0] * sx, shape.size[1] * sz],
        heights: sy === 1 ? shape.heights : Array.from(shape.heights, (h) => h * sy),
      };
    }
  }
}

