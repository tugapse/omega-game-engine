## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **LightsUBO** | [src/core/render/lights-ubo.ts](/src/core/render/lights-ubo.ts) |

This component is responsible for managing and packing light data into a single Uniform Buffer Object (UBO) structure (`LightsBlock`) suitable for efficient transfer to the GPU shader pipeline. It defines the precise memory layout (`LIGHTS_LAYOUT`) required by the shader, ensuring that different types of lights (Directional, Point, Spot) are mapped to specific, contiguous slots within the buffer.

This module acts as a critical bridge between the application's runtime light entities (instances of [Light](/src/entities/lights/light.ts), [DirectionalLight](/src/entities/lights/directional-light.ts), etc.) and the rendering backend (WebGL2). The [LightsUBO](/src/core/render/lights-ubo.ts) class encapsulates the WebGL buffer management, providing an interface to update this GPU resource whenever the scene's light configuration changes.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `MAX_DIRECTIONAL_LIGHTS` | Constant | Maximum number of directional lights supported in the UBO. |
| `MAX_POINT_LIGHTS` | Constant | Maximum number of point lights supported in the UBO. |
| `MAX_SPOT_LIGHTS` | Constant | Maximum number of spot lights supported in the UBO. |
| `LIGHTS_BINDING_POINT` | Constant | The binding point index used when binding the UBO to the shader program. |
| `LIGHTS_LAYOUT` | Object | A structure defining the memory offsets and slot counts for the `LightsBlock` uniform block. |
| `packLights` | Function | Serializes an array of `Light` objects and associated shadow slot mappings into a `Float32Array` conforming to the `std140` layout. |
| `LightsUBO` | Class | Manages the creation, updating, and disposal of the WebGL buffer that holds the packed light data. |
| `LightsUBO.update` | Method | Re-packs the current list of lights and uploads the resulting data to the underlying WebGL buffer. |
| `LightsUBO.dispose` | Method | Releases the associated WebGL buffer resource. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `packLights` function iterates over filtered lists of light types, calculates the necessary data for each light based on its properties (position, direction, color, attenuation), and writes this data sequentially into a `Float32Array` according to the fixed offsets defined in `LIGHTS_LAYOUT`. The `LightsUBO` class handles the low-level WebGL operations: creating the buffer, filling it with initial data, and using `gl.bufferSubData` to efficiently update the GPU memory.
- **Side Effects:** The `LightsUBO` class interacts heavily with the WebGL rendering context (`gl`), performing buffer creation (`gl.createBuffer`), data uploading (`gl.bufferData`, `gl.bufferSubData`), and binding operations (`gl.bindBuffer`, `gl.bindBufferBase`).
- **Error Handling:** The code relies on the caller to provide valid WebGL contexts and light data. Buffer creation uses the non-null assertion operator (`!`), implying that context failure would result in runtime errors rather than caught exceptions.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../../enums/entity-type.enum](/src/enums/entity-type.enum.md), [../../entities/lights/directional-light](/src/entities/lights/directional-light.ts), [../../entities/lights/light](/src/entities/lights/light.ts), [../../entities/lights/point-light](/src/entities/lights/point-light.ts), [../../entities/lights/spot-light](/src/entities/lights/spot-light.ts)