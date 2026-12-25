# Reflection Units (`reflections/reflection-units.ts`)

This file defines the specific texture units used for binding cubmaps that surfaces reflect during rendering.

## Look here to
- What texture unit corresponds to the skybox reflection?
- Which texture unit is reserved for probe reflections?
- Where are the constant texture unit assignments for reflections defined?

## Not here
No relevant external dependencies are referenced in this file.

## How it works
Definitions only: no runtime flow. This file exports a constant object, `REFLECTION_UNITS`, mapping symbolic names to specific integer texture unit IDs.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The values in `REFLECTION_UNITS` (14 and 15) must correspond to available, unused texture slots in the rendering pipeline configuration.

## Configuration
No configuration.
