# GraphShader (`src/shader-graph/graph-shader.ts`)

This file implements `GraphShader`, which extends `LitShader` to render surfaces defined by a shader graph, handling both the graph rendering pass and subsequent lighting effects.

## Look here to
- How to change the shader program sharing behavior for a graph material
- Where to hook into the shader compilation process to inject graph data into vertex or fragment stages
- How to trigger a full recompilation of the shader when the underlying graph data changes
- How to access the vertex reach or scene reading status defined by the graph binding
- How to ensure the shadow shader is correctly destroyed when the `GraphShader` instance is destroyed

## Not here
- The definition of the underlying shader sources: see [shaders/shader-sources.md](/shaders/shader-sources.md).
- The base implementation of lighting and material handling: see [shaders/lit-shader.md](/shaders/lit-shader.md).
- The definition of the `GraphBinding` structure: see ./graph-binding.md.
- The implementation details of the shadow shader: see ./graph-shadow-shader.md.

## How it works
### Initialization Flow
1. The `GraphShader` is instantiated via `GraphShader.instanciate(gl, material)`.
2. `initialize()` is called:
    a. If already initialized, it returns true immediately.
    b. A `GraphBinding` is created using `this.material.loadGraph()`.
    c. `dropShadow()` is called to ensure any existing shadow shader is destroyed.
    d. `GraphShadowShader.for()` is called to create the shadow shader using the binding and defines.
    e. If successful, `super.initialize()` is called.
3. If initialization fails, an error is logged, and `false` is returned.

### Shader Compilation Flow
1. When the graph changes, `rebuild()` is called, which sets `this.binding = null` and `this._initialized = false`.
2. `initialize()` is then called again, re-executing the binding and shadow shader setup.
3. During rendering, `editSource()` intercepts the source string:
    a. If `this.binding` exists, it calls `fillGraphTemplate` for the fragment stage or `fillGraphVertex` for the vertex stage, injecting the graph data into the source.

### Data Loading Flow
1. `loadDataIntoShader()` is called:
    a. `super.loadDataIntoShader()` is executed.
    b. `this.binding?.apply(this, this.material)` is called to apply graph-specific data to the shader instance.

## Changing it
### Modifying how graph data is injected into shader source
1. Modify the logic within `protected override editSource(source: string, stage: 'vertex' | 'fragment'): string`.
2. Ensure that `this.binding` is present before attempting to call `fillGraphTemplate` or `fillGraphVertex`.
3. If the injection logic needs to change, the implementation of `fillGraphTemplate` or `fillGraphVertex` (in ./graph-source.ts) must also be updated.

### Changing the shadow shader lifecycle
1. Modify the `dropShadow()` method to handle different cleanup logic if necessary.
2. Ensure `destroy()` calls `dropShadow()` before calling `super.destroy()` to prevent resource leaks.

## Contracts & pitfalls
- The `GraphShader` relies on `this.material.loadGraph()` succeeding during initialization; failure results in `initialize()` returning `false`.
- The `shadowShader` must be explicitly destroyed via `dropShadow()` during `destroy()` and before re-initialization in `rebuild()`.
- `boundsMargin` relies on `this.binding?.graph.vertex?.reach` being defined on the loaded graph structure.
- `readsScene` relies on `this.binding?.graph.readsScene` being a boolean property on the loaded graph structure.

## Configuration
No configuration.
