# Inspector Attributes (`src/core/inspector/inspector-attributes.ts`)

This file provides decorators used to customize how fields are displayed and managed within the editor inspector, writing metadata to the class rather than executing per-instance code.

## Look here to
- How do I add a section header in the inspector?
- What decorator should I use to make a field read-only in the inspector?
- Where do I define a field that should appear as a slider between min/max values?
- How can I specify a custom label or tooltip for a field?
- What is the difference between `@prefab` and `@entity` decorators?
- How do I prevent a field from showing up in the inspector while still saving its value?

## Not here
- The actual logic for reading or writing the inspector metadata is handled by [core/inspector/inspector-metadata.md](/src/core/inspector/inspector-metadata.md).
- The structure of the field specification itself is defined in [core/inspector/inspector-spec.md](/src/core/inspector/inspector-spec.md).

## How it works
### Applying Field Metadata
1. A decorator function (e.g., `header`, `label`, `hidden`) is called, which returns a specific decorator type (`InspectorFieldDecorator` or `InspectorClassOrFieldDecorator`).
2. When applied to a field, the returned decorator executes, calling `onField`.
3. `onField` validates that the context is a field, checks if the field is static or private (and skips writing if so), and then calls `writeField` to store the provided `FieldSpec` part into the field's metadata.
4. For `description`, if the context kind is 'class', `inspectorRecord` is used to set the description on the class metadata; otherwise, `onField` is used.

### Applying Entity Reference
1. The `entity` function is called, accepting an `EntityRequirement` (a string or a class).
2. If a context is provided, `onField` is called directly with `{ reference: { kind: 'entity' } }`.
3. If no context is provided, `classNameOf` determines the behaviour name, and a decorator is returned that calls `onField` with `{ reference: { kind: 'entity', behaviour } }`.

## Changing it
### Adding a new field display option (e.g., `@color`)
1. Define a new `FieldSpec` structure for the desired attribute.
2. Create a new decorator function that wraps `fieldAttribute` (or `numberAttribute` if it's a number-specific attribute).
3. Implement the logic within the decorator to call `writeField` with the new specification part, ensuring it respects the checks in `onField`.

### Modifying how `range` handles step values
1. Locate the `range` function.
2. Adjust the logic within `range` to alter how the `step` parameter is processed before constructing the `FieldSpec` passed to `numberAttribute`.

## Contracts & pitfalls
- Attributes only write to class metadata; no code runs per instance when these decorators are used.
- `onField` throws an error if an attribute is applied to anything that is not a field (`context.kind !== 'field'`).
- The `header` decorator groups subsequent fields; fields without their own header join the section started by the first field that names it.
- `classNameOf` relies on the target type having a `.metadata.name` property, falling back to `type.name` if that is missing.

## Configuration
No configuration.
