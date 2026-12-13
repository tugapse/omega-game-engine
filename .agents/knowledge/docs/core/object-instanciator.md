# ObjectInstanciator (`src/core/object-instanciator.ts`)

This file manages the registration and runtime instantiation of classes and objects using a dependency injection pattern based on string names.

## Look here to
- register a new class constructor or factory function for later use
- retrieve the instantiation function for a known class name
- instantiate an object given only its class name and optional arguments
- fetch metadata associated with registered classes, potentially filtered by type

## Not here
- The definition of class types: see [enums/class-type.enum.md](/enums/class-type.enum.md).
- The structure of class metadata: see [interfaces/class-metadata.ts](/interfaces/class-metadata.md).
- The actual implementation of the class constructors/factories being registered.

## How it works
### Instantiating an Object
1. Check if `this.dependecies[className]` exists.
2. If it exists and `args` are provided and non-empty, call `this.dependecies[className](...args)` to create the instance.
3. If it exists and `args` are null or empty, call `this.dependecies[className]()` to create the instance without arguments.
4. If the class name is not found in `this.dependecies`, a warning is logged via `console.warn`, and `undefined` is returned.

### Retrieving Metadata
1. Retrieve all metadata objects from `ObjectInstanciator.metadata` using `Object.values()`.
2. If `types` is not provided, return all gathered metadata.
3. If `types` is provided, convert it to an array if it is a single value.
4. Filter the metadata array to include only those objects whose `meta.type` is present in the provided `typesArray`.

## Changing it
### Adding a new class dependency
1. Call `ObjectInstanciator.addDependency(className, func, metadata)` to register the class name, its constructor/factory, and optional metadata.
2. Ensure the `className` string used here matches the expected identifier in downstream consumers.

## Contracts & pitfalls
- The `dependecies` map relies on string keys (`className`) for lookups; typos in the string key will result in instantiation failure (returning `undefined`).
- If `instanciateObjectFromJsonData` is called with a class name not registered in `dependecies`, it logs a warning and returns `undefined`.
- `getMetadata` relies on the `ClassMetadata` objects having a valid `type` property matching values in `ClassType`.

## Configuration
No configuration.
