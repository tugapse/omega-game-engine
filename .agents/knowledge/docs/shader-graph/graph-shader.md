# GraphShader (`src/shader-graph/graph-shader.ts`)

This file implements `GraphShader`, which extends `LitShader` to render a lit surface where the surface appearance is defined by a shader graph, allowing the graph to influence lighting, shadows, and reflections.

## Look here to
- How to trigger a re-compilation of the shader program after the graph definition changes.
- Where to find the vertex and fragment shader source templates used by the graph.
- How to check if the graph requires reading scene data during rendering.
- How to initialize the `GraphBinding` using the material's graph structure.

## Not here
- The definition of the base lighting model: handled by `LitShader` ([shaders/lit-shader.md]).
- The specific shader source file paths: defined in `ShaderSources` ([shaders/shader-sources.md]).
- The structure of the graph data itself: managed by `GraphBinding` ([./graph-binding.md]).

## How it works
### Initialization Flow
1. `GraphShader.instanciate` is called to create a new instance, setting `fragUri` to `ShaderSources.frag.graph_lit` and setting `shareProgram` to `true`.
2. `initialize()` is called: If not already initialized, it attempts to create a `GraphBinding` by calling `this.material.loadGraph()`. If successful, it calls `super.initialize()`. If `loadGraph()` fails, it logs an error and returns `false`.

### Shader Compilation/Rebuild Flow
1. `rebuild()` is called: It nullifies `this.binding` and sets `this._initialized` to `false`.
2. It then calls `this.initialize()` to re-establish the binding and re-initialize the shader.

### Rendering Data Flow
1. `loadDataIntoShader()` is called: It first calls `super.loadDataIntoShader()`, and then calls `this.binding?.apply(this, this.material)` to apply graph-specific data to the shader.

## Changing it
### Modifying the Shader Source Templates
1. Locate `fillGraphTemplate` and `fillGraphVertex` in `./graph-source.ts`.
2. Modify the logic within these functions to change how the raw shader source is augmented with graph data.
3. Ensure the corresponding `GraphBinding` structure supports the new data being injected.

### Changing Graph Initialization Dependency
1. Modify the `initialize()` method in `GraphShader`.
2. Change the call to `this.material.loadGraph()` to use a different data loading mechanism or check for different preconditions.
3. Update error handling if the new loading mechanism introduces different failure modes.

## Contracts & pitfalls
- The shader program is shared across instances sharing the same graph and defines because `this.shareProgram` is set to `true` in the constructor.
- `GraphShader` relies on `this.binding` being successfully created in `initialize()` before any rendering or data application occurs.
- `boundsMargin` relies on `this.binding?.graph.vertex?.reach` being present; if `binding` is null, it defaults to 0.
- `readsScene` relies on `this.binding?.graph.readsScene` being present; if `binding` is null, it defaults to `false`.

## Configuration
No configuration.
