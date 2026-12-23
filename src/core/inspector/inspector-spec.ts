/**
 * @fileoverview What an editor's inspector shows of a class's fields: the shapes
 * that the inspector attributes (`@range`, `@header`…) and `defineInspector` write.
 * Nothing here changes how a field is saved: that stays with the class's serialization.
 */

/** A unit an editor may show beside a number. Any other text is shown as it is. */
export type InspectorUnit = '' | 'm' | 'km' | 's' | 'ms' | 'h' | '°' | '%' | '×' | 'px' | 'kg' | 'm/s' | (string & {});

/** A slider's ends and its step. */
export interface InspectorRange {
  min: number;
  max: number;
  /** The step of the slider; the editor picks one from the span when it is missing. */
  step?: number;
}

/**
 * What a reference field points at: an entity of the scene (`@entity`), or a prefab asset
 * (`@prefab`). An editor offers only those, and only entities with `behaviour` when it is set.
 */
export interface InspectorReference {
  kind: 'entity' | 'prefab';
  /** The class name of a behaviour the entity must have. */
  behaviour?: string;
}

/** How one field is shown in the inspector. Every part is optional. */
export interface FieldSpec {
  /**
   * The section the field is in, by its title. Fields with the same title share one section,
   * wherever they are declared (a subclass's field can join its parent's section); a field
   * without one stays in the section of the field declared before it.
   */
  header?: string;
  /** Leaves this much space (in pixels; `true` is a default gap) before the field. */
  space?: number | true;
  /** The row's label, in place of the field's name in Title Case. */
  label?: string;
  /** A tip shown when the pointer rests on the label. */
  tooltip?: string;
  /** A short paragraph shown before the field. */
  description?: string;
  /** Leaves the field out of the inspector (it is still saved). */
  hidden?: boolean;
  /** Shows the field's value, greyed out, without letting it be changed. */
  readOnly?: boolean;
  /** Draws the number as a slider between these ends. */
  range?: InspectorRange;
  /** The lowest value the number takes. */
  min?: number;
  /** The highest value the number takes. */
  max?: number;
  /** The unit shown beside the number. */
  unit?: InspectorUnit;
  /** A TypeScript enum (or any object of names to values): the field is a list of its names. */
  enum?: Record<string, string | number>;
  /** Where the field goes in its section: lower first; fields without one keep their declared order after those with one. */
  order?: number;
  /** The field refers to an entity or a prefab: the editor shows a slot to drop one in, or to search for it. */
  reference?: InspectorReference;
}

/** How a class is shown in the inspector. */
export interface InspectorSpec<T = any, Extra extends string = never> {
  /**
   * Where an editor looks up translated texts for this class (for example `'mesh_renderer'`).
   * The texts written here are used when it finds none. Leave it out in a game's own scripts.
   */
  namespace?: string;
  /** A short paragraph shown under the inspector's title. */
  description?: string;
  /** The fields, by name; `Extra` names fields TypeScript keeps private. */
  fields: { [K in keyof T | Extra]?: FieldSpec };
}

/** What `getInspectorSpec` gives: every field by name, the parents' merged in. */
export interface ResolvedInspectorSpec {
  namespace?: string;
  description?: string;
  fields: Record<string, FieldSpec>;
}

/**
 * Declares how a class is shown in the inspector, with its field names checked.
 * The same as the inspector attributes, without decorators (and without any cost per instance).
 * Private fields are named in `Extra`: `defineInspector<Renderer, 'handle'>(...)`.
 *
 * @example
 * class Boat extends EntityBehaviour {
 *   static readonly inspector = defineInspector<Boat>({
 *     description: 'Floats on the nearest water.',
 *     fields: { speed: { range: { min: 0, max: 20 }, unit: 'm/s' }, wake: { hidden: true } },
 *   });
 *   speed = 4;
 *   wake = 0;
 * }
 */
export function defineInspector<T, Extra extends string = never>(spec: InspectorSpec<T, Extra>): InspectorSpec<T, Extra> {
  return spec;
}
