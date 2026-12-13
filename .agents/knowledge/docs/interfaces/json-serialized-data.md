# JsonSerializedData (`src/interfaces/json-serialized-data.ts`)

This file defines the `JsonSerializedData` interface, which acts as a flexible contract for any data structure intended to be serialized or deserialized as JSON, allowing string keys and any type for values.

## Look here to
- What structure should I use when I need a generic key-value container for JSON?
- How do I ensure a data structure conforms to a basic JSON object contract?
- Where is the definition for a generic JSON-serializable data type?

## Not here
- Logic for actual JSON serialization/deserialization: This interface only defines the shape.
- Specific data types or constraints on the values: The interface allows `any` type.

## How it works
Definitions only: no runtime flow. The file defines the `JsonSerializedData` interface, which mandates that any object implementing it must allow string keys and accept any type for the associated values.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The structure must support string keys (`[key: string]`).
- Values are untyped (`any`), meaning runtime validation of value types is not enforced by this interface.

## Configuration
No configuration.
