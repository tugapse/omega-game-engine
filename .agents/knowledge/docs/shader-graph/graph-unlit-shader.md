# GraphUnlitShader (`src/shader-graph/graph-unlit-shader.ts`)

This class implements a shader that renders an unlit surface, processing only color, emission, and alpha, excluding light and fog calculations.

## Look here to
- How to instantiate a `GraphUnlitShader` given a `GraphMaterial` and `WebGL2RenderingContext`.
- Where to find the logic to rebuild the shader program after the material graph has been edited.
- How to determine if the shader graph reads the scene behind the object (`readsScene`).
- How to retrieve the vertex reach margin defined in the shader graph (`boundsMargin`).

## Not here
- The definition of the underlying shader sources: found in [shaders/shader-sources.md](/shaders/shader-sources.md).
- The definition of the base shader class: found in [shaders/shader.md](/shaders/shader.md).
- The structure of the material graph data: found in [./graph-material.md](/src/shader-graph/graph-material.md).

## How it works
### Initialization Flow
1. The `GraphUnlitShader` is instantiated via `GraphUnlitShader.instanciate` using `gl` and `material`.
2. `initialize()` is called: If not initialized, it attempts to create a `GraphBinding` by calling `await this.material.loadGraph()`.
3. If `loadGraph()` fails, initialization returns `false` after logging an error.
4. If successful, `super.initialize()` is called to complete the base shader initialization.

### Rebuilding Flow
1. `rebuild()` is called, which sets `this.binding` to `null` and `this._initialized` to `false`.
2. `initialize()` is then called to re-establish the `GraphBinding` based on the potentially changed material graph.

### Data Loading Flow
1. `loadDataIntoShader()` is called: It first calls `super.loadDataIntoShader()`.
2. It sets the camera position uniform using `Camera.mainCamera.transform.worldPosition` for `ShaderUniformsEnum.U_CAMERA_POSITION`.
3. Finally, it applies the graph data to the shader using `this.binding?.apply(this, this.material)`.

### JSON Deserialization Flow
1. `fromJson()` is called: It first calls `super.fromJson(jsonObject)`.
2. It then deserializes the material component by calling `await this.material.fromJson(jsonObject['material'])`.

## Changing it
### Modifying Graph Input Processing
1. Locate `protected override editSource(source: string, stage: 'vertex' | 'fragment'): string`.
2. If the logic needs to change how the graph modifies the source, modify the conditional check based on `stage`.
3. Ensure `this.binding` is present before attempting to call `fillGraphTemplate` or `fillGraphVertex`.

### Changing Default Shader Sources
1. Modify the constructor call: `super(gl, material, ShaderSources.frag.graph_unlit, ShaderSources.vertex.default);`.
2. Update the string literals passed to `ShaderSources.frag.graph_unlit` or `ShaderSources.vertex.default` if the base shader code changes.

## Contracts & pitfalls
- The `GraphUnlitShader` relies on `this.material.loadGraph()` succeeding during initialization; failure results in `this.binding` being null and initialization failing.
- `boundsMargin` relies on `this.binding?.graph.vertex?.reach` existing; if the graph structure is incomplete, it defaults to 0.
- `readsScene` relies on `this.binding?.graph.readsScene` being explicitly set to `true` or `false` in the graph data.
- The `rebuild()` method explicitly invalidates the binding and initialization state, ensuring that subsequent calls to `initialize()` re-read the material graph.

## Configuration
No configuration.
