# EntityRefs (`src/core/entity-refs.ts`)

This file manages entity references, ensuring that fields store entity IDs (`$entity`) instead of copies, and provides mechanisms to resolve these IDs back into actual entity objects during loading.

## Look here to
- How do I mark a value as an entity that needs to be referenced?
- Where do I register a field to wait for an entity ID during loading?
- How do I trigger the process that replaces entity IDs with actual entity objects?
- What is the structure of a saved entity reference?
- How do I check if a loaded value is a saved entity reference?

## Not here
- The definition of a `Referable` object structure: defined by the interface `Referable`.
- The specific implementation of the `find` function used in `EntityRefs.resolve`: this must be provided externally.

## How it works
### Saving an Entity Reference
1. Call `EntityRefs.save(entity)` with a `Referable` object.
2. This returns a `SavedEntityRef` object containing the entity's `uuid` under the `ENTITY_REF` key.

### Registering a Wait State
1. Call `EntityRefs.wait(target, key, id)` when loading.
2. This stores the `id` associated with the `key` within the `target` object in the static `waiting` WeakMap.

### Resolving References
1. Call `EntityRefs.resolve(targets, find)` after all entities are loaded.
2. The function iterates over all `targets` and their waiting fields.
3. For each waiting ID, it calls the provided `find(id)` function.
4. If `find(id)` returns an entity, the entity object is placed into the target field, and the wait state is removed using `fields.delete(key)`.
5. If `find(id)` returns undefined, the ID is recorded in the `missing` list, and the field remains null.

## Changing it
### Modifying how entity references are stored
1. Change the structure of `SavedEntityRef` or the constant `ENTITY_REF` in `src/core/entity-refs.ts`.
2. Update any code that creates or reads `SavedEntityRef` objects to match the new structure.

### Changing the resolution logic
1. Modify the iteration or decision logic within `EntityRefs.resolve` in `src/core/entity-refs.ts`.
2. Ensure that any external caller relying on the return value (the list of missing references) is aware of the change in the format of the missing reference string.

## Contracts & pitfalls
- The `waiting` map uses `WeakMap<object, Map<string, string>>`, meaning garbage collection of the `target` object will automatically remove its waiting state.
- `EntityRefs.resolve` relies entirely on the external `find` function to correctly locate entities by ID; if `find` is incomplete, references will remain unresolved.
- When an entity is resolved, the field in the target object is replaced by the entity object itself, not the ID.
- The `missing` string format in `EntityRefs.resolve` is `className.key → id`, which must be respected if external logging or error handling depends on it.

## Configuration
No configuration.
