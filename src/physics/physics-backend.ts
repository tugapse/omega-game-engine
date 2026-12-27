import { quat, vec3 } from 'gl-matrix';

/**
 * The contract between Omega's physics API and a physics engine. The engine
 * code (PhysicsWorld, RigidBodyBehaviour, ColliderBehaviour) only talks to
 * these interfaces, so the engine behind them (Rapier today) can be swapped
 * by writing another backend. Bodies and colliders are plain numeric handles.
 */
export interface PhysicsBackend {
  /** A short name, e.g. "rapier". */
  readonly name: string;
  /**
   * Creates a new physics simulation world with the specified gravity.
   * @param gravity The gravitational acceleration vector.
   * @returns An instance of PhysicsBackendWorld representing the new simulation world.
   */
  createWorld(gravity: vec3): PhysicsBackendWorld;
}

/** How a rigid body moves. */
export enum RigidBodyType {
  /** Moved by forces, gravity and contacts. */
  Dynamic = 'dynamic',
  /** Never moves (floors, walls). */
  Fixed = 'fixed',
  /** Moved by code through its entity's transform; pushes dynamic bodies but is not pushed. */
  Kinematic = 'kinematic',
}

/** A collision shape, in the collider's own space (centred on it). Sizes in world units. */
export type ColliderShape =
  | { type: 'sphere'; radius: number }
  | { type: 'box'; halfExtents: [number, number, number] }
  /** Along the Y axis: halfHeight is the straight part, without the caps. */
  | { type: 'capsule'; halfHeight: number; radius: number }
  /** Along the Y axis. */
  | { type: 'cylinder'; halfHeight: number; radius: number }
  /** Flat x, y, z list of points; the shape is their convex hull. */
  | { type: 'convexHull'; points: number[] }
  /** Triangle mesh, for fixed bodies only (no volume, so no mass). */
  | { type: 'trimesh'; vertices: number[]; indices: number[] }
  /**
   * A grid of heights, for fixed bodies only (terrain chunks): (cols+1) ×
   * (rows+1) heights, row by row along z (heights[j·(cols+1) + i], i along x),
   * spanning size[0] along x and size[1] along z, centred on the collider.
   * Each cell is split along the diagonal from (i, j) to (i+1, j+1).
   */
  | { type: 'heightfield'; rows: number; cols: number; heights: ArrayLike<number>; size: [number, number] };

/** Something for the x, y and z axes of the world. */
export type AxisFlags = [x: boolean, y: boolean, z: boolean];

/** Description for creating a rigid body in the physics world. */
export interface BackendBodyDesc {
  type: RigidBodyType;
  position: vec3;
  rotation: quat;
  linearDamping: number;
  angularDamping: number;
  /** Continuous collision detection, so fast bodies do not pass through thin ones. */
  ccd: boolean;
  gravityScale: number;
  canSleep: boolean;
  /** Axes of the world the body does not move along. */
  freezePosition: AxisFlags;
  /** Axes of the world the body does not turn around. */
  freezeRotation: AxisFlags;
}

/** Description for creating a collider in the physics world. */
export interface BackendColliderDesc {
  shape: ColliderShape;
  /** Relative to the body, or in world space when the collider has no body. */
  position: vec3;
  rotation: quat;
  friction: number;
  restitution: number;
  density: number;
  /** When above 0, overrides the mass that the density would give. */
  mass: number;
  sensor: boolean;
  /** Reports contact start and end. */
  contactEvents: boolean;
  /** Reports contact forces above this magnitude (newtons); below 0 = off. */
  contactForceThreshold: number;
}

/** Represents a single hit result from a raycast operation. */
export interface BackendRaycastHit {
  collider: number;
  distance: number;
  point: vec3;
  normal: vec3;
}

/** One simulated world inside a backend. */
export interface PhysicsBackendWorld {
  /**
   * Sets the global gravity vector for the simulation world.
   * @param gravity The gravity vector.
   */
  setGravity(gravity: vec3): void;
  /**
   * Advances the simulation by dt seconds.
   * @param dt The time step duration.
   */
  step(dt: number): void;

  /**
   * Creates a new rigid body in the simulation world.
   * @param desc The description of the body to create.
   * @returns A numeric handle identifying the newly created body.
   */
  createBody(desc: BackendBodyDesc): number;
  /**
   * Removes a rigid body from the simulation world.
   * @param body The numeric handle of the body to remove.
   */
  removeBody(body: number): void;
  /**
   * Creates a collider in the simulation world.
   * @param desc The description of the collider.
   * @param body The numeric handle of the body this collider belongs to, or null if it's a fixed world collider.
   * @returns A numeric handle identifying the newly created collider.
   */
  createCollider(desc: BackendColliderDesc, body: number | null): number;
  /**
   * Removes a collider from the simulation world.
   * @param collider The numeric handle of the collider to remove.
   */
  removeCollider(collider: number): void;

