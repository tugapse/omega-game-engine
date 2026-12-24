import type { SceneEntity } from '../../entities/entity';
import { AnimationTrack, ENTITY_COMPONENT, TRANSFORM_COMPONENT, TrackValue } from './animation-track';

type Fields = Record<string, any>;

/** The parts a vector or a colour has, by which fields the object has. */
const PARTS: readonly (readonly string[])[] = [['r', 'g', 'b', 'a'], ['x', 'y', 'z', 'w'], ['x', 'y', 'z'], ['x', 'y']];

/** A track's property on the entity it is of: reads it and writes it. */
export class TrackBinding {
  private constructor(
    /** The entity animated. */
    readonly entity: SceneEntity,
    private readonly holder: Fields,
    private readonly field: string,
    private readonly turnsEntity: boolean,
  ) {}

  /**
   * Finds what a track animates.
   * @param root The Animator's entity.
   * @returns null when there is no such entity, component or property.
   */
  static resolve(root: SceneEntity, track: Pick<AnimationTrack, 'path' | 'component' | 'property'>): TrackBinding | null {
    const entity = TrackBinding.entityAt(root, track.path);
    if (!entity) return null;
    if (track.component === TRANSFORM_COMPONENT) {
      const field = { position: 'localPosition', rotation: 'localRotation', scale: 'localScale' }[track.property];
      return field ? new TrackBinding(entity, entity.transform, field, true) : null;
    }
    let holder: Fields | undefined = track.component === ENTITY_COMPONENT ? entity : entity.behaviours.find((b) => b.className === track.component);
    const names = track.property.split('.');
    const field = names.pop()!;
    for (const name of names) {
      holder = holder?.[name];
      if (!holder || typeof holder !== 'object') return null;
    }
    if (!holder) return null;
    const binding = new TrackBinding(entity, holder, field, false);
    return binding.read() === undefined ? null : binding;
  }

  /** The entity at a path of names under another; the first of the ones with the same name. */
  static entityAt(root: SceneEntity, path: readonly string[]): SceneEntity | null {
    let at: SceneEntity | null = root;
    for (const name of path) {
      at = at.transform.children.find((c) => c.parentEntity?.name === name)?.parentEntity ?? null;
      if (!at) return null;
    }
    return at;
  }

  /** The names from an entity down to another; null when it is not under it. */
  static pathTo(root: SceneEntity, entity: SceneEntity): string[] | null {
    const path: string[] = [];
    for (let at: SceneEntity | null = entity; at; at = at.transform.parent?.parentEntity ?? null) {
      if (at === root) return path;
      path.unshift(at.name);
    }
    return null;
  }

  /** The value now, as a copy; undefined when it is not something that can be animated. */
  read(): TrackValue | undefined {
    return TrackBinding.valueOf(this.holder[this.field]);
  }

  /** Gives it a value. One of another kind is left out. */
  write(value: TrackValue): void {
    if (this.turnsEntity) {
      if (!Array.isArray(value)) return;
      const [x, y, z] = value, t = this.entity.transform;
      if (this.field === 'localPosition') t.setLocalPosition(x, y, z);
      else if (this.field === 'localScale') t.setLocalScale(x, y, z);
      else t.setLocalRotation(x, y, z);
      return;
    }
    const current = this.holder[this.field];
    if (!Array.isArray(value)) {
      if (typeof current === typeof value) this.holder[this.field] = value;
      return;
    }
    if (!current || typeof current !== 'object') return;
    const parts = TrackBinding.partsOf(current);
    if (parts) parts.forEach((part, i) => { if (value[i] !== undefined) current[part] = value[i]; });
    else for (let i = 0; i < current.length; i++) if (value[i] !== undefined) current[i] = value[i];
  }

  /** What a field holds, as a track's value; undefined when it cannot be animated. */
  static valueOf(value: unknown): TrackValue | undefined {
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') return value;
    if (!value || typeof value !== 'object') return undefined;
    const list = Array.isArray(value) || value instanceof Float32Array ? Array.from(value as ArrayLike<unknown>) : null;
    if (list) return list.length >= 2 && list.length <= 4 && list.every((v) => typeof v === 'number') ? (list as number[]) : undefined;
    return TrackBinding.partsOf(value)?.map((part) => (value as Fields)[part] as number);
  }

  /** The names of a vector's or a colour's parts; undefined for any other object. */
  static partsOf(value: object): readonly string[] | undefined {
    return PARTS.find((parts) => parts.every((part) => typeof (value as Fields)[part] === 'number'));
  }
}
