/**
 * @fileoverview Inspector attributes: decorators a game's scripts put on their fields to
 * shape how the editor shows them, as Unity's `[Header]`, `[Range]` or `[HideInInspector]` do.
 * They only write to the class's metadata (read back with `getInspectorSpec`): no code runs
 * per instance, and nothing changes in how a field is saved.
 */
import { inspectorRecord, writeField } from './inspector-metadata';
import { FieldSpec, InspectorUnit } from './inspector-spec';

/** A decorator for a field of any type. */
export type InspectorFieldDecorator = <This, Value>(value: undefined, context: ClassFieldDecoratorContext<This, Value>) => void;

/** A decorator for a number field (optional or not). */
export type InspectorNumberDecorator = <This, Value extends number | undefined>(
  value: undefined,
  context: ClassFieldDecoratorContext<This, Value>,
) => void;

/** A decorator for a class or one of its fields. */
export type InspectorClassOrFieldDecorator = (
  value: unknown,
  context: ClassDecoratorContext | ClassFieldDecoratorContext,
) => void;

/** Writes a part of a field's spec, for instance fields that are not private. */
function onField(context: ClassFieldDecoratorContext, part: FieldSpec): void {
  if (context.kind !== 'field') throw new Error(`Inspector attributes go on fields, not on a ${context.kind}.`);
  if (context.static || context.private) return;
  writeField(context.metadata, context.name, part);
}

const fieldAttribute = (part: FieldSpec): InspectorFieldDecorator => (_value, context) => onField(context as ClassFieldDecoratorContext, part);
const numberAttribute = (part: FieldSpec): InspectorNumberDecorator => (_value, context) => onField(context as ClassFieldDecoratorContext, part);

/**
 * Puts the field in the inspector's section with this title (made at the first field that
 * names it). The fields declared after it, without a header of their own, join it too.
 * @param title The section's title.
 * @example
 * @header('Movement')
 * speed = 4;
 */
export function header(title: string): InspectorFieldDecorator {
  return fieldAttribute({ header: title });
}

/**
 * Leaves some space before the field, to set it apart without a new section.
 * @param pixels How much space; a default gap when left out.
 * @example
 * @space()
 * jumpHeight = 2;
 */
export function space(pixels?: number): InspectorFieldDecorator {
  return fieldAttribute({ space: pixels ?? true });
}

/**
 * The field's label in the inspector, in place of its name in Title Case.
 * @param text The label.
 * @example
 * @label('Top speed')
 * maxSpeed = 8;
 */
export function label(text: string): InspectorFieldDecorator {
  return fieldAttribute({ label: text });
}

/**
 * A tip shown when the pointer rests on the field's label.
 * @param text The tip.
 * @example
 * @tooltip('Metres per second on flat ground')
 * speed = 4;
 */
export function tooltip(text: string): InspectorFieldDecorator {
  return fieldAttribute({ tooltip: text });
}

/**
 * A short paragraph in the inspector: under its title when put on the class, before the
 * field when put on a field.
 * @param text The paragraph.
 * @example
 * @description('Follows the player at a distance.')
 * class FollowCamera extends EntityBehaviour {
 *   @description('How far behind the player the camera stays.')
 *   distance = 6;
 * }
 */
export function description(text: string): InspectorClassOrFieldDecorator {
  return (_value, context) => {
    if (context.kind === 'class') inspectorRecord(context.metadata).description = text;
    else onField(context, { description: text });
  };
}

/**
 * Leaves the field out of the inspector. It is still saved with the scene.
 * @example
 * @hidden
 * lastGroundHeight = 0;
 */
export function hidden<This, Value>(_value: undefined, context: ClassFieldDecoratorContext<This, Value>): void {
  onField(context as ClassFieldDecoratorContext, { hidden: true });
}

/**
 * Shows the field's value greyed out, without letting it be changed in the inspector.
 * @example
 * @readOnly
 * coinsCollected = 0;
 */
export function readOnly<This, Value>(_value: undefined, context: ClassFieldDecoratorContext<This, Value>): void {
  onField(context as ClassFieldDecoratorContext, { readOnly: true });
}

/**
 * Draws a number as a slider between two ends.
 * @param min The lowest value.
 * @param max The highest value.
 * @param step The slider's step; picked from the span when left out.
 * @example
 * @range(0, 1, 0.05)
 * volume = 0.8;
 */
