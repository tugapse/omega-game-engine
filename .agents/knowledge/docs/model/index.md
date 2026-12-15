# Model Index (`src/model/index.ts`)

This file acts as the primary aggregation point, re-exporting core model data definitions and the logic responsible for model instantiation across the engine.

## Look here to
- find the main entry points for model data definitions
- access the model instantiation logic used throughout the engine
- see what core model components are exposed by the engine

## Not here
- the specific structure of model data: see [core/model/model-data.md](/core/model/model-data.md)
- the logic for creating model instances: see [model-instantiator.md](/src/model/model-instantiator.md)

## How it works
### Aggregating Model Exports
1. The module imports all exports from `../core/model/model-data` and re-exports them.
2. The module imports all exports from `./model-instantiator` and re-exports them.

## Changing it
### Exposing new model data types
1. Modify or create the relevant definition file within `../core/model/model-data.ts`.
2. Ensure the new definition is exported from `../core/model/model-data.ts`.
3. No changes are required in `src/model/index.ts` unless the re-export needs to be conditional.

### Modifying model instantiation behavior
1. Modify the logic within `./model-instantiator.ts`.
2. If the change affects how external components use models, update documentation in [engine.md](/engine.md).

## Contracts & pitfalls
- This file relies on the correct export structure of both `../core/model/model-data` and `./model-instantiator` for the engine to function correctly.

## Configuration
No configuration.
