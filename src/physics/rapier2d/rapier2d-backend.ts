import { quat, vec3 } from 'gl-matrix';
import type * as Rapier2D from '@dimforge/rapier2d-compat';
import {
  AxisFlags, BackendBodyDesc, BackendColliderDesc, BackendRaycastHit,
  PhysicsBackend, PhysicsBackendWorld, RigidBodyType,
} from '../physics-backend';
import { PlaneShapes } from './plane-shapes';
import { PlaneValues } from './plane-values';

type R = typeof Rapier2D;

/**
 * The Rapier 2D backend, for 2D games: bodies move in the XY plane and turn
 * around Z. It takes the same bodies and colliders as the 3D one (shapes are
 * cut by the plane), so behaviours and scenes do not change; only the module
 * the game passes in does.
 *
 * ```ts
 * import RAPIER from '@dimforge/rapier2d-compat';
 * const world = new PhysicsWorld(await Rapier2DBackend.load(RAPIER));
 * ```
 */
export class Rapier2DBackend implements PhysicsBackend {
  readonly name = 'rapier2d';
  private readonly rapier: R;

  /** `rapier` = the `@dimforge/rapier2d-compat` module, already initialised. */
  constructor(rapier: object) {
    this.rapier = rapier as R;
  }

  /** Initialises the module (loads the WebAssembly) and returns the backend. */
  static async load(rapier: { init(): Promise<void> }): Promise<Rapier2DBackend> {
    await rapier.init();
    return new Rapier2DBackend(rapier);
  }

  createWorld(gravity: vec3): PhysicsBackendWorld {
    return new Rapier2DWorld(this.rapier, gravity);
  }
}

/** One Rapier 2D world. Each body keeps the depth (z) it was made or placed at. */
class Rapier2DWorld implements PhysicsBackendWorld {
  private readonly world: Rapier2D.World;
  private readonly events: Rapier2D.EventQueue;
  private readonly depth = new Map<number, number>();

  constructor(private readonly R: R, gravity: vec3) {
    this.world = new R.World(PlaneValues.vector(gravity));
    this.events = new R.EventQueue(true);
  }

  setGravity(gravity: vec3): void {
    this.world.gravity = PlaneValues.vector(gravity);
  }

  step(dt: number): void {
    this.world.timestep = dt;
    this.world.step(this.events);
  }

  createBody(d: BackendBodyDesc): number {
    const { RigidBodyDesc } = this.R;
    const desc = d.type === RigidBodyType.Dynamic ? RigidBodyDesc.dynamic()
      : d.type === RigidBodyType.Kinematic ? RigidBodyDesc.kinematicPositionBased()
        : RigidBodyDesc.fixed();
    desc.setTranslation(d.position[0], d.position[1])
      .setRotation(PlaneValues.angle(d.rotation))
      .setLinearDamping(d.linearDamping)
      .setAngularDamping(d.angularDamping)
      .setCcdEnabled(d.ccd)
      .setGravityScale(d.gravityScale)
      .setCanSleep(d.canSleep)
      .enabledTranslations(!d.freezePosition[0], !d.freezePosition[1]);
    if (d.freezeRotation[2]) desc.lockRotations();
    const handle = this.world.createRigidBody(desc).handle;
    this.depth.set(handle, d.position[2]);
    return handle;
  }

  removeBody(body: number): void {
    const b = this.world.getRigidBody(body);
    if (b) this.world.removeRigidBody(b);
    this.depth.delete(body);
  }

