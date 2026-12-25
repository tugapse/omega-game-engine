# TerrainBytes (`src/terrain/terrain-bytes.ts`)

This file provides static utility methods for packing, unpacking, encoding, and comparing hole presence masks represented as byte arrays for terrain data.

## Look here to
- How to convert a 1D array of hole presence (0 or 1) into a compact bitmask.
- What function to use to reconstruct the hole presence array from a packed bitmask.
- How to serialize a byte array of terrain data into a Base64 string.
- How to check if two terrain hole masks are identical, handling null inputs.

## Not here
- Terrain data structure definitions: These are handled by the caller using the output of `packHoles`.
- Terrain rendering logic: This file only handles the binary representation of holes.

## How it works
### Packing Holes
1. Input `cells` (Uint8Array of 0s/1s) is processed.
2. A `Uint8Array` (`out`) sized to `ceil(cells.length / 8)` is initialized.
3. Each cell value of 1 in `cells` sets the corresponding bit in the appropriate byte of `out` using bitwise OR (`|=`) and shifting (`1 << (i & 7)`).
4. The resulting packed `Uint8Array` is returned.

### Unpacking Holes
1. A `Uint8Array` (`out`) of size `count` is initialized.
2. The function iterates from $i=0$ to $count-1$.
3. For each index $i$, the corresponding bit is extracted from the packed byte array (`bits[i >> 3]`) using right shifting (`>> (i & 7)`) and bitwise AND (`& 1`).
4. The resulting 1D hole presence array is returned.

### Encoding/Decoding
- `toBase64`: Iterates through the input `bytes` in chunks of 128 bytes (0x8000), converts each chunk to a character string using `String.fromCharCode`, and then encodes the string using `btoa()`.
- `fromBase64`: Decodes the input `text` using `atob()`, converts the resulting string characters into their character codes, and populates the output `Uint8Array`.

### Comparing Masks
- `same(a, b)`: Checks if both inputs are null (returns true if both are null), or if they are non-null, it first checks if their lengths match. If lengths match, it iterates and compares byte-by-byte.

## Changing it
### Changing the bit packing/unpacking logic
1. Modify the loop conditions or bitwise operations within `packHoles` or `unpackHoles` to change how bits are mapped to bytes.
2. Ensure any consuming code that relies on the bit position (e.g., cell index mapping) is updated in tandem.

### Altering Base64 chunk size
1. Change the constant `0x8000` within `toBase64` to alter the maximum size of the chunk processed before encoding.
2. Verify that `fromBase64` correctly handles the corresponding change in expected input size if the encoding logic is modified.

## Contracts & pitfalls
- `packHoles` assumes input `cells` contains only 0 or 1. Non-binary inputs will result in unpredictable bit patterns.
- `unpackHoles` requires the caller to provide the correct `count` matching the original data size, or the output array will be incorrect.
- `toBase64` relies on the global `btoa` function being available in the execution environment.
- `same` requires that if both inputs are non-null, they must have identical lengths for the comparison to proceed correctly.

## Configuration
No configuration.
