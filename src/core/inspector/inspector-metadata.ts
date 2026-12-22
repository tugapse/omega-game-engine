/**
 * @fileoverview Where the inspector attributes keep what they write: the class's
 * decorator metadata (`Symbol.metadata`), under a key of the engine's own.
 */
import { FieldSpec, ResolvedInspectorSpec } from './inspector-spec';

// Decorator metadata needs `Symbol.metadata`, which browsers do not have yet. TypeScript and
// esbuild both look for it when a class is defined, and esbuild falls back to the same
// `Symbol.for` key: importing the engine before a script's classes are defined is enough.
const symbols = Symbol as unknown as { metadata?: symbol };
symbols.metadata ??= Symbol.for('Symbol.metadata');

/** The metadata symbol (the language's, or the shared stand-in). */
export const METADATA: symbol = symbols.metadata;

/** The key of the inspector's part of a class's metadata. */
export const INSPECTOR_METADATA: unique symbol = Symbol.for('omega.inspector');

const own = (target: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(target, key);

/**
 * The inspector's record in this class's own metadata, made when missing.
 * A subclass's metadata inherits its parent's through the prototype: the record must be
 * the class's own, or one class's attributes would be written into its parent.
 */
export function inspectorRecord(metadata: DecoratorMetadataObject | undefined): ResolvedInspectorSpec {
  if (!metadata) {
    throw new Error('Inspector attributes need decorator metadata: import omega-game-engine before defining the class.');
  }
  const bag = metadata as Record<PropertyKey, unknown>;
  if (!own(bag, INSPECTOR_METADATA)) bag[INSPECTOR_METADATA] = { fields: {} } satisfies ResolvedInspectorSpec;
  return bag[INSPECTOR_METADATA] as ResolvedInspectorSpec;
}

/** Adds to what one field shows, keeping what other attributes on it wrote. */
export function writeField(metadata: DecoratorMetadataObject | undefined, name: string | symbol, part: FieldSpec): void {
  if (typeof name !== 'string') return;
  const fields = inspectorRecord(metadata).fields;
  fields[name] = { ...fields[name], ...part };
}

/** The record written by attributes on this very class, not on its parents. */
export function ownInspectorRecord(ctor: Function): ResolvedInspectorSpec | undefined {
  if (!own(ctor, METADATA)) return undefined;
  const metadata = (ctor as unknown as Record<symbol, Record<PropertyKey, unknown> | null>)[METADATA];
  return metadata && own(metadata, INSPECTOR_METADATA) ? (metadata[INSPECTOR_METADATA] as ResolvedInspectorSpec) : undefined;
}

export { own as hasOwn };
