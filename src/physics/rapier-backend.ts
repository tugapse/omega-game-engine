import { quat, vec3 } from 'gl-matrix';
import type * as RapierModule from '@dimforge/rapier3d-compat';
import {
  BackendBodyDesc, BackendColliderDesc, BackendRaycastHit, ColliderShape,
  PhysicsBackend, PhysicsBackendWorld, RigidBodyType,
} from './physics-backend';

type R = typeof RapierModule;

/**
 * The Rapier 3D backend. The engine does not import Rapier: the game passes
 * the module in, so the WebAssembly is only loaded by games that use physics.
 *
 * ```ts
 * import RAPIER from '@dimforge/rapier3d-compat';
 * const world = new PhysicsWorld(await RapierBackend.load(RAPIER));
 * ```
 */
export class RapierBackend implements PhysicsBackend {
  readonly name = 'rapier';
  private readonly rapier: R;

  /** `rapier` = the `@dimforge/rapier3d-compat` module, already initialised. */
  constructor(rapier: object) {
    this.rapier = rapier as R;
  }

  /** Initialises the module (loads the WebAssembly) and returns the backend. */
  static async load(rapier: { init(): Promise<void> }): Promise<RapierBackend> {
    await rapier.init();
    return new RapierBackend(rapier);
  }

  /**
   * Creates a new physics world instance using the Rapier backend.
   * @param gravity The gravitational acceleration vector.
   * @returns An instance of PhysicsBackendWorld.
   */
  createWorld(gravity: vec3): PhysicsBackendWorld {
    return new RapierWorld(this.rapier, gravity);
  }
}

/**
 * Helper function to convert an array-like structure into a vec3 object.
 * @param a The array-like structure containing [x, y, z].
 * @returns An object representing a 3D vector {x, y, z}.
 */
const v = (a: ArrayLike<number>) => ({ x: a[0], y: a[1], z: a[2] });
/**
 * Helper function to convert an array-like structure into a quat object.
 * @param a The array-like structure containing [x, y, z, w].
 * @returns An object representing a quaternion {x, y, z, w}.
 */
const q = (a: ArrayLike<number>) => ({ x: a[0], y: a[1], z: a[2], w: a[3] });

/**
 * Implements the PhysicsBackendWorld interface using the Rapier 3D physics engine.
 */
class RapierWorld implements PhysicsBackendWorld {
  private readonly world: RapierModule.World;
  private readonly events: RapierModule.EventQueue;

  /**
   * Creates an instance of RapierWorld.
   * @param R The initialized Rapier module instance.
   * @param gravity The initial gravity vector.
   */
  constructor(private readonly R: R, gravity: vec3) {
    this.world = new R.World(v(gravity));
    this.events = new R.EventQueue(true);
  }

  /**
   * Sets the gravitational force applied to the physics world.
   * @param gravity The new gravity vector.
   */
  setGravity(gravity: vec3): void {
    this.world.gravity = v(gravity);
  }

  /**
   * Advances the physics simulation by a given time step.
   * @param dt The time delta in seconds.
   */
  step(dt: number): void {
    this.world.timestep = dt;
    this.world.step(this.events);
  }

  /**
   * Creates a rigid body in the physics world.
   * @param d The description of the body to create.
   * @returns The handle (ID) of the newly created rigid body.
   */
  createBody(d: BackendBodyDesc): number {
    const { RigidBodyDesc } = this.R;
    const desc = d.type === RigidBodyType.Dynamic ? RigidBodyDesc.dynamic()
      : d.type === RigidBodyType.Kinematic ? RigidBodyDesc.kinematicPositionBased()
        : RigidBodyDesc.fixed();
    desc.setTranslation(d.position[0], d.position[1], d.position[2])
      .setRotation(q(d.rotation))
      .setLinearDamping(d.linearDamping)
      .setAngularDamping(d.angularDamping)
      .setCcdEnabled(d.ccd)
      .setGravityScale(d.gravityScale)
      .setCanSleep(d.canSleep);
    return this.world.createRigidBody(desc).handle;
  }

  /**
   * Removes a rigid body from the physics world using its handle.
   * @param body The handle of the body to remove.
   */
  removeBody(body: number): void {
    const b = this.world.getRigidBody(body);
    if (b) this.world.removeRigidBody(b);
  }

