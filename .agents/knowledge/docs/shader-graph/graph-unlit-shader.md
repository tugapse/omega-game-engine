# GraphUnlitShader (`src/shader-graph/graph-unlit-shader.ts`)

This class implements a shader that renders an unlit surface, processing only color, emission, and alpha without considering lighting or fog effects.

## Look here to
- How to trigger a recompilation of the shader graph after the material has been edited?
- Where is the logic to calculate the vertex bounds margin based on the graph definition?
- How to ensure the shadow shader is correctly initialized and destroyed when the material changes?
- What is the entry point for creating a `GraphUnlitShader` instance from a `GraphMaterial`?

## Not here
- The definition of the base `Shader` class or its lifecycle methods ([shaders/shader.md](/shaders/shader.md)).
- The structure of the graph data itself, which is loaded via `material.loadGraph()` ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts)).
- The specific shader source files used for the unlit pass ([shaders/shader-sources.ts](/shaders/shader-sources.md)).

## How it works
### Initialization Flow
1. `GraphUnlitShader.instanciate` is called to create an instance, which calls the constructor, setting the base shader sources.
2. `initialize()` is called:
    a. It attempts to create a `GraphBinding` by calling `this.material.loadGraph()`.
    b. It calls `dropShadow()` to ensure any existing shadow shader is destroyed.
    c. It creates a `GraphShadowShader` using `GraphShadowShader.for`, passing the necessary context and binding.
    d. If any step fails, an error is logged, and `false` is returned; otherwise, `super.initialize()` is called.

### Rebuilding Flow
1. `rebuild()` is called, which resets `this.binding` to `null` and sets `this._initialized` to `false`.
2. It then calls `this.initialize()` to re-run the setup process.

### Source Editing Flow
1. `editSource()` is called with a source string and stage ('vertex' or 'fragment').
2. If `this.binding` exists, the appropriate filling function (`fillGraphTemplate` or `fillGraphVertex`) is called, passing the source and `this.binding.graph`.
3. If `this.binding` is null, the original source is returned unmodified.

### Data Loading Flow
1. `loadDataIntoShader()` is called.
2. `super.loadDataIntoShader()` is executed.
3. The camera position is set using `this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition)`.
4. `this.binding?.apply(this, this.material)` is executed to apply graph data to the shader.

## Changing it
### Modifying the Shader Graph Logic
1. Modify the logic within `fillGraphTemplate` or `fillGraphVertex` in `src/shader-graph/graph-source.ts` if the graph compilation logic needs adjustment.
2. Ensure that any changes to the graph structure are reflected by calling `rebuild()` on the `GraphUnlitShader` instance.

### Changing Shader Uniforms
1. If a new uniform is needed, update `ShaderUniformsEnum` ([enums/shader-uniforms.enum.md](/enums/shader-uniforms.enum.md)).
2. Update `loadDataIntoShader()` to set the new uniform value, referencing the appropriate `Camera` data or material properties.

## Contracts & pitfalls
- The `GraphUnlitShader` relies on `this.material.loadGraph()` succeeding during initialization; failure results in the shader being unusable (`initialize` returns `false`).
- The `shadowShader` is automatically destroyed via `dropShadow()` whenever `rebuild()` is called or the instance is destroyed, ensuring no dangling shadow resources.
- `boundsMargin` relies on `this.binding?.graph.vertex?.reach` being present; if the graph structure is incomplete, it defaults to 0.
- `readsScene` relies on `this.binding?.graph.readsScene` being explicitly set in the loaded graph data.

## Configuration
No configuration.
