/**
 * @file sky-settings.ts
 * @description Defines the structure and serialization logic for saving and loading sky settings,
 * including parameters for the sun, moon, clouds, and stars.
 */
// The sun, moon, clouds and stars of a sky, as saved with its renderer.
import { Color } from '../core/color';
import { Vector3 } from '../core/vector';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

type Group = Record<string, unknown>;

/** What of the sky's shader is saved. */
export interface SkyParts { sun: object; moon: object; clouds: object; stars: object }

const PARTS = ['sun', 'moon', 'clouds', 'stars'] as const;

/**
 * Writes and reads the parts of a sky.
 */
export class SkySettings {
  /**
   * Serializes the sky parts into a JSON-compatible structure.
   * @param parts The SkyParts object containing the current sky settings.
   * @returns A JsonSerializedData object representing the serialized sky parts.
   */
  static toJson(parts: SkyParts): JsonSerializedData {
    const json: JsonSerializedData = {};
    for (const part of PARTS) {
      const saved: Group = (json[part] = {});
      for (const [key, value] of Object.entries(parts[part])) saved[key] = SkySettings.plain(value);
    }
    return json;
  }

  /**
   * Restores saved values from a JSON structure back into the SkyParts object.
   * Values not present in the JSON, or of an incompatible type, remain unchanged.
   * @param parts The SkyParts object to update with loaded settings.
   * @param json The JsonSerializedData object containing the saved settings, or undefined if none is provided.
   */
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

  /**
   * Converts a specific value (Color or Vector3) into a serializable array format.
   * @param value The value to serialize.
   * @returns The value serialized as an array, or the value itself if it is not a Color or Vector3.
   */
  private static plain(value: unknown): unknown {
    if (value instanceof Color) return [value.r, value.g, value.b, value.a];
    return value instanceof Vector3 ? [value.x, value.y, value.z] : value;
  }
}