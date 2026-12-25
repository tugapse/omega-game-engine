# get-inspector-spec.ts (`src/core/inspector/get-inspector-spec.ts`)

This file calculates the complete `ResolvedInspectorSpec` for a given class or object, merging metadata from its entire inheritance chain.

## Look here to
- determine the full inspector specification for a class, including inherited fields and descriptions.
- find out how the `inspector` static property on a class overrides or augments inherited metadata.
- check if a class possesses any inspector metadata at all using `hasInspectorSpec`.
- understand the order in which parent class metadata is merged into a subclass specification.

## Not here
- The definition of `FieldSpec` or `InspectorSpec` itself ([./inspector-spec.md](/src/core/inspector/inspector-spec.md)).
- The logic for determining if a property is owned by the object ([./inspector-metadata.md](/src/core/inspector/inspector-metadata.md)).
- The specific structure of the `inspector` property on a class ([./inspector-spec.md](/src/core/inspector/inspector-spec.md)).

## How it works
### Calculating Inspector Spec for a Target
1. If `target` is null/undefined, return an empty `ResolvedInspectorSpec`.
2. Determine the constructor (`ctor`) from `target`, using `(target as object).constructor` if `target` is not a function. If `ctor` is not a function, return an empty `ResolvedInspectorSpec`.
3. Iterate through the `lineage(ctor)` (from oldest parent to the target class).
4. For each class (`at`) in the lineage:
    a. Call `ownInspectorRecord(at)` to get the class's direct metadata. If present, `merge` this record into the accumulating `spec`.
    b. Check if `at` has an `inspector` static property. If it does, and it is an object, `merge` the contents of this `inspector` object into `spec`.
5. Return the final `spec`.

### Checking for Inspector Presence
1. Call `getInspectorSpec(target)` to obtain the full specification.
2. Return `true` if the resulting `spec.description` is defined or if `spec.fields` contains any keys.

## Changing it
### Modifying Metadata Merging Logic
1. Modify the `merge` function to change how fields from `from` overwrite fields in `into` (e.g., changing `{ ...into.fields[name], ...field }` logic).
2. If changing field merging, ensure that any consumers relying on the current merge behavior are updated.

### Altering Lineage Traversal
1. Modify the `lineage` function to change how the prototype chain is traversed (e.g., stopping at a different prototype or including/excluding `Function.prototype`).
2. If changing traversal, verify that `getInspectorSpec` still correctly handles non-function targets.

## Contracts & pitfalls
- The `merge` function dictates that fields from the class being inspected (`from`) augment existing fields in the accumulated spec (`into`) by merging their properties, rather than replacing them entirely.
- The static `inspector` property on a class always overrides or augments metadata gathered from `ownInspectorRecord` for that class.
- The lineage traversal starts from the oldest parent up to the target class, meaning parent metadata is applied before subclass metadata.
- If `target` is an instance, the code relies on `(target as object).constructor` to find the correct class constructor.

## Configuration
No configuration.