  /**
   * Creates a collider attached to a rigid body (or none).
   * @param d The description of the collider to create.
   * @param body The handle of the rigid body this collider should be attached to, or null if it's a static collider.
   * @returns The handle (ID) of the newly created collider.
   */
  createCollider(d: BackendColliderDesc, body: number | null): number {
    const desc = this.shapeDesc(d.shape);
    desc.setTranslation(d.position[0], d.position[1], d.position[2])
      .setRotation(q(d.rotation))
      .setFriction(d.friction)
      .setRestitution(d.restitution)
      .setSensor(d.sensor);
    if (d.mass > 0) desc.setMass(d.mass);
    else desc.setDensity(d.density);
    let events = 0;
    if (d.contactEvents) events |= this.R.ActiveEvents.COLLISION_EVENTS;
    if (d.contactForceThreshold >= 0) {
      events |= this.R.ActiveEvents.CONTACT_FORCE_EVENTS;
      desc.setContactForceEventThreshold(d.contactForceThreshold);
    }
    if (events) desc.setActiveEvents(events);
    const parent = body === null ? undefined : this.world.getRigidBody(body);
    return this.world.createCollider(desc, parent).handle;
  }

  /**
   * Converts a generic ColliderShape description into a RapierColliderDesc.
   * @param shape The ColliderShape object containing shape data.
   * @returns The corresponding RapierModule.ColliderDesc.
   * @throws {Error} If the convex hull points are degenerate.
   */
  private shapeDesc(shape: ColliderShape): RapierModule.ColliderDesc {
    const { ColliderDesc } = this.R;
    switch (shape.type) {
      case 'sphere': return ColliderDesc.ball(shape.radius);
      case 'box': return ColliderDesc.cuboid(shape.halfExtents[0], shape.halfExtents[1], shape.halfExtents[2]);
      case 'capsule': return ColliderDesc.capsule(shape.halfHeight, shape.radius);
      case 'cylinder': return ColliderDesc.cylinder(shape.halfHeight, shape.radius);
      case 'convexHull': {
        const desc = ColliderDesc.convexHull(new Float32Array(shape.points));
        if (!desc) throw new Error('Physics: the convex hull points are degenerate');
        return desc;
      }
      case 'trimesh': return ColliderDesc.trimesh(new Float32Array(shape.vertices), new Uint32Array(shape.indices));
      case 'heightfield': {
        // Rapier wants the matrix column by column, its rows along z.
        const { rows, cols, heights } = shape;
        const m = new Float32Array((rows + 1) * (cols + 1));
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) m[i * (rows + 1) + j] = heights[j * (cols + 1) + i];
        return ColliderDesc.heightfield(rows, cols, m, { x: shape.size[0], y: 1, z: shape.size[1] });
      }
    }
  }

  /**
   * Removes a collider from the physics world using its handle.
   * @param collider The handle of the collider to remove.
   */
  removeCollider(collider: number): void {
    const c = this.world.getCollider(collider);
    if (c) this.world.removeCollider(c, true);
  }

  /**
   * Retrieves the RapierModule.RigidBody associated with a given handle.
   * @param handle The handle of the rigid body.
   * @returns The RapierModule.RigidBody instance.
   */
  private body(handle: number): RapierModule.RigidBody {
    return this.world.getRigidBody(handle);
  }

  /**
   * Retrieves the current pose (position and rotation) of a rigid body.
   * @param body The handle of the body.
   * @param position An output vector to store the position.
   * @param rotation An output quaternion to store the rotation.
   */
  getBodyPose(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    const t = b.translation(), r = b.rotation();
    vec3.set(position, t.x, t.y, t.z);
    quat.set(rotation, r.x, r.y, r.z, r.w);
  }

  /**
   * Sets the pose (position and rotation) of a rigid body.
   * @param body The handle of the body.
   * @param position The new position vector.
   * @param rotation The new rotation quaternion.
   */
  setBodyPose(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    b.setTranslation(v(position), true);
    b.setRotation(q(rotation), true);
  }

  /**
   * Sets the target pose for a kinematic body.
   * @param body The handle of the body.
   * @param position The target position vector.
   * @param rotation The target rotation quaternion.
   */
  setKinematicTarget(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    b.setNextKinematicTranslation(v(position));
    b.setNextKinematicRotation(q(rotation));
  }

  /**
   * Retrieves the linear velocity of a rigid body.
   * @param body The handle of the body.
   * @param out An output vector to store the linear velocity.
   * @returns The output vector containing the linear velocity.
   */
  getLinearVelocity(body: number, out: vec3): vec3 {
    const l = this.body(body).linvel();
    return vec3.set(out, l.x, l.y, l.z);
  }

  /**
   * Sets the linear velocity of a rigid body.
   * @param body The handle of the body.
   * @param velocity The new linear velocity vector.
   */
  setLinearVelocity(body: number, velocity: vec3): void {
    this.body(body).setLinvel(v(velocity), true);
  }

  /**
   * Retrieves the angular velocity of a rigid body.
   * @param body The handle of the body.
   * @param out An output vector to store the angular velocity.
   * @returns The output vector containing the angular velocity.
   */
  getAngularVelocity(body: number, out: vec3): vec3 {
    const a = this.body(body).angvel();
    return vec3.set(out, a.x, a.y, a.z);
  }

  /**
   * Sets the angular velocity of a rigid body.
   * @param body The handle of the body.
   * @param velocity The new angular velocity vector.
   */
  setAngularVelocity(body: number, velocity: vec3): void {
    this.body(body).setAngvel(v(velocity), true);
  }

  /**
   * Applies an impulse to a rigid body.
   * @param body The handle of the body.
   * @param impulse The impulse vector.
   * @param point Optional point of application (in world space).
   */
  applyImpulse(body: number, impulse: vec3, point?: vec3): void {
    if (point) this.body(body).applyImpulseAtPoint(v(impulse), v(point), true);
    else this.body(body).applyImpulse(v(impulse), true);
  }

  /**
   * Applies a torque impulse to a rigid body.
   * @param body The handle of the body.
   * @param impulse The torque impulse vector.
   */
  applyTorqueImpulse(body: number, impulse: vec3): void {
    this.body(body).applyTorqueImpulse(v(impulse), true);
  }

  /**
   * Applies a continuous force to a rigid body.
   * @param body The handle of the body.
   * @param force The force vector.
   */
  addForce(body: number, force: vec3): void {
    this.body(body).addForce(v(force), true);
  }

  /**
   * Resets all accumulated forces on a rigid body.
   * @param body The handle of the body.
   */
  resetForces(body: number): void {
    this.body(body).resetForces(true);
  }

  /**
   * Checks if a rigid body is currently sleeping (inactive).
   * @param body The handle of the body.
   * @returns True if the body is sleeping, false otherwise.
   */
  isSleeping(body: number): boolean {
    return this.body(body).isSleeping();
  }

  /**
   * Wakes up a sleeping rigid body.
   * @param body The handle of the body.
   */
  wakeUp(body: number): void {
    this.body(body).wakeUp();
  }

  /**
   * Performs a raycast against the physics world.
   * @param origin The starting point of the ray.
   * @param direction The direction vector of the ray.
   * @param maxDistance The maximum distance to check.
   * @param solid If true, only solid colliders are hit.
   * @returns A BackendRaycastHit object if a collision occurs, or null otherwise.
   */
  raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean): BackendRaycastHit | null {
    const dir = vec3.normalize(vec3.create(), direction);
    const hit = this.world.castRayAndGetNormal(new this.R.Ray(v(origin), v(dir)), maxDistance, solid);
    if (!hit) return null;
    const distance = hit.timeOfImpact;
    return {
      collider: hit.collider.handle,
      distance,
      point: vec3.scaleAndAdd(vec3.create(), origin, dir, distance),
      normal: vec3.fromValues(hit.normal.x, hit.normal.y, hit.normal.z),
    };
  }

  /**
   * Drains all accumulated collision and contact force events from the physics world.
   * @param onContact Callback for collision events (body A, body B, started).
   * @param onContactForce Callback for contact force events (collider 1, collider 2, total force magnitude).
   */
  drainEvents(
    onContact: (a: number, b: number, started: boolean) => void,
    onContactForce: (a: number, b: number, force: number) => void,
  ): void {
    this.events.drainCollisionEvents((a, b, started) => onContact(a, b, started));
    this.events.drainContactForceEvents((e) => onContactForce(e.collider1(), e.collider2(), e.totalForceMagnitude()));
  }

  /**
   * Cleans up all resources held by the physics world and event queue.
   */
  destroy(): void {
    this.events.free();
    this.world.free();
  }
}