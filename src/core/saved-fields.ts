// Saving and loading a list of an object's fields: numbers, texts, flags,
// colours and plain objects such as { x, y }. For behaviours with many plain
// settings, so that each one is named once.
import { JsonSerializedData } from '../interfaces/json-serialized-data';

type Fields = Record<string, any>;

/** Copies named fields to and from saved data. */
export class SavedFields {
  /**
   * Writes the fields into saved data.
   * @param from The object they belong to.
   * @param keys Their names.
   * @param json Where they go.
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
   * @param into The object they belong to.
   * @param keys Their names.
   * @param json The saved data.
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
