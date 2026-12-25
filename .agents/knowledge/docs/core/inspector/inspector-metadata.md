# Inspector Metadata (`src/core/inspector/inspector-metadata.ts`)

This file manages the storage and retrieval of inspector-specific metadata attached to classes via decorators, ensuring that subclass metadata is correctly isolated from parent class metadata.

## Look here to
- How to ensure a class has the necessary decorator metadata before calling `inspectorRecord`?
- Where is the specific key used to store inspector data within a class's metadata?
- How do I retrieve the inspector record specifically written by a class itself, ignoring inherited data?
- What is the required order of imports to ensure `Symbol.metadata` is available for class definitions?

## Not here
- The definition of the field structure itself: found in [core/inspector/inspector-spec.md](/core/inspector/inspector-spec.md).
- The primary engine initialization logic: found in [engine.md](/engine.md).

## How it works
### Retrieving a Class's Inspector Record
1. Call `inspectorRecord(metadata)`: This function first checks if `metadata` is provided. If not, it throws an error requiring the engine to be imported before class definition.
2. It checks if the `INSPECTOR_METADATA` key exists on the provided metadata bag.
3. If the key is missing, it initializes it to `{ fields: {} }` on the bag.
4. It returns the resolved `ResolvedInspectorSpec` from the bag.

### Writing Field Metadata
1. Call `writeField(metadata, name, part)`: This requires a string `name`.
2. It first obtains the class's inspector record using `inspectorRecord(metadata)`.
3. It then merges the provided `part` into the existing fields for the given `name` within the record.

### Reading Own Inspector Record
1. Call `ownInspectorRecord(ctor)`: This checks if the constructor `ctor` has the global `METADATA` symbol attached.
2. If the metadata exists, it checks if the `INSPECTOR_METADATA` key is present on that metadata.
3. If both checks pass, it returns the associated `ResolvedInspectorSpec`; otherwise, it returns `undefined`.

## Changing it
### Modifying the Metadata Storage Key
1. Change the value assigned to `INSPECTOR_METADATA` if a different namespace is required.
2. Update any logic that relies on checking for `INSPECTOR_METADATA` existence in `inspectorRecord` and `ownInspectorRecord`.

### Changing the Error Condition for Missing Metadata
1. Modify the error message thrown in `inspectorRecord` if the dependency order check needs adjustment.
2. Ensure that any calling code respects the requirement to import the engine before class definition.

## Contracts & pitfalls
- The engine must be imported before any class definition that uses decorators for this metadata to be correctly captured by `Symbol.metadata`.
- `inspectorRecord` requires non-null `metadata` input, otherwise it throws an error.
- `writeField` currently only processes fields where `name` is a string; non-string names are ignored.
- Subclass metadata must be written to the class's own metadata bag to prevent overriding parent attributes.

## Configuration
No configuration.
