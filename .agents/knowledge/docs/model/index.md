# Model Index (`src/model/index.ts`)

This file serves as the primary export point for the model module, aggregating definitions from `model-data` and `model-instantiator`.

## Look here to
- Access the core data structures defined in `model-data`
- Use the functionality provided by `model-instantiator`
- Find the main entry points for model-related components

## Not here
- Detailed implementation logic for model data structures ([core/model/model-data.md](/core/model/model-data.md)).
- Logic for creating or configuring model instances ([./model-instantiator.md](/src/model/model-instantiator.md)).

## How it works
Definitions only: no runtime flow. This file re-exports all symbols from `../core/model/model-data` and all symbols from `./model-instantiator`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
