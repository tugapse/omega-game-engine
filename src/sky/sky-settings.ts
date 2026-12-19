// The sun, moon, clouds and stars of a sky as saved with its renderer, for
// skies that no SunBehaviour sets.
import { Color } from '../core/color';
import { Vector3 } from '../core/vector';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

type Group = Record<string, unknown>;

/** What of the sky's shader is saved. */
export interface SkyParts { sun: object; moon: object; clouds: object; stars: object }

const PARTS = ['sun', 'moon', 'clouds', 'stars'] as const;

/** Writes and reads the parts of a sky. */
export class SkySettings {
  static toJson(parts: SkyParts): JsonSerializedData {
    const json: JsonSerializedData = {};
    for (const part of PARTS) {
      const saved: Group = (json[part] = {});
      for (const [key, value] of Object.entries(parts[part])) saved[key] = SkySettings.plain(value);
    }
    return json;
  }

  /** Puts saved values back. What was not saved, or is of another kind, stays as it is. */
  static read(parts: SkyParts, json: JsonSerializedData | undefined): void {
    for (const part of PARTS) {
      const group = parts[part] as Group, saved = json?.[part] as Group | undefined;
      for (const [key, value] of Object.entries(saved ?? {})) {
        const now = group[key];
        if (Array.isArray(value) && now instanceof Color) group[key] = new Color(value[0], value[1], value[2], value[3]);
        else if (Array.isArray(value) && now instanceof Vector3) now.set(value[0], value[1], value[2]);
        else if (typeof value === typeof now && typeof value !== 'object') group[key] = value;
      }
    }
  }

  private static plain(value: unknown): unknown {
    if (value instanceof Color) return [value.r, value.g, value.b, value.a];
    return value instanceof Vector3 ? [value.x, value.y, value.z] : value;
  }
}
