# Light Entities Index (`entities/lights/index.ts`)

This file acts as a central export barrel, aggregating all specific light entity definitions from submodules within the `entities/lights` directory.

## Look here to
- access the primary `Light` entity definition
- find the `DirectionalLight` implementation
- locate the `PointLight` or `SpotLight` classes
- see what light attenuation utilities are available

## Not here
- the specific implementation details of `LightAttenuation` ([entities/lights/light-attenuation.md](/entities/lights/light-attenuation.md))
- the core engine initialization logic ([engine.md](/engine.md))
- the main application entry point ([index.md](/index.md))

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./directional-light`, `./light-attenuation`, `./light`, `./point-light`, `./spot-light`, and `./light-cone` to make them available under the current module namespace.

## Changing it
No extension points: change the code directly.
- To expose a new light type, add `export * from './new-light-type';` to this file.
- To remove an exported light type, remove the corresponding `export * from './...'` line.

## Contracts & pitfalls
- This file relies on the existence and correct export structure of all referenced submodules.
- Changes to the internal structure of any exported light type will require corresponding updates in consuming code.

## Configuration
No configuration.
