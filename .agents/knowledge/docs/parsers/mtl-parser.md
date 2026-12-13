# MtlParser (`src/parsers/mtl-parser.ts`)

This class is responsible for parsing the content of a Wavefront .mtl (Material Template Library) file string and converting the material definitions into a structured object format.

## Look here to
- How do I parse a raw string containing MTL file content?
- Where is the logic to handle `newmtl` lines to define a new material?
- How is the `Tr` property handled, specifically regarding inversion?
- Which properties are parsed as numeric versus color vectors?
- How do I ensure the parser state is clean before processing a new file?

## Not here
- The definition of `MtlMaterial` or `ParsedMtlData` structures ([./interfaces.md](./interfaces.md)).
- The underlying vector math implementation (uses `gl-matrix`).

## How it works
### Parsing MTL Content
1. `parse(mtlContent)` is called, which first executes `resetParser()`.
2. The input `mtlContent` string is split into lines.
3. Each line is iterated over, skipping empty lines or lines starting with `#`.
4. The line is split by whitespace to determine the `prefix`.
5. A `switch` statement routes the line based on the `prefix` ('newmtl', 'Ns', 'Ka', etc.).
6. If `newmtl`, `handleNewMaterial` is called, which saves the previous material (if any) to `parsedMaterials` and sets `currentMaterial`.
7. For property lines, the corresponding setter (`setNumericProperty`, `setColorProperty`, `setTextureMapProperty`) is called, which modifies `currentMaterial`.
8. After iterating all lines, if `currentMaterial` exists, it is saved to `parsedMaterials`.
9. `parsedMaterials` is returned.

### Resetting State
1. `resetParser()` clears `this.parsedMaterials` to an empty object and sets `this.currentMaterial` to `null`.

## Changing it
### Adding support for a new MTL property (e.g., 'Shd')
1. Add a new `case 'Shd':` to the `switch` statement inside `parse()`.
2. Implement a new private helper method (e.g., `setShdProperty`) that mirrors the logic of existing setters, ensuring it correctly handles the input parts.
3. Update the `switch` case to call this new helper method.

## Contracts & pitfalls
- The parser assumes that if a line starts with a known prefix, the subsequent parts contain valid data for that prefix; failures in `parseFloat` result in the property not being set.
- `setNumericProperty` uses an optional `invert` flag (defaulting to `false`) for properties like `Tr`, which inverts the value as `1.0 - value`.
- The final material encountered in the file is saved to `parsedMaterials` after the loop finishes.
- The parser relies on `MtlMaterial` having properties that can be assigned dynamically via `(this.currentMaterial as any)[propertyName]`.

## Configuration
No configuration.
