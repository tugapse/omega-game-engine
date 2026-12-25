# HdrImage (`src/sky/hdr-image.ts`)

This file provides the `HdrImage` class and `HdrPicture` interface for reading and manipulating Radiance picture files (.hdr).

## Look here to
- How do I check if a byte array is a valid Radiance picture using `HdrImage.is`?
- What is the process for reading a full .hdr file into an `HdrPicture` object using `HdrImage.read`?
- How can I downsample an existing `HdrPicture` to half its dimensions using `HdrImage.half`?
- Where is the logic to parse the header information (width, height, and starting position) from the .hdr file?

## Not here
- Logic for reading specific rows of data is encapsulated in the private `HdrImage.row` method.
- The definition of the `HdrPicture` interface is local to this file.

## How it works
### Reading a full .hdr file
1. Call `HdrImage.read(bytes)` to initiate the process.
2. `HdrImage.read` calls `HdrImage.header(bytes)` to extract `width`, `height`, and the starting byte position (`at`).
3. It initializes buffers: `rgbe` (for raw RGBE data) and `data` (for the final linear RGB float data).
4. It iterates from `y = 0` to `height - 1`:
    a. Calls `HdrImage.row(bytes, from, rgbe, width)` to read one row of RGBE data, updating the position `from`.
    b. Iterates from `x = 0` to `width - 1`:
        i. Extracts the exposure value `e` from the RGBE data.
        ii. Calculates the `scale` based on `e` (using $2^{(e-136)}$ or 0 if $e$ is zero).
        iii. For each color channel $c \in \{0, 1, 2\}$, it calculates the scaled value $\min(\text{RGBE}[x \cdot 4 + c] \cdot \text{scale}, \text{MOST})$ and stores it in `data`.
5. Returns the constructed `HdrPicture`.

### Downsampling an HdrPicture
1. Call `HdrImage.half({ width, height, data })` with an input `HdrPicture`.
2. Calculates new dimensions $w = \text{width}/2$ and $h = \text{height}/2$.
3. Iterates over the new dimensions $(y, x)$:
    a. Calculates the index $i$ corresponding to the top-left corner of the $2 \times 2$ block in the original data.
    b. Calculates the mean of the four corresponding texels (at indices $i, i+3, i+\text{row}, i+\text{row}+3$) across all three color channels $c$.
    c. Stores the average in the output `out` array.
4. Returns a new `HdrPicture` with half the dimensions.

### Parsing the Header
1. Call `HdrImage.header(bytes)`.
2. Checks if the file starts with the magic bytes `0x23 0x3f` using `HdrImage.is(bytes)`.
3. Reads lines sequentially using the `line()` helper until a line starting with `FORMAT=` is found, validating it against `FORMAT=32-bit_rle_rgbe`.
4. Executes a regex match on the current line to extract width and height from the pattern `^-Y (\d+) \+X (\d+)$`.
5. Returns `{ width, height, at }`.

## Changing it
### Changing the supported HDR format
1. Modify the check inside `HdrImage.header` to accept new format strings instead of only throwing for unsupported ones.
2. Update the error message in `HdrImage.header` if the format validation logic is changed.

### Modifying the scaling factor or maximum brightness
1. Change the constant `MOST` in `src/sky/hdr-image.ts` to alter the maximum brightness limit.
2. If the scaling logic needs adjustment, modify the calculation within the loop in `HdrImage.read` where `scale` is determined.

### Altering the downsampling averaging method
1. Modify the calculation inside the nested loops of `HdrImage.half` to use a different aggregation (e.g., weighted average instead of simple division by 4).

## Contracts & pitfalls
- The `HdrImage.read` method assumes the input `bytes` array is a complete, valid Radiance file; it throws if the file is cut short or if the header is invalid.
- The `HdrImage.row` method has specific logic paths based on whether `width` is in the range $[8, 32767]$ and if the first two bytes are `2 2`. If this condition is false, it assumes a simple 4-byte per pixel format; otherwise, it expects RLE encoding.
- The `HdrImage.half` method relies on the input `HdrPicture` having data structured such that the four texels being averaged are located at indices $i, i+3, i+\text{row}, i+\text{row}+3$ relative to the starting point of the $2 \times 2$ block.
- The header parsing in `HdrImage.header` is sensitive to the exact line structure (`^-Y (\d+) \+X (\d+)$`) and will fail if the orientation or size declaration changes.

## Configuration
No configuration.
