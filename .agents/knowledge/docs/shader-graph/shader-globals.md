# ShaderGlobals (`src/shader-graph/shader-globals.ts`)

This file manages and provides access to global numerical values that can be read by any shader graph during rendering, such as player position or world wetness.

## Look here to
- how to register a new global value like 'player' or 'wetness' for shader graphs
- what the constraints are on the number of elements (1 to 4) when setting a global value
- how to remove a specific global or clear all globals for a new scene
- where to find the current value of a global by its registered name

## Not here
- The specific shader graph logic that reads these values (handled by other components).
- The definition of the default values used by graphs when a global is unset.

## How it works
### Setting a Global Value
1. Call `ShaderGlobals.set(name, value)` to register a global value for subsequent draws.
2. The input `value` is coerced into an array of numbers (1 to 4 elements).
3. If the value is invalid (wrong length or non-finite numbers), an error is thrown.
4. The name and the resulting number array are stored in the internal `ShaderGlobals.values` Map.

### Retrieving a Global Value
1. Call `ShaderGlobals.get(name)` to retrieve the stored value.
2. If the name exists in `ShaderGlobals.values`, the stored `readonly number[]` is returned.
3. If the name has not been set by the game, `undefined` is returned.

### Clearing Globals
1. Call `ShaderGlobals.delete(name)` to remove a single global, causing graphs to revert to their defaults.
2. Call `ShaderGlobals.clear()` to empty the entire `ShaderGlobals.values` Map, typically used for scene resets.

## Changing it
### Adding a new global value type
1. Modify the documentation or usage examples to reflect the new global's purpose.
2. Ensure the consuming shader graph logic is updated to handle the new global name.

## Contracts & pitfalls
- Input values for `ShaderGlobals.set` must consist of 1 to 4 finite numbers; otherwise, an error is thrown.
- A graph reading a global will use the value provided by `ShaderGlobals.get()` or the default value defined within the graph itself if `get()` returns `undefined`.
- Changes to the structure of the stored `number[]` (e.g., changing from 4 to 5 elements) will break consuming shader graphs.

## Configuration
No configuration.
