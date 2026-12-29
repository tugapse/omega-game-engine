import type { JsonSerializedData } from '../interfaces/json-serialized-data';

/** Fields that had another name in files saved before. */
const RENAMED: Readonly<Record<string, string>> = {
  enableDephTest: 'enableDepthTest',
  dephMode: 'depthMode',
  writeToDephBuffer: 'writeToDepthBuffer',
};

/** Reads what was saved with the names fields had before. */
export class SavedNames {
  /** The name a saved field has now. */
  static current(name: string): string {
    return Object.prototype.hasOwnProperty.call(RENAMED, name) ? RENAMED[name] : name;
  }

  /** A saved object with the names of now: itself when it has no old one. */
  static update<T extends JsonSerializedData>(json: T): T {
    if (!json || !Object.keys(RENAMED).some((old) => old in json)) return json;
    // In the same order; where a file has both, the new one counts.
    return Object.fromEntries(Object.entries(json).filter(([key]) => SavedNames.current(key) === key || !(SavedNames.current(key) in json)).map(([key, value]) => [SavedNames.current(key), value])) as T;
  }
}
