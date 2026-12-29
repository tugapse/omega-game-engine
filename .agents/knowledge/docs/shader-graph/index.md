# Shader Graph (`src/shader-graph/index.ts`)

This file serves as the public entry point for the shader graph module, re-exporting core components related to shader definitions, compilation, and material representation.

## Look here to
- access the compiled representation of a shader graph
- use the source definition of a shader graph
- find the binding definitions for shader graphs
- locate the material definition tied to a shader graph
- find the specific implementation for shadow shaders
- access the base shader graph class
- use the unlit shader graph implementation
- view the global shader constants

## Not here
- The logic for compiling a shader graph: found in [compiled-shader-graph](/src/shader-graph/compiled-shader-graph.md).
- The specific implementation details of the shader graph class: found in [graph-shader](/src/shader-graph/graph-shader.md).

## How it works
Definitions only: no runtime flow. This file aggregates and exposes all related sub-modules for external consumption.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
