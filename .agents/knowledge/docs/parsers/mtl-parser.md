# MtlParser (`src/parsers/mtl-parser.ts`)

This class is responsible for parsing the contents of a Wavefront .mtl (Material Template Library) file string into a structured object format.

## Look here to
- How do I parse a raw MTL file string into usable material data?
- Where is the logic to handle the `newmtl` keyword to start a new material definition?
- How is the `Tr` (Transparency) value processed differently from other numeric properties?
- What is the mechanism for converting color definitions like `Kd` into a `vec4` format?
- How are texture map paths like `map_Kd` extracted from the line parts?

## Not here
- The definition of `MtlMaterial` or `ParsedMtlData` structures ([./interfaces.md]).
- The core rendering engine logic that consumes the parsed data ([engine.md]).

## How it works
### Parsing the MTL content
1. `MtlParser.parse(mtlContent)` is called, which first executes `this.resetParser()` to clear previous state.
2. The input `mtlContent` string is split into individual lines.
3. Each line is trimmed, and if it is empty or starts with '#', it is skipped.
4. The line is split by whitespace to determine the `prefix`.
5. A `switch` statement routes the line based on the `prefix`:
    - `newmtl`: Calls `this.handleNewMaterial(parts[1])`, which saves the previous material (if any) and sets the `currentMaterial` to a new material object.
    - Numeric properties (`Ns`, `Ni`, `d`, `illum`): Calls `this.setNumericProperty()`. If the property is `Tr`, the value is inverted (`1.0 - value`) before storage.
    - Color properties (`Ka`, `Kd`, `Ks`, `Ke`): Calls `this.setColorProperty()`, which parses R, G, B values and stores them as a `vec4` (with alpha=1.0).
    - Texture map (`map_Kd`): Calls `this.setTextureMapProperty()`, which joins all subsequent parts of the line to form the file path.
6. After iterating through all lines, if `this.currentMaterial` is not null, it is stored in `this.parsedMaterials` under its name.
7. The final `this.parsedMaterials` object is returned.

## Changing it
### Modifying the handling of a new material name
1. Modify `MtlParser.handleNewMaterial(name)` to implement custom logic before or after setting `this.currentMaterial`.
2. Ensure that if custom logic requires state from the previous material, it is accessed via `this.currentMaterial` before it is overwritten.

### Adding support for a new MTL property (e.g., `Shd`)
1. Add a new `case 'Shd':` block to the `switch` statement inside `MtlParser.parse()`.
2. Determine if the new property is numeric or requires special handling (like color/texture).
3. If numeric, call `this.setNumericProperty('Shd', parts);` (or a specialized version).
4. If it requires custom parsing, implement a new private helper method and call it from the switch case.

## Contracts & pitfalls
- The parser assumes that if a line starts with a recognized prefix, the subsequent parts contain values in the expected order (e.g., color properties expect 3 values).
- `setNumericProperty` relies on `parseFloat` succeeding; if `parts[1]` is not a valid number, the property is silently skipped.
- The `Tr` property uses an inversion logic (`1.0 - value`) which must be respected if the input value is intended to be linear.
- The parser only stores the *last* material encountered in `this.parsedMaterials` if it was not explicitly saved during a `newmtl` transition, though the final loop ensures the last one is captured.

## Configuration
No configuration.