export function range(min: number, max: number, step?: number): InspectorNumberDecorator {
  return numberAttribute({ range: step === undefined ? { min, max } : { min, max, step } });
}

/**
 * The lowest value a number takes in the inspector (no slider).
 * @param value The lowest value.
 * @example
 * @min(0)
 * mass = 1;
 */
export function min(value: number): InspectorNumberDecorator {
  return numberAttribute({ min: value });
}

/**
 * The highest value a number takes in the inspector (no slider).
 * @param value The highest value.
 * @example
 * @max(10)
 * lives = 3;
 */
export function max(value: number): InspectorNumberDecorator {
  return numberAttribute({ max: value });
}

/**
 * The unit shown beside a number.
 * @param text The unit: 'm', 's', '°', '%', 'm/s'… or any short text.
 * @example
 * @unit('m/s')
 * speed = 4;
 */
export function unit(text: InspectorUnit): InspectorNumberDecorator {
  return numberAttribute({ unit: text });
}

/**
 * Shows the field as a list of an enum's names.
 * @param values The enum.
 * @example
 * enum MoveMode { Walk, Run, Swim }
 * class Player extends EntityBehaviour {
 *   @enumOf(MoveMode)
 *   mode = MoveMode.Walk;
 * }
 */
export function enumOf<E extends Record<string, string | number>>(
  values: E,
): <This, Value extends E[keyof E] | undefined>(value: undefined, context: ClassFieldDecoratorContext<This, Value>) => void {
  return (_value, context) => onField(context as ClassFieldDecoratorContext, { enum: values });
}

/**
 * Moves the field in its section: lower first. Fields without one keep their declared order,
 * after those with one.
 * @param position The field's place.
 * @example
 * @order(0)
 * name = 'Player';
 */
export function order(position: number): InspectorFieldDecorator {
  return fieldAttribute({ order: position });
}

/**
 * The field holds a prefab, as its asset address (`asset://…`, what `Prefabs` and a spawner
 * take). The inspector shows a slot to drop a prefab in from the assets, or to pick one.
 * @example
 * @prefab
 * enemy = '';
 */
export function prefab<This, Value extends string | undefined>(_value: undefined, context: ClassFieldDecoratorContext<This, Value>): void {
  onField(context as ClassFieldDecoratorContext, { reference: { kind: 'prefab' } });
}

/** A behaviour class, or its class name: what `@entity` asks the entity to have. */
export type EntityRequirement = string | (abstract new (...args: any[]) => unknown);

/** A decorator for a field that holds an entity. */
export type InspectorEntityDecorator = <This, Value extends { readonly uuid: string } | null | undefined>(
  value: undefined,
  context: ClassFieldDecoratorContext<This, Value>,
) => void;

/**
 * The field holds an entity of the scene. It is saved as a reference (the entity's id) and
 * found again when the scene, or the prefab it is in, is loaded. The inspector shows a slot
 * to drop an entity in from the scene tree, or to pick one. Without the decorator a
 * `SceneEntity` field is still saved as a reference, but the inspector cannot change it.
 * @param needs A behaviour the entity must have (its class, or its class name).
 * @example
 * @entity
 * door: SceneEntity | null = null;
 *
 * @entity(Lamp)
 * light: SceneEntity | null = null;
 */
export function entity(needs: EntityRequirement): InspectorEntityDecorator;
export function entity<This, Value extends { readonly uuid: string } | null | undefined>(
  value: undefined,
  context: ClassFieldDecoratorContext<This, Value>,
): void;
export function entity(first: EntityRequirement | undefined, context?: ClassFieldDecoratorContext): InspectorEntityDecorator | void {
  if (context) return onField(context, { reference: { kind: 'entity' } });
  const behaviour = typeof first === 'string' ? first : classNameOf(first!);
  return (_value, inner) => onField(inner as ClassFieldDecoratorContext, { reference: { kind: 'entity', behaviour } });
}

/** A behaviour class's name as the scene saves it: its metadata name, else the class's own. */
function classNameOf(type: abstract new (...args: any[]) => unknown): string {
  return (type as unknown as { metadata?: { name?: string } }).metadata?.name || type.name;
}
