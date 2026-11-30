## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **terrain-heightmap.ts** | [src/terrain/terrain-heightmap.ts](/src/terrain/terrain-heightmap.ts) |

This component provides the core logic and data structures necessary for representing terrain data as heightmaps. It handles the conversion between various representations—such as raw 16-bit height data (`Uint16Array`), sampled floating-point fields, and 8-bit grayscale images—allowing terrain data to be manipulated, visualized, and persisted across different formats.

It functions as a utility and data transformation service within the terrain system. It relies heavily on the data structures defined in [terrain-data](/src/terrain/terrain-data.md) to map abstract terrain coordinates to concrete grid representations, facilitating the export and import of terrain geometry.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Heightmap` | Interface | Defines the structure for a heightmap, containing width, height, and the underlying 16-bit height data. |
| `gridBounds` | Function | Calculates the minimum and maximum chunk coordinates (cx0, cz0, cx1, cz1) spanned by the given `TerrainGrid`. Returns `null` if the grid is empty. |
| `gridArea` | Function | Calculates the bounding box in world space (x0, z0, x1, z1) that encompasses all chunks in the `TerrainGrid`. |
| `sampleField` | Function | Samples a continuous height function over a specified terrain area onto a discrete grid of a given size, returning the sampled heights, size, and min/max values. |
| `smoothHeightmap` | Function | Applies a two-pass box blur filter to a `Heightmap` to smooth out sharp height transitions, suitable for generating 8-bit previews. |
| `exportHeightmap` | Function | Converts the entire terrain represented by a `TerrainGrid` into a single `Heightmap` structure, using the grid's resolution and height range. |
| `importHeightmap` | Function | Reads a provided `Heightmap` and interpolates its height values back into the individual chunks of a `TerrainGrid` using bilinear sampling. |
| `heightmapToRaw` | Function | Converts a `Heightmap` (16-bit data) into a raw byte array (`Uint8Array`) suitable for `.r16` file storage. |
| `rawToHeightmap` | Function | Converts a raw byte array (`Uint8Array`) back into a square `Heightmap` structure, assuming the input represents a square map. |
| `rgbaToHeightmap` | Function | Converts an RGBA pixel array (from a canvas) into a `Heightmap`, scaling the 8-bit color values to 16-bit height values. |
| `heightmapToRgba` | Function | Converts a `Heightmap` into an RGBA pixel array, mapping the 16-bit height value to the green channel intensity. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component implements various geometric transformations (bounding box calculation, area mapping), numerical sampling techniques (bilinear interpolation in `importHeightmap`, grid sampling in `sampleField`), and image processing filters (box blur in `smoothHeightmap`). Data is transformed between `Uint16Array` (internal height data), `Float32Array` (for sampling/smoothing), and `Uint8Array`/`Uint8ClampedArray` (for I/O).
- **Side Effects:** None. The functions operate purely on input data structures and return new, transformed data structures.
- **Error Handling:** `gridBounds` returns `null` if the input `TerrainGrid` contains no chunks, which is handled by subsequent functions like `gridArea` and `exportHeightmap` to provide sensible defaults or return `null`.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [terrain-data](/src/terrain/terrain-data.md).