## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Instancing Utility** | [src/core/render/instancing.ts](/src/core/render/instancing.ts) |

This component provides the necessary utilities and data structures to implement hardware instancing in a rendering pipeline. It manages the packing of per-instance data (such as position, scale, tint, and phase) into contiguous `Float32Array` buffers and provides functions to bind these buffers to WebGL programs. This allows the rendering of many copies of a single mesh geometry with minimal draw calls.

It functions as a low-level rendering utility layer, bridging the gap between application-level instance data and the GPU state management within the rendering context. It relies on geometric data structures like [Sphere](/src/core/render/culling.ts.md) to calculate bounding volumes for instanced objects.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `INSTANCE_FLOATS` | Constant | Defines the fixed number of floats used to store data for a single instance (8). |
| `INSTANCE_ATTRIBUTES` | Constant | An array listing the names of the vertex attributes used for instancing (`a_instanceA`, `a_instanceB`). |
| `packInstance` | Function | Writes the positional, scaling, tint, and phase data for a specific instance `i` into the provided `out` buffer. |
| `instanceBounds` | Function | Calculates the bounding sphere that encompasses a set of instances, using the instance data and the mesh's base sphere. Returns `true` if instances were processed. |
| `bindInstances` | Function | Configures the specified WebGL program to read instance attributes from the provided buffer, returning the attribute locations. |
| `unbindInstances` | Function | Reverts the vertex attribute divisor settings for the given locations, ensuring subsequent draws read data per vertex again. |

## 3. Implementation Details & Side Effects
- **Core Logic:** `packInstance` performs direct memory offset calculations to serialize instance properties into a flat array. `instanceBounds` iterates over the instance data to find the minimum and maximum extents of positions and calculates the maximum scale factor to derive the final bounding sphere radius. `bindInstances` uses `gl.getAttribLocation` and configures `gl.vertexAttribDivisor(loc, 1)` to instruct the GPU to advance the attribute data once per instance rather than once per vertex.
- **Side Effects:** Interacts directly with the WebGL rendering context (`gl`), modifying its state (binding buffers, enabling/disabling attributes, setting divisors).
- **Error Handling:** `instanceBounds` returns `false` immediately if `count` is zero or less. `bindInstances` checks if `gl.getAttribLocation` returns a negative value (indicating the attribute is not available) and continues processing other attributes if so.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix` (for `vec3`).
- **Internal:** [Sphere](/src/core/render/culling.ts.md).