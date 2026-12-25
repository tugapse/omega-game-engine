# ScriptBehaviour (`src/behaviours/script-behaviour.ts`)

This file defines `ScriptBehaviour`, an abstract base class for game scripts that extends `EntityBehaviour`, providing automatic serialization, scene interaction methods, and lifecycle management specific to in-game execution.

## Look here to
- How to implement a new script that runs only during gameplay, not in the editor?
- Where is the logic for finding other behaviours within the current scene?
- How do I ensure my script's public fields are correctly saved and loaded via JSON?
- What is the difference between `find`, `findAll`, and `need` for accessing other behaviours?

## Not here
- The definition of `EntityBehaviour` or its base serialization logic ([./entity-behaviour.md](/src/behaviours/entity-behaviour.md)).
- The structure of the scene entity itself ([entities/scene.md](/entities/scene.md)).
- The definition of serializable data structures ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md)).

## How it works
### Script Initialization
1. The constructor runs, setting `_className` based on `metadata.name` or the class name.
2. `updatesOutsideGame` is overridden to return `false`, ensuring `update` only runs in the game.

### Finding Behaviours
1. `find(type)` delegates to `this.scene?.findBehaviour(type)` on the scene.
2. `findAll(type)` delegates to `this.scene?.findBehaviours(type)` on the scene, defaulting to an empty array.
3. `need(type)` first checks the internal `_found` map for a valid instance in the current scene.
4. If not found in the map, it calls `this.find(type)`.
5. If `this.find(type)` returns null, it throws an error indicating the required behaviour is missing in the scene.
6. If found, it stores the result in `_found` before returning it.

### Serialization
1. `toJsonObject()` iterates over all object keys.
2. It checks if the key starts with `_` (and is not in `_serializationIgnoreKeys`) to potentially ignore it.
3. It checks if the value is an array and if `ScriptBehaviour.isPlain(value)` is true. If so, it serializes the array.
4. It merges the results from `super.toJsonObject()`, `this.serializeAutomatically()`, and the collected lists.
5. `fromJson(json)` calls `super.fromJson(json)` and then calls `this.deserializeAutomatically(json)` to restore state.

## Changing it
### Implementing a new script behaviour
1. Extend `ScriptBehaviour` and define `static metadata` including a unique `name`.
2. Override `update(elapsed: number): void` to define per-frame logic.
3. Implement `onStart()` (or other lifecycle hooks) to set up initial state, potentially using `this.need(GameRules)`.
4. Ensure any fields you want saved are public and do not start with `_`.

### Modifying serialization rules
1. To ignore a specific field during saving, add its name to `this._serializationIgnoreKeys`.
2. To change what constitutes "plain data" for serialization, modify the logic within `ScriptBehaviour.isPlain(value: unknown)`.

## Contracts & pitfalls
- `need()` relies on `this.scene` being available and populated when called; otherwise, it throws an error.
- `toJsonObject()` only serializes public fields and arrays containing only plain data types (numbers, strings, booleans, plain objects/arrays thereof).
- Fields starting with `_` are subject to special handling regarding serialization exclusion via `_serializationIgnoreKeys`.
- `update()` is guaranteed to run only after `onStart()` has executed within the game environment.

## Configuration
No configuration.
