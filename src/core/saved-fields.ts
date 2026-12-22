// Saving and loading a list of an object's fields: numbers, texts, flags,
// colours and plain objects such as { x, y }. For behaviours with many plain
// settings, so that each one is named once.
import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * @typedef {Record<string, any>} Fields
 */

/**
 * Copies named fields to and from saved data.
 * This class provides static methods to serialize and deserialize specific fields
 * of an object into a structured JSON format, ensuring data integrity across
 * different states or sessions.
 */
export class SavedFields {
  /**
   * Writes the fields into saved data.
   * @param {object} from The object they belong to.
   * @param {readonly string[]} keys Their names.
   * @param {JsonSerializedData} json Where they go.
   * @returns {JsonSerializedData} The updated JSON data structure.
   */
  static write(from: object, keys: readonly string[], json: JsonSerializedData): JsonSerializedData {
    for (const key of keys) {
      const value = (from as Fields)[key];
      if (typeof value?.toJsonObject === 'function') json[key] = value.toJsonObject();
      else json[key] = value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value;
    }
    return json;
  }

  /**
   * Reads the fields back. What the data does not have keeps its value.
   * @param {object} into The object they belong to.
   * @param {readonly string[]} keys Their names.
   * @param {JsonSerializedData} json The saved data.
   * @returns {void}
   */
  static read(into: object, keys: readonly string[], json: JsonSerializedData): void {
    const fields = into as Fields;
    for (const key of keys) {
      const value = json[key];
      if (value === undefined || value === null) continue;
      const current = fields[key];
      if (typeof current?.fromJson === 'function') current.fromJson(value);
      else if (Array.isArray(value)) fields[key] = JSON.parse(JSON.stringify(value));
      else if (typeof value === 'object') fields[key] = { ...(typeof current === 'object' ? current : {}), ...value };
      else fields[key] = value;
    }
  }
}