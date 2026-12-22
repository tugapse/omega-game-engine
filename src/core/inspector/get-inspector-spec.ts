/**
 * @fileoverview Reads how a class is shown in the inspector: its attributes and its
 * static `inspector`, with those of every parent class merged in.
 */
import { hasOwn, ownInspectorRecord } from './inspector-metadata';
import { FieldSpec, InspectorSpec, ResolvedInspectorSpec } from './inspector-spec';

/** The classes from the oldest parent down to this one. */
function lineage(ctor: Function): Function[] {
  const chain: Function[] = [];
  for (let at: Function | null = ctor; at && at !== Function.prototype; at = Object.getPrototypeOf(at)) chain.unshift(at);
  return chain;
}

function merge(into: ResolvedInspectorSpec, from: { namespace?: string; description?: string; fields?: Record<string, FieldSpec | undefined> }): void {
  if (from.namespace !== undefined) into.namespace = from.namespace;
  if (from.description !== undefined) into.description = from.description;
  for (const [name, field] of Object.entries(from.fields ?? {})) {
    if (field) into.fields[name] = { ...into.fields[name], ...field };
  }
}

/**
 * How a class (or an instance's class) is shown in the inspector. A parent's fields come
 * first; a subclass changes them part by part. In one class, its static `inspector` wins
 * over its attributes. A class with neither gives no fields.
 */
export function getInspectorSpec(target: Function | object | null | undefined): ResolvedInspectorSpec {
  const spec: ResolvedInspectorSpec = { fields: {} };
  if (!target) return spec;
  const ctor = typeof target === 'function' ? target : (target as object).constructor;
  if (typeof ctor !== 'function') return spec;
  for (const at of lineage(ctor)) {
    const record = ownInspectorRecord(at);
    if (record) merge(spec, record);
    if (hasOwn(at, 'inspector')) {
      const declared = (at as unknown as { inspector?: InspectorSpec }).inspector;
      if (declared && typeof declared === 'object') merge(spec, declared as never);
    }
  }
  return spec;
}

/** Whether a class (or an instance's class) says anything about its inspector. */
export function hasInspectorSpec(target: Function | object | null | undefined): boolean {
  const spec = getInspectorSpec(target);
  return spec.description !== undefined || Object.keys(spec.fields).length > 0;
}
