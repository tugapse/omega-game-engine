# SpriteSheet (`src/sprites/sprite-sheet.ts`)

This file provides utility functions and an interface for calculating the UV coordinates and dimensions of individual frames within a texture atlas or sprite sheet.

## Look here to
- calculate the UV scale and offset for a specific frame index on a sprite sheet
- determine the total number of frames given the grid dimensions
- find the pixel size of a single frame given the total texture dimensions and grid layout
- adjust frame sampling to prevent reading adjacent frames due to thin lines

## Not here
- The actual texture loading or rendering logic: handled elsewhere.
- The primary application routing: managed by [index.ts](/index.md).

## How it works
### Calculating frame UV coordinates
1. `SpriteSheet.frameUv` is called with grid dimensions (`columns`, `rows`), the target `frame` index, and optional `flipX`/`flipY` flags and `inset`.
2. It calculates the total number of frames (`count = cols * rws`).
3. It normalizes the input `frame` index to ensure it wraps correctly within the grid (`index = ((Math.floor(frame) % count) + count) % count`).
4. It determines the column (`col`) and row (`row`) of the frame from the normalized index.
5. It calculates the base UV width (`w`) and height (`h`) per frame, incorporating the `inset` to get the usable size (`sw`, `sh`).
6. It returns a `SpriteFrameUv` object containing the calculated `scale` and `offset`, applying flips if requested.

### Calculating frame dimensions
1. `SpriteSheet.frameSize` takes total texture dimensions (`width`, `height`) and grid counts (`columns`, `rows`).
2. It calculates the size of one frame by dividing the total dimensions by the respective maximum of 1 and the floor of the grid counts.

## Changing it
### Adjusting frame sampling precision
1. Modify `SpriteSheet.EDGE_INSET` to change how much of the frame edge is excluded during UV sampling.
2. Update `SpriteSheet.frameUv` if the logic for calculating `iw` or `ih` needs to change based on the new `EDGE_INSET`.

### Changing frame indexing logic
1. Modify the index calculation within `SpriteSheet.frameUv` if the frame numbering (e.g., row-major vs column-major) needs to be altered.
2. Ensure `SpriteSheet.frameCount` remains consistent with the new indexing scheme.

## Contracts & pitfalls
- The `frameUv` function assumes UV coordinates range from (0, 0) at top-left to (1, 1) at bottom-right.
- `SpriteSheet.frameSize` handles division by zero by using `Math.max(1, Math.floor(N))`, ensuring division by zero does not occur.
- The `frame` input to `frameUv` is expected to be a number, though the function internally handles non-integer inputs via `Math.floor`.

## Configuration
No configuration.
