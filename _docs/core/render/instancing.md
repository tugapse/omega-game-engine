## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Instancing Utilities** | [src/core/render/instancing.ts](/src/core/render/instancing.ts) |

This component provides utility functions necessary for implementing hardware instancing in a rendering pipeline. It manages the packing of per-instance data (such as position, scale, tint, and phase) into contiguous buffers and provides mechanisms to bind these buffers to the GPU program correctly. Instancing allows rendering multiple copies of the same mesh geometry with minimal draw calls, significantly improving rendering efficiency.

This module functions as a low-level rendering utility layer, sitting between the scene graph/culling system and the WebGL context. It relies on data structures like [Sphere](/src/core/render/culling.ts) to calculate bounding volumes for sets of instances and interfaces directly with the `WebGL2RenderingContext` to configure vertex attributes for instanced drawing.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `INSTANCE_FLOATS` | Constant | Defines the total number of floats required to store one instance's data (8). |
| `INSTANCE_ATTRIBUTES` | Constant | An array listing the names of the vertex attributes used for instancing (`a_instanceA`, `a_instanceB`). |
| `packInstance` | Function | Writes the necessary instance data (position, turn, scale, tint, phase) for a specific instance index into a provided `Float32Array`. |
| `instanceBounds` | Function | Calculates the bounding sphere that encompasses a set of instances. It iterates over the instance data, finds min/max extents, and incorporates the mesh's own bounding sphere. Returns `true` if instances were processed. |
| `bindInstances` | Function | Configures a `WebGLProgram` to read instance attributes from a specified `WebGLBuffer`. It enables the attributes and sets the divisor to 1, signaling the GPU to advance the attribute per instance. Returns an array of attribute locations. |
| `unbindInstances` | Function | Reverts the attribute divisor settings for previously bound instance attributes, returning them to per-vertex mode (divisor 0) for subsequent standard rendering passes. |

## 3. Implementation Details & Side Effects
- **Core Logic:** `packInstance` performs direct index arithmetic to map input parameters to specific offsets within the output `Float32Array`. `instanceBounds` uses iterative min/max tracking across the instance data to derive the encompassing bounding box, which is then used to calculate the final sphere radius. `bindInstances` uses `gl.getAttribLocation` and `gl.vertexAttribPointer` to establish the data layout, critically setting `gl.vertexAttribDivisor(loc, 1)` to enable instancing.
- **Side Effects:** Interacts directly with the `WebGL2RenderingContext` (`gl`) to modify the state of the rendering pipeline (binding buffers, enabling/disabling attributes, setting divisors).
- **Error Handling:** `instanceBounds` returns `false` immediately if `count` is zero or less. `bindInstances` checks if `gl.getAttribLocation` returns a negative value (indicating the attribute is not available) and continues execution if so.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`).
- **Internal:** [Sphere](/src/core/render/culling.ts).