  createCollider(d: BackendColliderDesc, body: number | null): number {
    const desc = PlaneShapes.desc(this.R, d.shape);
    desc.setTranslation(d.position[0], d.position[1])
      .setRotation(PlaneValues.angle(d.rotation))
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

  removeCollider(collider: number): void {
    const c = this.world.getCollider(collider);
    if (c) this.world.removeCollider(c, true);
  }

  private body(handle: number): Rapier2D.RigidBody {
    return this.world.getRigidBody(handle);
  }

  getBodyPose(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    const t = b.translation();
    PlaneValues.point(t.x, t.y, this.depth.get(body) ?? 0, position);
    PlaneValues.rotation(b.rotation(), rotation);
  }

  setBodyPose(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    b.setTranslation(PlaneValues.vector(position), true);
    b.setRotation(PlaneValues.angle(rotation), true);
    this.depth.set(body, position[2]);
  }

  setKinematicTarget(body: number, position: vec3, rotation: quat): void {
    const b = this.body(body);
    b.setNextKinematicTranslation(PlaneValues.vector(position));
    b.setNextKinematicRotation(PlaneValues.angle(rotation));
    this.depth.set(body, position[2]);
  }

  getLinearVelocity(body: number, out: vec3): vec3 {
    const l = this.body(body).linvel();
    return vec3.set(out, l.x, l.y, 0);
  }

  setLinearVelocity(body: number, velocity: vec3): void {
    this.body(body).setLinvel(PlaneValues.vector(velocity), true);
  }

  getAngularVelocity(body: number, out: vec3): vec3 {
    return vec3.set(out, 0, 0, this.body(body).angvel());
  }

  setAngularVelocity(body: number, velocity: vec3): void {
    this.body(body).setAngvel(velocity[2], true);
  }

  setFrozenAxes(body: number, position: AxisFlags, rotation: AxisFlags): void {
    const b = this.body(body);
    b.setEnabledTranslations(!position[0], !position[1], true);
    b.lockRotations(rotation[2], true);
  }

  applyImpulse(body: number, impulse: vec3, point?: vec3): void {
    if (point) this.body(body).applyImpulseAtPoint(PlaneValues.vector(impulse), PlaneValues.vector(point), true);
    else this.body(body).applyImpulse(PlaneValues.vector(impulse), true);
  }

  applyTorqueImpulse(body: number, impulse: vec3): void {
    this.body(body).applyTorqueImpulse(impulse[2], true);
  }

  addForce(body: number, force: vec3): void {
    this.body(body).addForce(PlaneValues.vector(force), true);
  }

  resetForces(body: number): void {
    this.body(body).resetForces(true);
  }

  isSleeping(body: number): boolean {
    return this.body(body).isSleeping();
  }

  wakeUp(body: number): void {
    this.body(body).wakeUp();
  }

  /** A ray in the plane: its z is ignored, and the point found keeps the origin's depth. */
  raycast(origin: vec3, direction: vec3, maxDistance: number, solid: boolean, ignore?: readonly number[], sensors = true): BackendRaycastHit | null {
    const len = Math.hypot(direction[0], direction[1]);
    if (len === 0) return null;
    const dir = { x: direction[0] / len, y: direction[1] / len };
    const hit = this.world.castRayAndGetNormal(new this.R.Ray(PlaneValues.vector(origin), dir), maxDistance, solid,
      sensors ? undefined : this.R.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, ignore?.length ? (c: { handle: number }) => !ignore.includes(c.handle) : undefined);
    if (!hit) return null;
    const distance = hit.timeOfImpact;
    return {
      collider: hit.collider.handle,
      distance,
      point: vec3.fromValues(origin[0] + dir.x * distance, origin[1] + dir.y * distance, origin[2]),
      normal: vec3.fromValues(hit.normal.x, hit.normal.y, 0),
    };
  }

  drainEvents(
    onContact: (a: number, b: number, started: boolean) => void,
    onContactForce: (a: number, b: number, force: number) => void,
  ): void {
    this.events.drainCollisionEvents((a, b, started) => onContact(a, b, started));
    this.events.drainContactForceEvents((e) => onContactForce(e.collider1(), e.collider2(), e.totalForceMagnitude()));
  }

  destroy(): void {
    this.events.free();
    this.world.free();
  }
}
