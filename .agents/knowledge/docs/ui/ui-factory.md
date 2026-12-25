# UiFactory (`src/ui/ui-factory.ts`)

This file provides static factory methods for constructing various UI elements and scenes, managing their initial properties, and assembling them into a scene structure.

## Look here to
- How do I create a standard screen canvas using `UiFactory.canvas`?
- What are the default parameters when calling `UiFactory.element` for specific kinds like 'button' or 'input'?
- Where do I put a set of created UI elements into an existing scene using `UiFactory.addTo`?
- How can I create a custom UI entity by specifying dimensions and behaviours using `UiFactory.entity`?
- How is the specialized 'Label' entity created and positioned relative to a parent element?

## Not here
- The definition of `UiKind` types: defined in this file, but the specific implementation of each UI element is in its respective module (e.g., `UiButton` in `./ui-button.ts`).
- The logic for how `UiCanvas` renders: handled by the `UiCanvas` entity's behaviour.
- The implementation details of `SceneEntity` or `Transform`: found in [entities/entity.md](/entities/entity.md) and [core/transform.ts](/core/transform.ts).

## How it works
### Creating a Canvas
1. Call `UiFactory.canvas(gl, name, mode)` passing a WebGL2RenderingContext.
2. A `SceneEntity` is created, and a `UiCanvas` is instantiated and added as a behaviour.
3. The entity is returned, ready to be added to a scene.

### Creating a Specific UI Element
1. Call `UiFactory.element(kind, name, text)`.
2. A `switch` statement determines the `kind` ('panel', 'text', 'button', etc.).
3. Based on the kind, specific constructors are called (e.g., `new UiButton()`), and default properties are applied (e.g., specific colors for 'button').
4. For complex elements like 'button' or 'toggle', helper methods like `UiFactory.label` are called to create associated entities.
5. The resulting array of `SceneEntity` objects is returned.

### Assembling Entities into a Scene
1. Call `UiFactory.addTo(scene, entities, parent)`.
2. If a `parent` entity is provided, the first entity in the `entities` array has its transform parented to the parent's transform.
3. All entities in the `entities` array are added to the provided `scene` object.
4. The first entity in the array is returned.

### Creating a Generic Entity
1. Call `UiFactory.entity(name, [width, height], ...behaviours)`.
2. A `SceneEntity` is created with a `UiRect` behaviour initialized with the provided dimensions.
3. All provided `UiBehaviour` instances are added to the entity.
4. The resulting `SceneEntity` is returned.

### Creating a Label
1. Call `UiFactory.label(parent, text, look, left)`.
2. A generic entity is created using `UiFactory.entity` with a `UiText` behaviour.
3. The `UiRect` behaviour of this new entity is modified: `anchorTo('stretch')`, and its size and position are set based on `left`.
4. The entity's transform is explicitly parented to the provided `parent` entity's transform.

## Changing it
### Customizing Default Button Appearance
1. Modify the `case 'button'` block within `UiFactory.element`.
2. Change the initial `Color` object passed to `Object.assign(new UiPanel(), { color: new Color(0.2, 0.45, 0.85), radius: 10 })`.
3. If the label text needs to change its default alignment, modify the call to `UiFactory.label(button, text, { align: 'center', weight: 600 })`.

### Implementing a New UI Kind
1. Add a new case to the `switch` statement in `UiFactory.element` for the new `UiKind`.
2. Define the default dimensions and any required default behaviours/look objects for the new kind.
3. If the new kind requires associated elements (like 'button' requires a label), implement the necessary helper calls (e.g., calling `UiFactory.label`).
4. Ensure the new element type is registered in the `UiKind` type union if necessary.

## Contracts & pitfalls
- The `UiFactory.label` method assumes that the entity created via `UiFactory.entity` will have a `UiRect` behaviour, which is guaranteed by the internal call structure.
- When using `UiFactory.addTo`, if a `parent` is supplied, the first entity's transform is explicitly parented; subsequent entities are added directly to the scene, meaning they are siblings to the first entity under the parent.
- The `UiFactory.label` method relies on the `UiRect` behaviour being present and mutable on the entity it creates.
- The `UiFactory.element` method returns an array of entities; consumers must handle the array structure, especially for elements that return multiple entities (like 'button').

## Configuration
No configuration.
