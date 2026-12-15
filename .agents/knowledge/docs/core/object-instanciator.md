# ObjectInstanciator (`src/core/object-instanciator.ts`)

This file manages the registration and instantiation of classes by storing dependency injection functions and associated metadata keyed by class name.

## Look here to
- How do I register a new class constructor or factory function for later use?
- Where is the central point to create an object given only its string name?
- How can I retrieve metadata for classes based on their `ClassType`?
- What happens if I try to instantiate a class name that hasn't been registered?

## Not here
- The definition of `ClassType`: see [enums/class-type.enum.md](/enums/class-type.enum.md).
- The structure of class metadata: see [interfaces/class-metadata.ts](/interfaces/class-metadata.md).
- The actual implementation of the class constructors/factories being registered.

## How it works
### Instantiating an Object
1. Call `ObjectInstanciator.instanciateObjectFromJsonData(className, args)` to begin instantiation.
2. The system checks if `this.dependecies[className]` exists.
3. If found, it checks if `args` are provided and non-empty.
4. If arguments exist, `this.dependecies[className](...args)` is called with spread arguments.
5. If no arguments exist, `this.dependecies[className]()` is called with no arguments.
6. If not found, `console.warn` is executed, and `undefined` is returned.

### Retrieving Class Metadata
1. Call `ObjectInstanciator.getMetadata(types)`.
2. If `types` is omitted, all values from `ObjectInstanciator.metadata` are returned.
3. If `types` is provided, it is normalized into an array (`typesArray`).
4. The function filters `Object.values(ObjectInstanciator.metadata)` to return only metadata objects where `meta.type` is included in `typesArray`.

## Changing it
### Adding a new class dependency
1. Call `ObjectInstanciator.addDependency(className, func, metadata)` before any instantiation attempt.
2. Ensure `className` matches the identifier used in calls to `instanciateObjectFromJsonData`.
3. If metadata is required, ensure the `ClassMetadata` object conforms to the structure defined in [interfaces/class-metadata.ts](/interfaces/class-metadata.md).

### Modifying instantiation behavior for missing classes
1. Locate the `else` block within `instanciateObjectFromJsonData`.
2. Change the behavior from logging a warning to throwing an error or returning a specific default object.

## Contracts & pitfalls
- The `className` string used in `addDependency` must exactly match the `className` passed to `instanciateObjectFromJsonData`.
- If `instanciateObjectFromJsonData` is called with a class name not in `dependecies`, it logs a warning and returns `undefined`.
- The function relies on the provided `func` being a valid constructor or factory that accepts the expected arguments (`args`).
- `getMetadata` relies on the `ClassMetadata` objects having a valid `type` property matching values in [enums/class-type.enum.ts](/enums/class-type.enum.md).

## Configuration
No configuration.
