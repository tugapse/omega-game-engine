# Inspector Specification (`src/core/inspector/inspector-spec.ts`)

This file defines the data structures and the `defineInspector` utility used to configure how a class's fields are displayed and interacted with within an editor's inspector panel.

## Look here to
- How do I define the visual properties (label, range, unit) for a class field in the inspector?
- What structure should I use to specify that a field must reference an entity or a prefab?
- How do I create a complete specification for a class using `defineInspector`?
- Where is the definition for `InspectorUnit` located?
- How can I specify that a field should be hidden or read-only in the inspector?

## Not here
- The actual serialization logic for how a field's value is saved: this is handled by the class's serialization.
- The runtime behavior of the editor itself, only the specification data is defined here.

## How it works
### Defining a Field Specification
1. A developer calls `defineInspector<T, Extra extends string = never>(spec: InspectorSpec<T, Extra>)`.
2. The `spec` object, which contains `fields`, is returned, effectively registering the field metadata.
3. The `fields` object maps field names (from `T` or `Extra`) to a `FieldSpec`.
4. The `FieldSpec` dictates presentation details like `header`, `label`, `range`, or `reference`.

### Resolving Inspector Specifications
1. The `ResolvedInspectorSpec` structure is the result of merging all field specifications, ensuring every field is present in the final `fields` record, regardless of inheritance.

## Changing it
### Adding a new visual display option to a field
1. Modify the `FieldSpec` interface in `src/core/inspector/inspector-spec.ts` to include the new property.
2. Update any consuming code that reads `FieldSpec` to handle the new property.
3. If the new option requires a specific data type, update the associated type definitions (e.g., `InspectorUnit`).

### Allowing private fields to be inspected
1. When calling `defineInspector`, ensure the private field names are listed in the `Extra` generic parameter: `defineInspector<T, 'privateFieldName'>(...)`.
2. Ensure the field is present in the `fields` object of the `InspectorSpec`.

## Contracts & pitfalls
- `InspectorReference` requires `kind` to be either `'entity'` or `'prefab'`.
- Fields without a `header` will default to being grouped by the section of the field declared immediately before them.
- The `order` property in `FieldSpec` dictates placement within a section; fields without it maintain declaration order relative to other fields without an order.
- `defineInspector` returns the input spec; it does not perform runtime validation or modification beyond structure definition.

## Configuration
No configuration.
