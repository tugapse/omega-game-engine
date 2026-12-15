/**
 * An interface representing a generic JSON-serializable data structure.
 * It defines a contract for objects that can be serialized to and deserialized from JSON,
 * allowing for flexible key-value data representation.
 */
export interface JsonSerializedData {
  [key: string]: any;
}