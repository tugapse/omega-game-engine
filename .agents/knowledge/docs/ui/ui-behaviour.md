# UiBehaviour (`src/ui/ui-behaviour.ts`)

This abstract class defines the base contract for UI component behaviors, ensuring they can serialize and deserialize their specific fields when saved with a scene.

## Look here to
- Implement a new UI component behavior that needs to save specific fields.
- Determine if a UI element is currently visible or active within the scene hierarchy.
- Override serialization/deserialization logic for a custom UI behavior.

## Not here
- The definition of what constitutes a saved field: handled by [core/saved-fields.ts](/core/saved-fields.md).
- The structure of the serialized data container: defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).
- The base implementation for entity behavior: provided by [behaviours/entity-behaviour.ts](/behaviours/entity-behaviour.md).

## How it works
### Serialization Flow
1. The `toJsonObject()` method is called on a subclass.
2. It calls `super.toJsonObject()` from `EntityBehaviour` to get the base data.
3. It then calls `SavedFields.write(this, this.savedFields, ...)` to inject the subclass-specific fields defined by `savedFields`.

### Deserialization Flow
1. The `fromJson(json)` method is called on a subclass.
2. It first calls `super.fromJson(json)` to handle base entity deserialization.
3. It then calls `SavedFields.read(this, this.savedFields, json)` to populate the subclass-specific fields.

## Changing it
### Implementing a new UI Behavior
1. Extend `UiBehaviour` in the new component file.
2. Implement the abstract `get savedFields(): readonly string[]` to list the fields this component manages.
3. Override `toJsonObject()` and `fromJson()` if custom serialization logic beyond field saving is required, otherwise rely on the base implementation.

## Contracts & pitfalls
- The `savedFields` getter must return a `readonly string[]` containing the exact names of fields to be saved.
- The `enabled` getter relies on `this.active` and the parent's state (`this.parent?.active` and `this.parent.show`); if the parent structure is incomplete, `enabled` may incorrectly resolve to false.
- Subclasses must correctly implement `savedFields` for serialization to function as expected by `SavedFields.write`.

## Configuration
No configuration.
