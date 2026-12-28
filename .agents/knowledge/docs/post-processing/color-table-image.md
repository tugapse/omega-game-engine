# ColorTableImage (`src/post-processing/color-table-image.ts`)

This file provides the structures and static methods necessary to read color table data embedded within an image's pixel data.

## Look here to
- determine if an image contains a valid color table structure based on dimensions
- implement the logic to extract the color table data from raw pixel arrays
- understand the specific indexing scheme used when reading color table components (R, G, B)

## Not here
- The definition of the `Uint8Array` structure itself (standard JavaScript type).
- The overall pipeline execution flow (this is a data extraction utility).

## How it works
### Determining Table Size
1. `ColorTableImage.sizeOf(width, height)` calculates the potential size $S$ by finding the cube root of $width \times height$.
2. It returns $S$ only if $S \ge 2$ and $S^3$ exactly equals $width \times height$, and both $width$ and $height$ are divisible by $S$. Otherwise, it returns 0.

### Reading Color Table Data
1. `ColorTableImage.read(pixels, width, height)` first calls `sizeOf` to get the table size $S$. If $S$ is 0, it returns `null`.
2. It calculates `perRow` ($width / S$) and initializes the output `data` buffer.
3. It determines the `upwards` flag by comparing the sum of R values at the top row ($y=0$) versus the bottom row ($y=size-1$) for each blue channel $b$.
4. It iterates through $b, g, r$ loops, calculating the pixel index `from` based on the `upwards` flag to determine the correct row for the green channel $g$.
5. It copies the 4 RGBA components from the pixel at `from` into the `data` buffer sequentially.
6. It returns the `ColorTableData` object containing the size and the extracted data.

## Changing it
### Altering the size validation logic
1. Modify the condition within `ColorTableImage.sizeOf` to change the mathematical constraints used to determine if a table size $S$ is valid.
2. Ensure any downstream consumers relying on the return value of 0 (no table) are updated if the validation logic changes.

### Changing the data extraction order
1. Modify the loop structure within `ColorTableImage.read` to change the iteration order of $b, g, r$.
2. Adjust the index calculation `at(r, upwards ? size - 1 - g : g, b)` if the mapping between $g$ and the vertical position needs to change.

## Contracts & pitfalls
- The input `pixels` array must contain RGBA data sequentially, starting from the top-left corner.
- The `read` method relies heavily on the geometric constraints established in `sizeOf` ($width \times height = S^3$, $width \% S = 0$, $height \% S = 0$).
- The `at` function assumes a specific linear memory layout derived from $width$ and $size$.
- The interpretation of "upwards" (Unity vs. Unreal) is determined solely by comparing top vs. bottom row R values.

## Configuration
No configuration.
