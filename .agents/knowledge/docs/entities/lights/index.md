# Lights Entity Index (`entities/lights/index.ts`)

This file serves as a barrel export, aggregating all specific light entity definitions within the `entities/lights` directory.

## Look here to
- Include a new light type definition in the public API for lights.
- Access specific light implementations like `directional-light` or `point-light`.
- See the complete set of light entity types available in the system.

## Not here
- The implementation details of any specific light type (e.g., how `spot-light` calculates its cone).
- Logic for how these light entities are used or rendered.

## How it works
### Barrel Export
1. The file exports all contents from `./directional-light`.
2. The file exports all contents from `./light-attenuation`.
3. The file exports all contents from `./light-cone`.
4. The file exports all contents from `./light`.
5. The file exports all contents from `./point-light`.
6. The file exports all contents from `./spot-light`.

## Changing it
### Adding a new light type
1. Create the new light definition file (e.g., `new-light.ts`) in `entities/lights/`.
2. Add `export * from './new-light';` to `entities/lights/index.ts`.

## Contracts & pitfalls
- This file is purely an aggregation point; it imposes no runtime logic or contracts itself.
- Changes must ensure that the imported modules (`./directional-light`, etc.) maintain their public interface expectations.

## Configuration
No configuration.