  /**
   * Retrieves the current pose (position and rotation) of a body.
   * @param body The numeric handle of the body.
   * @param position Output vector for the body's position.
   * @param rotation Output quaternion for the body's rotation.
   */
  getBodyPose(body: number, position: vec3, rotation: quat): void;
  /**
   * Moves the body instantaneously (a teleport).
   * @param body The numeric handle of the body.
   * @param position The target position.
   * @param rotation The target rotation.
   */
  setBodyPose(body: number, position: vec3, rotation: quat): void;
  /**
   * Sets the target pose for kinematic bodies for the next simulation step.
   * @param body The numeric handle of the kinematic body.
   * @param position The target position.
   * @param rotation The target rotation.
   */
  setKinematicTarget(body: number, position: vec3, rotation: quat): void;

  /**
   * Gets the current linear velocity of a body.
   * @param body The numeric handle of the body.
   * @param out Output vector to store the linear velocity.
   * @returns The linear velocity vector.
   */
  getLinearVelocity(body: number, out: vec3): vec3;
  /**
   * Sets the linear velocity of a body.
   * @param body The numeric handle of the body.
   * @param velocity The new linear velocity vector.
   */
  setLinearVelocity(body: number, velocity: vec3): void;
  /**
   * Gets the current angular velocity of a body.
   * @param body The numeric handle of the body.
   * @param out Output vector to store the angular velocity.
   * @returns The angular velocity vector.
   */
  getAngularVelocity(body: number, out: vec3): vec3;
  /**
   * Sets the angular velocity of a body.
   * @param body The numeric handle of the body.
   * @param velocity The new angular velocity vector.
   */
  setAngularVelocity(body: number, velocity: vec3): void;
  /**
   * Changes the axes of the world a body does not move along or turn around.
   * @param body The numeric handle of the body.
   * @param position The axes it does not move along.
   * @param rotation The axes it does not turn around.
   */
  setFrozenAxes(body: number, position: AxisFlags, rotation: AxisFlags): void;
  /**
   * Applies an instantaneous change of momentum (impulse) to a body.
   * @param body The numeric handle of the body.
   * @param impulse The impulse vector.
   * @param point Optional world point where the impulse is applied (defaults to center of mass).
   */
  applyImpulse(body: number, impulse: vec3, point?: vec3): void;
  /**
   * Applies an instantaneous change of angular momentum (torque impulse) to a body.
   * @param body The numeric handle of the body.
   * @param impulse The torque impulse vector.
   */
  applyTorqueImpulse(body: number, impulse: vec3): void;
  /**
   * Applies a continuous force to a body, which persists until resetForces is called.
   * @param body The numeric handle of the body.
   * @param force The force vector to apply.
   */
  addForce(body: number, force: vec3): void;
  /**
   * Resets all accumulated forces on a body for the next simulation step.
   * @param body The numeric handle of the body.
   */
  resetForces(body: number): void;
  /**
   * Checks if a body is currently sleeping (inactive).
   * @param body The numeric handle of the body.
   * @returns True if the body is sleeping, false otherwise.
   */
  isSleeping(body: number): boolean;
  /**
   * Wakes up a sleeping body, making it active in the simulation.
   * @param body The numeric handle of the body.
   */
  wakeUp(body: number): void;

  /**
   * Performs a raycast query against the physics world.
   * @param origin The starting point of the ray.
   * @param direction The direction vector of the ray (does not need to be normalized).
   * @param maxDistance The maximum distance to check along the ray.
   * @param solid If true, only checks against solid colliders.
   * @param ignore Collider handles the ray passes through.
   * @returns The first hit result, or null if no collision occurred within maxDistance.
   */
  raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean, ignore?: readonly number[], sensors?: boolean): BackendRaycastHit | null;
  /**
   * Processes and clears all contact events that occurred during the last simulation step.
   * @param onContact Callback executed when a contact starts or ends.
   * @param onContactForce Callback executed for every contact, providing the contact force magnitude.
   */
  drainEvents(
    onContact: (colliderA: number, colliderB: number, started: boolean) => void,
    onContactForce: (colliderA: number, colliderB: number, force: number) => void,
  ): void;
  /**
   * Cleans up and destroys the entire physics simulation world.
   */
  destroy(): void;
}