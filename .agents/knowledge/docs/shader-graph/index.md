# Shader Graph (`src/shader-graph/index.ts`)

This file serves as the main entry point for the shader graph module, re-exporting core components related to shader graph definitions, compilation, and runtime usage.

## Look here to
- Access the compiled representation of a shader graph.
- Use the source definition or binding structure for a shader graph.
- Find the definitions for shader materials or unlit shader implementations.

## Not here
- The specific logic for compiling a shader graph is in [compiled-shader-graph](/src/shader-graph/compiled-shader-graph.md).
- The definition of shader globals is in [shader-globals](/src/shader-graph/shader-globals.md).

## How it works
Definitions only: no runtime flow. This file aggregates exports from several sub-modules: `compiled-shader-graph`, `graph-source`, `graph-binding`, `graph-material`, `graph-shader`, `graph-unlit-shader`, and `shader-globals`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
