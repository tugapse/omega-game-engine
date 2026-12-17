import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { ColliderShape } from './physics-backend';
import type { RigidBodyBehaviour } from './rigid-body-behaviour';
import { ContactEvent, PhysicsWorld } from './physics-world';

/**
 * A collision shape on an entity, sized in the entity's local units (it grows
 * with the entity's scale). It belongs to the {@link RigidBodyBehaviour} on
 * the entity or on its nearest ancestor; with none, it is a fixed collider
 * that stays where the entity was when it was created.
 * @extends EntityBehaviour
 */
export class ColliderBehaviour extends EntityBehaviour {
  /**
   * Creates a new instance of ColliderBehaviour.
   * @returns {ColliderBehaviour} A new ColliderBehaviour instance.
   */
  static override instanciate(): ColliderBehaviour {
    return new ColliderBehaviour();
  }
  protected override _className = 'ColliderBehaviour';

  shape: ColliderShape = { type: 'box', halfExtents: [0.5, 0.5, 0.5] };
  /** Centre of the shape in the entity's local space. */
  offset: number[] = [0, 0, 0];
  /** Friction coefficient. */
  friction = 0.5;
  /** Bounciness, 0 to 1. */
  restitution = 0;
  /** Mass per cubic unit, used when neither this collider nor its body sets a mass. */
  density = 1;
  /** Mass in kg; 0 = from the body's mass or the density. */
  mass = 0;
  /** Detects overlaps (contact events) without pushing anything. */
  sensor = false;
  /** Report contact start and end (to onContact and the world's listeners). */
  contactEvents = false;
  /** Report contact forces above this many newtons to the world; below 0 = off. */
  contactForceThreshold = -1;
  /** Called on each contact start and end of this collider. */
  onContact?: (event: ContactEvent, other: ColliderBehaviour) => void;
  /** The world to join; null = PhysicsWorld.main when initialised. */
  world: PhysicsWorld | null = null;

  /** @internal Internal handle identifier. */
  _handle = -1;
  /** @internal The rigid body this collider belongs to, once created (null for fixed colliders). */
  _body: RigidBodyBehaviour | null = null;

  /**
   * Creates an instance of ColliderBehaviour.
   * @param {ColliderShape} [shape] Optional initial shape for the collider.
   */
  constructor(shape?: ColliderShape) {
    super();
    if (shape) this.shape = shape;
    this._serializationIgnoreKeys.push('world', 'onContact', '_handle', '_body');
  }

  /**
   * Initializes the collider behaviour, typically by joining it to the physics world.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    this.world ??= PhysicsWorld.main;
    // A scene being edited (not running, or not yet joined) has no world yet: it joins one when it runs.
    if (!this.world && this.parent?.scene?.isRunning) console.warn('ColliderBehaviour: no PhysicsWorld; create one before adding colliders.');
    this.world?._addCollider(this);
    return super.initialize();
  }

  /**
   * Destroys the collider behaviour, typically by removing it from the physics world.
   */
  override destroy(): void {
    this.world?._removeCollider(this);
  }

  /**
   * Gets the rigid body associated with this collider.
   * @returns {RigidBodyBehaviour | null} The associated rigid body, or null if fixed.
   */
  get body(): RigidBodyBehaviour | null {
    return this._body;
  }

  /**
   * Serializes the collider behaviour into a JSON-compatible data structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), shape: ColliderBehaviour.plainShape(this.shape), offset: [...this.offset] };
  }

  /**
   * Deserializes the collider behaviour from a JSON data structure.
   * @param {JsonSerializedData} jsonObject The data object to deserialize from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { shape, offset, ...rest } = jsonObject as { shape?: ColliderShape; offset?: number[] } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    if (shape && typeof shape === 'object' && 'type' in shape) this.shape = ColliderBehaviour.plainShape(shape);
    if (Array.isArray(offset) && offset.length === 3) this.offset = [...offset];
  }

  /**
   * A copy of a shape with plain arrays (heights may be a typed array), for JSON serialization.
   * @param {ColliderShape} shape The original shape object.
   * @returns {ColliderShape} A plain representation of the shape.
   */
  private static plainShape(shape: ColliderShape): ColliderShape {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(shape)) out[k] = ArrayBuffer.isView(v) || Array.isArray(v) ? Array.from(v as ArrayLike<number>) : v;
    return out as unknown as ColliderShape;
  }
}

